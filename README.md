# BillSach — know the true cost before you pay

**BillSach** (बिल सच) is a mobile-first web app, in Hindi and English, for patients in Tier 2/3 Madhya Pradesh: Bhopal, Indore, Sehore, Vidisha and Raisen.

**Live demo:** https://billsach-xv9k.onrender.com (free server: the first visit can take about a minute to wake up).

1. **Bill Check** — upload a hospital quote or bill (photo or PDF). Each line is matched to the government **CGHS** benchmark rate and flagged: green (up to 1.5x), yellow (1.5–2.5x), red (above 2.5x), duplicate, vague, arithmetic error, or possibly included in the package. You also get a polite list of questions for the hospital.
2. **Ilaaj Yatra** — compare the **total** cost of treatment across cities: medical + travel + stay + food + lost wages.
3. **Test and visit prices** — search all 3,996 CGHS rates for a consultation, blood test, scan or procedure, in English or Hindi ("एमआरआई घुटने"), and see the government rate next to an indicative private range.
4. **Lab report reader** — add a photo of a blood test report. Each value is checked against **the range printed on that report**, explained in plain Hindi or English, with a department to visit, questions for the doctor and the government rate to repeat the test. It never diagnoses.

Also included:
- A voice/text **assistant**: hard-coded emergency rules run first, then a classifier suggests a medical department (never a diagnosis).
- **Hospital discovery**: a map, filters for department, distance, type and services, an emergency view, and a comparison of 3 hospitals with transparent, adjustable ranking.
- A **planner**: budget, planned vs paid, checklist, reminders and a calendar (.ics) download.
- A **doctor visit guide** and a separate **admin** interface.
- **"Why this match?"** on every bill line, **WhatsApp share**, and **read aloud** in Hindi.

Everything works with **no API key**.

> **Data status. All data is real.** **CGHS rates**: 1,998 rows each from the CGHS 2025 Y-city (Tier II) and Z-city (Tier III) lists, notified 03.10.2025 and effective 13.10.2025, every row checked by a second, independent extraction ([docs/DATA_CHECK.md](docs/DATA_CHECK.md)). **Hospitals**: 302 hospitals from the National Hospital Directory (data.gov.in, "National Hospital Directory with Geo Code"): Indore 195, Bhopal 103, Sehore 2, Vidisha 2. The directory leaves most fields empty for these districts: only 27 hospitals (all private, all in Indore) state their type, and none state NABH accreditation or emergency services. Those fields show "Not available", and hospitals without a stated type get no cost estimate. Raisen's only listed hospital has coordinates in another state, so it was skipped. **82 hospitals (Indore 58, Bhopal 24) sit exactly on the city-centre point**: the directory knew their city but not their address. They are marked "city-level location", left off the map and out of distance filters, and never shown with a made-up distance. Facility type comes from the directory's care-type field, or else from what the official name says (shown as "from name"); services are the directory's own text and exist for 27 places.

![BillSach on desktop](docs/screenshots/00-desktop.png)

| Home (हिंदी) | Assistant | Hospitals + Ilaaj Yatra | Compare 3 | Bill Check result |
|---|---|---|---|---|
| ![](docs/screenshots/01-home.png) | ![](docs/screenshots/02-assistant.png) | ![](docs/screenshots/03-plan.png) | ![](docs/screenshots/04-compare.png) | ![](docs/screenshots/05-bill.png) |
| **Planner** | **Home (English)** | **AI transparency** | **Test and visit prices** | **Lab report reader** |
| ![](docs/screenshots/06-planner.png) | ![](docs/screenshots/07-home-en.png) | ![](docs/screenshots/08-transparency.png) | ![](docs/screenshots/09-prices.png) | ![](docs/screenshots/10-report.png) |


