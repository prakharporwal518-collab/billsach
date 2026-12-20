def test_estimate_api(client):
    r = client.post("/api/estimate", json={"treatment_id": "knee_replacement", "city": "bhopal", "category": "private_nabh"}).json()
    assert r["available"] and r["total"]["typical"] > 0

def test_yatra_api(client):
    r = client.post("/api/yatra", json={"treatment_id": "knee_replacement", "home_city": "vidisha",
                                        "options": [{"city": "bhopal"}, {"city": "indore"}, {"city": "vidisha"}]}).json()
    assert len(r["results"]) == 3
    assert r["results"][2]["trip"]["stay"] == 0

def test_rank_api(client):
    r = client.post("/api/hospitals/rank", json={"treatment_id": "knee_replacement", "home_city": "vidisha", "limit": 3}).json()
    assert len(r["results"]) == 3 and r["results"][0]["score"] >= r["results"][1]["score"]

def test_hospitals_filter(client):
    assert all(h["city"] == "indore" for h in client.get("/api/hospitals?city=indore").json())
