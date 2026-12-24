"""Lab report reader: OCR text -> test rows -> plain-language summary against the range PRINTED ON THE REPORT.
Pure rules, no AI in any comparison. Never a diagnosis: it says only whether a value is inside the report's own range,
what the test measures in general, which department may read it, and questions to ask the doctor."""
import json, re
from functools import lru_cache
from ..config import DATA

NUM = r"[0-9][0-9,]*(?:\.[0-9]+)?"
# Lines that identify the person or the lab: dropped before anything else, never returned.
PERSONAL = re.compile(r"(?i)\b(name|patient|age|sex|gender|ref(\.|erred)?\s*by|dr\.|doctor|uhid|mrn|sample\s*(id|no)|lab\s*no|phone|mobile|address|date|time|collected|reported|registered)\b")
# Tests whose own name contains a word from the list above.
TEST_WORDS = re.compile(r"(?i)\b((bleeding|clotting|prothrombin|thrombin|thromboplastin)\s+time|sex\s+hormone)\b")
L_ = r"A-Za-z\u0900-\u0963\u0970-\u097F"
ROW = re.compile(rf"^(?P<name>[{L_}][{L_}0-9 .,()/+\-]*?[{L_}0-9)])\s*[:\-]?\s+(?P<value>{NUM})\s*(?P<flag>\b(?:H|L|High|Low)\b|\*)?\s*(?P<unit>[^\s\d][^\s]*?)?\s+"
                 rf"(?P<range>(?:{NUM})\s*[-–to]+\s*(?:{NUM})|(?:<|<=|≤|upto|up\s*to|less\s+than)\s*(?:{NUM})|(?:>|>=|≥|more\s+than)\s*(?:{NUM}))\s*(?P<unit2>\S+)?\s*$", re.I)

@lru_cache(maxsize=1)
def tests() -> dict:
    d = json.loads((DATA / "report_tests.json").read_text())
    return {"source": d["source"], "items": [{**t, "rx": re.compile(t["match"], re.I)} for t in d["tests"]]}

_SUP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")

def _tidy(line: str) -> str:
    """Put a lab line into one plain shape. Cell counts are printed as '7.2 10^3/uL' (also '10³', 'x 10*3', '103/uL' after
    a scan loses the raised 3): the 10 belongs to the unit and must never be read as the result."""
    line = re.sub(r"\b10([⁰¹²³⁴⁵⁶⁷⁸⁹]+)", lambda m: "10^" + m.group(1).translate(_SUP), line)
    line = re.sub(r"(?i)(?<=\d)\s*[x×*]?\s*\b10\s*[\^*]\s*(\d{1,2})\s*(?=/|\s)\s*", r" x10^\1", line)
    line = re.sub(r"(?i)(?<=\d)\s+[x×]?\s*10\s?(3|6|9|12)\s?(?=/\s?[a-zµμ])", r" x10^\1", line)
    line = re.sub(r"(x10\^\d+)(?=[\d<>≤≥])", r"\1 ", line)
    line = re.sub(rf"[(\[]\s*((?:[<>≤≥]=?\s*)?{NUM}(?:\s*(?:-|–|to)\s*{NUM})?)\s*[)\]]\s*$", r"\1", line)  # (12.0 - 15.0)
    return re.sub(r"(?i)\b(desirable|normal|optimal|ref(erence)?|range)\s*(range)?\s*:?\s*(?=[<>≤≥\d])", "", line)

def _f(s: str) -> float:
    return float(s.replace(",", ""))

def parse_range(r: str) -> tuple[float | None, float | None]:
    r = r.strip().lower()
    m = re.match(rf"({NUM})\s*[-–to]+\s*({NUM})$", r)
    if m:
        return _f(m.group(1)), _f(m.group(2))
    m = re.match(rf"(?:<|<=|≤|upto|up\s*to|less\s+than)\s*({NUM})$", r)
    if m:
        return None, _f(m.group(1))
    m = re.match(rf"(?:>|>=|≥|more\s+than)\s*({NUM})$", r)
    return (_f(m.group(1)), None) if m else (None, None)

def identify(name: str) -> dict | None:
    return next((t for t in tests()["items"] if t["rx"].search(name)), None)

