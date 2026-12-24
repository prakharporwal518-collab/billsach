"""Regression tests for bugs found in the whole-site check: each one failed before its fix."""
import io
import pytest
from app.services import emergency
from app.services.bill_match import check_bill
from app.services.report import parse_report

def _login(client, email):
    t = client.post("/api/auth/register", json={"email": email, "password": "password123"}).json()["token"]
    h = {"Authorization": f"Bearer {t}"}
    client.put("/api/auth/profile", json={"consent": True}, headers=h)
    return h

# ---------- emergency rules ----------
@pytest.mark.parametrize("s", [
    "pain in my chest", "my chest is paining", "chest hurts", "I am unable to breathe", "trouble breathing", "breathless", "overdose", "took too many pills",
    "electric shock", "drowning", "bleeding will not stop", "सीने में बहुत तेज दर्द है", "सीने में बहुत तेज़ दर्द है", "साँस लेने में तकलीफ", "सांस फूल रही है", "खून नहीं रुक रहा",
    "मिर्गी का दौरा", "करंट लग गया", "बच्चा पानी में डूब गया", "ज़्यादा गोलियाँ खा लीं", "ज़हर खा लिया", "saas lene me dikkat", "sans nahi aa rahi", "seene me bahut tez dard",
    "chati me dard", "sine me dard", "mirgi ka daura", "saans phool rahi hai", "current lag gaya"])
def test_emergency_phrases_people_really_type(s):
    assert emergency.check(s)["emergency"], s

@pytest.mark.parametrize("s", ["मुझे मरना है", "mujhe marna hai", "khud ko khatam karna hai", "मैं जीना नहीं चाहती", "मैं मर जाना चाहता हूँ"])
def test_self_harm_phrases_show_tele_manas(s):
    r = emergency.check(s)
    assert r["self_harm"] and "14416" in r["numbers"], s

@pytest.mark.parametrize("s", ["knee pain", "घुटने में दर्द", "fever since 2 days", "पेट दर्द", "aankh me jalan", "meri saas ko ghutne me problem hai",
                               "machine me ungli dab gayi", "bahut dawa khayi par aaram nahi", "bad breath", "मेरी सास को घुटने में दर्द है"])
def test_ordinary_problems_are_not_emergencies(s):
    assert not emergency.check(s)["emergency"], s

# ---------- lab report reader ----------
@pytest.mark.parametrize("unit", ["10^3/uL", "10³/uL", "x10^3/uL", "x 10^3 /uL", "10*3/uL", "103/uL", "10^3/µL"])
def test_cell_count_unit_is_never_read_as_the_result(unit):
    r = parse_report(f"WBC Count 7.2 {unit} 4.0 - 11.0")
    assert len(r) == 1 and r[0]["name"] == "WBC Count" and r[0]["value"] == 7.2 and r[0]["low"] == 4 and r[0]["high"] == 11

@pytest.mark.parametrize("line,name,value", [
    ("Bleeding Time 3 min 2 - 7", "Bleeding Time", 3), ("Prothrombin Time 13 sec 11 - 13.5", "Prothrombin Time", 13),
    ("Haemoglobin 9.8 g/dL (12.0 - 15.0)", "Haemoglobin", 9.8), ("Total Cholesterol 240 mg/dL Desirable <200", "Total Cholesterol", 240),
    ("हीमोग्लोबिन 9.8 g/dL 12-15", "हीमोग्लोबिन", 9.8), ("Vitamin B12 180 pg/mL 200 - 900", "Vitamin B12", 180)])
def test_report_lines_that_used_to_be_dropped(line, name, value):
    r = parse_report(line)
    assert len(r) == 1 and r[0]["name"] == name and r[0]["value"] == value

@pytest.mark.parametrize("line", ["Reporting time 10 30 - 40", "Patient Name Test 10 11-12", "Collected 10 11 - 12", "Odd Test 7.2 55 4 - 11"])
def test_personal_and_unclear_lines_stay_out(line):
    assert parse_report(line) == []

