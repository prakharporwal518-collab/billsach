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

def test_parse_rows_keeps_items_that_start_with_total_but_skips_total_lines():
    from app.services.ocr import parse_rows
    text = "Total Knee Replacement (TKR) package 1 185000 185000\nTotal thyroidectomy 1 40000 40000\nTotal 3,21,000\nSub Total: 3,21,000\nTotal amount payable Rs 5,000\nNet total 4500\nCBC 1 450 450"
    assert [r["description"] for r in parse_rows(text)] == ["Total Knee Replacement (TKR) package", "Total thyroidectomy", "CBC"]

def test_candidates_returns_best_first_and_matches_the_matcher():
    from app.services.bill_match import candidates, match
    rates = [{"tier": "Y", "code": "LB012", "name": "Complete Haemogram/CBC", "specialty": "", "non_nabh_rate": 230.0, "nabh_rate": 265.0},
             {"tier": "Y", "code": "LB013", "name": "Platelet Count", "specialty": "", "non_nabh_rate": 77.0, "nabh_rate": 88.0}]
    c = candidates("CBC", rates, "Y")
    assert c[0]["code"] == "LB012" and c[0]["score"] >= c[-1]["score"]
    assert match("CBC", rates, "Y", 0)["row"]["code"] == "LB012"

def test_match_explains_its_decision():
    from app.services.bill_match import match
    rates = [{"tier": "Y", "code": "LB012", "name": "Complete Haemogram/CBC", "specialty": "laboratory", "non_nabh_rate": 230.0, "nabh_rate": 265.0},
             {"tier": "Y", "code": "LB013", "name": "Platelet Count", "specialty": "laboratory", "non_nabh_rate": 77.0, "nabh_rate": 88.0}]
    w = match("CBC", rates, "Y", 0)["why"]
    assert w["kind"] == "matched" and {"from": "cbc", "to": "complete blood count"} in w["read_as"]
    assert "cbc" in w["shared_words"] and abs(sum(w["parts"].values()) - w["score"]) <= 3
    assert w["alternatives"][0]["code"] == "LB013"
    assert match("CBC", rates, "Y", 999)["why"]["kind"] == "below_threshold"

def test_bill_rows_say_why_there_is_no_benchmark(client):
    rows = [{"description": "Miscellaneous charges", "qty": 1, "unit_price": 500, "amount": 500},
            {"description": "Nursing charges", "qty": 1, "unit_price": 900, "amount": 900}]
    r = client.post("/api/bill/check", json={"rows": rows, "city": "bhopal", "category": "private_non_nabh", "ward": "general", "lang": "en"}).json()
    assert [o["why"]["kind"] for o in r["rows"]] == ["vague", "package_component"]

def test_parse_indian_money_formats():
    from app.services.ocr import parse_rows
    text = "\n".join([
        "1 Total Knee Replacement (TKR) package 1 Rs. 1,85,000 = 1,85,000/-",   # serial no, Rs., OCR '=' for ₹, /-
        "2. Room rent (semi-private) 5 ₹ 3,500.00 ₹ 17,500.00",
        "X-Ray Knee AP/Lat 14. Rs. 600 ₹ 600/-",                                  # '14.' misread for qty 1
        "Medicines and consumables 1 3200 3000",                                  # real arithmetic mismatch: keep
        "७80 1 450 450",                                                          # garbled name, numbers fine
        "Net Payable: Rs. 3,12,950/-", "Grand Total 3,12,950.00"])
    r = parse_rows(text)
    assert [x["amount"] for x in r] == [185000, 17500, 600, 3000, 450]
    assert r[0]["description"].startswith("Total Knee") and r[1]["description"] == "Room rent (semi-private)"
    assert r[2]["qty"] == 1 and r[2]["check"] is True
    assert r[3]["qty"] == 1 and r[3]["unit_price"] == 3200 and r[3]["check"] is True  # kept as billed, person asked to look
    assert r[4]["check"] is True

def test_ocr_reads_bordered_table():
    from PIL import Image, ImageDraw, ImageFont
    import io
    from app.services.ocr import extract_text, parse_rows
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26)
    lines = [("S.No", "Particulars", "Qty", "Rate", "Amount"), ("1", "Knee implant", "1", "65,000.00", "65,000.00"),
             ("2", "Nursing charges", "5", "1,200.00", "6,000.00"), ("3", "ECG", "1", "140.00", "140.00")]
    xs = [20, 110, 560, 680, 900]; im = Image.new("RGB", (1150, 60 * len(lines) + 20), "white"); d = ImageDraw.Draw(im)
    for i, row in enumerate(lines):
        y = 10 + 60 * i
        d.line([(10, y), (1140, y)], fill="black", width=3)
        for x, t in zip(xs, row):
            d.text((x, y + 15), t, font=f, fill="black")
    for x in xs + [1140]:
        d.line([(x - 10, 10), (x - 10, 10 + 60 * len(lines))], fill="black", width=3)
    d.line([(10, 10 + 60 * len(lines)), (1140, 10 + 60 * len(lines))], fill="black", width=3)
    buf = io.BytesIO(); im.save(buf, "PNG")
    rows = parse_rows(extract_text(buf.getvalue(), "image/png")[0])
    assert [x["amount"] for x in rows] == [65000, 6000, 140]

def test_ocr_keeps_misread_duplicate_line():
    from app.services.ocr import parse_rows
    r = parse_rows("080 1 Rs. 450 = 450/-\nCBC 1 Rs. 450 ₹ 450/-\n14/03/26 1 450 450\n9876543210 2 30 60")
    assert [x["description"] for x in r] == ["CBC", "CBC"]          # '080' takes its twin's name; date and phone ignored
    assert r[0]["check"] is True and "check" not in r[1]
    assert all("_garbled" not in x for x in r)

def test_ocr_twin_names_only_for_typical_misreads():
    from app.services.ocr import parse_rows
    names = lambda t: [x["description"] for x in parse_rows(t)]
    assert names("CBC 1 450 450\ncec 1 450 450") == ["CBC", "CBC"]
    assert names("cec 1 450 450\nCBC 1 450 450") == ["CBC", "CBC"]
    assert names("LFT 1 600 600\nKFT 1 600 600") == ["LFT", "KFT"]   # different tests, same price: never merged

def test_ocr_stray_digit_between_money_columns():
    from app.services.ocr import parse_rows
    r = parse_rows("Surgeon fees 1 20,000 2 20,000\nDialysis session 2 1 1500 1500")
    assert (r[0]["description"], r[0]["qty"], r[0]["unit_price"], r[0]["amount"]) == ("Surgeon fees", 1, 20000, 20000)
    assert r[1]["description"] == "Dialysis session 2" and r[1]["amount"] == 1500
    assert all(x["qty"] <= 1000 for x in r)

def test_ocr_keeps_real_arithmetic_error_with_stray_digit():
    from app.services.ocr import parse_rows
    r = parse_rows("Medicines and consumables 1 3,200 2 3,000")[0]   # bill says 1 x 3,200 = 3,000; '2' is a misread ₹
    assert (r["description"], r["qty"], r["unit_price"], r["amount"], r["check"]) == ("Medicines and consumables", 1, 3200, 3000, True)
