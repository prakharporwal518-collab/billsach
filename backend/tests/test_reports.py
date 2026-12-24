import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]

def test_price_search_uses_cghs_rate_and_labels_private_range(client):
    r = client.get("/api/prices", params={"q": "MRI knee", "city": "bhopal"}).json()
    top = r["results"][0]
    assert top["code"] == "RI106" and top["kind"] == "scan"
    assert top["government"]["non_nabh"] == 2295 and "CGHS" in top["government"]["source"]
    e = top["estimate"]
    assert e["label"] == "Indicative estimate" and e["confidence"] == "low" and "our assumption" in e["basis"]
    assert e["low"] <= e["typical"] <= e["high"]

def test_price_search_understands_hindi_and_says_not_available(client):
    r = client.get("/api/prices", params={"q": "डॉक्टर की फीस", "city": "sehore"}).json()
    assert r["read_as"] and r["results"][0]["code"] == "CN001" and r["tier"] == "Z"
    none = client.get("/api/prices", params={"q": "pizza delivery", "city": "bhopal"}).json()
    assert none["results"] == [] and none["message"].startswith("Not available")

def test_report_parse_drops_personal_lines_and_reads_ranges():
    from app.services.report import parse_report
    rows = parse_report("Patient Name: Asha Devi  Age: 40\nRef. by: Dr. X\nDate: 01/12/2026\n"
                        "Platelet Count 2,45,000 /cumm 1,50,000 - 4,10,000\nLDL Cholesterol 158 mg/dL < 100\nHDL Cholesterol 36 mg/dL > 40\nHbAlc 7.4 % 4.0 - 5.6")
    assert "Asha" not in json.dumps(rows) and len(rows) == 4
    assert (rows[0]["value"], rows[0]["low"], rows[0]["high"]) == (245000, 150000, 410000)
    assert (rows[1]["low"], rows[1]["high"]) == (None, 100) and (rows[2]["low"], rows[2]["high"]) == (40, None)
    from app.services.report import summarise
    s = summarise(rows)
    assert [x["status"] for x in s["rows"]] == ["within", "above", "below", "above"]
    assert s["rows"][3]["test_id"] == "hba1c"  # OCR reads 1 as l
    assert "not a diagnosis" in s["disclaimer"]

def test_report_summary_endpoint_prices_repeat_tests_from_pinned_codes(client):
    text = json.loads((ROOT / "data/sample_reports/r2_blood_thyroid.json").read_text())["text"]
    rows = client.post("/api/report/read-text", json={"text": text}).json()["rows"]
    assert len(rows) == 8
    s = client.post("/api/report/summary", json={"rows": rows, "city": "bhopal"}).json()
    out = {r["test_id"]: r for r in s["rows"] if r["status"] != "within"}
    assert set(out) == {"hb", "esr", "tsh", "vitd"}
    assert out["vitd"]["repeat_cost"]["code"] == "LB154"  # not the Vitamin B12 row
    assert s["specialty"] == "general_medicine" and s["engine"].startswith("template")
    assert all(r.get("repeat_cost") is None for r in s["rows"] if r["status"] == "within")

def test_report_photo_is_read_by_ocr(client):
    img = (ROOT / "frontend/public/samples/r3_kidney_liver.png").read_bytes()
    r = client.post("/api/report/read", files={"file": ("r.png", img, "image/png")}).json()
    assert len(r["rows"]) == 8 and "Ramesh" not in json.dumps(r)
