"""Help a person fill ml/bill_match_real.csv: for each bill line, show the top 5 CGHS rows to choose from.
The matcher's pick is NOT the answer: a person checks each line against the CGHS PDF and writes the right code
(or NONE if CGHS has no standalone rate, e.g. room rent, nursing, medicines).

  python ml/suggest_codes.py lines.txt            one bill line per row, copied exactly as printed
  python ml/suggest_codes.py lines.txt --bill B3  also writes ml/bill_match_real_draft.csv with an empty 'expected' column"""
import argparse, csv, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend")); sys.path.insert(0, str(ROOT / "ml"))
from app.services.bill_match import candidates  # noqa: E402
from eval_bill_match import load_rates  # noqa: E402

ap = argparse.ArgumentParser(); ap.add_argument("lines"); ap.add_argument("--bill", default="")
a = ap.parse_args()
rates = load_rates()
lines = [l.strip() for l in open(a.lines, encoding="utf-8") if l.strip()]
for l in lines:
    print(f"\n{l}")
    for c in candidates(l, rates, "Y"):
        print(f"   {c['code']:<8} score {c['score']:>3}  Rs {c['non_nabh_rate']:>9,.0f}  p.{c.get('page', ''):<4} {c['name'][:80]}")
    print("   NONE     (no standalone CGHS rate)")
if a.bill:
    out = ROOT / "ml/bill_match_real_draft.csv"
    with open(out, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh); w.writerow(["description", "expected", "bill_id"])
        for l in lines: w.writerow([l, "", a.bill])
    print(f"\nWrote {out}: fill 'expected' by checking the PDF, then append the rows to ml/bill_match_real.csv")
