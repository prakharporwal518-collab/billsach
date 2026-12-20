"""Synthetic symptom data for the specialty classifier (en / hi / Hinglish).
Each row carries a template_group so train/test can be split by template (no template leakage)."""
import csv, random, pathlib
OUT = pathlib.Path(__file__).parent / "synthetic.csv"
SYM = {
 "orthopaedics": {"en": ["knee pain", "back pain", "joint pain", "pain in the hip", "swollen knee", "shoulder pain", "neck stiffness", "a fractured arm", "ankle sprain", "difficulty walking due to knee"],
                  "hi": ["घुटने में दर्द", "कमर दर्द", "जोड़ों में दर्द", "कूल्हे में दर्द", "घुटने में सूजन", "कंधे में दर्द", "गर्दन में अकड़न", "हड्डी टूट गई", "टखने में मोच", "घुटनों के दर्द से चलने में दिक्कत"],
                  "hg": ["ghutne me dard", "kamar dard", "jodon me dard", "kulhe me dard", "ghutne me sujan", "kandhe me dard", "gardan akad gayi", "haddi toot gayi", "pair me moch", "ghutno ki wajah se chalne me dikkat"]},
 "cardiology": {"en": ["palpitations", "high blood pressure", "chest tightness while walking", "irregular heartbeat", "swelling in feet with breathlessness on walking", "heart problem", "high cholesterol"],
                "hi": ["दिल की धड़कन तेज़", "हाई बीपी", "चलने पर सीने में भारीपन", "धड़कन अनियमित", "पैरों में सूजन और चलने पर सांस फूलना", "दिल की बीमारी", "कोलेस्ट्रॉल ज़्यादा"],
                "hg": ["dil ki dhadkan tez", "high bp", "chalne par seene me bhaaripan", "dhadkan irregular", "pairon me sujan aur saans phoolna", "dil ki bimari", "cholesterol zyada"]},
 "ophthalmology": {"en": ["blurred vision", "cataract", "red eyes", "watering eyes", "difficulty seeing at night", "eye pain", "weak eyesight"],
                   "hi": ["धुंधला दिखना", "मोतियाबिंद", "आँखें लाल", "आँखों से पानी", "रात में कम दिखना", "आँख में दर्द", "नज़र कमज़ोर"],
                   "hg": ["dhundhla dikhna", "motiyabind", "aankh laal", "aankh se paani", "raat me kam dikhna", "aankh me dard", "nazar kamzor"]},
 "ent": {"en": ["ear pain", "hearing loss", "sore throat", "tonsils", "blocked nose", "ringing in ears", "sinus problem"],
         "hi": ["कान में दर्द", "कम सुनाई देना", "गले में खराश", "टॉन्सिल", "नाक बंद", "कान में आवाज़", "साइनस"],
         "hg": ["kaan me dard", "kam sunai dena", "gale me kharash", "tonsil badh gaye", "naak band", "kaan me awaaz", "sinus ki problem"]},
 "obgyn": {"en": ["pregnancy checkup", "irregular periods", "heavy periods", "white discharge", "delivery planning", "pain in lower abdomen during periods", "uterus fibroid"],
           "hi": ["गर्भावस्था की जाँच", "अनियमित माहवारी", "ज़्यादा माहवारी", "सफ़ेद पानी", "डिलीवरी की तैयारी", "माहवारी में पेट के निचले हिस्से में दर्द", "बच्चेदानी में गांठ"],
           "hg": ["pregnancy checkup", "periods irregular", "periods zyada", "safed paani", "delivery ki planning", "periods me pet dard", "bachhedani me ganth"]},
 "paediatrics": {"en": ["child has fever", "baby not feeding", "child vaccination", "newborn jaundice", "child with diarrhoea", "child not gaining weight"],
                 "hi": ["बच्चे को बुखार", "शिशु दूध नहीं पी रहा", "बच्चे का टीकाकरण", "नवजात को पीलिया", "बच्चे को दस्त", "बच्चे का वज़न नहीं बढ़ रहा"],
                 "hg": ["bachhe ko bukhar", "baby doodh nahi pee raha", "bachhe ka tikakaran", "navjat ko piliya", "bachhe ko dast", "bachhe ka wajan nahi badh raha"]},
 "general_surgery": {"en": ["gallbladder stone", "hernia", "appendix pain", "lump in the body", "piles", "pain in right side of abdomen after food", "swelling in groin"],
                     "hi": ["पित्ते की पथरी", "हर्निया", "अपेंडिक्स का दर्द", "शरीर में गांठ", "बवासीर", "खाने के बाद दाहिने पेट में दर्द", "जांघ के पास उभार"],
                     "hg": ["pitte ki pathri", "hernia", "appendix ka dard", "sharir me ganth", "bawasir", "khane ke baad right side pet dard", "jaangh ke paas ubhar"]},
 "urology": {"en": ["kidney stone", "burning urination", "frequent urination at night", "prostate problem", "blood in urine", "difficulty passing urine"],
             "hi": ["गुर्दे की पथरी", "पेशाब में जलन", "रात में बार-बार पेशाब", "प्रोस्टेट की समस्या", "पेशाब में खून", "पेशाब करने में दिक्कत"],
             "hg": ["kidney me pathri", "peshab me jalan", "raat me baar baar peshab", "prostate ki problem", "peshab me khoon", "peshab karne me dikkat"]},
 "nephrology": {"en": ["kidney failure", "dialysis", "high creatinine", "swelling of face due to kidney", "chronic kidney disease"],
                "hi": ["किडनी फेल", "डायलिसिस", "क्रिएटिनिन बढ़ा हुआ", "किडनी से चेहरे पर सूजन", "पुरानी किडनी की बीमारी"],
                "hg": ["kidney fail", "dialysis", "creatinine badha hua", "kidney se chehre pe sujan", "purani kidney ki bimari"]},
 "neurology": {"en": ["severe headache", "frequent headaches", "migraine", "numbness in hands", "fits", "memory loss", "dizziness", "tremors in hands"],
               "hi": ["सिर में तेज़ दर्द", "बार-बार सिरदर्द", "माइग्रेन", "हाथों में सुन्नपन", "मिर्गी के दौरे", "याददाश्त कमज़ोर", "चक्कर आना", "हाथ कांपना"],
               "hg": ["sir me dard", "baar baar sir dard", "migraine", "haath sunn hona", "mirgi ke daure", "yaaddasht kamzor", "chakkar aana", "haath kaampna"]},
 "dermatology": {"en": ["skin rash", "itching", "acne", "hair fall", "white patches on skin", "fungal infection"],
                 "hi": ["त्वचा पर दाने", "खुजली", "मुँहासे", "बाल झड़ना", "त्वचा पर सफ़ेद दाग", "फंगल इन्फेक्शन"],
                 "hg": ["skin pe daane", "khujli", "muhase", "baal jhadna", "skin pe safed daag", "fungal infection"]},
 "psychiatry": {"en": ["feeling sad all the time", "anxiety", "cannot sleep", "stress", "panic attacks", "loss of interest in everything"],
                "hi": ["हमेशा उदास रहना", "घबराहट", "नींद नहीं आना", "तनाव", "अचानक बहुत घबराहट", "किसी चीज़ में मन नहीं लगना"],
                "hg": ["hamesha udaas rehna", "ghabrahat", "neend nahi aana", "tension", "achanak bahut ghabrahat", "kisi cheez me mann nahi lagna"]},
 "general_medicine": {"en": ["stomach pain", "vomiting", "loose motions", "fever", "cough and cold", "weakness", "diabetes", "body ache", "loss of appetite", "acidity"],
                      "hi": ["पेट दर्द", "उल्टी", "दस्त", "बुखार", "खाँसी जुकाम", "कमज़ोरी", "शुगर", "बदन दर्द", "भूख नहीं लगना", "एसिडिटी"],
                      "hg": ["pet me dard", "ulti", "dast lag gaye", "bukhar", "khansi jukam", "kamzori", "sugar", "badan dard", "bhookh nahi lagna", "acidity"]},
}
TEMPL = {
 "en": ["I have {s}", "My father has {s} for many months", "my mother is suffering from {s}", "{s} since last week", "what to do for {s}",
        "having {s} for 2 years", "my wife has {s}", "{s}", "which doctor for {s}", "son complains of {s} since yesterday"],
 "hi": ["मुझे {s} है", "पिताजी को कई महीनों से {s} है", "माँ को {s} की समस्या है", "पिछले हफ्ते से {s}", "{s} के लिए क्या करें",
        "दो साल से {s}", "मेरी पत्नी को {s} है", "{s}", "{s} के लिए कौन सा डॉक्टर", "बेटे को कल से {s}"],
 "hg": ["mujhe {s} hai", "papa ko kai mahino se {s} hai", "mummy ko {s} ki problem hai", "pichle hafte se {s}", "{s} ke liye kya karein",
        "do saal se {s}", "meri wife ko {s} hai", "{s}", "{s} ke liye kaun sa doctor", "bete ko kal se {s}"],
}
def main():
    rows = []
    for sp, langs in SYM.items():
        for lang, syms in langs.items():
            for ti, tpl in enumerate(TEMPL[lang]):
                for si, s in enumerate(syms):
                    rows.append({"text": tpl.format(s=s), "specialty": sp, "lang": lang, "template_group": ti, "phrase_group": f"{sp}|{si}"})
    random.seed(1); random.shuffle(rows)
    with open(OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["text", "specialty", "lang", "template_group", "phrase_group"]); w.writeheader(); w.writerows(rows)
    print(len(rows), "rows")
if __name__ == "__main__":
    main()
