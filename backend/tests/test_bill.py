import json, pathlib
from app.services.bill_match import check_bill, format_inr, questions
ROOT = pathlib.Path(__file__).resolve().parents[2]
A = json.loads((ROOT / "data/assumptions.json").read_text())
R = [{"code": "1", "name": "Complete blood count (CBC)", "specialty": "laboratory", "tier": "Y", "nabh_rate": 170, "non_nabh_rate": 150, "page": "2"},
     {"code": "2", "name": "Total knee replacement", "specialty": "orthopaedics", "tier": "Y", "nabh_rate": 92000, "non_nabh_rate": 80000, "page": "5"},
     {"code": "3", "name": "ECG", "specialty": "cardiology", "tier": "Y", "nabh_rate": 115, "non_nabh_rate": 100, "page": "3"}]
row = lambda d, q, u, a: {"description": d, "qty": q, "unit_price": u, "amount": a}

def test_colors_and_flags():
    res = check_bill([row("CBC", 1, 200, 200), row("CBC", 1, 200, 200), row("ECG", 1, 300, 300), row("TKR package", 1, 150000, 150000),
                      row("Miscellaneous charges", 1, 5000, 5000), row("Room rent", 5, 3000, 14000), row("Heart transplant", 1, 9, 9)],
                     "Y", "private_non_nabh", "semi_private", R, A, stated_total=999)
    r = res["rows"]
    assert r[0]["color"] == "green" and r[0]["ratio"] == 1.33
    assert "duplicate" in r[1]["flags"]
    assert r[2]["color"] == "red"
    assert r[3]["color"] == "yellow" and r[3]["match"]["is_package"]
    assert "vague" in r[4]["flags"] and r[4]["no_benchmark"]
    assert "arithmetic" in r[5]["flags"] and "possibly_in_package" in r[5]["flags"]
    assert r[6]["no_benchmark"]
    assert res["total_mismatch"]
    qs = questions(res, "en")
    assert any("twice" in q for q in qs) and not any("fraud" in q.lower() or "overcharg" in q.lower() for q in qs)
    assert any("दो बार" in q for q in questions(res, "hi"))

def test_inr():
    assert format_inr(125000) == "1,25,000" and format_inr(999) == "999" and format_inr(10000000) == "1,00,00,000"

def test_samples_and_api(client):
    s = client.get("/api/bill/samples").json()
    assert len(s) == 3
    b = s[0]
    r = client.post("/api/bill/check", json={"rows": b["rows"], "city": b["city"], "category": b["category"], "ward": b["ward"], "stated_total": b["stated_total"], "lang": "hi"}).json()
    assert r["summary"]["flagged"] >= 4 and r["questions"]

def test_ocr_upload(client):
    img = ROOT / "frontend/public/samples/sample_bill_knee.png"
    r = client.post("/api/bill/extract", files={"file": ("b.png", img.read_bytes(), "image/png")})
    assert r.status_code == 200, r.text
    descs = " ".join(x["description"].lower() for x in r.json()["rows"])
    assert "knee" in descs and len(r.json()["rows"]) >= 8

def test_upload_rejects_type(client):
    assert client.post("/api/bill/extract", files={"file": ("x.txt", b"hi", "text/plain")}).status_code == 415

def test_package_components_not_fuzzy_matched():
    R2 = R + [{"code": "X1", "name": "Polysomnography Level I sleep study including Room Rent", "specialty": "pulmonology", "tier": "Y", "nabh_rate": 9000, "non_nabh_rate": 8000, "page": "1"}]
    res = check_bill([row("Room rent private", 4, 4500, 18000), row("ICU charges", 1, 6000, 6000)], "Y", "private_nabh", "private", R2, A, None)
    assert res["rows"][0]["no_benchmark"] and res["rows"][0]["package_component"]
    assert not res["rows"][1]["package_component"]
