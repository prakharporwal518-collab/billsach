"""How well does Bill Check READ real bills? (OCR + row parsing, before any matching.)

Put photos/PDFs of real bills (with consent, names blacked out) in data/private/bills/  <- git-ignored, never committed.
Next to them, data/private/bills/key.csv lists what is really printed on each bill:
  file,description,amount
  bill1.jpg,CBC,350
  bill1.jpg,USG Whole Abdomen,1200
Then: python ml/eval_ocr.py  -> per bill and overall: lines found, amounts read right. Writes ml/ocr_metrics.json (numbers only, no text)."""
import csv, json, pathlib, sys
from collections import defaultdict
from rapidfuzz import fuzz
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.services.ocr import extract_text, parse_rows  # noqa: E402

DIR = ROOT / "data/private/bills"

def main():
    key = DIR / "key.csv"
    if not key.exists():
        print(f"Add bills and {key} first (see the docstring)."); return None
    want = defaultdict(list)
    for r in csv.DictReader(open(key, encoding="utf-8")):
        if r.get("file") and r.get("description"):
            want[r["file"]].append((r["description"], float(str(r.get("amount") or 0).replace(",", "") or 0)))
    tot_lines = found = amt_ok = 0; per = []
    for f, lines in sorted(want.items()):
        p = DIR / f
        if not p.exists():
            print("missing", f); continue
        data = p.read_bytes()
        text, how = extract_text(data, "application/pdf" if p.suffix.lower() == ".pdf" else "image/jpeg")
        rows = parse_rows(text)
        b_found = b_amt = 0
        for desc, amount in lines:
            best = max(rows, key=lambda r: fuzz.token_set_ratio(desc.lower(), r["description"].lower()), default=None)
            if best and fuzz.token_set_ratio(desc.lower(), best["description"].lower()) >= 80:
                b_found += 1
                b_amt += abs(best["amount"] - amount) < 1
            else:
                print(f"  {f}: not read -> {desc!r}")
        per.append({"bill": f, "method": how, "lines": len(lines), "found": b_found, "amount_right": b_amt})
        tot_lines += len(lines); found += b_found; amt_ok += b_amt
        print(f"{f}: {b_found}/{len(lines)} lines found, {b_amt} amounts right ({how})")
    if not tot_lines: return None
    out = {"bills": len(per), "lines": tot_lines, "line_recall": round(found / tot_lines, 3), "amount_accuracy": round(amt_ok / tot_lines, 3),
           "per_bill": [{k: v for k, v in b.items() if k != "bill"} for b in per],
           "note": "Real bills with consent, names removed, kept only on the evaluator's computer. Users can correct every row in Bill Check before the check runs."}
    (ROOT / "ml/ocr_metrics.json").write_text(json.dumps(out, indent=1))
    print(json.dumps({k: out[k] for k in ("bills", "lines", "line_recall", "amount_accuracy")}))
    return out

if __name__ == "__main__":
    main()
