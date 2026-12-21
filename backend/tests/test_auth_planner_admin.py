import os
def auth(client, email="u1@example.com"):
    r = client.post("/api/auth/register", json={"email": email, "password": "secret123"})
    if r.status_code == 409:
        r = client.post("/api/auth/login", json={"email": email, "password": "secret123"})
    return {"Authorization": "Bearer " + r.json()["token"]}

def test_register_role_not_settable(client):
    r = client.post("/api/auth/register", json={"email": "x@example.com", "password": "secret123", "role": "admin"})
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert client.get("/api/auth/me", headers=h).json()["role"] == "user"
    assert client.get("/api/admin/freshness", headers=h).status_code == 403
    assert client.get("/api/admin/freshness").status_code == 401

def test_wrong_password(client):
    auth(client, "w@example.com")
    assert client.post("/api/auth/login", json={"email": "w@example.com", "password": "nopenope1"}).status_code == 401

def test_plan_needs_consent_and_full_flow(client):
    h = auth(client)
    assert client.post("/api/plans", json={"title": "TKR"}, headers=h).status_code == 403
    assert client.put("/api/auth/profile", json={"consent": False}, headers=h).status_code == 400
    assert client.put("/api/auth/profile", json={"consent": True, "home_city": "vidisha"}, headers=h).status_code == 200
    p = client.post("/api/plans", json={"title": "TKR", "budget": 200000, "estimate": {"medical": {"typical": 120000}, "travel": 500}}, headers=h).json()
    assert p["planned_total"] == 120500 and len(p["tasks"]) >= 5
    p = client.post(f"/api/plans/{p['id']}/reminders", json={"title": "Surgery, Bhopal", "at": "2027-01-10T09:00:00+05:30"}, headers=h).json()
    eid = p["expenses"][0]["id"]
    p = client.patch(f"/api/plans/{p['id']}/expenses/{eid}", json={"paid": 50000}, headers=h).json()
    assert p["paid_total"] == 50000
    ics = client.get(f"/api/plans/{p['id']}/ics", headers=h).text
    assert "BEGIN:VEVENT" in ics and "DTSTART:20270110T033000Z" in ics
    other = auth(client, "other@example.com")
    assert client.get(f"/api/plans/{p['id']}", headers=other).status_code == 404
    assert client.delete("/api/auth/me", headers=h).json()["deleted"]
    assert client.get("/api/auth/me", headers=h).status_code == 401

def test_admin(client):
    r = client.post("/api/auth/login", json={"email": "admin@billsach.local", "password": "change-me-admin"}).json()
    h = {"Authorization": "Bearer " + r["token"]}
    f = client.get("/api/admin/freshness", headers=h).json()
    assert f["counts"]["hospitals"] > 0
    a = client.get("/api/admin/assumptions", headers=h).json()["value"]
    a["food_per_person_per_day"]["value"] = 350
    assert client.put("/api/admin/assumptions", json=a, headers=h).status_code == 200
    a["new_key"] = 1
    assert client.put("/api/admin/assumptions", json=a, headers=h).status_code == 422
    hs = client.get("/api/admin/hospitals", headers=h).json()[0]
    hs["phone"] = "0755-000000"
    hs = {k: v for k, v in hs.items() if k not in ("id", "is_placeholder", "updated_at")}
    assert client.put("/api/admin/hospitals/ph-01", json=hs, headers=h).json()["phone"] == "0755-000000"


def test_admin_password_follows_env_and_default_disabled_on_render(monkeypatch):
    from app.db import SessionLocal
    from app.config import settings
    from app.models import User
    from app.security import verify_password
    from app.services.data_loader import sync_admin
    db = SessionLocal()
    try:
        # Changing ADMIN_PASSWORD updates the existing admin.
        monkeypatch.setattr(settings, "admin_password", "a-new-strong-pass-1")
        sync_admin(db); db.commit()
        admin = db.query(User).filter_by(email=settings.admin_email).one()
        assert verify_password("a-new-strong-pass-1", admin.password_hash)
        # On Render, the published default password disables admin login.
        monkeypatch.setenv("RENDER", "true")
        monkeypatch.setattr(settings, "admin_password", "change-me-admin")
        sync_admin(db); db.commit()
        db.refresh(admin)
        assert not verify_password("change-me-admin", admin.password_hash)
        # Setting a real password re-enables it.
        monkeypatch.setattr(settings, "admin_password", "another-strong-pass-2")
        sync_admin(db); db.commit()
        db.refresh(admin)
        assert verify_password("another-strong-pass-2", admin.password_hash)
    finally:
        monkeypatch.setattr(settings, "admin_password", "change-me-admin")
        monkeypatch.delenv("RENDER", raising=False)
        sync_admin(db); db.commit(); db.close()


