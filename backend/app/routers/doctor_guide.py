"""Doctor visit guide: which kind of specialist to see, what degrees to look for, and the official CGHS consultation fee.
No individual doctor is named, ranked or recommended (no verified source for that)."""
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..config import DATA
from ..db import get_db
from ..models import CghsRate
from ..security import rate_limit
from ..services import repo
from ..services.cost_engine import CGHS_DATE

router = APIRouter(prefix="/api", tags=["doctor-guide"], dependencies=[Depends(rate_limit)])
GUIDE = json.loads((DATA / "doctor_guide.json").read_text())

@router.get("/doctor-guide/{specialty}")
def doctor_guide(specialty: str, city: str = "bhopal", db: Session = Depends(get_db)):
    g = GUIDE["specialties"].get(specialty)
    c = repo.city(city)
    if not g or not c:
        raise HTTPException(404, "Unknown specialty or city")
    # CGHS: CN001 = OPD consultation; CN003 = OPD consultation for super speciality / psychiatry.
    code = "CN003" if g["super"] else "CN001"
    row = db.query(CghsRate).filter(CghsRate.code == code, CghsRate.tier == c["cghs_tier"]).first()
    fee = None if row is None else {
        "code": row.code, "name": row.name, "non_nabh": row.non_nabh_rate, "nabh": row.nabh_rate, "tier": row.tier,
        "source": f"{row.source}, page {row.page}" if row.page else row.source,
        "date": "n/a (placeholder)" if row.is_placeholder else CGHS_DATE, "confidence": "low" if row.is_placeholder else "high"}
    return {"specialty": specialty, "title_en": g["en"], "title_hi": g["hi"], "degrees": g["degrees"], "super_speciality": g["super"],
            "degrees_source": GUIDE["_source"], "city": c, "fee": fee,
            "fee_note_en": "This is the government (CGHS) benchmark for one OPD visit. Private clinics and hospitals may legally charge more.",
            "fee_note_hi": "यह एक OPD परामर्श की सरकारी (CGHS) मानक दर है। निजी क्लिनिक और अस्पताल कानूनी रूप से ज़्यादा ले सकते हैं।"}
