import json, pathlib, pytest
from app.services.cost_engine import estimate, match_rate, round_inr
from app.services.yatra import haversine_km, road_km, trip_cost, default_inputs
from app.services.ranking import rank

ROOT = pathlib.Path(__file__).resolve().parents[2]
A = json.loads((ROOT / "data/assumptions.json").read_text())
RATES = [
    {"code": "1", "name": "Total knee replacement", "tier": "Y", "nabh_rate": 100000, "non_nabh_rate": 80000, "page": "3"},
    {"code": "1", "name": "Total knee replacement", "tier": "Z", "nabh_rate": 90000, "non_nabh_rate": 72000, "page": "3"},
    {"code": "2", "name": "Physiotherapy per session", "tier": "Y", "nabh_rate": 150, "non_nabh_rate": 120, "page": "9"},
]
TKR = {"id": "tkr", "name_en": "TKR", "name_hi": "TKR", "cghs_query": "Total knee replacement", "los_days": 5,
       "extras": [{"en": "Physio", "hi": "Physio", "cghs_query": "Physiotherapy per session", "qty": 10},
                  {"en": "Implant", "hi": "Implant", "cghs_query": "knee implant zzz"}]}

def test_round():
    assert round_inr(12345) == 12300 and round_inr(12351) == 12400

def test_match_weak_is_none():
    r, s = match_rate("Heart transplant", RATES, "Y", 62)
    assert r is None

def test_estimate_private_non_nabh_semi():
    e = estimate(TKR, "Y", "private_non_nabh", "semi_private", RATES, A)
    assert e["lines"][0]["typical"] == 80000
    assert e["total"] == {"low": 80000, "typical": 120000, "high": 200000, "confidence": "low",
                          "note_en": e["total"]["note_en"], "note_hi": e["total"]["note_hi"]}
    for l in e["lines"] + e["extras"]:
        assert {"source", "date", "confidence"} <= set(l)
    assert e["label"] == "Indicative estimate"

def test_estimate_nabh_uses_nabh_column_and_ward():
    e = estimate(TKR, "Z", "private_nabh", "general", RATES, A)
    assert e["lines"][0]["typical"] == round_inr(90000 * A["ward_multipliers"]["general"])

def test_extras_not_double_counted_and_missing_is_not_available():
    e = estimate(TKR, "Y", "private_non_nabh", "semi_private", RATES, A)
    assert e["total"]["typical"] == 120000  # extras excluded from total
    physio, implant = e["extras"]
    assert physio["low"] == 1200
    assert implant["typical"] is None and implant["source"] == "Not available"

def test_missing_treatment_not_available():
    e = estimate({**TKR, "cghs_query": "Heart transplant"}, "Y", "private_nabh", "semi_private", RATES, A)
    assert e["available"] is False and e["total"] is None

def test_haversine_bhopal_indore():
    d = haversine_km(23.2599, 77.4126, 22.7196, 75.8577)
    assert 165 < d < 180
    assert road_km(23.2599, 77.4126, 22.7196, 75.8577) == pytest.approx(d * 1.3)

def test_trip_cost_components_sum():
    t = trip_cost({"low": 1000, "typical": 2000, "high": 3000}, 5, 100, default_inputs(A), A)
    other = t["travel"] + t["stay"] + t["food"] + t["lost_wages"]
    assert t["total"]["typical"] == 2000 + other
    assert t["travel"] == round(100 * A["travel"]["bus_per_km"] * 2 * 2)

def test_trip_local_has_no_stay():
    t = trip_cost({"low": 1, "typical": 1, "high": 1}, 3, 5, default_inputs(A), A)
    assert t["stay"] == 0

def test_rank_prefers_cheaper_closer():
    mk = lambda i, c, d, sp: {"hospital": {"id": i, "specialties": sp, "emergency_24x7": "yes"},
                              "trip": {"total": {"typical": c}, "distance_km": d}}
    r = rank([mk("a", 300000, 200, "orthopaedics"), mk("b", 100000, 10, "orthopaedics")], A["ranking_weights"], "orthopaedics")
    assert r[0]["hospital"]["id"] == "b" and r[0]["reasons"]
    r2 = rank([mk("a", 100, 1, ""), mk("b", 100, 1, "orthopaedics")], {"specialty": 1}, "orthopaedics")
    assert r2[0]["hospital"]["id"] == "b"

def test_indian_grouping_in_text():
    t = trip_cost({"low": 100000, "typical": 125000, "high": 200000}, 5, 100, default_inputs(A), A)
    assert "," in t["explain_en"]
    mk = {"hospital": {"id": "a", "specialties": "", "emergency_24x7": "yes"}, "trip": {"total": {"typical": 125000}, "distance_km": 3}}
    assert "₹1,25,000" in rank([mk], A["ranking_weights"], "x")[0]["reasons"][0]["en"]
