"""Bill line matching (TF-IDF + RapidFuzz) and flag rules. Pure functions apart from a cached vectorizer."""
import re
from functools import lru_cache
from rapidfuzz import fuzz
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

ABBR = {r"\bcbc\b": "complete blood count", r"\btkr\b": "total knee replacement", r"\bthr\b": "total hip replacement", r"\blft\b": "liver function test",
        r"\bkft\b": "kidney function test", r"\brft\b": "kidney function test", r"\busg\b": "ultrasound", r"\blscs\b": "caesarean section",
        r"\bfbs\b": "blood sugar fasting", r"\bopd\b": "consultation opd",
        r"\becho\b": "2d echocardiography", r"\bptca\b": "ptca angioplasty", r"\bturp\b": "transurethral resection of prostate turp",
        r"\bpcnl\b": "percutaneous nephrolithotomy pcnl", r"\bct\b": "ct scan", r"\bmri\b": "mri",
        r"\bhaemogram\b|\bhemogram\b": "complete haemogram cbc", r"\bchest x ray\b": "x ray chest", r"\bx ray (knee|hip|ankle|shoulder|wrist|hand|leg|foot)\b": r"x ray extremities \1 joints",
        r"\bphysiotherapy( session)?\b": "physiotherapy therapeutic exercises per session", r"\bblood sugar\b": "blood glucose", r"\bsugar\b": "glucose",
        r"\burine routine\b": "urine routine ph specific gravity sugar protein microscopy", r"\blap\.? chole\b": "laparoscopic cholecystectomy", r"\blap\b": "laparoscopic",
        r"\bncct\b": "ct scan without contrast", r"\bbrain\b": "head brain", r"\bthyroid profile\b|\btft\b": "t3 t4 tsh thyroid function test",
        r"\bdoctor\b": "", r"\bvisit\b": "consultation", r"\bultrasound\b": "usg", r"\b(usg|ultrasound) abdomen\b": "usg whole abdomen", r"\bcomplete blood count\b": "cbc complete haemogram", r"\bhaemodialysis\b|\bdialysis\b": "haemodialysis dialyser consumables"}
SPEC_HINT = [(re.compile(r"physio"), "physiotherapy"), (re.compile(r"x ray|usg|ultrasound|mri|ct scan|echo|doppler"), "radiology"),
             (re.compile(r"blood|serum|urine|test\b|profile"), "laboratory")]
GENERIC = {"of", "and", "or", "with", "without", "the", "for", "per", "including", "excluding", "cost", "test", "-", "/"}
VAGUE = re.compile(r"(?i)^(misc\.?|miscellaneous( charges)?|other charges?|others?|service charges?|sundry|sundries|extra charges?|general charges?|charges|"
                   r"हॉस्पिटल चार्ज|विविध.*|अन्य( शुल्क| चार्ज)?|सर्विस चार्ज)$")
IN_PACKAGE = re.compile(r"(?i)(room|bed|ward|nursing|ot charge|operation theatre|surgeon|anaesthe|anesthe|diet|food|consumable|medicine|dressing|"
                        r"monitoring|कमरा|नर्सिंग|दवा)")
NON_PACKAGE_SPECIALTIES = {"laboratory", "radiology", "physiotherapy", "consultation"}

MODIFIERS = {"quantitative", "viral", "load", "pcr", "receptor", "revision", "stage", "sustained", "both", "bilateral", "lateral",
             "pet", "burns", "subsequent", "extended", "paediatric", "high", "risk", "congenital", "secondary", "advanced", "super", "positive"}

def normalize(s: str, expand: bool = True) -> str:
    """expand=True only for the patient's bill text; CGHS names are kept as written (avoids 'LSCS' inside other names matching)."""
    s = s.lower().replace("x-ray", "x ray").replace("x-rays", "x ray")
    if expand:  # append expansions, keep the original words too
        extra = [re.sub(k, v, m.group(0)) for k, v in ABBR.items() for m in re.finditer(k, s)]
        s = s + " " + " ".join(e for e in extra if e)
    s = re.sub(r"[^\w\u0900-\u097F]+", " ", s)
    s = re.sub(r"\b(charges?|fees?|package|kit|cost|amount|rs|inr|bill|per day|semi-private|private|general)\b", " ", s)
    return re.sub(r"\s+", " ", s).strip()

