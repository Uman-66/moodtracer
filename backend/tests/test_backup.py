import csv
import io
import json

import pytest
from fastapi.testclient import TestClient

from app.main import app


def _seed(client):
    work = client.post("/api/tags", json={"name": "Work", "color": "#4F7CAC"}).json()
    family = client.post("/api/tags", json={"name": "Family"}).json()
    e1 = client.post(
        "/api/entries",
        json={
            "entry_date": "2026-12-01",
            "mood_score": 8,
            "title": "Good day",
            "notes": "Line one\nLine two, with comma",
            "tag_ids": [work["id"], family["id"]],
        },
    ).json()
    e2 = client.post("/api/entries", json={"entry_date": "2026-12-02", "mood_score": 3}).json()
    return work, family, e1, e2


def test_export_json_contains_entries_tags_and_relations(client):
    _seed(client)
    response = client.get("/api/export?format=json")
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    payload = json.loads(response.text)
    assert payload["version"] == 1
    assert payload["exported_at"]
    assert sorted(t["name"] for t in payload["tags"]) == ["Family", "Work"]
    assert [e["entry_date"] for e in payload["entries"]] == ["2026-12-01", "2026-12-02"]
    first = payload["entries"][0]
    assert first["mood_score"] == 8
    assert first["title"] == "Good day"
    assert first["notes"] == "Line one\nLine two, with comma"
    assert sorted(first["tags"]) == ["Family", "Work"]
    assert payload["entries"][1]["tags"] == []


def test_export_csv(client):
    _seed(client)
    response = client.get("/api/export?format=csv")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    rows = list(csv.reader(io.StringIO(response.text)))
    assert rows[0] == ["entry_date", "mood_score", "mood_label", "title", "notes", "tags", "created_at", "updated_at"]
    assert rows[1][0] == "2026-12-01"
    assert rows[1][1] == "8"
    assert rows[1][2] == "Very Good"
    assert rows[1][4] == "Line one\nLine two, with comma"
    assert rows[1][5] == "Family; Work"
    assert len(rows) == 3
    assert client.get("/api/export?format=xml").status_code == 422


def test_import_preview_and_skip(client):
    backup = {
        "version": 1,
        "tags": [{"name": "Work", "color": "#111111"}, {"name": "Learning"}],
        "entries": [
            {"entry_date": "2026-12-01", "mood_score": 9, "title": "Changed", "notes": None, "tags": ["Work"]},
            {"entry_date": "2026-12-05", "mood_score": 6, "title": None, "notes": "new", "tags": ["learning", "Friends"]},
        ],
    }
    client.post("/api/tags", json={"name": "Work", "color": "#4F7CAC"})
    client.post("/api/entries", json={"entry_date": "2026-12-01", "mood_score": 2, "title": "Original"})

    preview = client.post("/api/import/preview", json=backup).json()
    assert preview["total_entries"] == 2
    assert preview["new_entries"] == 1
    assert preview["existing_entries"] == 1
    # Work exists; Learning and Friends are new.
    assert preview["new_tags"] == 2
    assert preview["existing_tags"] == 1
    assert preview["first_date"] == "2026-12-01" and preview["last_date"] == "2026-12-05"

    # Preview must not change anything.
    assert client.get("/api/entries").json()["total"] == 1
    assert len(client.get("/api/tags").json()) == 1

    result = client.post("/api/import", json=backup).json()  # default: skip conflicts
    assert result == {
        "mode": "skip",
        "created_entries": 1,
        "updated_entries": 0,
        "skipped_entries": 1,
        "created_tags": 2,
    }

    original = client.get("/api/entries/date/2026-12-01").json()
    assert original["mood_score"] == 2 and original["title"] == "Original"
    imported = client.get("/api/entries/date/2026-12-05").json()
    assert imported["mood_score"] == 6 and imported["notes"] == "new"
    assert sorted(t["name"] for t in imported["tags"]) == ["Friends", "Learning"]
    work = [t for t in client.get("/api/tags").json() if t["name"] == "Work"][0]
    assert work["color"] == "#4F7CAC"  # existing tag not silently replaced

    again = client.post("/api/import", json=backup).json()
    assert again["created_entries"] == 0 and again["updated_entries"] == 0
    assert again["skipped_entries"] == 2 and again["created_tags"] == 0
    assert client.get("/api/entries").json()["total"] == 2