## What makes it trustworthy
- **No invented numbers.** Every cost line shows its **source, date and confidence**. Missing data is shown as "Not available".
- **Category estimates, not quotes.** A private range is `CGHS benchmark × multipliers` from `data/assumptions.json`. It is labelled as our assumption, with low confidence, and is never shown as a price quoted by a real hospital.
- **Careful wording.** The app says "above government benchmark" and never "fraud" or "overcharged". It explains that private hospitals may legally charge more.
- **Safety first.** Emergency rules in Hindi, English and Hinglish run before any AI and show **108 / 112** call buttons. Self-harm messages also show **Tele-MANAS 14416**.
- **Privacy.** You give consent before any health profile is saved. "Delete my data" really deletes it, and you can export your data. Bill images are processed in memory and never stored. Names, phones and IDs are masked before any LLM call, and uploaded text is treated as data, not instructions.
- **No AI in the maths.** The cost engine is made of pure, unit-tested functions. The LLM (Gemini, optional) only rephrases facts from our API. A reply that adds any new number is rejected and replaced by a template.

## Architecture
```
            ┌──────────────── React + Vite + TS + Tailwind (mobile-first, hi/en) ────────────────┐
            │ Home · Assistant (Web Speech voice) · Plan/Ilaaj Yatra · Compare · Discover (Leaflet │
            │ + OSM) · Bill Check · Prices · Lab report · Planner (.ics) · Account · Admin        │
            └───────────────────────────────────────┬─────────────────────────────────────────────┘
                                                    │ /api (JSON, JWT)
┌───────────────────────────────────────────────────▼───────────────────────────────────────────────┐
│ FastAPI  (one Docker image; also serves the React build)                                           │
│  routers: meta · costs · assistant · bill · prices · report · auth · plans · admin · doctor-guide  │
│  services:                                                                                         │
│   emergency.py  regex rules hi/en/Hinglish ── runs FIRST                                           │
│   classifier.py TF-IDF(char+word) + LogisticRegression ⊕ keyword evidence → specialty / follow-up  │
│   cost_engine.py · yatra.py · ranking.py   pure functions, unit-tested, no AI                      │
│   ocr.py  OpenCV preprocess → Tesseract eng+hin (in memory) · pdfplumber for PDFs                  │
│   bill_match.py  TF-IDF shortlist → RapidFuzz rerank → ratio vs CGHS → flags → polite questions    │
│   prices.py   same matcher over all CGHS rows (+ Hindi terms) → CGHS rate + private range          │
│   report.py   lab lines → value vs range printed on report → plain words, department, questions    │
│   masking.py → llm.py (Gemini adapter, optional, number-guarded)                                   │
│  security: bcrypt, JWT, server-side roles, upload limit, rate limit, security headers              │
└───────────────────────────────────────────────────┬───────────────────────────────────────────────┘
                                 SQLAlchemy         │
                     SQLite (local) / PostgreSQL (DATABASE_URL on Render)
data/: raw (official files) → scripts/parse_cghs.py, load_hospitals.py → processed/ ; placeholder/ fallback
```

**Scalability notes.** The API is stateless (JWT), so it can scale horizontally. Data lives in Postgres. The CGHS index is cached in memory per process. The rate limiter is in-memory, so with several instances it should move to Redis. Adding a city is one line in `data/cities.json` plus its CGHS tier. Adding a treatment is one entry in `data/treatments.json`.

## AI / ML (honest numbers — see `/transparency` in the app, `ml/metrics.json`)
The training data is synthetic: 13 specialties × 3 languages (en / hi / Hinglish) × 10 sentence templates. The test split holds out whole **template groups**, so no test template is ever seen in training.

| Test | Hybrid (used in app) | TF-IDF + LR | Keyword baseline |
|---|---|---|---|
| Held-out templates (n=828) | 0.97 acc | 1.00 acc | 0.75 acc |
| Unseen symptom phrases **and** templates (n=324) | 0.75 acc | **0.35** acc | 0.75 acc |
| Handwritten (`ml/handwritten_test.csv`) | empty — fill it in and run `python ml/train.py` | | |

**Bill line → CGHS matching** (TF-IDF shortlist → RapidFuzz rerank, abbreviation expansion, penalties for variant words such as "with contrast" or "quantitative"), tested on real CGHS names with expected codes checked by hand in the PDF (`ml/eval_bill_match.py`):

| Set | Correct | Wrong match | "No benchmark found" (safe) | False match |
|---|---|---|---|---|
| Tuning set, 54 wordings (used to tune, so optimistic) | 96% | 1 | 1 | 0 |
| **Held-out set, 36 new wordings written after tuning** | **75%** | 2 | 7 | 0 |

