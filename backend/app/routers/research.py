"""Anonymous collection of real people's sentences, to measure the classifier on real wording (ml/eval_real.py).
Consent required; names/phones/IDs masked before saving; no account, IP or device stored. Never used for training."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import ResearchSample
from ..security import check_rate
from ..services import emergency, classifier
from ..services.masking import mask
from .assistant import SPEC

CONSENT_VERSION = "research-v1"
router = APIRouter(prefix="/api/research", tags=["research"])

def slow_limit(request: Request):
    check_rate(request, 10)  # 10 a minute per IP: enough for a person, too few for a spam script

class SampleIn(BaseModel):
    text: str = Field(min_length=8, max_length=300)
    specialty: str
    lang: Literal["hi", "en", "hinglish"]
    consent: bool

@router.post("/sample", dependencies=[Depends(slow_limit)])
def add_sample(body: SampleIn, db: Session = Depends(get_db)):
    if not body.consent:
        raise HTTPException(400, "Consent is required")
    if body.specialty not in SPEC:
        raise HTTPException(400, "Unknown department")
    em = emergency.check(body.text)  # safety first, even on a research form
    text = mask(" ".join(body.text.split()))
    c = classifier.classify(text)  # computed only AFTER the person has given their own answer
    db.add(ResearchSample(text=text, specialty=body.specialty, lang=body.lang, model_guess=c["specialty"], model_sure=c["sure"],
                          consent_version=CONSENT_VERSION))
    db.commit()
    n = db.query(func.count(ResearchSample.id)).scalar()
    return {"saved": True, "total": n, "emergency": em["emergency"], "self_harm": em["self_harm"],
            "model_guess": c["specialty"], "model_guess_en": SPEC[c["specialty"]][0], "model_guess_hi": SPEC[c["specialty"]][1],
            "match": c["specialty"] == body.specialty, "model_sure": c["sure"]}

@router.get("/count")
def count(db: Session = Depends(get_db)):
    return {"total": db.query(func.count(ResearchSample.id)).scalar()}
