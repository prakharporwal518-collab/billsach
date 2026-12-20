from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import DataSource, Setting
from ..services.data_loader import treatments, cities

router = APIRouter(prefix="/api", tags=["meta"])

@router.get("/health")
def health():
    return {"ok": True}

@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    src = db.query(DataSource).all()
    a = db.get(Setting, "assumptions")
    return {
        "placeholder": any(s.is_placeholder for s in src),
        "sources": [{"name": s.name, "description": s.description, "is_placeholder": s.is_placeholder, "rows": s.rows,
                     "loaded_at": s.loaded_at.isoformat()} for s in src],
        "cities": cities(),
        "treatments": [{k: t[k] for k in ("id", "name_en", "name_hi", "specialty", "los_days")} for t in treatments()],
        "assumptions": a.value if a else {},
        "assumptions_updated_at": a.updated_at.isoformat() if a else None,
    }
