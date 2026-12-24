from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import User, HealthProfile, Plan
from ..security import hash_password, verify_password, make_token, current_user, check_rate

router = APIRouter(prefix="/api/auth", tags=["auth"])
CONSENT_VERSION = "2026-12-v1"

def strict_limit(request: Request):
    check_rate(request, 10)

class Creds(BaseModel):
    email: str = Field(..., max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    @field_validator("email")
    @classmethod
    def v(cls, e):
        e = e.strip().lower()
        if "@" not in e or "." not in e.split("@")[-1]:
            raise ValueError("Invalid email")
        return e

class LoginIn(Creds):
    password: str = Field(..., min_length=1, max_length=128)  # a short password is simply wrong, not a form error

@router.post("/register", dependencies=[Depends(strict_limit)])
def register(c: Creds, db: Session = Depends(get_db)):
    if db.query(User).filter_by(email=c.email).first():
        raise HTTPException(409, "Account already exists")
    u = User(email=c.email, password_hash=hash_password(c.password), role="user")  # role never taken from client
    db.add(u); db.commit()
    return {"token": make_token(u.id, u.role)}

@router.post("/login", dependencies=[Depends(strict_limit)])
def login(c: LoginIn, db: Session = Depends(get_db)):
    u = db.query(User).filter_by(email=c.email).first()
    if not u or not verify_password(c.password, u.password_hash):
        raise HTTPException(401, "Wrong email or password")
    return {"token": make_token(u.id, u.role), "role": u.role}

@router.get("/me")
def me(u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.query(HealthProfile).filter_by(user_id=u.id).first()
    return {"id": u.id, "email": u.email, "role": u.role, "has_profile": p is not None,
            "profile": {"home_city": p.home_city, "age_band": p.age_band, "notes": p.notes, "consent_at": p.consent_at.isoformat(), "consent_version": p.consent_version} if p else None}

class ProfileIn(BaseModel):
    consent: bool
    home_city: str = Field("", max_length=40)
    age_band: str = Field("", max_length=20)
    notes: str = Field("", max_length=500)

@router.put("/profile")
def save_profile(body: ProfileIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    if not body.consent:
        raise HTTPException(400, "Consent is required to save a health profile")
    p = db.query(HealthProfile).filter_by(user_id=u.id).first() or HealthProfile(user_id=u.id)
    p.consent_at, p.consent_version = datetime.now(timezone.utc), CONSENT_VERSION
    p.home_city, p.age_band, p.notes = body.home_city, body.age_band, body.notes
    db.add(p); db.commit()
    return {"ok": True}

@router.delete("/profile")
def delete_profile(u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Withdraw consent: deletes the health profile AND all plans (which contain health information)."""
    db.query(HealthProfile).filter_by(user_id=u.id).delete()
    for p in db.query(Plan).filter_by(user_id=u.id).all():
        db.delete(p)
    db.commit()
    return {"deleted": True}

@router.get("/export")
def export(u: User = Depends(current_user), db: Session = Depends(get_db)):
    from .planner import plan_dict
    return {"user": {"email": u.email, "created_at": u.created_at.isoformat()}, "profile": me(u, db)["profile"],
            "plans": [plan_dict(p) for p in db.query(Plan).filter_by(user_id=u.id).all()]}

@router.delete("/me")
def delete_account(u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Real deletion: profile, plans (with expenses, tasks, reminders) and the account row are removed."""
    if u.role == "admin":
        raise HTTPException(400, "Admin account cannot be self-deleted here")
    delete_profile(u, db)
    db.delete(u); db.commit()
    return {"deleted": True}
