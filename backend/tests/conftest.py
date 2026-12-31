import os

# Force an isolated in-memory database before the app settings are loaded.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["PRODUCTIVITY_DATABASE_URL"] = ""
os.environ["APP_ACCESS_TOKEN"] = ""
os.environ["APP_TIMEZONE"] = "UTC"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base  # noqa: E402


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as test_client:
        yield test_client
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def add_entry(client):
    def _add(entry_date: str, mood_score: int, **extra):
        payload = {"entry_date": entry_date, "mood_score": mood_score, **extra}
        response = client.post("/api/entries", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    return _add