def test_llm_status_and_test_endpoint_without_key(client):
    tok = client.post("/api/auth/login", json={"email": "admin@billsach.local", "password": "change-me-admin"}).json()
    admin_headers = {"Authorization": "Bearer " + tok["token"]}
    f = client.get("/api/admin/freshness", headers=admin_headers).json()
    assert f["llm"]["enabled"] is False and f["llm"]["model"]
    r = client.post("/api/admin/llm-test", headers=admin_headers, json={}).json()
    assert r["engine"] == "template"  # no key: templates, nothing breaks


def test_llm_failure_is_reported_not_raised(monkeypatch):
    from app.config import settings
    from app.services import llm
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-test")
    def boom(*a, **k): raise llm.httpx.ConnectError("unreachable")
    monkeypatch.setattr(llm.httpx, "post", boom)
    text, engine = llm.rephrase({"x": "y"}, "fallback", "en")
    assert (text, engine) == ("fallback", "template")
    assert "ConnectError" in llm.status()["last_error"] and "fake-key-for-test" not in llm.status()["last_error"]


def test_llm_retries_when_busy_then_uses_fallback(monkeypatch):
    from app.config import settings
    from app.services import llm
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-test")
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    calls = []
    class R:
        def __init__(self, code): self.status_code = code
        def raise_for_status(self):
            if self.status_code >= 400:
                raise llm.httpx.HTTPStatusError(str(self.status_code), request=None, response=self)
        def json(self): return {"candidates": [{"content": {"parts": [{"text": "Please see an orthopaedics doctor."}]}, "finishReason": "STOP"}]}
    def post(url, **k):
        calls.append(url.split("/models/")[1].split(":")[0])
        return R(503 if len(calls) < 3 else 200)
    monkeypatch.setattr(llm.httpx, "post", post)
    text, engine = llm.rephrase({"suggested_department": "Orthopaedics"}, "fallback", "en")
    assert engine == "gemini" and calls == [settings.gemini_model, settings.gemini_model, settings.gemini_fallback_model]
    assert llm.status()["model_used"] == settings.gemini_fallback_model


def test_llm_timeout_skips_to_fallback(monkeypatch):
    from app.config import settings
    from app.services import llm
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-test")
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    calls = []
    class R:
        status_code = 200
        def raise_for_status(self): pass
        def json(self): return {"candidates": [{"content": {"parts": [{"text": "Please see an orthopaedics doctor."}]}, "finishReason": "STOP"}]}
    def post(url, **k):
        model = url.split("/models/")[1].split(":")[0]
        calls.append(model)
        if model == settings.gemini_model:
            raise llm.httpx.ReadTimeout("slow")
        return R()
    monkeypatch.setattr(llm.httpx, "post", post)
    text, engine = llm.rephrase({"suggested_department": "Orthopaedics"}, "fallback", "en")
    assert engine == "gemini" and calls == [settings.gemini_model, settings.gemini_fallback_model]  # slow model not retried
    # No fallback model: a timeout ends in templates with a clear message.
    calls.clear()
    monkeypatch.setattr(settings, "gemini_fallback_model", "")
    text, engine = llm.rephrase({"suggested_department": "Orthopaedics"}, "fallback", "en")
    assert (text, engine) == ("fallback", "template") and calls == [settings.gemini_model]
    assert "timed out" in llm.status()["last_error"]



def test_llm_joins_parts_and_rejects_cut_off_replies(monkeypatch):
    from app.config import settings
    from app.services import llm
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-test")
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    replies = []
    class R:
        status_code = 200
        def __init__(self, d): self.d = d
        def raise_for_status(self): pass
        def json(self): return self.d
    monkeypatch.setattr(llm.httpx, "post", lambda url, **k: R(replies.pop(0)))
    # Reply split into parts, with a thought part that must not be shown.
    replies[:] = [{"candidates": [{"content": {"parts": [{"text": "thinking...", "thought": True}, {"text": "Please see the "},
                                                         {"text": "orthopaedics department."}]}, "finishReason": "STOP"}]}]
    assert llm.rephrase({"d": "Orthopaedics"}, "fallback", "en") == ("Please see the orthopaedics department.", "gemini")
    # Main model cut off (MAX_TOKENS): its half sentence is never shown; the next option answers.
    cut = {"candidates": [{"content": {"parts": [{"text": "department. Please note that this"}]}, "finishReason": "MAX_TOKENS"}]}
    ok = {"candidates": [{"content": {"parts": [{"text": "Please see an orthopaedics doctor."}]}, "finishReason": "STOP"}]}
    replies[:] = [cut, ok]
    assert llm.rephrase({"d": "Orthopaedics"}, "fallback", "en") == ("Please see an orthopaedics doctor.", "gemini")
    # Every option cut off: templates, with the reason in Admin.
    replies[:] = [cut, cut, cut]
    assert llm.rephrase({"d": "Orthopaedics"}, "fallback", "en") == ("fallback", "template")
    assert "incomplete" in llm.status()["last_error"]


def test_security_headers_allow_map_tiles_and_location(client):
    # OSM tiles need a Referer; "Nearest to me" needs geolocation on our own origin.
    r = client.get("/api/meta")
    assert r.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "geolocation=(self)" in r.headers["permissions-policy"]
