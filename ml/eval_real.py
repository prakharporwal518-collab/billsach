"""Accuracy of the deployed specialty classifier on sentences written by REAL people.

Input: ml/handwritten_test.csv with columns text,specialty,lang[,source]
  text       how the person described the problem, in their own words (no names, phones or IDs)
  specialty  the department they actually ended up seeing (one of the 13 labels), NOT our model's guess
  lang       hi | en | hinglish
Collect rows with the in-app page /help-test (admin can export them as this CSV) or on paper.
These rows are NEVER used for training: ml/model.joblib is trained on synthetic data only.

  python ml/eval_real.py [path.csv]   -> prints errors, writes ml/real_metrics.json"""
import csv, json, math, pathlib, sys
from collections import Counter, defaultdict
import joblib
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
from keywords import keyword_predict, hybrid_proba  # noqa: E402

CONF_MIN, MARGIN_MIN = 0.45, 0.15  # same rule as backend/app/services/classifier.py
LABELS = {"general_medicine", "orthopaedics", "cardiology", "ophthalmology", "ent", "obgyn", "paediatrics", "general_surgery",
          "urology", "nephrology", "neurology", "dermatology", "psychiatry"}

def wilson(k, n, z=1.96):
    """95% confidence interval for a proportion: honest error bars for a small test set."""
    if n == 0: return [0, 0]
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [round((c - h) / d, 3), round((c + h) / d, 3)]

def acc(k, n):
    return {"correct": k, "n": n, "accuracy": round(k / n, 3) if n else None, "ci95": wilson(k, n)}

def main(path):
    rows = [r for r in csv.DictReader(open(path, encoding="utf-8")) if r.get("text", "").strip() and r.get("specialty", "").strip() in LABELS]
    seen, uniq = set(), []
    for r in rows:  # drop exact duplicates so one sentence cannot count twice
        k = " ".join(r["text"].lower().split())
        if k not in seen: seen.add(k); uniq.append(r)
    rows = uniq
    if not rows:
        print("No labelled rows yet. Fill", path); return None
    m = joblib.load(HERE / "model.joblib")
    hy_ok = mo_ok = kw_ok = top3_ok = asked = sure_ok = 0
    by_lang, by_spec, errors = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0]), []
    for r in rows:
        t, y = r["text"], r["specialty"]
        p = hybrid_proba(m, t); top = sorted(p.items(), key=lambda kv: -kv[1])
        sure = top[0][1] >= CONF_MIN and top[0][1] - top[1][1] >= MARGIN_MIN
        hy = top[0][0]
        hy_ok += hy == y; mo_ok += m.predict([t])[0] == y; kw_ok += keyword_predict(t) == y
        top3_ok += y in [k for k, _ in top[:3]]
        if sure: sure_ok += hy == y
        else: asked += 1
        lg = r.get("lang", "") or "unknown"
        by_lang[lg][0] += hy == y; by_lang[lg][1] += 1
        by_spec[y][0] += hy == y; by_spec[y][1] += 1
        if hy != y: errors.append({"text": t, "expected": y, "got": hy, "confidence": round(top[0][1], 2), "app_would_ask": not sure})
    n = len(rows)
    out = {"n": n, "sources": dict(Counter(r.get("source", "") or "unknown" for r in rows)),
           "hybrid_used_in_app": acc(hy_ok, n), "model": acc(mo_ok, n), "keyword_baseline": acc(kw_ok, n),
           "top3_contains_right_department": acc(top3_ok, n),
           "app_asks_followup_rate": round(asked / n, 3),
           "accuracy_when_app_answers_directly": acc(sure_ok, n - asked),
           "by_language": {k: acc(*v) for k, v in sorted(by_lang.items())},
           "by_specialty": {k: acc(*v) for k, v in sorted(by_spec.items())},
           "note": "Sentences written by real people; label = the department they actually visited. Never used for training. "
                   "ci95 = 95% Wilson interval: with a small n the true accuracy could be anywhere in it."}
    if n < 30: out["warning"] = f"Only {n} sentence{'' if n == 1 else 's'}: too few for a reliable number. Aim for 100+."
    (HERE / "real_metrics.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    for e in errors[:40]:
        print(f"  x [{e['expected']} -> {e['got']} {e['confidence']}{' (asks)' if e['app_would_ask'] else ''}] {e['text'][:90]}")
    print(json.dumps({k: out[k] for k in ("n", "hybrid_used_in_app", "top3_contains_right_department", "app_asks_followup_rate", "accuracy_when_app_answers_directly")}, indent=1))
    return out

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else HERE / "handwritten_test.csv")
