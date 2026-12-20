import sys, pathlib, joblib
from ..config import ROOT
sys.path.insert(0, str(ROOT / "ml"))
from keywords import hybrid_proba  # noqa: E402

_model = None
def model():
    global _model
    if _model is None:
        _model = joblib.load(ROOT / "ml" / "model.joblib")
    return _model

CONF_MIN, MARGIN_MIN = 0.45, 0.15

def classify(text: str) -> dict:
    p = hybrid_proba(model(), text)
    top = sorted(p.items(), key=lambda kv: -kv[1])[:3]
    sure = top[0][1] >= CONF_MIN and (top[0][1] - top[1][1]) >= MARGIN_MIN
    return {"specialty": top[0][0], "confidence": round(top[0][1], 2), "top3": [{"specialty": k, "score": round(v, 2)} for k, v in top], "sure": sure}