# ---------- bill duplicates ----------
@pytest.mark.parametrize("a,b,dup", [("CBC", "CBC", True), ("CBC", "Complete Blood Count", True), ("Room rent day 1", "Room rent day 2", False),
                                     ("Doctor visit 12/03", "Doctor visit 13/03", False), ("Blood sugar fasting", "Blood sugar PP", False)])
def test_only_real_repeats_are_called_duplicates(a, b, dup):
    from app.db import SessionLocal
    from app.services import repo
    with SessionLocal() as db:
        res = check_bill([{"description": d, "qty": 1, "unit_price": 500, "amount": 500} for d in (a, b)], "Y", "private_non_nabh", "general", repo.rates(db), repo.assumptions(db), None)
    assert ("duplicate" in res["rows"][1]["flags"]) is dup

# ---------- bad input gives a clear 4xx, never a 500 ----------
def test_planner_rejects_bad_items(client):
    h = _login(client, "bughunt1@test.com")
    assert client.post("/api/plans", json={"title": "x", "estimate": {"travel": "abc"}}, headers=h).status_code == 422
    pid = client.post("/api/plans", json={"title": "x", "estimate": {"travel": 5}}, headers=h).json()["id"]
    for kind, body in [("reminders", {"title": "x"}), ("reminders", {"title": "x", "at": ""}), ("reminders", {"title": "x", "at": "0001-01-01T00:00"}),
                       ("expenses", {"label": "x", "planned": -5}), ("tasks", {"text": ""})]:
        assert client.post(f"/api/plans/{pid}/{kind}", json=body, headers=h).status_code == 422, (kind, body)

def test_editing_a_reminder_title_does_not_move_its_time(client):
    h = _login(client, "bughunt2@test.com")
    pid = client.post("/api/plans", json={"title": "x"}, headers=h).json()["id"]
    r = client.post(f"/api/plans/{pid}/reminders", json={"title": "a", "at": "2027-01-01T10:00"}, headers=h).json()["reminders"][0]
    r2 = client.patch(f"/api/plans/{pid}/reminders/{r['id']}", json={"title": "b"}, headers=h).json()["reminders"][0]
    assert r2["title"] == "b" and r2["at"] == r["at"]

@pytest.mark.parametrize("path", ["/api/bill/extract", "/api/report/read"])
def test_unreadable_files_are_explained(client, path):
    for name, data, ct, code in [("a.pdf", b"%PDF-1.4 broken", "application/pdf", 422), ("a.png", b"", "image/png", 422),
                                 ("a.jpg", b"not an image", "image/jpeg", 422), ("a.txt", b"hello", "text/plain", 415)]:
        r = client.post(path, files={"file": (name, data, ct)})
        assert r.status_code == code and isinstance(r.json()["detail"], str), (name, r.status_code)

def test_photo_with_a_loose_content_type_is_accepted(client):
    from PIL import Image
    b = io.BytesIO(); Image.new("RGB", (200, 80), "white").save(b, "JPEG")
    for ct in ("image/jpg", "application/octet-stream"):
        assert client.post("/api/bill/extract", files={"file": ("a.jpg", b.getvalue(), ct)}).status_code == 200

def test_bill_total_must_be_a_real_number(client):
    body = '{"rows":[{"description":"CBC","qty":1,"unit_price":1,"amount":1}],"city":"bhopal","stated_total":%s}'
    for bad in ("1e999", "NaN", "-5"):
        assert client.post("/api/bill/check", content=body % bad, headers={"Content-Type": "application/json"}).status_code == 422

def test_unknown_api_path_is_json_404(client):
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404 and r.headers["content-type"].startswith("application/json")

def test_caller_cannot_raise_their_own_rate_limit(client):
    names = {p["name"] for path in client.app.openapi()["paths"].values() for op in path.values() for p in op.get("parameters", [])}
    assert "limit" not in names

def test_short_wrong_password_is_just_wrong(client):
    r = client.post("/api/auth/login", json={"email": "nobody@test.com", "password": "abc"})
    assert r.status_code == 401
