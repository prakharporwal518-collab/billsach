import json, math
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import Response
from pydantic import BaseModel, Field, ValidationError, field_validator
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import User, Plan, Expense, Task, Reminder, HealthProfile
from ..security import current_user, rate_limit

router = APIRouter(prefix="/api/plans", tags=["planner"], dependencies=[Depends(rate_limit)])
CHECKLIST = {"en": ["Carry Aadhaar / ID and Ayushman card (if any)", "Carry all previous reports and prescriptions", "Ask for a written, itemised estimate",
                    "Ask what the package includes (room, medicines, implants, tests)", "Ask about cashless / scheme coverage", "Arrange an attendant and stay",
                    "Keep all bills and receipts"],
             "hi": ["आधार / पहचान पत्र और आयुष्मान कार्ड (यदि हो) रखें", "पुरानी सभी रिपोर्ट और पर्चे रखें", "लिखित, विस्तृत अनुमान माँगें",
                    "पूछें पैकेज में क्या शामिल है (कमरा, दवाएँ, इम्प्लांट, जाँचें)", "कैशलेस / योजना कवरेज के बारे में पूछें", "साथ जाने वाले और ठहरने की व्यवस्था करें",
                    "सभी बिल और रसीदें संभालकर रखें"]}

def plan_dict(p: Plan) -> dict:
    return {"id": p.id, "title": p.title, "treatment_id": p.treatment_id, "city": p.city, "hospital_label": p.hospital_label, "budget": p.budget,
            "estimate": p.estimate, "created_at": p.created_at.isoformat(),
            "expenses": [{"id": e.id, "label": e.label, "planned": e.planned, "paid": e.paid} for e in p.expenses],
            "tasks": [{"id": t.id, "text": t.text, "done": t.done} for t in p.tasks],
            "reminders": sorted([{"id": r.id, "title": r.title, "at": (r.at if r.at.tzinfo else r.at.replace(tzinfo=timezone.utc)).isoformat(), "kind": r.kind, "note": r.note} for r in p.reminders], key=lambda r: r["at"]),
            "planned_total": sum(e.planned for e in p.expenses), "paid_total": sum(e.paid for e in p.expenses)}

def own(db, u, pid) -> Plan:
    p = db.get(Plan, pid)
    if not p or p.user_id != u.id:
        raise HTTPException(404, "Plan not found")
    return p

PARTS = ("medical", "travel", "stay", "food", "lost_wages")

class PlanIn(BaseModel):
    title: str = Field(..., max_length=200)
    treatment_id: str = Field("", max_length=60)
    city: str = Field("", max_length=40)
    hospital_label: str = Field("", max_length=300)
    budget: float = Field(0, ge=0, le=1e9)
    estimate: dict = {}
    lang: str = "en"

    @field_validator("estimate")
    @classmethod
    def plain_numbers(cls, e: dict):
        for k in PARTS:
            v = e.get(k)
            v = v.get("typical") if isinstance(v, dict) else v
            if v is not None and (isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not 0 <= v <= 1e9):
                raise ValueError(f"{k} must be an amount in rupees")
        if len(json.dumps(e)) > 20000:
            raise ValueError("Estimate is too large")
        return e

@router.get("")
def list_plans(u: User = Depends(current_user), db: Session = Depends(get_db)):
    return [plan_dict(p) for p in db.query(Plan).filter_by(user_id=u.id).order_by(Plan.created_at.desc()).all()]

