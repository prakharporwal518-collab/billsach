from .bill_match import format_inr
"""Transparent hospital ranking. score = sum(weight_i * subscore_i), every subscore explained."""

def rank(items: list[dict], weights: dict, specialty: str) -> list[dict]:
    """items: [{'hospital': {...}, 'trip': {...}}]. Returns items with score, subscores and reasons, best first."""
    if not items:
        return []
    w = {k: max(0.0, float(weights.get(k, 0))) for k in ("cost", "distance", "specialty", "emergency")}
    s = sum(w.values()) or 1.0
    w = {k: v / s for k, v in w.items()}
    costs = [i["trip"]["total"]["typical"] for i in items if i["trip"]["total"]["typical"] is not None]
    dists = [i["trip"]["distance_km"] for i in items]
    cmin, cmax = (min(costs), max(costs)) if costs else (0, 0)
    dmin, dmax = min(dists), max(dists)
    # Ratio to the best option (best = 1.0; twice as far or twice as costly = 0.5). Unlike min-max scaling, a few km
    # difference between hospitals in the same city stays a small difference and cannot outweigh the specialty.
    norm = lambda v, lo, hi: 1.0 if v <= 0 or v <= lo else max(lo, 0) / v
    out = []
    for i in items:
        h, t = i["hospital"], i["trip"]
        c = t["total"]["typical"]
        sub = {"cost": norm(c, cmin, cmax) if c is not None else 0.0,
               "distance": (dmin + 25) / (t["distance_km"] + 25),  # 25 km cushion: 2 vs 10 km in the same city stays close
               "specialty": 1.0 if specialty in (h.get("specialties") or "").split(";") else 0.0,
               "emergency": 1.0 if h.get("emergency_24x7") == "yes" else (0.5 if h.get("emergency_24x7") == "Not available" else 0.0)}
        score = sum(w[k] * sub[k] for k in w)
        reasons = []
        if c is not None:
            reasons.append({"en": f"Typical total trip cost ₹{format_inr(c)} (category estimate)", "hi": f"कुल अनुमानित खर्च ₹{format_inr(c)} (श्रेणी अनुमान)"})
        reasons.append({"en": f"About {t['distance_km']:.0f} km away (approximate)", "hi": f"लगभग {t['distance_km']:.0f} किमी दूर (अनुमानित)"})
        reasons.append({"en": "Lists the needed specialty" if sub["specialty"] else "Specialty not listed in directory",
                        "hi": "ज़रूरी विभाग उपलब्ध" if sub["specialty"] else "विभाग सूची में नहीं"})
        reasons.append({"en": {1.0: "24x7 emergency listed", 0.5: "Emergency: Not available", 0.0: "No 24x7 emergency listed"}[sub["emergency"]],
                        "hi": {1.0: "24x7 इमरजेंसी उपलब्ध", 0.5: "इमरजेंसी: जानकारी उपलब्ध नहीं", 0.0: "24x7 इमरजेंसी नहीं"}[sub["emergency"]]})
        out.append({**i, "score": round(score * 100, 1), "subscores": {k: round(v, 3) for k, v in sub.items()}, "weights": w, "reasons": reasons})
    out.sort(key=lambda x: -x["score"])
    return out
