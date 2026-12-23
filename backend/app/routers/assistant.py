from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from ..security import rate_limit
from ..services import emergency, classifier, llm
from ..services.data_loader import treatments

router = APIRouter(prefix="/api/assistant", tags=["assistant"], dependencies=[Depends(rate_limit)])
SPEC = {
 "general_medicine": ("General Medicine", "सामान्य चिकित्सा (मेडिसिन)"), "orthopaedics": ("Orthopaedics (bones and joints)", "हड्डी रोग (ऑर्थोपेडिक्स)"),
 "cardiology": ("Cardiology (heart)", "हृदय रोग (कार्डियोलॉजी)"), "ophthalmology": ("Ophthalmology (eyes)", "नेत्र रोग"), "ent": ("ENT (ear, nose, throat)", "नाक-कान-गला (ENT)"),
 "obgyn": ("Obstetrics and Gynaecology", "स्त्री एवं प्रसूति रोग"), "paediatrics": ("Paediatrics (children)", "शिशु रोग"), "general_surgery": ("General Surgery", "सामान्य सर्जरी"),
 "urology": ("Urology", "मूत्र रोग (यूरोलॉजी)"), "nephrology": ("Nephrology (kidney)", "किडनी रोग (नेफ्रोलॉजी)"), "neurology": ("Neurology (brain and nerves)", "तंत्रिका रोग (न्यूरोलॉजी)"),
 "dermatology": ("Dermatology (skin)", "त्वचा रोग"), "psychiatry": ("Psychiatry (mental health)", "मानसिक स्वास्थ्य"),
}
FOLLOWUP = {"en": "Which part of the body is the main problem?", "hi": "मुख्य परेशानी शरीर के किस हिस्से में है?"}
OPTIONS = [("orthopaedics", "Bones, joints, back", "हड्डी, जोड़, कमर"), ("cardiology", "Heart, BP", "दिल, बीपी"), ("ophthalmology", "Eyes", "आँखें"),
           ("ent", "Ear, nose, throat", "कान, नाक, गला"), ("general_medicine", "Stomach, fever, general", "पेट, बुखार, सामान्य"),
           ("obgyn", "Pregnancy, periods", "गर्भावस्था, माहवारी"), ("paediatrics", "A child", "बच्चा"), ("urology", "Urine, kidney stone", "पेशाब, पथरी"),
           ("neurology", "Head, nerves", "सिर, नसें"), ("dermatology", "Skin, hair", "त्वचा, बाल"), ("psychiatry", "Mood, sleep, stress", "मन, नींद, तनाव")]

class AskIn(BaseModel):
    text: str = Field("", max_length=1000)
    lang: Literal["en", "hi"] = "hi"
    chosen_specialty: str | None = None

def _result(spec: str, lang: str, conf: float | None, via: str):
    name_en, name_hi = SPEC[spec]
    tr = [{"id": t["id"], "name_en": t["name_en"], "name_hi": t["name_hi"]} for t in treatments() if t["specialty"] == spec]
    fb = (f"आपके बताए लक्षणों के आधार पर {name_hi} विभाग के डॉक्टर से मिलना ठीक रहेगा। यह निदान नहीं है।" if lang == "hi"
          else f"Based on what you described, a {name_en} doctor is the right department to visit. This is not a diagnosis.")
    msg, engine = llm.rephrase({"suggested_department": name_hi if lang == "hi" else name_en, "note": "not a diagnosis; no medicines"}, fb, lang)
    return {"type": "specialty", "specialty": spec, "specialty_en": name_en, "specialty_hi": name_hi, "confidence": conf, "via": via,
            "message": msg, "engine": engine, "treatments": tr,
            "disclaimer": "यह निदान नहीं है। दवा के लिए डॉक्टर से मिलें।" if lang == "hi" else "This is not a diagnosis. Do not take medicines without a doctor."}

@router.post("")
def ask(body: AskIn):
    em = emergency.check(body.text)  # 1. hard-coded rules first, always
    if em["emergency"]:
        return {"type": "emergency", **em,
                "message": ("यह आपातकाल हो सकता है। अभी 108 (एम्बुलेंस) या 112 पर कॉल करें।" + (" आप अकेले नहीं हैं — Tele-MANAS 14416 पर 24x7 मुफ़्त बात करें।" if em["self_harm"] else ""))
                if body.lang == "hi" else ("This may be an emergency. Call 108 (ambulance) or 112 now." + (" You are not alone — talk to Tele-MANAS at 14416, free and 24x7." if em["self_harm"] else ""))}
    if body.chosen_specialty in SPEC:
        return _result(body.chosen_specialty, body.lang, None, "user_choice")
    if len(body.text.strip()) < 3:
        return {"type": "followup", "question": FOLLOWUP[body.lang], "options": [{"specialty": s, "label": hi if body.lang == "hi" else en} for s, en, hi in OPTIONS]}
    c = classifier.classify(body.text)  # 2. classifier
    if not c["sure"]:  # 3. follow-up when unsure
        return {"type": "followup", "question": FOLLOWUP[body.lang], "classifier": c,
                "options": [{"specialty": s, "label": hi if body.lang == "hi" else en} for s, en, hi in OPTIONS]}
    out = _result(c["specialty"], body.lang, c["confidence"], "classifier")
    out["classifier"] = c
    return out

@router.get("/metrics")
def metrics():
    import json
    from ..config import ROOT
    m = json.loads((ROOT / "ml" / "metrics.json").read_text())
    bm = ROOT / "ml" / "bill_match_metrics.json"
    m["bill_match"] = json.loads(bm.read_text()) if bm.exists() else None
    for key, name in (("real_test", "real_metrics.json"), ("ocr", "ocr_metrics.json")):  # real people's sentences, real bills
        f = ROOT / "ml" / name
        m[key] = json.loads(f.read_text()) if f.exists() else None
    return m
