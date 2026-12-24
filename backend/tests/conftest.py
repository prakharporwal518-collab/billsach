import os, sys, pathlib
os.environ["DATABASE_URL"] = "sqlite:///" + str(pathlib.Path(__file__).parent / "test.db")
os.environ["RATE_LIMIT_PER_MIN"] = "10000"
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import pytest
from fastapi.testclient import TestClient

@pytest.fixture(scope="session")
def client():
    p = pathlib.Path(__file__).parent / "test.db"
    if p.exists():
        p.unlink()
    from app.main import app
    with TestClient(app) as c:
        yield c

@pytest.fixture(autouse=True)
def fresh_rate_limits():
    """Each test starts with an empty request counter, so the number of tests cannot trip the login limit."""
    from app.security import _hits
    _hits.clear()