def parse_report(text: str) -> list[dict]:
    rows = []
    for raw in text.splitlines():
        line = re.sub(r"\s+", " ", raw.replace("|", " ")).strip()
        if len(line) < 5 or PERSONAL.search(TEST_WORDS.sub(" ", line)):
            continue
        m = ROW.match(_tidy(line))
        if not m or re.search(r"\s\d+\.\d+$", m.group("name")):  # a second number before the value: we cannot tell which is the result
            continue
        lo, hi = parse_range(m.group("range"))
        if lo is None and hi is None:
            continue
        if lo is not None and hi is not None and lo > hi:
            continue
        name = m.group("name").strip(" .:-")
        unit = m.group("unit") or m.group("unit2") or ""
        rows.append({"name": name, "value": _f(m.group("value")), "unit": unit.strip(), "low": lo, "high": hi})
    return rows

def status(value: float, lo: float | None, hi: float | None) -> str:
    if lo is not None and value < lo: return "below"
    if hi is not None and value > hi: return "above"
    return "within"

def far_outside(value: float, lo: float | None, hi: float | None) -> bool:
    """Our rule (not a medical threshold): more than double the top of the range, or under half the bottom."""
    return bool((hi and value > 2 * hi) or (lo and value < 0.5 * lo))

def fmt(x: float | None) -> str:
    if x is None: return ""
    return f"{x:,.0f}" if x >= 1000 else (f"{x:g}")

def range_text(lo, hi, hi_lang=False) -> str:
    if lo is not None and hi is not None: return f"{fmt(lo)} – {fmt(hi)}"
    if hi is not None: return ("अधिकतम " if hi_lang else "up to ") + fmt(hi)
    return ("कम से कम " if hi_lang else "at least ") + fmt(lo)

def summarise(rows: list[dict], lang: str = "en") -> dict:
    H = lang == "hi"
    out, specs = [], {}
    for r in rows:
        t = identify(r["name"])
        st = status(r["value"], r.get("low"), r.get("high"))
        item = {**r, "status": st, "far": st != "within" and far_outside(r["value"], r.get("low"), r.get("high")),
                "test_id": t["id"] if t else None, "label": (t["hi"] if H else t["en"]) if t else r["name"],
                "what": (t["what_hi"] if H else t["what_en"]) if t else None, "specialty": t["specialty"] if t else None,
                "cghs_code": t["cghs_code"] if t else None, "range_text": range_text(r.get("low"), r.get("high"), H)}
        out.append(item)
        if st != "within" and item["specialty"]:
            specs[item["specialty"]] = specs.get(item["specialty"], 0) + 1
    outside = [o for o in out if o["status"] != "within"]
    word = {"above": "रेंज से ऊपर" if H else "above the range", "below": "रेंज से नीचे" if H else "below the range"}
    if not out:
        headline = "रिपोर्ट में कोई जाँच-पंक्ति नहीं पढ़ी जा सकी।" if H else "No test lines could be read from this report."
    elif not outside:
        headline = (f"सभी {len(out)} जाँचें रिपोर्ट पर छपी रेंज के अंदर हैं।" if H else f"All {len(out)} tests are inside the range printed on the report.")
    else:
        headline = (f"{len(out)} में से {len(outside)} जाँचें रिपोर्ट पर छपी रेंज से बाहर हैं।" if H else f"{len(outside)} of {len(out)} tests are outside the range printed on the report.")
    points = [(f"{o['label']}: {fmt(o['value'])} {o['unit']} — {word[o['status']]} ({o['range_text']})").replace("  ", " ") for o in outside]
    qs = []
    for o in outside[:4]:
        qs.append(f"मेरा {o['label']} {fmt(o['value'])} {o['unit']} है, रेंज {o['range_text']} है। मेरे लिए इसका क्या मतलब है?" if H
                  else f"My {o['label']} is {fmt(o['value'])} {o['unit']}; the report's range is {o['range_text']}. What does this mean for me?")
    if outside:
        qs += (["क्या यह जाँच दोबारा करानी चाहिए, और कब?", "क्या खान-पान या दिनचर्या में कोई बदलाव ज़रूरी है?", "अगली बार कब दिखाना है?"] if H else
               ["Should this test be repeated, and when?", "Is any change in food or daily routine needed?", "When should I come back for a follow-up?"])
    spec = max(specs, key=specs.get) if specs else None
    return {"rows": out, "headline": headline, "points": points, "questions": qs, "specialty": spec,
            "any_far": any(o["far"] for o in out), "counts": {"total": len(out), "outside": len(outside)},
            "source": tests()["source"],
            "disclaimer": ("यह निदान नहीं है। लैब के हिसाब से रेंज बदलती है, इसलिए हमने वही रेंज ली जो आपकी रिपोर्ट पर छपी है। रिपोर्ट उस डॉक्टर को दिखाएँ जिन्होंने जाँच लिखी थी।" if H else
                           "This is not a diagnosis. Ranges differ between labs, so we use the range printed on your report. Show the report to the doctor who ordered the test.")}