**OCR** (Tesseract eng+hin after OpenCV clean-up: upscale, denoise, adaptive threshold, ruled-line removal). On our **synthetic** test images it reads **12 of 12 bill lines and amounts** across 5 bill layouts (bordered table, ₹/Rs./"/-" amounts, dated, Hindi + English, PDF) and 11 simulated phone-photo versions (blur, tilt, shadow, JPEG, perspective, noise). It reads **8 of 8 values and ranges** on the 3 sample lab reports. These images are made up, so these are not real-world accuracy figures. Lines whose numbers don't add up (qty × rate ≠ amount) or whose name was misread are marked "please check" for the person to correct.

Room, nursing, OT, surgeon, anaesthesia, diet and medicine lines are never fuzzy-matched. CGHS has no standalone rate for them (they are inside package rates), so they show "No benchmark found" and, if a package line is present, "possibly included in package".

What this means: TF-IDF + LR memorises the symptom phrases and does badly on new wording. That is why the app blends it with keyword evidence and asks a follow-up question when confidence is low (top score < 0.45 or margin < 0.15). The keyword lists were written by us, so the keyword baseline is optimistic. Real accuracy will be unknown until the handwritten set is filled in.

## Run locally
```bash
cp .env.example .env          # set JWT_SECRET and ADMIN_PASSWORD
pip install -r backend/requirements.txt      # plus: apt install tesseract-ocr tesseract-ocr-hin
python ml/train.py
cd frontend && npm ci && npm run build && cd ..
cd backend && uvicorn app.main:app --reload  # http://localhost:8000
```
For frontend development, run `cd frontend && npm run dev`; it proxies `/api` to port 8000.

**Tests:** `cd backend && pytest -q` (154 tests: cost engine, yatra, ranking, emergency rules, masking, bill flags, OCR, auth, consent, deletion, admin). End-to-end demo flow at 360 px:
```bash
BASE_URL=http://localhost:8000 node e2e/demo_flow.cjs
ADMIN_PASSWORD=... node e2e/features.cjs   # every other feature; admin checks are skipped without the password
```

## Deploy on Render
1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and pick the repo. `render.yaml` creates the Docker web service and a free PostgreSQL database.
3. When asked, set `ADMIN_PASSWORD`. `GEMINI_API_KEY` is optional and can be left empty. `JWT_SECRET` is generated for you.
4. After the first deploy, set `CORS_ORIGINS` to your real URL if it differs from `https://billsach.onrender.com`. Then open `/admin/login`.

## Loading real data
The CGHS PDFs and the National Hospital Directory are already parsed into `data/processed/` and committed. To refresh them, put these files in `data/raw/` and run:

| File | Where to get it | Then run |
|---|---|---|
| `Cghs-Rates-2025-Y-City.pdf` (Tier II) | https://www.staffnews.in/wp-content/uploads/2025/10/Cghs-Rates-2025-Y-City.pdf | `python scripts/parse_cghs.py` |
| `Cghs-Rates-2025-Z-City.pdf` (Tier III) | https://www.staffnews.in/wp-content/uploads/2025/10/Cghs-Rates-2025-Z-City.pdf | (same command) |
| National Hospital Directory CSV | data.gov.in "Hospital Directory" / AIKosh | `python scripts/load_hospitals.py data/raw/<file>.csv` |

