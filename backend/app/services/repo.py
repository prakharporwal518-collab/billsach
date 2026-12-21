"""DB access helpers shared by routers (keeps services pure)."""
from sqlalchemy.orm import Session
from ..models import CghsRate, Setting, Hospital
from .data_loader import treatments, cities

_rates_cache: list[dict] | None = None

def rates(db: Session) -> list[dict]:
    global _rates_cache
    if _rates_cache is None:
        _rates_cache = [{"code": r.code, "name": r.name, "specialty": r.specialty, "tier": r.tier, "nabh_rate": r.nabh_rate,
                         "non_nabh_rate": r.non_nabh_rate, "page": r.page, "source": r.source, "is_placeholder": r.is_placeholder}
                        for r in db.query(CghsRate).all()]
    return _rates_cache

def invalidate():
    global _rates_cache
    _rates_cache = None

def assumptions(db: Session) -> dict:
    return db.get(Setting, "assumptions").value

def treatment(tid: str) -> dict | None:
    return next((t for t in treatments() if t["id"] == tid), None)

def city(cid: str) -> dict | None:
    return next((c for c in cities() if c["id"] == cid), None)

def hospital_dict(h: Hospital) -> dict:
    return {"id": h.id, "name": h.name, "city": h.city, "district": h.district, "lat": h.lat, "lon": h.lon, "category": h.category,
            "specialties": h.specialties, "emergency_24x7": h.emergency_24x7, "nabh": h.nabh, "phone": h.phone, "address": h.address,
            "facility_type": h.facility_type or "Not available", "facility_basis": h.facility_basis or "", "services": h.services or "Not available",
            "location_precision": h.location_precision or "exact",
            "source": h.source, "is_placeholder": h.is_placeholder, "updated_at": h.updated_at.isoformat() if h.updated_at else None}
