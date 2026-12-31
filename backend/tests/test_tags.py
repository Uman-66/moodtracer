def _tag(client, name, color=None):
    response = client.post("/api/tags", json={"name": name, **({"color": color} if color else {})})
    assert response.status_code == 201, response.text
    return response.json()


def test_tag_crud(client):
    work = _tag(client, "Work", "#4F7CAC")
    assert work["name"] == "Work" and work["color"] == "#4F7CAC"

    listed = client.get("/api/tags").json()
    assert len(listed) == 1 and listed[0]["entry_count"] == 0

    updated = client.put(f"/api/tags/{work['id']}", json={"name": "Deep Work", "color": "#123456"})
    assert updated.status_code == 200
    assert updated.json()["name"] == "Deep Work"
    assert updated.json()["color"] == "#123456"

    cleared = client.put(f"/api/tags/{work['id']}", json={"color": None})
    assert cleared.json()["color"] is None and cleared.json()["name"] == "Deep Work"

    assert client.delete(f"/api/tags/{work['id']}").status_code == 204
    assert client.get("/api/tags").json() == []
    assert client.delete(f"/api/tags/{work['id']}").status_code == 404


def test_tag_validation_and_duplicates(client):
    _tag(client, "Family")
    assert client.post("/api/tags", json={"name": "Family"}).status_code == 409
    assert client.post("/api/tags", json={"name": " family "}).status_code == 409
    assert client.post("/api/tags", json={"name": ""}).status_code == 422
    assert client.post("/api/tags", json={"name": "x" * 51}).status_code == 422
    assert client.post("/api/tags", json={"name": "Bad Color", "color": "red"}).status_code == 422
    assert client.put("/api/tags/00000000-0000-0000-0000-000000000000", json={"name": "X"}).status_code == 404

    other = _tag(client, "Health")
    assert client.put(f"/api/tags/{other['id']}", json={"name": "FAMILY"}).status_code == 409


def test_entry_tag_relationships_and_filters(client):
    work = _tag(client, "Work")
    health = _tag(client, "Health")

    created = client.post(
        "/api/entries",
        json={"entry_date": "2026-12-01", "mood_score": 7, "tag_ids": [work["id"], health["id"], work["id"]]},
    )
    assert created.status_code == 201
    entry = created.json()
    assert sorted(t["name"] for t in entry["tags"]) == ["Health", "Work"]

    client.post("/api/entries", json={"entry_date": "2026-12-02", "mood_score": 4, "tag_ids": [health["id"]]})
    client.post("/api/entries", json={"entry_date": "2026-12-03", "mood_score": 6})

    tags = {t["name"]: t for t in client.get("/api/tags").json()}
    assert tags["Work"]["entry_count"] == 1
    assert tags["Health"]["entry_count"] == 2

    by_name = client.get("/api/entries?tag=health").json()
    assert [i["entry_date"] for i in by_name["items"]] == ["2026-12-02", "2026-12-01"]
    assert by_name["total"] == 2

    by_id = client.get(f"/api/entries?tag_id={work['id']}").json()
    assert by_id["total"] == 1 and by_id["items"][0]["entry_date"] == "2026-12-01"

    assert client.put(f"/api/entries/{entry['id']}", json={"tag_ids": [health["id"]]}).status_code == 409
    assert client.get(f"/api/entries/{entry['id']}").json()["tags"] == entry["tags"]
    assert client.put(f"/api/tags/{work['id']}", json={"name": "Work renamed"}).status_code == 409
    assert client.delete(f"/api/tags/{work['id']}").status_code == 409
    assert client.get("/api/entries?tag=work").json()["total"] == 1


def test_unknown_tag_id_rejected(client):
    response = client.post(
        "/api/entries",
        json={"entry_date": "2026-12-01", "mood_score": 5, "tag_ids": ["00000000-0000-0000-0000-000000000000"]},
    )
    assert response.status_code == 400
    assert "Unknown tag" in response.json()["detail"]
    assert client.get("/api/entries").json()["total"] == 0


def test_deleting_tag_used_by_saved_entry_is_rejected(client):
    tag = _tag(client, "Travel")
    entry = client.post(
        "/api/entries", json={"entry_date": "2026-12-04", "mood_score": 9, "tag_ids": [tag["id"]]}
    ).json()
    assert client.delete(f"/api/tags/{tag['id']}").status_code == 409

    kept = client.get(f"/api/entries/{entry['id']}").json()
    assert kept["mood_score"] == 9
    assert kept["tags"][0]["name"] == "Travel"


def test_deleting_saved_entry_is_rejected_and_keeps_tag_relationship(client):
    tag = _tag(client, "Friends")
    entry = client.post(
        "/api/entries", json={"entry_date": "2026-12-05", "mood_score": 8, "tag_ids": [tag["id"]]}
    ).json()
    assert client.delete(f"/api/entries/{entry['id']}").status_code == 409
    tags = client.get("/api/tags").json()
    assert len(tags) == 1 and tags[0]["entry_count"] == 1