The parser writes `data/processed/cghs_rates.csv`, `data/processed/ward_rules.json` (general ward −5%, private ward +5%, as written in the PDF) and `docs/DATA_CHECK.md` (15 random rows with page numbers, plus the 15 treatments' pinned CGHS codes, for you to verify). `python scripts/verify_cghs.py` re-checks every row with a second extractor. Then go to **Admin → Reload data files** or restart the app; the app switches from placeholder to real data automatically. Commit `data/processed/*` so Render uses the real data.

**Hospitals.** `load_hospitals.py` matches specialty keywords at the start of a word (so "ent" does not match "equipment", nor "uro" match "neuro"), and keeps only Madhya Pradesh rows in our five districts. It skips rows with no coordinates, coordinates more than 80 km from the district centre, or exact duplicates, and prints how many it skipped and why. A hospital whose type is not stated gets category "Not available" and no cost estimate. Commit `data/processed/hospitals.csv` and push: on the next start the placeholder hospitals are replaced automatically, even on an existing database, and the orange banner disappears.

## Gemini (optional)
Get a key at Google AI Studio (aistudio.google.com → Get API key), then set `GEMINI_API_KEY` in `.env` locally or in Render → service → Environment. `GEMINI_MODEL` defaults to `gemini-flash-latest`. **Admin → Data freshness** shows whether a key is set and what the last call did, and **Test Gemini** sends one harmless sentence and shows the answer or the exact error. Gemini only rephrases the assistant's reply; prices and flags never come from it. If it fails, the app falls back to templates.

## Repository map
`backend/` API · `frontend/` app · `ml/` classifier (`train.py`, `metrics.json`, `handwritten_test.csv`) · `data/` (`assumptions.json`, `treatments.json`, `cities.json`, `sample_bills/`, `sample_reports/`, `report_tests.json`, `placeholder/`) · `scripts/` parsers · `e2e/` demo-flow test · `docs/` (`DEMO_SCRIPT.md`, `PPT_CONTENT.md`, `DATA_CHECK.md`) · `CLAUDE.md` strict project rules.

## Discovery filters and doctor visit guide

- **Distance**: within 5, 10 or 25 km of you ("Nearest to me") or of the chosen city's centre, straight line (`GET /api/hospitals?near_lat=&near_lon=&within_km=`). City-level locations are excluded, never given a fake distance.
- **Budget**: Plan hides hospitals whose *typical whole-trip estimate* is above your budget and says how many were hidden (`max_budget` on `POST /api/hospitals/rank`). Ilaaj Yatra marks cities above budget.
- **Type of place and services**: hospital, clinic, diagnostic centre, dispensary, community health centre, medical college; free-text service search over the directory's facilities text.
- **Doctor visit guide** (`/doctor-guide`, `GET /api/doctor-guide/{specialty}`): which kind of specialist and which degrees to look for, how to verify registration on the NMC Indian Medical Register, the CGHS consultation benchmark read from the rate list (CN001 ₹350, CN003 ₹700 for super speciality/psychiatry), what to bring and polite cost questions. **No individual doctor is named or recommended**: there is no verified source for that.
- **Admin interface**: `/admin` has its own shell (no patient menu or emergency chip) with an Admin mark and a link back to the patient app.

## Test and visit prices, and lab report reader
- **Test and visit prices** (`/prices`, `GET /api/prices?q=&city=&category=`): search any of the 3,996 CGHS rows for a consultation, lab test, scan or procedure, by name, abbreviation or common Hindi words ("एमआरआई घुटने" → MRI knee). It uses the same TF-IDF + RapidFuzz matcher as Bill Check. It shows the CGHS rate for the city's tier, with code and page, marked "Official rate" and "Name match: high/medium/low" (how closely the typed words fit that name). Next to it is an indicative private range (CGHS × our assumed multipliers), marked "Our estimate" and "Low confidence". A weak match shows "Not available" and the nearest names.
- **Lab report reader** (`/report`, `POST /api/report/read`, `/read-text`, `/summary`): OCR on a report photo or PDF (Tesseract, same in-memory pipeline as bills), then rules read each test line: name, value, unit and **the reference range printed on that report** (`a – b`, `< b`, `> a`, Indian digit grouping). Lines with name, age, doctor, IDs or dates are dropped before anything else. Each value is marked inside, above or below the report's own range. You get a plain description of what the test measures (`data/report_tests.json`, summarised from MedlinePlus), a department that can read it, questions for the doctor, and the CGHS rate to repeat the test (pinned by hand to an exact CGHS code). **It never diagnoses.** "Far outside the range" (more than 2× the top, or under half the bottom) is labelled as our own rule. The optional LLM only rephrases these facts.
- Three **synthetic** sample reports with fictional names (`data/sample_reports/`, photos in `frontend/public/samples/r*.png`). On these generated photos OCR reads 8 of 8 values and ranges. That is not a real-world accuracy figure.
