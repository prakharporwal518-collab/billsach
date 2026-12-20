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
