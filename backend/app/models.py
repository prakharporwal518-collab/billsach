from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base

def now():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default="user")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class HealthProfile(Base):
    __tablename__ = "health_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    consent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    consent_version: Mapped[str] = mapped_column(String(20))
    home_city: Mapped[str] = mapped_column(String(40), default="")
    age_band: Mapped[str] = mapped_column(String(20), default="")
    notes: Mapped[str] = mapped_column(Text, default="")

class Hospital(Base):
    __tablename__ = "hospitals"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(40), index=True)
    district: Mapped[str] = mapped_column(String(60))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    category: Mapped[str] = mapped_column(String(40))
    specialties: Mapped[str] = mapped_column(Text, default="")
    emergency_24x7: Mapped[str] = mapped_column(String(20), default="Not available")
    nabh: Mapped[str] = mapped_column(String(100), default="Not available")
    phone: Mapped[str] = mapped_column(String(100), default="Not available")
    address: Mapped[str] = mapped_column(Text, default="Not available")
    # hospital / clinic / dispensary / chc / medical_college / diagnostic, or "Not available"
    facility_type: Mapped[str | None] = mapped_column(String(40), default="Not available", nullable=True)
    # where facility_type came from: "directory" (its care-type field) or "name" (the official name says it); NULL = not loaded yet
    facility_basis: Mapped[str | None] = mapped_column(String(20), default="", nullable=True)
    services: Mapped[str | None] = mapped_column(Text, default="Not available", nullable=True)
    # "exact" = the directory's own point; "city" = the directory only placed it at the city centre, so distance is unknown
    location_precision: Mapped[str | None] = mapped_column(String(10), default="exact", nullable=True)
    source: Mapped[str] = mapped_column(String(200))
    is_placeholder: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class CghsRate(Base):
    __tablename__ = "cghs_rates"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), index=True)
    name: Mapped[str] = mapped_column(Text)
    specialty: Mapped[str] = mapped_column(String(60))
    tier: Mapped[str] = mapped_column(String(2), index=True)
    nabh_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    non_nabh_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    page: Mapped[str] = mapped_column(String(10), default="")
    source: Mapped[str] = mapped_column(String(200))
    is_placeholder: Mapped[bool] = mapped_column(Boolean, default=False)

class Setting(Base):
    """Key/value store for admin-editable assumptions."""
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_by: Mapped[str] = mapped_column(String(200), default="seed")

class DataSource(Base):
    __tablename__ = "data_sources"
    name: Mapped[str] = mapped_column(String(60), primary_key=True)
    description: Mapped[str] = mapped_column(Text)
    is_placeholder: Mapped[bool] = mapped_column(Boolean)
    rows: Mapped[int] = mapped_column(Integer)
    loaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class Plan(Base):
    __tablename__ = "plans"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    treatment_id: Mapped[str] = mapped_column(String(60), default="")
    city: Mapped[str] = mapped_column(String(40), default="")
    hospital_label: Mapped[str] = mapped_column(String(300), default="")
    budget: Mapped[float] = mapped_column(Float, default=0)
    estimate: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    expenses: Mapped[list["Expense"]] = relationship(cascade="all, delete-orphan")
    tasks: Mapped[list["Task"]] = relationship(cascade="all, delete-orphan")
    reminders: Mapped[list["Reminder"]] = relationship(cascade="all, delete-orphan")

class Expense(Base):
    __tablename__ = "expenses"
    id: Mapped[int] = mapped_column(primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(200))
    planned: Mapped[float] = mapped_column(Float, default=0)
    paid: Mapped[float] = mapped_column(Float, default=0)

class Task(Base):
    __tablename__ = "tasks"
    id: Mapped[int] = mapped_column(primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(300))
    done: Mapped[bool] = mapped_column(Boolean, default=False)

class Reminder(Base):
    __tablename__ = "reminders"
    id: Mapped[int] = mapped_column(primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    kind: Mapped[str] = mapped_column(String(20), default="appointment")
    note: Mapped[str] = mapped_column(Text, default="")

class ResearchSample(Base):
    """An anonymous, consented sentence for measuring real-world accuracy. Never used for training.
    label = the department the person actually visited, chosen by them (not our model's guess)."""
    __tablename__ = "research_samples"
    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str] = mapped_column(Text)           # masked before saving
    specialty: Mapped[str] = mapped_column(String(40))
    lang: Mapped[str] = mapped_column(String(10))
    model_guess: Mapped[str] = mapped_column(String(40), default="")
    model_sure: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_version: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
