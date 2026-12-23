def _admin(client):
    from app.config import settings
    r = client.post("/api/auth/login", json={"email": settings.admin_email, "password": settings.admin_password})
    return {"Authorization": f"Bearer {r.json()['token']}"}

def test_sample_needs_consent_and_known_department(client):
    base = {"text": "ghutne mein bahut dard hai chalne par", "specialty": "orthopaedics", "lang": "hinglish"}
    assert client.post("/api/research/sample", json={**base, "consent": False}).status_code == 400
    assert client.post("/api/research/sample", json={**base, "specialty": "astrology", "consent": True}).status_code == 400

def test_sample_is_masked_saved_and_exported_for_admin_only(client):
    r = client.post("/api/research/sample", json={"text": "My knee hurts, call me on 9876543210", "specialty": "orthopaedics", "lang": "en", "consent": True})
    assert r.status_code == 200 and r.json()["saved"] and r.json()["model_guess"]
    assert client.get("/api/admin/research.csv").status_code in (401, 403)
    csv_text = client.get("/api/admin/research.csv", headers=_admin(client)).text
    assert csv_text.startswith("text,specialty,lang,source") and "9876543210" not in csv_text and "[PHONE]" in csv_text

def test_emergency_words_still_show_emergency(client):
    r = client.post("/api/research/sample", json={"text": "I want to end my life", "specialty": "psychiatry", "lang": "en", "consent": True})
    assert r.json()["emergency"] and r.json()["self_harm"]

def test_admin_can_delete_a_sample(client):
    h = _admin(client)
    sid = client.get("/api/admin/research", headers=h).json()["rows"][0]["id"]
    assert client.delete(f"/api/admin/research/{sid}", headers=h).status_code == 200
