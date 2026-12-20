# BillSach — 10-slide deck content

## 1. BillSach — know the true cost before you pay
- Hindi-first bill checker and treatment cost planner for Bhopal, Indore, Sehore, Vidisha and Raisen
- Tagline: *भुगतान से पहले असली खर्च जानें*
- Visual: phone mockup of the Home screen (docs/screenshots/01-home.png)

## 2. The problem
- In India, out-of-pocket spending is a large share of health spending. A single hospital stay can push a family into debt.
- In Tier 2/3 towns, patients hear prices late, at the billing counter, often in English, with vague lines like "Miscellaneous".
- The *real* cost includes travel to Bhopal or Indore, an attendant's stay, food, and lost daily wages, and nobody shows that.
- Speaker note: keep claims qualitative unless you cite a source (for example NHA estimates).

## 3. Our solution — two buttons
- **Check my bill:** each line compared with the government CGHS benchmark → green / yellow / red, plus duplicate, vague, arithmetic error, and possibly in package → polite questions
- **Plan my treatment (Ilaaj Yatra):** total cost = medical + travel + stay + food + lost wages, across cities and hospital types
- Assistant: voice or text in Hindi, Hinglish or English → suggests a department, never a diagnosis

## 4. Demo flow
- Symptom (Hindi voice) → Orthopaedics → knee replacement → 3 hospitals compared → sample bill flagged → plan saved with budget and reminder
- Visual: 4 screenshots in a row (02, 04, 05, 06)

## 5. Innovation
- First tool to combine **bill audit + total trip cost** for small-town patients
- "Ilaaj Yatra" makes hidden costs visible: lost wages and an attendant's stay often decide between Vidisha and Indore
- Polite, shareable WhatsApp questions turn data into action without conflict

## 6. AI / ML — and how honest we are about it
- Emergency rules (regex, hi/en/Hinglish) run **before** any AI → 108/112, Tele-MANAS 14416
- Specialty classifier: TF-IDF (char + word) + logistic regression, blended with keyword evidence; asks a follow-up when unsure
- Honest evaluation, split by template group: held-out templates 0.97 accuracy; **unseen phrases 0.75 (hybrid) vs 0.35 (TF-IDF alone)**. A handwritten test set is ready to fill.
- Bill matching: TF-IDF shortlist → RapidFuzz rerank, on 1,998 real CGHS rows: 75% exact on a held-out set and 0 false matches (misses become "No benchmark found"). OCR: OpenCV + Tesseract eng+hin
- LLM (Gemini, optional) only rephrases facts. Any output with a new number is rejected.

## 7. Technical implementation
- React + Vite + TS + Tailwind + Leaflet/OSM · FastAPI + SQLAlchemy · SQLite / PostgreSQL
- Pure, unit-tested cost engine (42 backend tests) plus an automated end-to-end demo test at 360 px
- One Docker image (FastAPI serves the React build) → Render Blueprint with Postgres
- Security: bcrypt, JWT, server-side roles, upload limits, rate limiting, PII masking, consent, real deletion

## 8. Trust and safety by design
- Every cost line shows source · date · confidence. "Indicative estimate" everywhere.
- Category estimates only; never presented as a hospital's quote
- "Above government benchmark", never "fraud". Private hospitals may legally charge more.
- No diagnosis, no medicines. Bill images never stored.
- Placeholder data clearly bannered until official data is loaded

## 9. Feasibility and scalability
- Real data already in: CGHS 2025 Y and Z city lists (3,996 rows, ward rules read from the PDF, every row double-verified). National Hospital Directory loader ready.
- New city = 1 line; new treatment = 1 JSON entry; assumptions are editable by admin, with data-freshness tracking
- Stateless API → horizontal scaling; next steps: Redis rate limit, PMJAY package rates, more districts
- Costs almost nothing to run: works with no paid API

## 10. Impact and ask
- Families walk in with a budget, a checklist and the right questions
- Next: pilot with a Vidisha / Sehore NGO or ASHA network, collect real handwritten symptom data, add the PMJAY scheme check
- Team / contact slide
