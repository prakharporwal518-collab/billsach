from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Hospital, Setting, DataSource, CghsRate, User, now
from ..security import require_admin
from ..services import repo, llm
from ..services.data_loader import seed

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])
CATS = {"government", "private_non_nabh", "private_nabh", "private_unstated", "Not available"}

class HospitalIn(BaseModel):
    name: str = Field(..., max_length=300)
    city: str
    district: str = Field(..., max_length=60)
    lat: float = Field(..., ge=21, le=25)
    lon: float = Field(..., ge=74, le=80)
    category: str
    specialties: str = Field("", max_length=1000)
    emergency_24x7: str = "Not available"
    nabh: str = "Not available"
    phone: str = "Not available"
    address: str = "Not available"
    facility_type: str = "Not available"
    services: str = Field("Not available", max_length=2000)
    source: str = Field(..., min_length=3, max_length=200, description="Where this information comes from (required)")

FACILITY_TYPES = ("hospital", "clinic", "dispensary", "chc", "medical_college", "diagnostic", "Not available")

def _validate(h: HospitalIn):
    if h.category not in CATS or not repo.city(h.city) or h.emergency_24x7 not in ("yes", "no", "Not available") or h.facility_type not in FACILITY_TYPES:
        raise HTTPException(422, "Invalid category, city or emergency value")

@router.get("/hospitals")
def hospitals(db: Session = Depends(get_db)):
    return [repo.hospital_dict(h) for h in db.query(Hospital).order_by(Hospital.city, Hospital.name).all()]

@router.put("/hospitals/{hid}")
def upsert_hospital(hid: str, body: HospitalIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    _validate(body)
    h = db.get(Hospital, hid) or Hospital(id=hid[:40], is_placeholder=False)
    for k, v in body.model_dump().items():
        setattr(h, k, v)
    h.facility_basis = "admin" if body.facility_type != "Not available" else ""
    h.updated_at = now()
    db.add(h); db.commit()
    return repo.hospital_dict(h)

@router.delete("/hospitals/{hid}")
def delete_hospital(hid: str, db: Session = Depends(get_db)):
    h = db.get(Hospital, hid)
    if not h:
        raise HTTPException(404, "Not found")
    db.delete(h); db.commit(); return {"deleted": True}

@router.get("/assumptions")
def get_assumptions(db: Session = Depends(get_db)):
    s = db.get(Setting, "assumptions")
    return {"value": s.value, "updated_at": s.updated_at.isoformat(), "updated_by": s.updated_by}

def _same_shape(old, new, path=""):
    if isinstance(old, dict):
        if not isinstance(new, dict) or set(k for k in old) != set(k for k in new):
            raise HTTPException(422, f"Keys changed at '{path or 'root'}' — only values can be edited")
        for k in old:
            _same_shape(old[k], new[k], f"{path}.{k}")
    elif isinstance(old, (int, float)) and not isinstance(old, bool):
        if not isinstance(new, (int, float)) or isinstance(new, bool) or new < 0 or new > 1e6:
            raise HTTPException(422, f"'{path}' must be a non-negative number")

@router.put("/assumptions")
def put_assumptions(body: dict, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    s = db.get(Setting, "assumptions")
    _same_shape(s.value, body)
    s.value, s.updated_at, s.updated_by = body, now(), admin.email
    db.commit()
    return {"ok": True}

@router.get("/freshness")
def freshness(db: Session = Depends(get_db)):
    s = db.get(Setting, "assumptions")
    latest_h = db.query(Hospital).order_by(Hospital.updated_at.desc()).first()
    return {"sources": [{"name": d.name, "description": d.description, "is_placeholder": d.is_placeholder, "rows": d.rows, "loaded_at": d.loaded_at.isoformat()}
                        for d in db.query(DataSource).all()],
            "assumptions": {"updated_at": s.updated_at.isoformat(), "updated_by": s.updated_by, "version": s.value.get("version")},
            "hospital_last_edit": latest_h.updated_at.isoformat() if latest_h else None,
            "llm": llm.status(),
            "counts": {"hospitals": db.query(Hospital).count(), "cghs_rows": db.query(CghsRate).count(), "users": db.query(User).count()}}

@router.post("/llm-test")
def llm_test():
    """Sends one harmless fact to Gemini and reports whether it answered."""
    text, engine = llm.rephrase({"suggested_department": "Orthopaedics", "note": "not a diagnosis; no medicines"},
                                "Template answer (Gemini not used).", "en")
    return {"engine": engine, "text": text, **llm.status()}

@router.post("/reload")
def reload(db: Session = Depends(get_db)):
    """Re-import data files (e.g. after uploading real CGHS PDFs and running scripts/parse_cghs.py). Admin edits to hospitals are replaced."""
    seed(db, force=True)
    repo.invalidate()
    return freshness(db)
