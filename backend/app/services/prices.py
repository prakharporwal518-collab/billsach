"""Price lookup for single services: consultations, tests, scans and procedures, straight from the CGHS list.
Pure functions. No AI in any number. Government rate = CGHS listed rate; private range = CGHS x our assumed multipliers."""
import re
from .bill_match import _scored
from .cost_engine import CGHS_DATE, EST, base_rate, benchmark_source, confidence_from_score

# Common Hindi words people type for tests, mapped to the English words used in the CGHS list.
HI_TERMS = [
    (r"एम\s?आर\s?आई|एमआरआई", "mri"), (r"सी\s?टी\s?स्कैन|सीटी", "ct scan"), (r"एक्स\s?-?\s?रे", "x ray"),
    (r"अल्ट्रासाउंड|सोनोग्राफी", "ultrasound"), (r"ई\s?सी\s?जी|ईसीजी", "ecg"), (r"इको", "echo"),
    (r"(डॉक्टर|डाक्टर)\s*(की)?\s*(फ़ीस|फीस)|परामर्श|ओपीडी", "consultation opd"),
    (r"थायराइड|थायरॉइड", "thyroid tsh"), (r"शुगर|ग्लूकोज़|ग्लूकोज", "glucose"), (r"खून\s*की\s*जाँच|सीबीसी", "complete haemogram cbc"),
    (r"हीमोग्लोबिन", "haemoglobin"), (r"कोलेस्ट्रॉल|लिपिड", "lipid profile"), (r"किडनी", "kidney function test"),
    (r"लिवर|लीवर", "liver function test"), (r"विटामिन\s*डी", "vitamin d"), (r"पेशाब|मूत्र", "urine routine"),
    (r"घुटन[ेा]", "knee"), (r"सिर|दिमाग", "head brain"), (r"पेट", "abdomen"), (r"छाती", "chest"), (r"कमर|रीढ़", "spine"),
]

KIND = {"consultation": "consultation"}
def kind_of(row: dict) -> str:
    sp = row.get("specialty") or ""
    if sp == "consultation": return "consultation"
    if sp == "laboratory" or sp.endswith("_investigation") or sp == "biopsies": return "test"
    if sp == "radiology": return "scan"
    return "procedure"

def to_english(q: str) -> tuple[str, bool]:
    out, changed = q, False
    for pat, en in HI_TERMS:
        out, n = re.subn(pat, f" {en} ", out)
        changed = changed or n > 0
    out = re.sub(r"[\u0900-\u097F]+", " ", out) if changed else out  # leftover Hindi words ('की', 'जाँच') add nothing
    return re.sub(r"\s+", " ", out).strip(), changed

def _rnd(x: float) -> int:
    """Small amounts to the nearest ₹10, larger ones to the nearest ₹100: we never imply rupee-level precision."""
    step = 10 if x < 2000 else 100
    return int(round(x / step) * step)

def price_card(row: dict, score: float, category: str, A: dict) -> dict:
    m = A["category_multipliers"][category]
    bench = base_rate(row, m["base"])
    src = benchmark_source(row)
    gov = {"non_nabh": row.get("non_nabh_rate"), "nabh": row.get("nabh_rate"), "confidence": confidence_from_score(score), **src}
    est = None
    if bench is not None:
        est = {"low": _rnd(bench * m["low"]), "typical": _rnd(bench * m["typical"]), "high": _rnd(bench * m["high"]),
               "label": EST, "confidence": "low", "category_en": m["label_en"], "category_hi": m["label_hi"],
               "basis": f"CGHS {m['base'].replace('_', '-').upper()} rate x {m['low']}/{m['typical']}/{m['high']} (our assumption)",
               "source": f"Our assumption (assumptions.json v{A.get('version', '?')}) on {src['source']}", "date": A.get("version", "")}
    return {"code": row["code"], "name": row["name"], "kind": kind_of(row), "specialty": row.get("specialty"), "score": int(round(score)),
            "government": gov, "estimate": est,
            "ward_note": "Single tests and visits: BillSach does not apply a ward adjustment to these rates."}

def search(q: str, tier: str, category: str, rates: list[dict], A: dict, k: int = 5) -> dict:
    q = (q or "").strip()[:120]
    en, translated = to_english(q)
    cand = [r for r in rates if r["tier"] == tier]
    if not en or not cand:
        return {"query": q, "read_as": None, "results": [], "closest": [], "message": "Type the name of a test, scan, consultation or procedure."}
    min_score = A.get("match_min_score", {}).get("value", 62)
    scored = _scored(en, cand)
    good = [(s, r) for s, r, _ in scored if s >= min_score][:k]
    res = {"query": q, "read_as": en if translated else None, "tier": tier, "min_score": round(min_score), "date": CGHS_DATE,
           "results": [price_card(r, s, category, A) for s, r in good], "closest": []}
    if not good:
        res["message"] = "Not available: no close match in the CGHS list. Try another name, for example 'MRI brain' or 'CBC'."
        res["closest"] = [{"code": r["code"], "name": r["name"], "score": int(round(s))} for s, r, _ in scored[:3] if s > 0]
    return res
