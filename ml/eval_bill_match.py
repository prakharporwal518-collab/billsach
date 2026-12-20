"""Evaluate bill-line → CGHS matching on ml/bill_match_eval.csv (real wordings, expected codes checked by hand in the PDF).
expected: a code, a code prefix (e.g. PT = any physiotherapy row), NONE (should be 'No benchmark found'), or alternatives with |."""
import csv, json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.services.bill_match import match  # noqa: E402

def run(verbose=True):
    rates = [dict(r, nabh_rate=float(r["nabh_rate"]), non_nabh_rate=float(r["non_nabh_rate"])) for r in csv.DictReader(open(ROOT / "data/processed/cghs_rates.csv")) if r["tier"] == "Y"]
    A = json.loads((ROOT / "data/assumptions.json").read_text())
    rows = list(csv.DictReader(open(ROOT / "ml/bill_match_eval.csv")))
    ok = 0; res = {"correct": 0, "wrong_match": 0, "missed": 0, "false_match": 0}
    for r in rows:
        m = match(r["description"], rates, "Y", A["match_min_score"]["value"])
        got = m["row"]["code"] if m["row"] else "NONE"
        alts = r["expected"].split("|")
        good = any(got == a or (a != "NONE" and got.startswith(a) and len(a) <= 3) for a in alts)
        if good: res["correct"] += 1
        elif got == "NONE": res["missed"] += 1
        elif "NONE" in alts: res["false_match"] += 1
        else: res["wrong_match"] += 1
        if verbose and not good:
            print(f"  ✗ {r['description']!r}: expected {r['expected']}, got {got} ({m['score']}) {m['row']['name'][:60] if m['row'] else ''}")
    res["n"] = len(rows); res["accuracy"] = round(res["correct"] / len(rows), 3)
    return res

if __name__ == "__main__":
    out = run()
    print(json.dumps(out))
    (ROOT / "ml/bill_match_metrics.json").write_text(json.dumps(out, indent=1))
