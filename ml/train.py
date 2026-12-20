"""Train TF-IDF + logistic regression specialty classifier; compare with keyword baseline.
Split by template_group (GroupShuffleSplit) so test templates are never seen in training."""
import csv, json, pathlib, sys
import joblib, numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, classification_report, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline, make_union
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
from keywords import keyword_predict, hybrid_proba
import generate_data

def load(p):
    with open(p, newline="") as fh:
        return list(csv.DictReader(fh))

def build():
    return make_pipeline(make_union(TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=1),
                                    TfidfVectorizer(analyzer="word", ngram_range=(1, 2), sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")),
                         LogisticRegression(max_iter=3000))

def evaluate(model, X, y):
    pred = model.predict(X); kw = [keyword_predict(x) for x in X]
    hy = [max((d := hybrid_proba(model, x)), key=d.get) for x in X]
    return {"n": len(y), "hybrid_used_in_app": {"accuracy": round(accuracy_score(y, hy), 3), "macro_f1": round(f1_score(y, hy, average="macro"), 3)}, "model": {"accuracy": round(accuracy_score(y, pred), 3), "macro_f1": round(f1_score(y, pred, average="macro"), 3)},
            "keyword_baseline": {"accuracy": round(accuracy_score(y, kw), 3), "macro_f1": round(f1_score(y, kw, average="macro"), 3)}}, pred

def main():
    generate_data.main()
    rows = load(HERE / "synthetic.csv")
    X = np.array([r["text"] for r in rows]); y = np.array([r["specialty"] for r in rows]); g = np.array([r["template_group"] for r in rows])
    tr, te = next(GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=42).split(X, y, g))
    m = build().fit(X[tr], y[tr])
    res, pred = evaluate(m, list(X[te]), list(y[te]))
    labels = sorted(set(y))
    metrics = {"trained_on": int(len(tr)), "split": "GroupShuffleSplit by template_group (30% of templates held out)",
               "test_templates": sorted(set(g[te].tolist())), "synthetic_test": res,
               "per_class_f1": {k: round(v["f1-score"], 3) for k, v in classification_report(y[te], pred, output_dict=True).items() if k in labels},
               "labels": labels, "confusion_matrix": confusion_matrix(y[te], pred, labels=labels).tolist(),
               "caveat": "Keyword lists were written by us with knowledge of the symptom vocabulary, so the keyword baseline is optimistic. Synthetic, template-generated data. Real-world accuracy is unknown until the handwritten test set is filled."}
    # Harder, more honest check: hold out whole symptom phrases (index-aligned across languages), unseen templates too.
    pg = np.array([r["phrase_group"] for r in rows])
    held = {p for p in set(pg) if int(p.split("|")[1]) % 3 == 0}
    mask_te = np.array([(p in held) and (gg in set(g[te].tolist())) for p, gg in zip(pg, g)])
    mask_tr = np.array([(p not in held) and (gg not in set(g[te].tolist())) for p, gg in zip(pg, g)])
    m2 = build().fit(X[mask_tr], y[mask_tr])
    metrics["unseen_phrases_test"], _ = evaluate(m2, list(X[mask_te]), list(y[mask_te]))
    metrics["unseen_phrases_note"] = "Train and test share NO symptom phrase and NO template: closest proxy for new wording."
    hw = load(HERE / "handwritten_test.csv")
    hw = [r for r in hw if r.get("text") and r.get("specialty")]
    if hw:
        metrics["handwritten_test"], _ = evaluate(m, [r["text"] for r in hw], [r["specialty"] for r in hw])
    else:
        metrics["handwritten_test"] = "empty — fill ml/handwritten_test.csv (text,specialty,lang) and re-run"
    final = build().fit(X, y)  # deploy model uses all synthetic data
    joblib.dump(final, HERE / "model.joblib")
    (HERE / "metrics.json").write_text(json.dumps(metrics, indent=1, ensure_ascii=False))
    print(json.dumps({k: metrics[k] for k in ("synthetic_test", "unseen_phrases_test", "handwritten_test")}, indent=1))

if __name__ == "__main__":
    main()
