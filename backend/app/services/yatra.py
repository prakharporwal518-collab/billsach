from .bill_match import format_inr
"""Ilaaj Yatra: total treatment cost = medical + travel + stay + food + lost wages. Pure functions."""
import math

def haversine_km(lat1, lon1, lat2, lon2) -> float:
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))

def road_km(lat1, lon1, lat2, lon2, factor: float = 1.3) -> float:
    return haversine_km(lat1, lon1, lat2, lon2) * factor

def default_inputs(A: dict) -> dict:
    return {"mode": "bus", "attendants": A["attendants"]["value"], "trips": A["travel"]["trips"],
            "stay_type": "dharamshala", "extra_days": A["extra_days_outside_hospital"]["value"],
            "food_per_day": A["food_per_person_per_day"]["value"], "wage_per_day": A["lost_wage_per_day"]["value"],
            "earners": 1}

def trip_cost(medical: dict, los_days: int, distance_km: float, inp: dict, A: dict) -> dict:
    """medical = {'low','typical','high'}. inp = default_inputs() possibly edited by user."""
    t = A["travel"]
    people = 1 + int(inp["attendants"])
    local = distance_km < 15
    if inp["mode"] == "taxi":
        travel = distance_km * t["taxi_per_km"] * inp["trips"]
    else:
        per_km = t["train_per_km"] if inp["mode"] == "train" else t["bus_per_km"]
        travel = distance_km * per_km * inp["trips"] * people
    nights = 0 if local else int(inp["extra_days"])
    per_night = A["stay"]["budget_hotel_per_night" if inp["stay_type"] == "hotel" else "dharamshala_per_night"]
    stay = nights * per_night * max(1, int(inp["attendants"]))  # attendants stay outside; patient is admitted
    days = int(los_days) + (0 if local else int(inp["extra_days"]))
    food = days * inp["food_per_day"] * int(inp["attendants"]) + (0 if local else int(inp["extra_days"])) * inp["food_per_day"]
    wages = days * inp["wage_per_day"] * int(inp["earners"])
    nonmed = {"travel": round(travel), "stay": round(stay), "food": round(food), "lost_wages": round(wages)}
    other = sum(nonmed.values())
    total = {k: (medical[k] + other) if medical.get(k) is not None else None for k in ("low", "typical", "high")}
    share = (other / total["typical"] * 100) if total["typical"] else 0
    parts = {"medical": medical.get("typical") or 0, **nonmed}
    big = max(parts, key=parts.get)
    names = {"medical": ("Medical cost", "इलाज का खर्च"), "travel": ("Travel", "यात्रा"), "stay": ("Stay", "ठहरना"),
             "food": ("Food", "खाना"), "lost_wages": ("Lost wages", "मज़दूरी का नुकसान")}
    return {"distance_km": round(distance_km, 1), "distance_label": "approximate (straight line x 1.3)",
            "medical": medical, **nonmed, "non_medical_total": other, "total": total, "days_away": days,
            "assumptions_used": {**inp, "per_night": per_night},
            "biggest": big,
            "explain_en": f"{names[big][0]} is the biggest part; travel, stay, food and lost wages add ₹{format_inr(other)} ({share:.0f}% of the typical total) over {days} days.",
            "explain_hi": f"सबसे बड़ा हिस्सा: {names[big][1]}; यात्रा, ठहरना, खाना और मज़दूरी का नुकसान {days} दिनों में ₹{format_inr(other)} ({share:.0f}%) जोड़ते हैं।",
            "label": "Indicative estimate", "confidence": "low", "source": "Our assumptions (assumptions.json) — editable"}
