def test_create_and_fetch_entry(client):
    created = client.post(
        "/api/entries",
        json={
            "entry_date": "2026-12-30",
            "mood_score": 8,
            "title": "  A good day  ",
            "notes": "Line one\nLine two",
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["entry_date"] == "2026-12-30"
    assert body["mood_score"] == 8
    assert body["mood_label"] == "Very Good"
    assert body["mood_color"] == "#66BB6A"
    assert body["title"] == "A good day"
    assert body["notes"] == "Line one\nLine two"
    assert body["tags"] == []

    by_id = client.get(f"/api/entries/{body['id']}")
    assert by_id.status_code == 200
    assert by_id.json()["id"] == body["id"]

    by_date = client.get("/api/entries/date/2026-12-30")
    assert by_date.status_code == 200
    assert by_date.json()["id"] == body["id"]

    assert client.get("/api/entries/date/2026-12-29").status_code == 404


def test_mood_can_be_saved_without_notes(client):
    response = client.post("/api/entries", json={"entry_date": "2026-12-01", "mood_score": 5})
    assert response.status_code == 201
    body = response.json()
    assert body["notes"] is None
    assert body["title"] is None
    assert body["mood_label"] == "Below Average"
    assert body["mood_color"] == "#FBC02D"


def test_invalid_mood_scores_rejected(client):
    for bad in (0, 11, -3, 100, "great", 6.5, None):
        response = client.post("/api/entries", json={"entry_date": "2026-12-02", "mood_score": bad})
        assert response.status_code == 422, bad
    assert client.get("/api/entries").json()["total"] == 0


def test_duplicate_date_rejected(client, add_entry):
    add_entry("2026-12-03", 7)
    response = client.post("/api/entries", json={"entry_date": "2026-12-03", "mood_score": 2})
    assert response.status_code == 409
    assert "already exists" in response.json()["detail"]
    assert client.get("/api/entries").json()["total"] == 1


def test_invalid_date_rejected(client):
    response = client.post("/api/entries", json={"entry_date": "2026-02-30", "mood_score": 5})
    assert response.status_code == 422


def test_update_entry(client, add_entry):
    entry = add_entry("2026-12-04", 4, title="Old", notes="Old note")
    response = client.put(
        f"/api/entries/{entry['id']}",
        json={"mood_score": 9, "title": "New", "notes": "New note"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["mood_score"] == 9
    assert body["mood_label"] == "Excellent"
    assert body["mood_color"] == "#2EAD59"
    assert body["title"] == "New"
    assert body["notes"] == "New note"
    assert body["entry_date"] == "2026-12-04"
    assert client.get(f"/api/entries/{entry['id']}").json()["mood_score"] == 9


def test_update_can_clear_fields_and_move_date(client, add_entry):
    entry = add_entry("2026-12-05", 6, title="Title", notes="Note")
    moved = client.put(f"/api/entries/{entry['id']}", json={"entry_date": "2026-12-06", "title": None, "notes": None})
    assert moved.status_code == 200
    assert moved.json()["entry_date"] == "2026-12-06"
    assert moved.json()["title"] is None
    assert moved.json()["notes"] is None
    assert client.get("/api/entries/date/2026-12-05").status_code == 404


def test_update_date_conflict(client, add_entry):
    first = add_entry("2026-12-07", 6)
    add_entry("2026-12-08", 7)
    response = client.put(f"/api/entries/{first['id']}", json={"entry_date": "2026-12-08"})
    assert response.status_code == 409
    assert client.get("/api/entries/date/2026-12-07").json()["mood_score"] == 6


def test_update_rejects_null_date_or_score(client, add_entry):
    entry = add_entry("2026-12-10", 5)
    assert client.put(f"/api/entries/{entry['id']}", json={"entry_date": None}).status_code == 400
    assert client.put(f"/api/entries/{entry['id']}", json={"mood_score": None}).status_code == 400
    assert client.get("/api/entries/date/2026-12-10").json()["mood_score"] == 5


def test_update_missing_entry_404(client):
    response = client.put("/api/entries/00000000-0000-0000-0000-000000000000", json={"mood_score": 5})
    assert response.status_code == 404
    assert client.put("/api/entries/not-a-uuid", json={"mood_score": 5}).status_code == 422


def test_delete_entry(client, add_entry):
    entry = add_entry("2026-12-09", 3)
    response = client.delete(f"/api/entries/{entry['id']}")
    assert response.status_code == 204
    assert client.get(f"/api/entries/{entry['id']}").status_code == 404
    assert client.delete(f"/api/entries/{entry['id']}").status_code == 404
    assert client.get("/api/entries").json()["total"] == 0


def test_list_filters_and_pagination(client, add_entry):
    add_entry("2026-12-01", 3, title="Rainy Monday", notes="coffee and rain")
    add_entry("2026-12-02", 7, title="Sunny", notes="walk in the park")
    add_entry("2026-12-03", 3)
    add_entry("2026-12-04", 10, title="Great news")

    all_items = client.get("/api/entries").json()
    assert all_items["total"] == 4
    assert [i["entry_date"] for i in all_items["items"]] == ["2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01"]

    ascending = client.get("/api/entries?order=asc").json()
    assert ascending["items"][0]["entry_date"] == "2026-12-01"

    ranged = client.get("/api/entries?start=2026-12-02&end=2026-12-03").json()
    assert [i["entry_date"] for i in ranged["items"]] == ["2026-12-03", "2026-12-02"]

    assert client.get("/api/entries?mood=3").json()["total"] == 2
    assert client.get("/api/entries?q=rain").json()["total"] == 1
    assert client.get("/api/entries?q=SUNNY").json()["total"] == 1
    assert client.get("/api/entries?q=100%25").json()["total"] == 0
    assert client.get("/api/entries?has_notes=true").json()["total"] == 2

    page = client.get("/api/entries?limit=2&offset=1").json()
    assert page["total"] == 4
    assert len(page["items"]) == 2
    assert page["limit"] == 2 and page["offset"] == 1

    assert client.get("/api/entries?start=2026-12-05&end=2026-12-01").status_code == 400
    assert client.get("/api/entries?limit=0").status_code == 422
    assert client.get("/api/entries?mood=11").status_code == 422


def test_long_notes_supported_and_title_limited(client):
    long_notes = "word " * 5000
    entry = client.post("/api/entries", json={"entry_date": "2026-11-01", "mood_score": 7, "notes": long_notes}).json()
    assert len(entry["notes"]) == len(long_notes.strip())
    too_long = client.post("/api/entries", json={"entry_date": "2026-11-02", "mood_score": 7, "title": "x" * 201})
    assert too_long.status_code == 422


def test_health_and_root(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "database": "ok"}
    assert "postgres" not in health.text.lower()
    assert client.get("/").json()["name"] == "Moodtracer API"


def test_update_preserves_identity_and_bumps_updated_at(client, add_entry):
    from datetime import datetime

    entry = add_entry("2026-12-11", 5, title="Before", notes="Note")
    tag = client.post("/api/tags", json={"name": "Work"}).json()

    first = client.put(
        f"/api/entries/{entry['id']}",
        json={"mood_score": 10, "title": "After", "notes": None, "tag_ids": [tag["id"]]},
    )
    assert first.status_code == 200
    updated = first.json()
    assert updated["id"] == entry["id"]
    assert updated["created_at"] == entry["created_at"]
    assert datetime.fromisoformat(updated["updated_at"]) > datetime.fromisoformat(entry["updated_at"])
    assert updated["mood_score"] == 10
    assert updated["title"] == "After"
    assert updated["notes"] is None
    assert [t["id"] for t in updated["tags"]] == [tag["id"]]

    # A tag-only change must also bump updated_at and must not create a second record.
    second = client.put(f"/api/entries/{entry['id']}", json={"tag_ids": []})
    assert second.status_code == 200
    after_tags = second.json()
    assert after_tags["id"] == entry["id"]
    assert after_tags["created_at"] == entry["created_at"]
    assert datetime.fromisoformat(after_tags["updated_at"]) > datetime.fromisoformat(updated["updated_at"])
    assert after_tags["tags"] == []
    assert after_tags["mood_score"] == 10
    assert after_tags["entry_date"] == "2026-12-11"
    assert client.get("/api/entries").json()["total"] == 1
