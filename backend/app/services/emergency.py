"""Hard-coded emergency rules (Hindi, English, Hinglish). Run BEFORE any ML/LLM. Deliberately over-sensitive."""
import re, unicodedata

EMERGENCY = [
    # English
    r"chest pain", r"heart attack", r"can'?t breathe", r"cannot breathe", r"not breathing", r"difficulty (in )?breathing", r"short(ness)? of breath",
    r"unconscious", r"fainted", r"not waking", r"heavy bleeding", r"bleeding (a lot|heavily|badly)", r"stroke", r"face drooping", r"slurred speech",
    r"seizure", r"convulsion", r"poison", r"swallowed (acid|pesticide|kerosene)", r"snake ?bite", r"severe burn", r"road accident", r"accident",
    r"bleeding (in|during) pregnancy", r"labou?r pain.*bleed", r"head injury", r"choking",
    # Hindi
    r"सीने में (तेज़ |तेज |बहुत )?दर्द", r"छाती में (तेज़ |तेज |बहुत )?दर्द", r"दिल का दौरा", r"सांस नहीं", r"साँस नहीं", r"सांस लेने में (बहुत )?(तकलीफ|दिक्कत)",
    r"बेहोश", r"बहुत खून", r"खून बह रहा", r"लकवा", r"दौरा पड़", r"ज़हर", r"जहर", r"सांप ने काट", r"साँप ने काट", r"जल गया", r"जल गई", r"दुर्घटना", r"एक्सीडेंट",
    r"गर्भ.*खून", r"सिर में चोट",
    # Hinglish
    r"seene me(in)? (tez |bahut )?dard", r"chhati me(in)? (tez |bahut )?dard", r"saans nahi", r"saans lene me(in)? (bahut )?(takleef|dikkat)",
    r"behosh", r"bahut khoon", r"khoon beh", r"lakwa", r"daura pad", r"zeher", r"jahar", r"saanp ne kaat", r"jal gaya", r"jal gayi", r"ghabrahat.*seen",
]
SELF_HARM = [
    r"suicid", r"kill(ing)? (my|him|her)self", r"end(ing)? (my|this)( own)? life", r"end(ing)? it all", r"take my (own )?life", r"want to die",
    r"(don'?t|do not) want to live", r"better off dead", r"self[- ]?harm", r"hurt(ing)? myself", r"cut (my|myself)", r"no reason to live",
    r"आत्महत्या", r"खुदकुशी", r"ख़ुदकुशी", r"मरना चाहत", r"मर जाना चाहत", r"जीना नहीं चाहत", r"जान दे दूं", r"जान दे दूँ", r"खुद को (नुकसान|चोट)",
    r"khudkushi", r"aatmahatya", r"atmahatya", r"marna chaht", r"mar jana chaht", r"jeena nahi chaht", r"jaan de du",
]
_E = [re.compile(p, re.I) for p in EMERGENCY]
_S = [re.compile(p, re.I) for p in SELF_HARM]

def check(text: str) -> dict:
    t = unicodedata.normalize("NFC", text or "").lower()
    self_harm = any(p.search(t) for p in _S)
    emergency = self_harm or any(p.search(t) for p in _E)
    return {"emergency": emergency, "self_harm": self_harm,
            "numbers": (["108", "112"] + (["14416"] if self_harm else [])) if emergency else []}
