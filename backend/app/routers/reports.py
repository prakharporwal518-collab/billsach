import json
from typing import Literal
from starlette.concurrency import run_in_threadpool
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from ..config import DATA, settings
from ..db import get_db
from ..security import rate_limit
from ..services import llm, repo
from ..services.ocr import extract_text
from ..services.prices import search
from ..services.cost_engine import benchmark_source
from ..services.report import parse_report, summarise

router = APIRouter(prefix="/api", tags=["reports"], dependencies=[Depends(rate_limit)])
ALLOWED = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
Category = Literal["government", "private_non_nabh", "private_nabh", "private_unstated"]

def _tier(city: str) -> str:
    c = repo.city(city)
    if not c:
        raise HTTPException(404, "Unknown city")
    return c["cghs_tier"]

@router.get("/prices")
def prices(q: str = Query(..., min_length=1, max_length=120), city: str = "bhopal", category: Category = "private_non_nabh", db: Session = Depends(get_db)):
    """CGHS rate and an indicative private range for one consultation, test, scan or procedure."""
    return search(q, _tier(city), category, repo.rates(db), repo.assumptions(db))

@router.get("/report/samples")
def report_samples():
    return sorted((json.loads(p.read_text()) for p in (DATA / "sample_reports").glob("*.json")), key=lambda r: r["id"])

@router.post("/report/read")
async def report_read(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED:
        raise HTTPException(415, "Please upload a JPG, PNG, WEBP or PDF")
    data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"File too large (max {settings.max_upload_mb} MB)")
    try:
        text, method = await run_in_threadpool(extract_text, data, file.content_type)
    except ValueError as e:
        raise HTTPException(422, str(e))
    finally:
        del data  # never stored
    return {"method": method, "rows": parse_report(text),
            "note": "Report processed in memory and discarded. Lines with names, age, doctor, IDs or dates are dropped. Please check each value."}

class TextIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=20000)

@router.post("/report/read-text")
def report_read_text(body: TextIn):
    return {"method": "text", "rows": parse_report(body.text)}

class TestRow(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    value: float = Field(..., ge=0, le=1e7)
    unit: str = Field("", max_length=30)
    low: float | None = Field(None, ge=0, le=1e7)
    high: float | None = Field(None, ge=0, le=1e7)

class SummaryIn(BaseModel):
    rows: list[TestRow] = Field(..., min_length=1, max_length=80)
    lang: Literal["en", "hi"] = "en"
    city: str = "bhopal"

@router.post("/report/summary")
def report_summary(body: SummaryIn, db: Session = Depends(get_db)):
    tier, R, A = _tier(body.city), repo.rates(db), repo.assumptions(db)
    s = summarise([r.model_dump() for r in body.rows], body.lang)
    for row in s["rows"]:  # what a repeat of this test costs: the CGHS row pinned by hand for this test, never a guess
        code = row.pop("cghs_code", None)
        hit = next((r for r in R if r["tier"] == tier and r["code"] == code), None) if code and row["status"] != "within" else None
        row["repeat_cost"] = {"code": hit["code"], "name": hit["name"], "rate": hit["non_nabh_rate"], "confidence": "high", **benchmark_source(hit)} if hit else None
    fb = " ".join([s["headline"], *s["points"][:3]])
    s["message"], s["engine"] = llm.rephrase({"summary": s["headline"], "values_outside_report_range": s["points"],
                                              "note": "not a diagnosis; compare only with the range printed on the report"}, fb, body.lang)
    return s