@lru_cache(maxsize=8)
def _index(key: tuple):
    names = [normalize(n, expand=False) for n in key]
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4)).fit(names)
    return vec, vec.transform(names)

def read_as(desc: str) -> list[dict]:
    """Abbreviations we expanded in the bill text, shown to the user ("CBC" read as "complete blood count")."""
    low = desc.lower().replace("x-ray", "x ray")
    out = []
    for k, v in ABBR.items():
        for m in re.finditer(k, low):
            exp = re.sub(k, v, m.group(0)).strip()
            if exp and exp != m.group(0) and {"from": m.group(0), "to": exp} not in out:
                out.append({"from": m.group(0), "to": exp})
    return out[:4]

def _scored(desc: str, cand: list[dict]) -> list[tuple[float, dict, dict]]:
    """TF-IDF shortlist, then RapidFuzz rerank. Returns (score, row, parts) best first; parts explains the score."""
    vec, M = _index(tuple(c["name"] for c in cand))
    q = " ".join(dict.fromkeys(normalize(desc).split()))  # de-duplicate tokens after abbreviation expansion
    qt = set(q.split())
    sims = linear_kernel(vec.transform([q]), M)[0]
    out = []
    for i in sims.argsort()[::-1][:15]:  # penalise extra words so the base test beats its variants
        name = normalize(cand[i]["name"], expand=False)
        core = normalize(re.sub(r"\([^)]*\)", " ", cand[i]["name"]), expand=False)  # ignore explanatory lists in brackets
        f = max(fuzz.token_set_ratio(q, name), fuzz.partial_ratio(q, name) * 0.9)
        extra = [t for t in set(core.split()) - qt if t not in GENERIC and len(t) > 1]
        mods = [t for t in set(name.split()) - qt if t in MODIFIERS]
        bonus = 8 if any(rx.search(q) and cand[i].get("specialty") == sp for rx, sp in SPEC_HINT) else 0
        contrast = -6 if "contrast" not in qt and re.search(r"\bwith contrast", name) else 0  # plain scan unless contrast is mentioned
        parts = {"text_similarity": 0.45 * sims[i] * 100, "spelling_similarity": 0.55 * f, "extra_words": -1.5 * min(len(extra), 8),
                 "variant_words": -12 * len(mods) + contrast, "type_bonus": bonus}
        s = sum(parts.values())
        info = {"parts": {k: int(round(float(v))) for k, v in parts.items()}, "shared_words": sorted(qt & set(name.split()) - GENERIC)[:8],
                "extra_words_list": sorted(extra)[:6], "variant_words_list": sorted(mods) + (["with contrast"] if contrast else [])}
        out.append((s, cand[i], info))
    return sorted(out, key=lambda t: -t[0])  # stable: ties keep shortlist order

def candidates(desc: str, rates: list[dict], tier: str, k: int = 5) -> list[dict]:
    """Top-k CGHS rows for a bill line, for a person to pick the right code when building a test set."""
    cand = [r for r in rates if r["tier"] == tier]
    if not cand or not desc.strip():
        return []
    return [{"score": round(s), **r} for s, r, _ in _scored(desc, cand)[:k]]

def match(desc: str, rates: list[dict], tier: str, min_score: float) -> dict:
    """Best CGHS row, or none if below min_score. 'why' explains the decision in plain parts (no AI)."""
    cand = [r for r in rates if r["tier"] == tier]
    if not cand or not desc.strip():
        return {"row": None, "score": 0, "why": {"kind": "empty"}}
    scored = _scored(desc, cand)
    best_s, best, info = scored[0] if scored and scored[0][0] > 0 else (0.0, None, {})
    alts = [{"code": r["code"], "name": r["name"], "score": int(round(float(sc)))} for sc, r, _ in scored[1:4] if r is not best][:2]
    why = {"kind": "matched" if best is not None and best_s >= min_score else "below_threshold", "score": int(round(float(best_s))), "min_score": round(min_score),
           "read_as": read_as(desc), **info, "alternatives": alts,
           "close_call": bool(alts) and bool(float(best_s) - alts[0]["score"] <= 3)}  # runner-up almost as good: tell the user to check
    if best is not None and best_s < min_score:
        why["closest"] = {"code": best["code"], "name": best["name"]}
    if best_s < min_score:
        return {"row": None, "score": round(best_s), "why": why}
    return {"row": best, "score": round(best_s), "why": why}

