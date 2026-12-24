from typing import Annotated, Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Hospital
from ..security import rate_limit
from ..services import repo
from ..services.cost_engine import estimate
from ..services.yatra import trip_cost, road_km, default_inputs, haversine_km
from ..services.ranking import rank

router = APIRouter(prefix="/api", tags=["costs"], dependencies=[Depends(rate_limit)])
Category = Literal["government", "private_non_nabh", "private_nabh", "private_unstated"]
Ward = Literal["general", "semi_private", "private"]

class EstimateIn(BaseModel):
    treatment_id: str
    city: str
    category: Category = "private_non_nabh"
    ward: Ward = "semi_private"

def _need(tid, cid):
    t, c = repo.treatment(tid), repo.city(cid)
    if not t or not c:
        raise HTTPException(404, "Unknown treatment or city")
    return t, c

@router.post("/estimate")
def post_estimate(body: EstimateIn, db: Session = Depends(get_db)):
    t, c = _need(body.treatment_id, body.city)
    return estimate(t, c["cghs_tier"], body.category, body.ward, repo.rates(db), repo.assumptions(db))

class YatraInputs(BaseModel):
    mode: Literal["bus", "train", "taxi"] = "bus"
    attendants: int = Field(1, ge=0, le=5)
    trips: int = Field(2, ge=1, le=20)
    stay_type: Literal["dharamshala", "hotel"] = "dharamshala"
    extra_days: int = Field(2, ge=0, le=60)
    food_per_day: float = Field(300, ge=0, le=5000)
    wage_per_day: float = Field(450, ge=0, le=20000)
    earners: int = Field(1, ge=0, le=5)

class YatraOption(BaseModel):
    city: str
    category: Category = "private_non_nabh"

class YatraIn(BaseModel):
    treatment_id: str
    home_city: str
    ward: Ward = "semi_private"
    options: list[YatraOption] = Field(..., min_length=1, max_length=6)
    inputs: YatraInputs | None = None

@router.post("/yatra")
def post_yatra(body: YatraIn, db: Session = Depends(get_db)):
    t, home = _need(body.treatment_id, body.home_city)
    A, R = repo.assumptions(db), repo.rates(db)
    inp = body.inputs.model_dump() if body.inputs else default_inputs(A)
    out = []
    for o in body.options:
        c = repo.city(o.city)
        if not c:
            raise HTTPException(404, "Unknown city")
        est = estimate(t, c["cghs_tier"], o.category, body.ward, R, A)
        d = road_km(home["lat"], home["lon"], c["lat"], c["lon"], A["travel"]["road_factor"])
        med = est["total"] or {"low": None, "typical": None, "high": None}
        out.append({"city": c, "category": o.category, "estimate": est, "trip": trip_cost(med, t["los_days"], d, inp, A)})
    return {"treatment": t, "home_city": home, "inputs": inp, "results": out}

@router.get("/hospitals")
def list_hospitals(city: str | None = None, specialty: str | None = None, category: str | None = None,
                   emergency: bool = False, facility_type: str | None = None, service: str | None = Query(None, max_length=60),
                   near_lat: float | None = Query(None, ge=-90, le=90), near_lon: float | None = Query(None, ge=-180, le=180),
                   within_km: float | None = Query(None, gt=0, le=500), db: Session = Depends(get_db)):
    """Directory search. Distance is straight-line (haversine) from near_lat/near_lon; within_km needs both."""
    q = db.query(Hospital)
    if city:
        q = q.filter(Hospital.city == city)
    if category:
        q = q.filter(Hospital.category == category)
    if facility_type:
        q = q.filter(Hospital.facility_type == facility_type)
    hs = [repo.hospital_dict(h) for h in q.order_by(Hospital.city, Hospital.name).all()]
    if specialty:
        hs = [h for h in hs if specialty in h["specialties"].split(";")]
    if emergency:
        hs = [h for h in hs if h["emergency_24x7"] == "yes"]
    if service:
        s = service.strip().lower()
        hs = [h for h in hs if h["services"] != "Not available" and s in h["services"].lower()]
    if near_lat is not None and near_lon is not None:
        for h in hs:  # city-level points have no real distance: never show or filter on a made-up one
            h["distance_km"] = round(haversine_km(near_lat, near_lon, h["lat"], h["lon"]), 1) if h["location_precision"] == "exact" else None
        if within_km:
            hs = [h for h in hs if h["distance_km"] is not None and h["distance_km"] <= within_km]
        hs.sort(key=lambda h: (h["distance_km"] is None, h["distance_km"] or 0))
    elif within_km:
        raise HTTPException(422, "within_km needs near_lat and near_lon")
    return hs

class RankIn(BaseModel):
    treatment_id: str
    home_city: str
    ward: Ward = "semi_private"
    weights: dict[str, Annotated[float, Field(ge=0, le=100)]] | None = None
    cities: list[str] | None = None
    emergency_only: bool = False
    inputs: YatraInputs | None = None
    limit: int = Field(10, ge=1, le=50)
    max_budget: float | None = Field(None, gt=0, le=1e8, description="Hide hospitals whose typical whole-trip estimate is above this")

@router.post("/hospitals/rank")
def rank_hospitals(body: RankIn, db: Session = Depends(get_db)):
    t, home = _need(body.treatment_id, body.home_city)
    A, R = repo.assumptions(db), repo.rates(db)
    inp = body.inputs.model_dump() if body.inputs else default_inputs(A)
    items, est_cache = [], {}
    for h in db.query(Hospital).all():
        if body.cities and h.city not in body.cities:
            continue
        if body.emergency_only and h.emergency_24x7 != "yes":
            continue
        hd = repo.hospital_dict(h)
        c = repo.city(h.city)
        if h.category not in A["category_multipliers"] or c is None:
            continue  # category unknown -> cannot estimate; never guess
        key = (c["cghs_tier"], h.category)
        if key not in est_cache:
            est_cache[key] = estimate(t, c["cghs_tier"], h.category, body.ward, R, A)
        est = est_cache[key]
        d = road_km(home["lat"], home["lon"], h.lat, h.lon, A["travel"]["road_factor"])
        med = est["total"] or {"low": None, "typical": None, "high": None}
        items.append({"hospital": hd, "estimate_total": est["total"], "trip": trip_cost(med, t["los_days"], d, inp, A)})
    over = 0
    if body.max_budget:  # compare the typical whole-trip estimate; an estimate we cannot make is never counted as "within budget"
        fits = [i for i in items if (i["trip"]["total"]["typical"] or 9e15) <= body.max_budget]
        over, items = len(items) - len(fits), fits
    ranked = rank(items, body.weights or {k: v for k, v in A["ranking_weights"].items() if not k.startswith("_")}, t["specialty"])
    return {"treatment": t, "home_city": home, "results": ranked[: body.limit], "over_budget": over, "max_budget": body.max_budget,
            "method_en": "Score = weighted sum of four sub-scores (0-1): cost = cheapest ÷ this; distance = (nearest + 25 km) ÷ (this + 25 km); specialty listed = 1; 24x7 emergency = 1 (unknown 0.5). Weights are adjustable.",
            "method_hi": "स्कोर = चार अंकों (0-1) का भारित योग: खर्च = सबसे सस्ता ÷ यह; दूरी = (सबसे पास + 25 किमी) ÷ (यह + 25 किमी); विभाग उपलब्ध = 1; 24x7 इमरजेंसी = 1 (जानकारी नहीं 0.5)। वज़न आप बदल सकते हैं।"}
