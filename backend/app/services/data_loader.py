"""Loads reference data into the DB. Real data (data/processed) wins over placeholder (data/placeholder)."""
import csv, json, os
from sqlalchemy.orm import Session
from ..config import DATA
from ..models import Hospital, CghsRate, Setting, DataSource, User
from ..security import hash_password, verify_password
from ..config import settings

def _pick(name):
    real = DATA / "processed" / name
    if real.exists() and real.stat().st_size > 100:
        return real, False
    return DATA / "placeholder" / name, True

def _num(v):
    try:
        return float(v) if v not in ("", None) else None
    except ValueError:
        return None

def load_assumptions():
    a = json.loads((DATA / "assumptions.json").read_text())
    wr = DATA / "processed" / "ward_rules.json"
    if wr.exists():  # ward rules extracted from the CGHS document itself
        rules = json.loads(wr.read_text())
        y = rules.get("Y") or {}
        if y.get("general") and y.get("private"):
            a["ward_multipliers"].update({"general": y["general"], "private": y["private"], "verified": True,
                                          "_source": "Extracted from CGHS PDF text (data/processed/ward_rules.json)"})
    return a

NEW_HOSPITAL_COLUMNS = {"facility_type": "VARCHAR(40)", "facility_basis": "VARCHAR(20)", "services": "TEXT", "location_precision": "VARCHAR(10)"}

def add_missing_columns(engine):
    """create_all() never alters an existing table. Databases created before these columns existed (Render's Postgres)
    get them added here; values stay NULL until seed() backfills them from hospitals.csv."""
    from sqlalchemy import inspect, text
    have = {c["name"] for c in inspect(engine).get_columns("hospitals")}
    with engine.begin() as con:
        for name, typ in NEW_HOSPITAL_COLUMNS.items():
            if name not in have:
                con.execute(text(f"ALTER TABLE hospitals ADD COLUMN {name} {typ}"))

def _hospital_extra(r: dict) -> dict:
    return {"facility_type": r.get("facility_type") or "Not available", "facility_basis": r.get("facility_basis", ""),
            "services": r.get("services") or "Not available", "location_precision": r.get("location_precision") or "exact"}

def seed(db: Session, force: bool = False):
    # Real data appeared since the last start (e.g. after running the parsers)? Replace the placeholder automatically.
    def upgrade(name, file):
        src = db.get(DataSource, name)
        return bool(src and src.is_placeholder and not _pick(file)[1])
    force_rates = force or upgrade("cghs_rates", "cghs_rates.csv")
    force_hosp = force or upgrade("hospitals", "hospitals.csv")
    if force_rates or db.query(CghsRate).count() == 0:
        db.query(CghsRate).delete()
        path, ph = _pick("cghs_rates.csv")
        with open(path, newline="") as fh:
            rows = list(csv.DictReader(fh))
        for r in rows:
            db.add(CghsRate(code=r["code"], name=r["name"], specialty=r.get("specialty", ""), tier=r["tier"],
                            nabh_rate=_num(r.get("nabh_rate")), non_nabh_rate=_num(r.get("non_nabh_rate")),
                            page=str(r.get("page", "")), source=r.get("source", ""), is_placeholder=ph))
        db.merge(DataSource(name="cghs_rates", is_placeholder=ph, rows=len(rows),
                            description="CGHS 2025 rate lists (Y = Tier II, Z = Tier III)" if not ph else "PLACEHOLDER rates (fictional) — upload CGHS PDFs to data/raw"))
    if force_hosp or db.query(Hospital).count() == 0:
        db.query(Hospital).delete()
        path, ph = _pick("hospitals.csv")
        with open(path, newline="") as fh:
            rows = list(csv.DictReader(fh))
        for r in rows:
            db.add(Hospital(id=r["id"], name=r["name"], city=r["city"], district=r["district"], lat=float(r["lat"]), lon=float(r["lon"]),
                            category=r["category"], specialties=r["specialties"], emergency_24x7=r["emergency_24x7"], nabh=r["nabh"],
                            phone=r["phone"], address=r["address"], source=r["source"], is_placeholder=ph, **_hospital_extra(r)))
        db.merge(DataSource(name="hospitals", is_placeholder=ph, rows=len(rows),
                            description="National Hospital Directory (5 districts)" if not ph else "PLACEHOLDER hospitals (fictional) — upload directory CSV to data/raw"))
    elif db.query(Hospital).filter((Hospital.facility_basis.is_(None)) | (Hospital.location_precision.is_(None))).count():
        # Rows loaded before facility type / services existed: fill them in from the current file, by id.
        # Specialties are refreshed too (the loader's keyword matching was corrected at the same time); admin-added rows are not in the file and stay as they are.
        path, ph = _pick("hospitals.csv")
        with open(path, newline="") as fh:
            by_id = {r["id"]: r for r in csv.DictReader(fh)}
        for h in db.query(Hospital).filter((Hospital.facility_basis.is_(None)) | (Hospital.location_precision.is_(None))).all():
            r = by_id.get(h.id)
            for k, v in (_hospital_extra(r) if r else {"facility_type": "Not available", "facility_basis": "", "services": "Not available", "location_precision": "exact"}).items():
                setattr(h, k, v)
            if r:
                h.specialties = r["specialties"]
    a = db.get(Setting, "assumptions")
    if a is not None:  # new categories added to assumptions.json reach databases that already hold an older copy
        missing = {k: v for k, v in load_assumptions()["category_multipliers"].items() if k not in a.value["category_multipliers"]}
        if missing:
            a.value = {**a.value, "category_multipliers": {**a.value["category_multipliers"], **missing}}
    if a is not None and (DATA / "processed" / "ward_rules.json").exists() and not a.value["ward_multipliers"].get("verified"):
        v = dict(a.value); v["ward_multipliers"] = load_assumptions()["ward_multipliers"]; a.value = v  # adopt ward rules read from the PDF
    if force or a is None:
        db.merge(Setting(key="assumptions", value=load_assumptions(), updated_by="seed"))
    sync_admin(db)
    db.commit()

DEFAULT_ADMIN_PASSWORD = "change-me-admin"

def sync_admin(db: Session):
    """Keep the admin account in step with ADMIN_PASSWORD.
    Changing ADMIN_PASSWORD and restarting updates the password. On a public deploy
    (RENDER set) the published default password is never accepted: admin login stays
    disabled until a real ADMIN_PASSWORD is set."""
    default = settings.admin_password == DEFAULT_ADMIN_PASSWORD
    usable = not (default and os.getenv("RENDER"))
    admin = db.query(User).filter_by(email=settings.admin_email).first()
    if admin is None:
        if usable:
            db.add(User(email=settings.admin_email, password_hash=hash_password(settings.admin_password), role="admin"))
        return
    if not usable:
        admin.password_hash = "!disabled"
    elif admin.password_hash == "!disabled" or not verify_password(settings.admin_password, admin.password_hash):
        admin.password_hash = hash_password(settings.admin_password)
    admin.role = "admin"

def treatments():
    return json.loads((DATA / "treatments.json").read_text())["treatments"]

def cities():
    return json.loads((DATA / "cities.json").read_text())["cities"]
