"""Distance / budget / facility-type / service filters, and the upgrade path for databases made before those columns existed."""
import sqlite3, pathlib
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BHOPAL = (23.2599, 77.4126)

def test_within_km_filters_and_sorts_by_distance(client):
    near = client.get("/api/hospitals", params={"near_lat": BHOPAL[0], "near_lon": BHOPAL[1], "within_km": 5}).json()
    wide = client.get("/api/hospitals", params={"near_lat": BHOPAL[0], "near_lon": BHOPAL[1], "within_km": 25}).json()
    assert near and len(wide) >= len(near)
    assert all(h["distance_km"] <= 5 for h in near)
    assert [h["distance_km"] for h in wide] == sorted(h["distance_km"] for h in wide)

def test_within_km_needs_a_point(client):
    assert client.get("/api/hospitals", params={"within_km": 5}).status_code == 422

def test_facility_type_and_service_filters(client):
    all_h = client.get("/api/hospitals").json()
    types = {h["facility_type"] for h in all_h}
    assert "hospital" in types
    hs = client.get("/api/hospitals", params={"facility_type": "hospital"}).json()
    assert hs and all(h["facility_type"] == "hospital" for h in hs)
    with_services = [h for h in all_h if h["services"] != "Not available"]
    if with_services:  # real directory: a word from one listed service finds that hospital, never one without services
        word = "icu" if any("icu" in h["services"].lower() for h in with_services) else with_services[0]["services"].split()[0].lower()
        found = client.get("/api/hospitals", params={"service": word}).json()
        assert found and all(word in h["services"].lower() for h in found)

def test_budget_hides_trips_above_it_and_counts_them(client):
    body = {"treatment_id": "knee_replacement", "home_city": "bhopal", "limit": 50}
    full = client.post("/api/hospitals/rank", json=body).json()
    totals = sorted(r["trip"]["total"]["typical"] for r in full["results"])
    assert full["over_budget"] == 0 and totals
    cap = totals[len(totals) // 2]
    cut = client.post("/api/hospitals/rank", json={**body, "max_budget": cap}).json()
    assert all(r["trip"]["total"]["typical"] <= cap for r in cut["results"])
    assert cut["over_budget"] == len(full["results"]) - len(cut["results"]) > 0 or cap >= totals[-1]

def test_old_database_gets_new_columns_and_backfill(tmp_path):
    from app.services.data_loader import add_missing_columns, seed
    from app.models import Base, Hospital
    db_file = tmp_path / "old.db"
    eng = create_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(eng)
    S = sessionmaker(eng)
    with S() as db:
        seed(db)
        hid = db.query(Hospital).first().id
    con = sqlite3.connect(db_file)  # simulate the pre-upgrade table: drop the three new columns
    for c in ("facility_type", "facility_basis", "services"):
        con.execute(f"ALTER TABLE hospitals DROP COLUMN {c}")
    con.commit(); con.close()
    eng.dispose(); eng = create_engine(f"sqlite:///{db_file}")
    add_missing_columns(eng)
    with sessionmaker(eng)() as db:
        assert db.get(Hospital, hid).facility_basis is None
        seed(db)
        h = db.get(Hospital, hid)
        assert h.facility_basis is not None and h.facility_type and h.services

def test_doctor_guide_uses_real_cghs_consultation_rows(client):
    ortho = client.get("/api/doctor-guide/orthopaedics", params={"city": "vidisha"}).json()
    assert ortho["fee"]["code"] == "CN001" and ortho["fee"]["tier"] == "Z" and ortho["fee"]["non_nabh"] > 0
    assert ortho["fee"]["source"] and ortho["fee"]["date"] and ortho["fee"]["confidence"]
    assert any("Orthopaedics" in d for d in ortho["degrees"])
    psych = client.get("/api/doctor-guide/psychiatry").json()
    assert psych["fee"]["code"] == "CN003"  # super speciality / psychiatry consultation
    assert "may legally charge more" in psych["fee_note_en"]
    assert "doctor" not in {k.lower() for k in ortho}  # no named doctor field exists
    assert client.get("/api/doctor-guide/astrology").status_code == 404

def test_city_level_locations_get_no_distance(client):
    hs = client.get("/api/hospitals", params={"near_lat": BHOPAL[0], "near_lon": BHOPAL[1]}).json()
    city_level = [h for h in hs if h["location_precision"] == "city"]
    exact = [h for h in hs if h["location_precision"] == "exact"]
    assert exact and all(h["distance_km"] is not None for h in exact)
    assert all(h["distance_km"] is None for h in city_level)
    near = client.get("/api/hospitals", params={"near_lat": BHOPAL[0], "near_lon": BHOPAL[1], "within_km": 25}).json()
    assert all(h["location_precision"] == "exact" for h in near)
