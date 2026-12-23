"""Evaluate bill-line -> CGHS matching. Expected codes are checked by hand in the CGHS PDF.
expected: a code, a code prefix (e.g. PT = any physiotherapy row), NONE (should be 'No benchmark found'), or alternatives with |.

Sets (ml/):
  bill_match_eval.csv  dev set, used to tune abbreviations and penalties (optimistic)
  bill_match_test.csv  held-out set, written after tuning and never tuned on
  bill_match_real.csv  lines copied exactly as printed on REAL bills (description,expected,bill_id). Never tune on it.
Run: python ml/eval_bill_match.py            (all sets, writes ml/bill_match_metrics.json)
     python ml/eval_bill_match.py --set real (one set, prints every miss)"""
import argparse, csv, json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.services.bill_match import match, is_package_component  # noqa: E402

SETS = {"dev": ("bill_match_eval.csv", "dev_set_used_for_tuning"), "test": ("bill_match_test.csv", "held_out_test_written_after_tuning"),
        "real": ("bill_match_real.csv", "real_bill_lines")}
NOTE = ("Expected codes were checked by hand against the CGHS 2025 Y-city PDF. Chest X-ray accepts RI034 or RI035 (same rate). The dev set was used to tune "
        "abbreviations and penalties, so its score is optimistic; the held-out test was written after tuning and not tuned on. Real bill lines are copied "
        "exactly as printed on real hospital bills (names removed) and were never used for tuning.")

def load_rates():
    return [dict(r, nabh_rate=float(r["nabh_rate"]), non_nabh_rate=float(r["non_nabh_rate"])) for r in csv.DictReader(open(ROOT / "data/processed/cghs_rates.csv")) if r["tier"] == "Y"]

def run(path, rates=None, verbose=True, as_app=False):
    rates = rates or load_rates()
    A = json.loads((ROOT / "data/assumptions.json").read_text())
    rows = [r for r in csv.DictReader(open(path)) if r.get("description", "").strip() and r.get("expected", "").strip()]
    if not rows:
        return None
    res = {"correct": 0, "wrong_match": 0, "missed": 0, "false_match": 0}
    for r in rows:
        if as_app and is_package_component(r["description"]):  # same guard as Bill Check: room, nursing, OT... never fuzzy-matched
            m = {"row": None, "score": 0}
        else:
            m = match(r["description"], rates, "Y", A["match_min_score"]["value"])
        got = m["row"]["code"] if m["row"] else "NONE"
        alts = [a.strip() for a in r["expected"].split("|")]
        good = any(got == a or (a != "NONE" and got.startswith(a) and len(a) <= 3) for a in alts)
        if good: res["correct"] += 1
        elif got == "NONE": res["missed"] += 1
        elif "NONE" in alts: res["false_match"] += 1
        else: res["wrong_match"] += 1
        if verbose and not good:
            print(f"  x {r['description']!r}: expected {r['expected']}, got {got} ({m['score']}) {m['row']['name'][:60] if m['row'] else ''}")
    res["n"] = len(rows); res["accuracy"] = round(res["correct"] / len(rows), 3)
    if "bill_id" in rows[0]:
        res["bills"] = len({r["bill_id"] for r in rows if r.get("bill_id")})
    return res

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--set", choices=list(SETS)); a = ap.parse_args()
    rates = load_rates()
    if a.set:
        f, _ = SETS[a.set]; print(json.dumps(run(ROOT / "ml" / f, rates, as_app=a.set == "real")))
    else:
        out = {}
        for k, (f, key) in SETS.items():
            print(f"[{k}] {f}")
            p = ROOT / "ml" / f
            r = run(p, rates, as_app=k == "real") if p.exists() else None
            if r: out[key] = r; print("  ", json.dumps(r))
            else: print("   empty")
        out["note"] = NOTE
        (ROOT / "ml/bill_match_metrics.json").write_text(json.dumps(out, indent=1))
