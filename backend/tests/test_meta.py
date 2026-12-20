def test_meta(client):
    r = client.get("/api/meta").json()
    assert len(r["cities"]) == 5
    assert len(r["treatments"]) == 15
    assert "placeholder" in r
