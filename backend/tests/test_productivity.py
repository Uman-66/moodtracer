import pytest
from datetime import date
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.config import Settings
from app.immutability import install_sqlite_immutability_triggers
from app.productivity_database import get_productivity_db
from app.productivity_models import ProductivityBase, ProductivityEntry


@pytest.fixture()
def productivity_database():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    ProductivityBase.metadata.create_all(bind=engine)
    install_sqlite_immutability_triggers(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    yield session_factory
    ProductivityBase.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def productivity_client(productivity_database):

    def override_productivity_db():
        db = productivity_database()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_productivity_db] = override_productivity_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.pop(get_productivity_db, None)


def test_productivity_crud_is_separate_from_mood(productivity_client):
    client = productivity_client
    mood = client.post("/api/entries", json={"entry_date": "2024-02-29", "mood_score": 4}).json()
    created = client.post(
        "/api/productivity/entries",
        json={"entry_date": "2024-02-29", "score": 8, "title": "Deep work", "notes": "First draft"},
    )
    assert created.status_code == 201
    original = created.json()
    assert original["entry_date"] == mood["entry_date"]
    assert original["score"] == 8
    assert "mood_score" not in original
    assert original["created_at"]
    assert original["updated_at"]

    by_date = client.get("/api/productivity/entries/date/2024-02-29")
    assert by_date.status_code == 200
    assert by_date.json()["id"] == original["id"]
    assert client.get(f"/api/productivity/entries/{original['id']}").json()["id"] == original["id"]

    duplicate = client.post(
        "/api/productivity/entries",
        json={"entry_date": "2024-02-29", "score": 6},
    )
    assert duplicate.status_code == 409

    updated = client.put(
        f"/api/productivity/entries/{original['id']}",
        json={"entry_date": "2024-03-01", "score": 10, "notes": "Revised"},
    )
    assert updated.status_code == 409
    unchanged = client.get(f"/api/productivity/entries/{original['id']}").json()
    assert unchanged["entry_date"] == "2024-02-29"
    assert unchanged["score"] == 8
    assert unchanged["notes"] == "First draft"
    assert unchanged["updated_at"] == original["updated_at"]
    assert client.get("/api/entries/date/2024-02-29").json()["id"] == mood["id"]

    listing = client.get("/api/productivity/entries?start=2024-01-01&end=2024-12-31")
    assert listing.json()["total"] == 1
    assert len(listing.json()["items"]) == 1
    assert client.delete(f"/api/productivity/entries/{original['id']}").status_code == 409
    assert client.get("/api/productivity/entries/date/2024-02-29").status_code == 200


@pytest.mark.parametrize("score", [0, 11, -1, True, 5.0, "5"])
def test_productivity_score_validation(productivity_client, score):
    response = productivity_client.post(
        "/api/productivity/entries",
        json={"entry_date": "2026-06-01", "score": score},
    )
    assert response.status_code == 422


def test_productivity_rejects_null_score_and_invalid_range(productivity_client):
    created = productivity_client.post(
        "/api/productivity/entries",
        json={"entry_date": "2026-06-01", "score": 5},
    ).json()
    assert productivity_client.put(f"/api/productivity/entries/{created['id']}", json={"score": None}).status_code == 409
    assert productivity_client.get("/api/productivity/entries?start=2026-12-31&end=2026-01-01").status_code == 400


def test_productivity_date_uniqueness_is_enforced_by_the_table():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    ProductivityBase.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine)
    db = session_factory()
    try:
        db.add_all(
            [
                ProductivityEntry(entry_date=date(2026, 6, 1), score=4),
                ProductivityEntry(entry_date=date(2026, 6, 1), score=8),
            ]
        )
        with pytest.raises(IntegrityError):
            db.commit()
    finally:
        db.close()
        ProductivityBase.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.mark.parametrize("score", [0, 11])
def test_productivity_score_range_is_enforced_by_the_table(score):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    ProductivityBase.metadata.create_all(bind=engine)
    db = sessionmaker(bind=engine)()
    try:
        db.add(ProductivityEntry(entry_date=date(2026, 6, 3), score=score))
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()
        ProductivityBase.metadata.drop_all(bind=engine)
        engine.dispose()


def test_productivity_database_rejects_direct_updates_and_deletes(productivity_database):
    from datetime import date

    db = productivity_database()
    try:
        entry = ProductivityEntry(entry_date=date(2026, 6, 2), score=5, title="Permanent")
        db.add(entry)
        db.commit()
        entry_id = entry.id

        entry.score = 9
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

        entry = db.get(ProductivityEntry, entry_id)
        db.delete(entry)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

        unchanged = db.get(ProductivityEntry, entry_id)
        assert unchanged.score == 5
        assert unchanged.title == "Permanent"
        assert unchanged.entry_date == date(2026, 6, 2)
    finally:
        db.close()


def test_productivity_requires_its_own_database_configuration():
    with TestClient(app) as client:
        response = client.get("/api/productivity/entries")
    assert response.status_code == 503
    assert response.json()["detail"] == "Productivity PostgreSQL is not configured"


def test_productivity_database_configuration_only_accepts_postgresql():
    with pytest.raises(ValidationError, match="must be a PostgreSQL URL"):
        Settings(productivity_database_url="sqlite:///./productivity.db")