def is_package_component(desc: str) -> bool:
    return bool(IN_PACKAGE.search(desc)) and not re.search(r"(?i)\b(icu|ccu|hdu|picu|nicu|micu)\b", desc)

def color(ratio: float | None, green_max: float, yellow_max: float) -> str:
    if ratio is None:
        return "grey"
    return "green" if ratio <= green_max else ("yellow" if ratio <= yellow_max else "red")

_FASTING = re.compile(r"(?i)\b(fasting|fbs)\b")
_AFTER_MEAL = re.compile(r"(?i)\b(pp|ppbs|post\s*(prandial|meal)|after (food|meal)|random|rbs)\b")

def _told_apart(a: str, b: str) -> bool:
    """Same service and price, but the bill itself says they are different: 'day 1' and 'day 2', visits on two dates,
    or sugar tested before and after food. These are not duplicates."""
    na, nb = (re.findall(r"(?<![A-Za-z0-9])\d[\d/.\-]*", x) for x in (a, b))
    if na and nb and na != nb:
        return True
    return bool((_FASTING.search(a) and _AFTER_MEAL.search(b)) or (_FASTING.search(b) and _AFTER_MEAL.search(a)))

def check_bill(rows: list[dict], tier: str, category: str, ward: str, rates: list[dict], A: dict, stated_total: float | None) -> dict:
    th, min_score = A["bill_thresholds"], A["match_min_score"]["value"]
    base = "nabh" if category == "private_nabh" else "non_nabh"
    wm = A["ward_multipliers"].get(ward, 1.0)
    out, seen = [], []
    for idx, r in enumerate(rows):
        desc = (r.get("description") or "").strip()
        qty = float(r.get("qty") or 1); unit = float(r.get("unit_price") or 0); amount = float(r.get("amount") or 0)
        flags = []
        if VAGUE.match(desc):
            flags.append("vague")
        if abs(qty * unit - amount) > max(1.0, 0.005 * amount):
            flags.append("arithmetic")
        for d2, a2, raw2 in seen:
            if abs(a2 - amount) < 1 and fuzz.token_set_ratio(normalize(desc), d2) >= 92 and not _told_apart(desc, raw2):
                flags.append("duplicate"); break
        seen.append((normalize(desc), amount, desc))
        # CGHS has no standalone rate for room, nursing, OT, surgeon, anaesthesia, diet, medicines (they sit inside package rates;
        # ICU is the exception). Fuzzy-matching them would find unrelated rows, so we do not try.
        package_component = is_package_component(desc)
        if "vague" in flags:
            m = {"row": None, "score": 0, "why": {"kind": "vague"}}
        elif package_component:
            m = {"row": None, "score": 0, "why": {"kind": "package_component"}}
        else:
            m = match(desc, rates, tier, min_score)
        row = m["row"]; bench = ratio = None; src = None
        if row is not None:
            b = row.get("nabh_rate") if base == "nabh" else row.get("non_nabh_rate")
            b = b if b is not None else (row.get("non_nabh_rate") or row.get("nabh_rate"))
            is_proc = row.get("specialty") not in NON_PACKAGE_SPECIALTIES and not str(row.get("specialty", "")).endswith("investigation") and (b or 0) >= 5000
            bench = round(b * (wm if is_proc else 1.0), 2)
            ratio = round(unit / bench, 2) if bench else None
            src = {"source": ("PLACEHOLDER (fictional) — " if row.get("is_placeholder") else "") + f"CGHS {tier}-city, code {row['code']}" + (f", page {row['page']}" if row.get("page") else ""),
                   "date": "n/a (placeholder)" if row.get("is_placeholder") else "CGHS rates notified Oct 2025",
                   "confidence": "high" if m["score"] >= 85 else ("medium" if m["score"] >= 72 else "low"), "cghs_name": row["name"],
                   "is_package": is_proc}
        out.append({"index": idx, "description": desc, "qty": qty, "unit_price": unit, "amount": amount, "match_score": m["score"],
                    "benchmark": bench, "ratio": ratio, "color": color(ratio, th["green_max"], th["yellow_max"]), "flags": flags,
                    "match": src, "no_benchmark": row is None, "package_component": package_component, "why": m["why"]})
    has_package = any(o["match"] and o["match"]["is_package"] for o in out)
    if has_package:
        for o in out:
            if not (o["match"] and o["match"]["is_package"]) and IN_PACKAGE.search(o["description"]):
                o["flags"].append("possibly_in_package")
    computed = round(sum(o["amount"] for o in out), 2)
    total_mismatch = stated_total is not None and abs(computed - float(stated_total)) > 1
    above = [o for o in out if o["color"] in ("yellow", "red")]
    return {"rows": out, "computed_total": computed, "stated_total": stated_total, "total_mismatch": total_mismatch,
            "summary": {"lines": len(out), "green": sum(o["color"] == "green" for o in out), "yellow": sum(o["color"] == "yellow" for o in out),
                        "red": sum(o["color"] == "red" for o in out), "no_benchmark": sum(o["no_benchmark"] for o in out),
                        "flagged": sum(bool(o["flags"]) or o["color"] in ("yellow", "red") for o in out),
                        "amount_above_benchmark": round(sum((o["unit_price"] - o["benchmark"]) * o["qty"] for o in above), 0)},
            "thresholds": th, "basis": "nabh" if base == "nabh" else "non_nabh", "has_package": has_package}

