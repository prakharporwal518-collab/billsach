# Real accuracy tests: how the team collects proof

Our current numbers come from sentences and bill lines **we wrote ourselves**. Judges will ask: "How well does it work for real people?"
These three tests answer that. **Never** type in made-up answers: one fake row makes the whole number worthless.

## 1. Real people's words → department (the AI/ML number)

**Goal: 100+ sentences, a mix of Hindi, English and Hinglish.**

1. Share the link **https://billsach-xv9k.onrender.com/help-test** with family, friends, neighbours, college WhatsApp groups.
2. Each person describes a real health problem (theirs or a family member's) in their own words, and picks the department
   they **actually** went to. Not our guess, not what they think is right: where they really went.
3. Admin: open `/admin`, section **Real-world test answers**. Delete anything that is a joke, a test, or obviously wrong.
   Then click **Download CSV**, save it as `ml/handwritten_test.csv`.
4. Run `python ml/eval_real.py`. It prints every miss and writes `ml/real_metrics.json`.
   The `/transparency` page shows the result with a 95% range ("between 61% and 79%").

Tip: in person works best. Sit with 10 people at a chemist's shop or the college gate and let them type on your phone.

## 2. Real bill lines → CGHS code (the Bill Check number)

**Goal: 10+ real bills, 60+ lines.** (Ask family and friends for old bills. Black out names first.)

1. Type each line **exactly as printed** into a text file, one per row (e.g. `lines.txt`).
2. Run `python ml/suggest_codes.py lines.txt --bill B1`. It shows the 5 closest CGHS rows for each line.
3. For each line, check the CGHS 2025 PDF (`data/raw/`) and write the right code in the `expected` column of
   `ml/bill_match_real_draft.csv`. Room rent, nursing, OT, surgeon, medicines → `NONE` (CGHS has no standalone rate).
   The suggestion is **not** the answer: if none of the 5 is right, find the code in the PDF yourself.
4. Append the rows to `ml/bill_match_real.csv` and run `python ml/eval_bill_match.py`.

## 3. Reading real bill photos (the OCR number)

1. Put the bill photos/PDFs (names blacked out) in `data/private/bills/`. This folder is git-ignored: it never leaves your laptop.
2. Write `data/private/bills/key.csv` with `file,description,amount` for every line printed on each bill.
3. Run `python ml/eval_ocr.py`. It says how many lines and amounts Bill Check read correctly.

This test already found a real bug: lines starting with "Total" (e.g. "Total Knee Replacement package") were
being skipped as if they were the bill total. Fixed.

## 4. User feedback (the impact number)

Show the app to 10–15 people. For each, note: did they find a line they wanted to ask the hospital about? Would they use it
again? Write down 2–3 sentences in their own words (with permission, no names). Put the counts on a slide.

## Rules

- Never train on these sets. They are only for testing (`ml/model.joblib` is trained on synthetic data only).
- Never invent rows or "fix" a person's answer to make the AI look right.
- Report the number with its range, even if it is lower than we hoped. An honest 70% beats a suspicious 98%.
