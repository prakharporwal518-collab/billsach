# BillSach — 3-minute demo script

**Setup:** phone-sized browser window (360 px) or a real phone, app open in **Hindi**. Log out first. Keep the Bill Check tab ready.

| Time | Screen | Say | Do |
|---|---|---|---|
| 0:00–0:20 | Home | "In Bhopal, Vidisha or Sehore, a family often hears a price only at the billing counter. BillSach shows the true cost *before* you pay, in Hindi, with every number traced to a government source." | Point at the two big buttons: **मेरा बिल जाँचें** and **मेरे इलाज की योजना**. |
| 0:20–0:35 | Assistant | "Safety comes first. Emergency rules run before any AI." | Type `papa ke seene me tez dard hai` → the **108 / 112** call buttons appear. |
| 0:35–1:00 | Assistant | "Now a normal case, by voice." | Tap **बोलें** (mic) and say, or type: *पिताजी के घुटने में कई महीनों से दर्द है* → **हड्डी रोग (ऑर्थोपेडिक्स)**, 92% confidence, "यह निदान नहीं है". "It suggests a department, never a diagnosis or a medicine." |
| 1:00–1:30 | Plan | "The doctor has advised a knee replacement. We live in Vidisha." | Tap **घुटना प्रत्यारोपण**, choose **विदिशा**, then **तुलना करें**. Open **यह क्रम क्यों** on one hospital: "The ranking is transparent: cost, distance, specialty and emergency. You can change the weights." Scroll to **Ilaaj Yatra**: "Indore looks cheaper on paper, but travel, stay, food and lost wages change the total." |
| 1:30–1:55 | Compare | "Three hospitals side by side: government, private, and private NABH." | Show the stacked bars and the **सांकेतिक अनुमान** label. Open **खर्च का पूरा ब्योरा और स्रोत**: "Every line shows its source, date and confidence. A private range is our stated assumption, never a hospital's quote." |
| 1:55–2:30 | Bill Check | "Now the bill arrives." | **मेरा बिल जाँचें** → **घुटना प्रत्यारोपण बिल** → **सरकारी दर से जाँचें**. Show: the TKR package at **1.59x** the official CGHS rate (₹1,16,280, code OR089, page 102, yellow); physiotherapy at **3.48x** (red); CBC billed twice; ECG green (1.04x); "Miscellaneous ₹9,500" flagged as vague; room rent, nursing and surgeon fees as possibly in the package; the implant as "No benchmark found" (honest); and the total mismatch. "We never say fraud. Private hospitals may legally charge more. We give the family polite questions to ask." Scroll to the questions → **WhatsApp**. Mention: "A photo upload goes through Tesseract OCR in Hindi + English, and the image is never stored." |
| 2:30–2:50 | Planner | "Save it as a plan." | From Compare tap **योजना सहेजें** → create account → **consent screen** → save. Add a reminder for admission → **.ics** download. "Budget, checklist, planned vs paid. Delete my data really deletes it." |
| 2:50–3:00 | Close | "BillSach: Hindi-first, safety-first, and honest about its data. Our AI transparency page even shows where our model is weak." | Open **AI पारदर्शिता** briefly. |

**Backup if the network fails:** everything except voice and map tiles works offline-from-AI. No API key is needed. If voice is not available, type the sentence.

**If asked "is this real data?":** "Yes, all of it. The CGHS rates are the official October 2025 Y and Z city lists, all 3,996 rows verified twice. The hospitals are the 302 from the National Hospital Directory in our districts. Where the directory leaves a field empty, such as NABH status or emergency services, we show 'Not available' instead of guessing."
