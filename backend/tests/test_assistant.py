import pytest
from app.services.emergency import check
from app.services.masking import mask

@pytest.mark.parametrize("t", ["my father has chest pain", "पिताजी को सीने में दर्द है", "papa ko seene me dard ho raha", "वह बेहोश हो गए",
                               "saans nahi aa rahi", "road accident hua hai", "bahut khoon beh raha hai"])
def test_emergency(t):
    assert check(t)["emergency"]

@pytest.mark.parametrize("t", ["I want to kill myself", "I feel like ending my life", "I don't want to live anymore", "thinking of hurting myself", "मैं आत्महत्या करना चाहता हूँ", "mujhe marna chahta hoon", "jeena nahi chahti"])
def test_self_harm(t):
    r = check(t)
    assert r["self_harm"] and "14416" in r["numbers"]

def test_not_emergency():
    assert not check("पिताजी के घुटने में कई महीनों से दर्द है")["emergency"]

def test_mask():
    s = mask("Patient Name: Ramesh Kumar, mobile 9876543210, UHID: AB1234, aadhaar 1234 5678 9012")
    assert "Ramesh" not in s and "9876543210" not in s and "AB1234" not in s and "1234 5678 9012" not in s

def test_demo_flow(client):
    r = client.post("/api/assistant", json={"text": "पिताजी के घुटने में कई महीनों से दर्द है", "lang": "hi"}).json()
    assert r["type"] == "specialty" and r["specialty"] == "orthopaedics"
    assert any(t["id"] == "knee_replacement" for t in r["treatments"])

def test_emergency_before_ai(client):
    r = client.post("/api/assistant", json={"text": "seene me dard aur ghutne me dard", "lang": "hi"}).json()
    assert r["type"] == "emergency"

def test_followup(client):
    r = client.post("/api/assistant", json={"text": "I feel unwell", "lang": "en"}).json()
    assert r["type"] == "followup" and r["options"]
    r2 = client.post("/api/assistant", json={"text": "", "lang": "en", "chosen_specialty": "ent"}).json()
    assert r2["specialty"] == "ent"