def questions(result: dict, lang: str) -> list[str]:
    hi = lang == "hi"
    qs = []
    inr = lambda x: "₹" + format_inr(x)
    for o in result["rows"]:
        d = o["description"]
        if o["color"] in ("yellow", "red") and "duplicate" not in o["flags"]:
            qs.append(f"कृपया बताएँ कि “{d}” ({inr(o['unit_price'])}) सरकारी CGHS मानक दर ({inr(o['benchmark'])}) से {o['ratio']} गुना क्यों है? इसमें क्या-क्या शामिल है?" if hi else
                      f"Could you please explain what is included in “{d}” ({inr(o['unit_price'])})? It is {o['ratio']}x the government CGHS benchmark ({inr(o['benchmark'])}).")
        if "duplicate" in o["flags"]:
            qs.append(f"“{d}” बिल में दो बार है। क्या यह जाँच/सेवा दो बार हुई थी?" if hi else f"“{d}” appears twice. Was this test or service done twice?")
        if "vague" in o["flags"]:
            qs.append(f"कृपया “{d}” ({inr(o['amount'])}) का पूरा ब्योरा दें।" if hi else f"Please share an itemised breakdown of “{d}” ({inr(o['amount'])}).")
        if "arithmetic" in o["flags"]:
            qs.append(f"“{d}”: मात्रा × दर ({o['qty']:g} × {inr(o['unit_price'])}) राशि {inr(o['amount'])} से मेल नहीं खाती। कृपया जाँच लें।" if hi else
                      f"“{d}”: quantity × rate ({o['qty']:g} × {inr(o['unit_price'])}) does not equal the amount {inr(o['amount'])}. Could you please check?")
        if "possibly_in_package" in o["flags"]:
            qs.append(f"क्या “{d}” पैकेज में पहले से शामिल है? अगर नहीं, तो कृपया बताएँ क्यों।" if hi else f"Is “{d}” already included in the package? If not, could you please explain why?")
    if result["total_mismatch"]:
        qs.append(f"बिल का कुल {inr(result['stated_total'])} है, पर पंक्तियों का जोड़ {inr(result['computed_total'])} है। कृपया जाँच लें।" if hi else
                  f"The bill total is {inr(result['stated_total'])} but the lines add up to {inr(result['computed_total'])}. Could you please check?")
    if qs:
        qs.insert(0, "नमस्ते, बिल समझने के लिए मेरे कुछ सवाल हैं:" if hi else "Namaste, I have a few questions to understand my bill:")
        qs.append("कृपया एक विस्तृत (itemised) बिल दें। धन्यवाद।" if hi else "Please share a detailed itemised bill. Thank you.")
    return qs

def format_inr(x) -> str:
    n = int(round(float(x))); s = str(abs(n))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        head = ",".join([head[max(0, i - 2):i] for i in range(len(head), 0, -2)][::-1])
        s = head + "," + tail
    return ("-" if n < 0 else "") + s