def test_import_overwrite_only_when_requested(client):
    client.post("/api/entries", json={"entry_date": "2026-12-01", "mood_score": 2, "title": "Original"})
    backup = {
        "version": 1,
        "tags": [{"name": "Health"}],
        "entries": [{"entry_date": "2026-12-01", "mood_score": 9, "title": "Updated", "notes": "n", "tags": ["Health"]}],
    }
    result = client.post("/api/import?on_conflict=overwrite", json=backup).json()
    assert result["updated_entries"] == 1 and result["created_entries"] == 0
    entry = client.get("/api/entries/date/2026-12-01").json()
    assert entry["mood_score"] == 9 and entry["title"] == "Updated"
    assert [t["name"] for t in entry["tags"]] == ["Health"]
    assert client.get("/api/entries").json()["total"] == 1
    assert client.post("/api/import?on_conflict=merge", json=backup).status_code == 422


def test_round_trip_export_then_import_into_empty_database(client):
    _seed(client)
    exported = json.loads(client.get("/api/export?format=json").text)

    # Wipe by deleting entries and tags through the API, then re-import the backup.
    for entry in client.get("/api/entries").json()["items"]:
        assert client.delete(f"/api/entries/{entry['id']}").status_code == 204
    for tag in client.get("/api/tags").json():
        assert client.delete(f"/api/tags/{tag['id']}").status_code == 204
    assert client.get("/api/entries").json()["total"] == 0

    result = client.post("/api/import", json=exported).json()
    assert result["created_entries"] == 2
    assert result["created_tags"] == 2
    restored = client.get("/api/entries?order=asc").json()["items"]
    assert restored[0]["mood_score"] == 8 and restored[0]["notes"] == "Line one\nLine two, with comma"
    assert sorted(t["name"] for t in restored[0]["tags"]) == ["Family", "Work"]
    assert restored[1]["mood_score"] == 3


@pytest.mark.parametrize(
    "payload",
    [
        {"version": 2, "entries": []},
        {"entries": [{"entry_date": "2026-12-01", "mood_score": 11}]},
        {"entries": [{"entry_date": "bad-date", "mood_score": 5}]},
        {"entries": [{"entry_date": "2026-12-01", "mood_score": 5}, {"entry_date": "2026-12-01", "mood_score": 6}]},
        {"entries": [{"mood_score": 5}]},
        {"entries": "not-a-list"},
    ],
)
def test_invalid_backups_rejected(client, payload):
    assert client.post("/api/import/preview", json=payload).status_code == 422
    assert client.post("/api/import", json=payload).status_code == 422
    assert client.get("/api/entries").json()["total"] == 0


def test_token_gate_when_configured(client, monkeypatch):
    from app import main as main_module

    monkeypatch.setattr(main_module.settings, "app_access_token", "test-secret")
    assert client.get("/health").status_code == 200
    assert client.get("/api/entries").status_code == 401
    assert client.get("/api/entries", headers={"X-App-Token": "wrong"}).status_code == 401
    assert client.get("/api/entries", headers={"X-App-Token": "test-secret"}).status_code == 200
    created = client.post(
        "/api/entries",
        json={"entry_date": "2026-12-30", "mood_score": 7},
        headers={"X-App-Token": "test-secret"},
    )
    assert created.status_code == 201


def test_unhandled_errors_do_not_leak_details():
    from app import main as main_module

    failing_client = TestClient(app, raise_server_exceptions=False)
    original = app.router.default_response_class

    @app.get("/boom-test")
    def boom():
        raise RuntimeError("postgresql://secret:password@host/db exploded")

    try:
        response = failing_client.get("/boom-test")
        assert response.status_code == 500
        assert response.json() == {"detail": "Internal server error"}
        assert "secret" not in response.text.lower()
    finally:
        app.router.routes = [route for route in app.router.routes if getattr(route, "path", None) != "/boom-test"]
        app.router.default_response_class = original
