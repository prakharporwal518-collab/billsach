"""Keyword baseline (also used as a transparent fallback). Simple substring counting."""
KEYWORDS = {
 "orthopaedics": ["knee", "joint", "back pain", "hip", "fracture", "bone", "shoulder", "ankle", "घुटन", "जोड़", "कमर", "हड्डी", "कूल्ह", "ghutn", "jodon", "kamar", "haddi", "kandh"],
 "cardiology": ["heart", "palpitation", "blood pressure", " bp", "cholesterol", "दिल", "धड़कन", "बीपी", "dil ", "dhadkan"],
 "ophthalmology": ["eye", "vision", "cataract", "आँख", "आंख", "मोतियाबिंद", "नज़र", "aankh", "motiyabind", "nazar"],
 "ent": ["ear", "throat", "nose", "tonsil", "sinus", "कान", "गल", "नाक", "kaan", "gale", "naak"],
 "obgyn": ["pregnan", "period", "delivery", "uterus", "गर्भ", "माहवारी", "डिलीवरी", "बच्चेदानी", "periods", "bachhedani"],
 "paediatrics": ["child", "baby", "newborn", "बच्चे", "शिशु", "नवजात", "bachhe", "navjat"],
 "general_surgery": ["hernia", "gallbladder", "appendix", "lump", "piles", "हर्निया", "पथरी", "अपेंडिक्स", "गांठ", "बवासीर", "pitte", "bawasir"],
 "urology": ["urin", "kidney stone", "prostate", "पेशाब", "प्रोस्टेट", "peshab", "prostate"],
 "nephrology": ["dialysis", "creatinine", "kidney fail", "डायलिसिस", "किडनी", "क्रिएटिनिन", "kidney"],
 "neurology": ["headache", "migraine", "numb", "fits", "dizz", "सिरदर्द", "चक्कर", "मिर्गी", "सुन्न", "sir dard", "chakkar", "mirgi"],
 "dermatology": ["skin", "rash", "itch", "acne", "hair", "त्वचा", "खुजली", "दाने", "बाल", "khujli", "daane", "baal"],
 "psychiatry": ["sad", "anxiety", "sleep", "stress", "panic", "उदास", "घबराहट", "नींद", "तनाव", "udaas", "ghabrahat", "neend", "tension"],
 "general_medicine": ["fever", "cough", "weakness", "diabetes", "बुखार", "खाँसी", "कमज़ोरी", "शुगर", "bukhar", "khansi", "kamzori", "sugar"],
}
def keyword_predict(text: str) -> str:
    t = " " + text.lower() + " "
    scores = {k: sum(1 for w in v if w in t) for k, v in KEYWORDS.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "general_medicine"

def keyword_scores(text: str) -> dict:
    t = " " + text.lower() + " "
    return {k: sum(1 for w in v if w in t) for k, v in KEYWORDS.items()}

def hybrid_proba(model, text: str, w_model: float = 0.5) -> dict:
    """Blend model probabilities with normalised keyword hits. Returns {specialty: score} summing to 1."""
    p = {str(k): float(v) for k, v in zip(model.classes_, model.predict_proba([text])[0])}
    ks = keyword_scores(text); tot = sum(ks.values())
    if tot == 0:
        return p
    return {k: w_model * p.get(k, 0) + (1 - w_model) * ks.get(k, 0) / tot for k in p}