@router.post("")
def create(body: PlanIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    if not db.query(HealthProfile).filter_by(user_id=u.id).first():
        raise HTTPException(403, "Please give consent before saving health information")
    p = Plan(user_id=u.id, title=body.title, treatment_id=body.treatment_id, city=body.city, hospital_label=body.hospital_label,
             budget=body.budget, estimate=body.estimate)
    hi = body.lang == "hi"
    names = {"medical": "इलाज (अनुमान)" if hi else "Treatment (estimate)", "travel": "यात्रा" if hi else "Travel", "stay": "ठहरना" if hi else "Stay",
             "food": "खाना" if hi else "Food", "lost_wages": "मज़दूरी का नुकसान" if hi else "Lost wages"}
    for k, label in names.items():
        v = body.estimate.get(k)
        v = v.get("typical") if isinstance(v, dict) else v
        if v:
            p.expenses.append(Expense(label=label, planned=float(v), paid=0))
    for t in CHECKLIST["hi" if hi else "en"]:
        p.tasks.append(Task(text=t))
    db.add(p); db.commit()
    return plan_dict(p)

@router.get("/{pid}")
def get_plan(pid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    return plan_dict(own(db, u, pid))

class PlanPatch(BaseModel):
    title: str | None = Field(None, max_length=200)
    budget: float | None = Field(None, ge=0, le=1e9)

@router.patch("/{pid}")
def patch_plan(pid: int, body: PlanPatch, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = own(db, u, pid)
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    db.commit(); return plan_dict(p)

@router.delete("/{pid}")
def delete_plan(pid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(own(db, u, pid)); db.commit(); return {"deleted": True}

class ExpenseIn(BaseModel):
    label: str = Field(..., min_length=1, max_length=200)
    planned: float = Field(0, ge=0, le=1e9)
    paid: float = Field(0, ge=0, le=1e9)

class TaskIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=300)
    done: bool = False

IST = timezone(timedelta(hours=5, minutes=30))

class ReminderIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    at: datetime

    @field_validator("at")
    @classmethod
    def to_utc(cls, v: datetime):  # store naive UTC (SQLite drops tz); naive input is treated as IST
        if not 2000 <= v.year <= 2100:
            raise ValueError("Please choose a valid date")
        return (v if v.tzinfo else v.replace(tzinfo=IST)).astimezone(timezone.utc).replace(tzinfo=None)
    kind: str = Field("appointment", max_length=20)
    note: str = Field("", max_length=500)

CHILD = {"expenses": (Expense, ExpenseIn), "tasks": (Task, TaskIn), "reminders": (Reminder, ReminderIn)}

def _parse(S, data: dict) -> dict:
    """The item type is only known from the path, so we validate here and answer 422 like any other form error."""
    try:
        return S(**data).model_dump()
    except ValidationError as e:
        raise RequestValidationError(e.errors())

def _child(kind):
    if kind not in CHILD:
        raise HTTPException(404, "Unknown item type")
    return CHILD[kind]

@router.post("/{pid}/{kind}")
def add_child(pid: int, kind: str, body: dict, u: User = Depends(current_user), db: Session = Depends(get_db)):
    M, S = _child(kind); p = own(db, u, pid)
    data = _parse(S, body)
    getattr(p, kind).append(M(**data)); db.commit(); return plan_dict(p)

@router.patch("/{pid}/{kind}/{cid}")
def edit_child(pid: int, kind: str, cid: int, body: dict, u: User = Depends(current_user), db: Session = Depends(get_db)):
    M, S = _child(kind); p = own(db, u, pid)
    obj = db.get(M, cid)
    if not obj or obj.plan_id != p.id:
        raise HTTPException(404, "Not found")
    cur = {k: getattr(obj, k) for k in S.model_fields}
    if isinstance(cur.get("at"), datetime) and not cur["at"].tzinfo:
        cur["at"] = cur["at"].replace(tzinfo=timezone.utc)  # stored as UTC; without this it would be read again as IST and move by 5:30
    for k, v in _parse(S, {**cur, **body}).items():
        setattr(obj, k, v)
    db.commit(); return plan_dict(p)

@router.delete("/{pid}/{kind}/{cid}")
def del_child(pid: int, kind: str, cid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    M, _ = _child(kind); p = own(db, u, pid)
    obj = db.get(M, cid)
    if not obj or obj.plan_id != p.id:
        raise HTTPException(404, "Not found")
    db.delete(obj); db.commit(); db.refresh(p); return plan_dict(p)

def _esc(s: str) -> str:
    return s.replace("\r", "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

@router.get("/{pid}/ics")
def ics(pid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = own(db, u, pid)
    fmt = lambda d: (d if d.tzinfo else d.replace(tzinfo=timezone.utc)).astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    now = fmt(datetime.now(timezone.utc))
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BillSach//Planner//EN", "CALSCALE:GREGORIAN"]
    for r in p.reminders:
        L += ["BEGIN:VEVENT", f"UID:billsach-{p.id}-{r.id}@billsach", f"DTSTAMP:{now}", f"DTSTART:{fmt(r.at)}", f"DTEND:{fmt(r.at + timedelta(hours=1))}",
              f"SUMMARY:{_esc(r.title)}", f"DESCRIPTION:{_esc(r.note or p.title)}",
              "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", f"DESCRIPTION:{_esc(r.title)}", "END:VALARM", "END:VEVENT"]
    L.append("END:VCALENDAR")
    return Response("\r\n".join(L) + "\r\n", media_type="text/calendar", headers={"Content-Disposition": f'attachment; filename="billsach-plan-{p.id}.ics"'})
