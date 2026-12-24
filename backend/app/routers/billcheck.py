import json
from typing import Literal
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from ..config import DATA
from ..db import get_db
from ..security import rate_limit
from ..uploads import read_upload
from ..services import repo
from ..services.bill_match import check_bill, questions
from ..services.ocr import parse_rows

router = APIRouter(prefix="/api/bill", tags=["bill"], dependencies=[Depends(rate_limit)])

@router.get("/samples")
def samples():
    order = {"knee": 0, "cataract": 1, "lscs": 2}
    return sorted((json.loads(p.read_text()) for p in (DATA / "sample_bills").glob("*.json")), key=lambda b: order.get(b["id"], 9))

@router.post("/extract")
async def extract(file: UploadFile = File(...)):
    text, method = await read_upload(file)
    rows = parse_rows(text)
    return {"method": method, "rows": rows, "raw_text": text[:6000],
            "note": "Image processed in memory and discarded. Please check and correct each row before checking."}

class Row(BaseModel):
    description: str = Field(..., max_length=300)
    qty: float = Field(1, ge=0, le=10000)
    unit_price: float = Field(0, ge=0, le=1e8)
    amount: float = Field(0, ge=0, le=1e8)

class CheckIn(BaseModel):
    rows: list[Row] = Field(..., min_length=1, max_length=200)
    city: str
    category: Literal["government", "private_non_nabh", "private_nabh", "private_unstated"] = "private_non_nabh"
    ward: Literal["general", "semi_private", "private"] = "semi_private"
    stated_total: float | None = Field(None, ge=0, le=1e10)
    lang: Literal["en", "hi"] = "en"

@router.post("/check")
def check(body: CheckIn, db: Session = Depends(get_db)):
    c = repo.city(body.city)
    if not c:
        raise HTTPException(404, "Unknown city")
    res = check_bill([r.model_dump() for r in body.rows], c["cghs_tier"], body.category, body.ward, repo.rates(db), repo.assumptions(db), body.stated_total)
    res["questions"] = questions(res, body.lang)
    res["tier"] = c["cghs_tier"]
    res["note_en"] = ("Colours compare each line with the government CGHS benchmark: green up to 1.5x, yellow 1.5-2.5x, red above 2.5x. "
                      "\"Above government benchmark\" is not wrongdoing — private hospitals may legally charge more. Use these to ask polite questions.")
    res["note_hi"] = ("रंग हर लाइन की तुलना सरकारी CGHS मानक से करते हैं: हरा 1.5 गुना तक, पीला 1.5-2.5 गुना, लाल 2.5 गुना से अधिक। "
                      "\"सरकारी मानक से अधिक\" का मतलब गलती नहीं है — निजी अस्पताल कानूनी रूप से अधिक ले सकते हैं। इनसे विनम्र सवाल पूछें।")
    return res
