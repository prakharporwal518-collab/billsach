"""Pure cost functions. No AI, no I/O. Every line carries source, date and confidence."""
from rapidfuzz import fuzz, process

CGHS_DATE = "CGHS rates notified Oct 2025"
EST = "Indicative estimate"

def round_inr(x: float) -> int:
    """Round to nearest ₹100 for estimates (we never imply rupee-level precision)."""
    return int(round(x / 100.0) * 100)

def match_rate(query: str, rates: list[dict], tier: str, min_score: float = 62) -> tuple[dict | None, float]:
    cand = [r for r in rates if r["tier"] == tier]
    if not cand:
        return None, 0.0
    best = process.extractOne(query, [c["name"] for c in cand], scorer=fuzz.token_set_ratio)
    if not best or best[1] < min_score:
        return None, float(best[1]) if best else 0.0
    return cand[best[2]], float(best[1])

def find_row(item: dict, rates: list[dict], tier: str, min_score: float) -> tuple[dict | None, float]:
    """Pinned CGHS code first (verified row); fuzzy query only as fallback. Explicit cghs_code=None means 'no benchmark exists'."""
    if "cghs_code" in item and item["cghs_code"] is None:
        return None, 0.0
    code = item.get("cghs_code")
    if code:
        row = next((r for r in rates if r["tier"] == tier and r["code"] == code), None)
        if row:
            return row, 100.0
    return match_rate(item["cghs_query"], rates, tier, min_score)

def benchmark_source(row: dict) -> dict:
    ph = row.get("is_placeholder", False)
    return {"source": ("PLACEHOLDER (fictional) — " if ph else "") + f"CGHS {row['tier']}-city list, code {row['code']}" + (f", page {row['page']}" if row.get("page") else ""),
            "date": "n/a (placeholder)" if ph else CGHS_DATE}

def confidence_from_score(score: float) -> str:
    return "high" if score >= 90 else ("medium" if score >= 75 else "low")

def base_rate(row: dict, base: str) -> float | None:
    v = row.get("nabh_rate") if base == "nabh" else row.get("non_nabh_rate")
    if v is None:  # fall back to the other column only if missing, and say so via basis
        v = row.get("non_nabh_rate") if base == "nabh" else row.get("nabh_rate")
    return v

def estimate(treatment: dict, tier: str, category: str, ward: str, rates: list[dict], A: dict) -> dict:
    """Itemised low/typical/high for one treatment, one city tier, one hospital category, one ward."""
    mult = A["category_multipliers"][category]
    wm = A["ward_multipliers"].get(ward, 1.0) if treatment.get("ward_applies", True) else 1.0
    ward_src = ("CGHS ward rule" + ("" if A["ward_multipliers"].get("verified") else " (to verify against PDF)")) if treatment.get("ward_applies", True) \
        else "Day-care procedure: CGHS rate uniform irrespective of ward"
    min_score = A.get("match_min_score", {}).get("value", 62)
    lines, extras = [], []
    row, score = find_row(treatment, rates, tier, min_score)
    if row is None:
        return {"treatment_id": treatment["id"], "available": False, "label": EST, "lines": [], "extras": [],
                "total": None, "message": "Not available: no CGHS benchmark found for this treatment"}
    bench = base_rate(row, mult["base"])
    bench_ward = bench * wm
    src = benchmark_source(row)
    lines.append({"key": "benchmark", "label_en": f"Government benchmark (CGHS, {mult['base'].replace('_', '-').upper()}, {ward.replace('_', '-')} ward)",
                  "label_hi": "सरकारी मानक दर (CGHS)", "low": round_inr(bench_ward), "typical": round_inr(bench_ward), "high": round_inr(bench_ward),
                  "cghs_name": row["name"], "match_score": round(score), "confidence": confidence_from_score(score),
                  "basis": f"{ward_src}: x{wm}", **src})
    lines.append({"key": "package", "label_en": f"{treatment['name_en']} — {mult['label_en']}", "label_hi": f"{treatment['name_hi']} — {mult['label_hi']}",
                  "low": round_inr(bench_ward * mult["low"]), "typical": round_inr(bench_ward * mult["typical"]), "high": round_inr(bench_ward * mult["high"]),
                  "confidence": "low", "basis": f"CGHS benchmark x {mult['low']}/{mult['typical']}/{mult['high']} (our assumption)",
                  "source": f"Our assumption (assumptions.json v{A.get('version', '?')}) on {src['source']}", "date": A.get("version", "")})
    for ex in treatment.get("extras", []):
        er, es = find_row(ex, rates, tier, min_score)
        qty = ex.get("qty", 1)
        item = {"label_en": ex["en"] + (f" x{qty}" if qty > 1 else ""), "label_hi": ex["hi"] + (f" x{qty}" if qty > 1 else ""), "qty": qty}
        if er is None:
            item.update({"low": None, "typical": None, "high": None, "confidence": "low", "source": "Not available", "date": "",
                         "basis": "No CGHS benchmark found; ask the hospital"})
        else:
            b = base_rate(er, mult["base"]) * qty
            item.update({"low": round_inr(b * mult["low"]), "typical": round_inr(b * mult["typical"]), "high": round_inr(b * mult["high"]),
                         "confidence": "low", "basis": "CGHS benchmark x category multiplier (our assumption)", **benchmark_source(er)})
        extras.append(item)
    pkg = lines[1]
    return {"treatment_id": treatment["id"], "available": True, "label": EST, "tier": tier, "category": category, "ward": ward,
            "lines": lines, "extras": extras,
            "total": {"low": pkg["low"], "typical": pkg["typical"], "high": pkg["high"], "confidence": "low",
                      "note_en": "Package total only. Possible extras are listed separately and NOT added, to avoid double-counting.",
                      "note_hi": "केवल पैकेज का कुल। संभावित अतिरिक्त खर्च अलग दिखाए गए हैं, जोड़े नहीं गए।"},
            "extras_total": {k: sum(e[k] for e in extras if e[k] is not None) for k in ("low", "typical", "high")},
            "disclaimer_en": "Indicative estimate for a hospital category, not a price quoted by any hospital. Private hospitals may legally charge more than the government benchmark.",
            "disclaimer_hi": "यह अस्पताल की श्रेणी के लिए अनुमान है, किसी अस्पताल का बताया गया दाम नहीं। निजी अस्पताल कानूनी रूप से सरकारी मानक से अधिक ले सकते हैं।"}
