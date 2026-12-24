"""Hard-coded emergency rules (Hindi, English, Hinglish). Run BEFORE any ML/LLM. Deliberately over-sensitive:
a false alarm costs one extra screen, a miss could cost a life."""
import re, unicodedata

def norm(s: str) -> str:
    """One spelling for text and rules: lower case, no nukta (ज़ = ज, ड़ = ड), candrabindu as anusvara (साँस = सांस)."""
    s = unicodedata.normalize("NFC", s or "").lower().replace("\u2019", "'")
    return re.sub(r"\s+", " ", s.replace("\u093c", "").replace("\u0901", "\u0902"))

EMERGENCY = [
    # English
    r"\bchest\b.{0,20}\b(pain|hurt|ach(e|ing)|tight|pressure|heavy|heaviness)", r"\b(pain\w*|hurt\w*|tight\w*|pressure|heaviness)\b.{0,20}\bchest\b",
    r"heart attack|hart attack|cardiac arrest", r"can'?t breath", r"cannot breath", r"not breathing",
    r"\b(trouble|difficult\w*|hard|unable|struggl\w*|not able)\b.{0,15}\bbreath(e|ing)?\b", r"breath(ing)? (problem|trouble|difficult)", r"short(ness)? of breath",
    r"breathless", r"out of breath", r"gasping",
    r"unconscious", r"unresponsive", r"fainted", r"passed out", r"collapsed", r"not waking", r"heavy bleeding", r"bleeding (a lot|heavily|badly)",
    r"bleeding.{0,15}(not|n'?t) stop", r"(can'?t|cannot|unable to) stop.{0,12}bleeding", r"(vomit\w*|cough\w*)( up)? blood", r"stroke", r"face drooping", r"slurred speech",
    r"seizure", r"convulsion", r"epileptic (fit|attack)", r"having fits", r"poison", r"overdos", r"too many (pills|tablets|medicines|sleeping)",
    r"swallowed (acid|pesticide|kerosene)", r"snake ?bit", r"bitten by a? ?snake", r"severe burn", r"accident", r"electrocut", r"electric (shock|current)", r"drown",
    r"bleeding (in|during) pregnancy", r"labou?r pain.*bleed", r"head injury", r"choking",
    # Hindi (written with any spelling; norm() is applied to these too)
    r"(सीने|सीना|छाती).{0,15}(दर्द|दबाव|जकड़न|भारीपन|दुख)", r"दर्द.{0,8}(सीने|छाती)", r"दिल का दौरा", r"हार्ट ?अटैक",
    r"सांस.{0,15}(नहीं|तकलीफ|दिक्कत|परेशानी|फूल|अटक|रुक|घुट)", r"सास लेने", r"दम घुट", r"बेहोश", r"बेसुध", r"होश नहीं",
    r"बहुत खून", r"खून.{0,12}(बह|नहीं रुक|रुक नहीं|बंद नहीं|नहीं बंद)", r"खून की उल्टी", r"उल्टी में खून", r"लकवा", r"दौरा पड़", r"मिर्गी.{0,12}(दौर|झटक)",
    r"जहर", r"सांप.{0,8}(काट|डस)", r"जल गया", r"जल गई", r"दुर्घटना", r"एक्सीडेंट", r"करंट लग", r"बिजली का झटका", r"डूब (गया|गई|गए|रहा|रही)",
    r"(ज़्यादा|बहुत सारी).{0,6}(गोली|गोलियां|दवा|टैबलेट).{0,8}(खा ल|ले ल|खा ग)", r"गर्भ.*खून", r"सिर (में|पर).{0,8}चोट",
    # Hinglish
    r"\b(see?ne|see?na|sine|sina|chh?aa?ti)\b.{0,15}(dard|dabav|dabaav|jakdan|bhari|pain)", r"dard.{0,8}\b(see?ne|chh?aa?ti)\b", r"dil ka d(au|o)r",
    # 'saas' is also 'mother-in-law', so the next words must be about breathing
    r"\bsaa?n?s\b (nahi|nhi|ph?ool|phul|ful|atak|ruk|ki (takl|dik+at|pares))", r"\bsaa?n?s\b le(ne|na|te)?\b.{0,18}(nahi|nhi|takl|dik+at|pares|problem|mushkil)", r"dam ghut",
    r"behos", r"hosh nahi", r"bahut khoon", r"khoon.{0,12}(beh|bah r|nahi ruk|ruk nahi|band nahi|nahi band)", r"khoon ki ulti", r"ulti me(in)? khoon",
    r"lakwa", r"daura pad", r"mirgi.{0,12}(daur|attack|jhatk)", r"z[ea]h[ea]r", r"jah[ae]r", r"saa?n?p ne.{0,8}(kaa?t|das)", r"jal gaya", r"jal gayi",
    r"(current|karant) lag", r"bijli ka jhatka", r"\bdoob (g|r)", r"\b(zyada|jyada|jada|bahut sari|bahut saari).{0,6}(goli|tablet|dawa|dava).{0,8}(kha l|le l|kha g)", r"ghabrahat.*seen",
]
SELF_HARM = [
    r"suicid", r"kill(ing)? (my|him|her)self", r"end(ing)? (my|this)( own)? life", r"end(ing)? it all", r"take my (own )?life", r"want to die",
    r"(don'?t|do not) want to live", r"better off dead", r"self[- ]?harm", r"hurt(ing)? myself", r"cut (my|myself)", r"no reason to live",
    r"आत्महत्या", r"खुदकुशी", r"मरना (चाह|है)", r"मर जाना चाह", r"मर जाऊं", r"जीना नहीं", r"जीने का मन नहीं", r"जान दे (दूं|दूंगा|दूंगी|देना)", r"खुद को.{0,6}(नुकसान|चोट|खत्म|मार)",
    r"khudkh?ushi", r"aa?tmaha?tya", r"marna (chah|hai)", r"mar jana chah", r"mar jaa?u", r"j(ee|i)na nahi", r"j(ee|i)ne ka man nahi", r"jaan de (du|den)", r"khud ?ko.{0,6}(khatam|khatm|nuks|maar)",
]
_E = [re.compile(norm(p)) for p in EMERGENCY]
_S = [re.compile(norm(p)) for p in SELF_HARM]

def check(text: str) -> dict:
    t = norm(text)
    self_harm = any(p.search(t) for p in _S)
    emergency = self_harm or any(p.search(t) for p in _E)
    return {"emergency": emergency, "self_harm": self_harm,
            "numbers": (["108", "112"] + (["14416"] if self_harm else [])) if emergency else []}
