from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from .config import settings, ROOT
from .db import Base, engine, SessionLocal
from . import models  # noqa: F401
from .services.data_loader import add_missing_columns, seed
from .routers import meta, costs, assistant, billcheck, auth, planner, admin, doctor_guide, research, reports

import logging, os
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app):
    if settings.jwt_secret == "dev-only-change-me" and os.getenv("RENDER"):
        raise RuntimeError("Set JWT_SECRET in the environment")
    if settings.admin_password == "change-me-admin":
        logging.getLogger("billsach").warning("ADMIN_PASSWORD is the default. Set it in .env (locally) or the host's environment settings; on Render admin login stays disabled until you do.")
    Base.metadata.create_all(engine)
    add_missing_columns(engine)
    with SessionLocal() as db:
        seed(db)
    yield

app = FastAPI(title="BillSach API", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
                   allow_methods=["*"], allow_headers=["*"])

@app.middleware("http")
async def limit_body(request: Request, call_next):
    cl = request.headers.get("content-length")
    if cl and int(cl) > settings.max_upload_mb * 1024 * 1024:
        return JSONResponse({"detail": f"File too large (max {settings.max_upload_mb} MB)"}, status_code=413)
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    # Map tiles: OpenStreetMap's tile policy requires a Referer. Send only our origin cross-site, never the path.
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self)"  # "Nearest to me" in Discover
    return resp

@app.exception_handler(RequestValidationError)
async def bad_input(request: Request, exc: RequestValidationError):
    """422 without echoing what was sent: the default reply repeats it (passwords too) and crashes on NaN."""
    return JSONResponse({"detail": [{"loc": list(e.get("loc", ())), "msg": e.get("msg", ""), "type": e.get("type", "")} for e in exc.errors()]}, status_code=422)

for r in (meta, costs, assistant, billcheck, auth, planner, admin, doctor_guide, research, reports):
    app.include_router(r.router)

DIST = ROOT / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path == "api" or path.startswith("api/"):  # an unknown API path is an error, not a page
            raise HTTPException(404, "Not found")
        f = DIST / path
        if path and f.is_file() and DIST in f.resolve().parents:
            return FileResponse(f)
        # Always revalidate the page: a cached copy after a deploy points at script files that no longer exist.
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
