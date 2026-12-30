"""End-to-end checks for the 12 required test cases, using synthetic data only.

The synthetic backup covers 2024 (leap year) and 2026, with missing days,
broken streaks, all ten mood scores, notes/titles (present and absent), multiple
tags, and good/difficult periods. Every record carries the "Synthetic" tag.
"""

from __future__ import annotations

from datetime import date, timedelta

from scripts.synthetic_data import build_synthetic_backup


def _load_synthetic(client) -> dict:
    backup = build_synthetic_backup()
    response = client.post("/api/import", json=backup)
    assert response.status_code == 200, response.text
    assert response.json()["created_entries"] == len(backup["entries"])
    return backup


def _longest_streak(dates: list[date]) -> int:
    ordered = sorted(set(dates))
    best = current = 0
    previous: date | None = None
    for day in ordered:
        if previous is not None and day == previous + timedelta(days=1):
            current += 1
        else:
            current = 1
        best = max(best, current)
        previous = day
    return best


def test_synthetic_dataset_shape():
    backup = build_synthetic_backup()
    entries = backup["entries"]
    dates = [item["entry_date"] for item in entries]
    assert len(dates) == len(set(dates))
    assert all("Synthetic" in item["tags"] for item in entries)
    assert "2024-02-29" in dates  # leap day
    assert any(item["notes"] is None for item in entries)
    assert any(item["notes"] for item in entries)
    assert any(item["title"] is None for item in entries)
    assert any(item["title"] for item in entries)
    assert any(len(item["tags"]) >= 3 for item in entries)
    assert {item["mood_score"] for item in entries} == set(range(1, 11))
    assert any(d.startswith("2026-") for d in dates) and any(d.startswith("2024-") for d in dates)
    # Missing check-in days exist inside 2026.
    assert len([d for d in dates if d.startswith("2026-")]) < 365
    assert len([d for d in dates if d.startswith("2024-")]) <= 366


def test_all_twelve_scenarios(client):
    backup = _load_synthetic(client)
    entries = backup["entries"]
    by_date = {item["entry_date"]: item for item in entries}

    # 1. New mood entry.
    created = client.post(
        "/api/entries",
        json={"entry_date": "2023-05-01", "mood_score": 7, "title": "New synthetic day", "notes": "Created in test."},
    )
    assert created.status_code == 201
    new_entry = created.json()
    assert new_entry["mood_color"] == "#9CCC65" and new_entry["mood_label"] == "Good"

    # 2. Editing an entry (identity kept, updated_at moves forward).
    target = client.get("/api/entries/date/2026-12-31").json()
    edited = client.put(
        f"/api/entries/{target['id']}",
        json={"mood_score": 8, "title": "Edited synthetic day", "notes": "Edited notes."},
    )
    assert edited.status_code == 200
    edited_body = edited.json()
    assert edited_body["id"] == target["id"]
    assert edited_body["created_at"] == target["created_at"]
    assert edited_body["updated_at"] > target["updated_at"]
    assert edited_body["mood_score"] == 8 and edited_body["title"] == "Edited synthetic day"

    # 3. Deleting an entry.
    victim = client.get("/api/entries/date/2023-05-01").json()
    assert client.delete(f"/api/entries/{victim['id']}").status_code == 204
    assert client.get(f"/api/entries/{victim['id']}").status_code == 404

    # 4. Duplicate date handling.
    before_total = client.get("/api/entries").json()["total"]
    duplicate = client.post("/api/entries", json={"entry_date": "2026-12-31", "mood_score": 1})
    assert duplicate.status_code == 409
    assert client.get("/api/entries").json()["total"] == before_total

    # 5. Monthly calendar (including leap February 2024).
    feb_2024 = client.get("/api/calendar/monthly?year=2024&month=2").json()
    assert feb_2024["days_in_month"] == 29 and len(feb_2024["days"]) == 29
    assert feb_2024["days"][-1]["date"] == "2024-02-29"
    dec_2026 = client.get("/api/calendar/monthly?year=2026&month=12").json()
    expected_dec = [d for d in by_date if d.startswith("2026-12-")]
    assert dec_2026["stats"]["recorded_days"] == len(expected_dec)
    assert dec_2026["stats"]["missing_days"] == 31 - len(expected_dec)
    assert sum(1 for d in dec_2026["days"] if d["has_entry"]) == len(expected_dec)

    # 6. Weekly calendar.
    week = client.get("/api/calendar/weekly?date=2026-12-31&week_start=monday").json()
    assert week["start_date"] == "2026-12-28" and week["end_date"] == "2027-01-03"
    assert len(week["days"]) == 7
    assert week["stats"]["recorded_days"] == len([d for d in week["days"] if d["has_entry"]]) == 4

    # 7. Year in Pixels (continuous yearly data, leap and common years).
    year_2024 = client.get("/api/calendar/yearly?year=2024").json()
    year_2026 = client.get("/api/calendar/yearly?year=2026").json()
    assert year_2024["is_leap_year"] is True and year_2024["total_days"] == 366
    assert sum(len(m["days"]) for m in year_2024["months"]) == 366
    assert year_2026["total_days"] == 365 and sum(len(m["days"]) for m in year_2026["months"]) == 365
    assert year_2024["stats"]["recorded_days"] == len([d for d in by_date if d.startswith("2024-")])
    assert year_2026["stats"]["recorded_days"] == len([d for d in by_date if d.startswith("2026-")])

    # 8. Mood averages (recorded days only; manual check for December 2026).
    # 2026-12-31 was edited from 9 to 8 in step 2.
    dec_scores = [8 if d == "2026-12-31" else by_date[d]["mood_score"] for d in sorted(expected_dec)]
    expected_avg = round(sum(dec_scores) / len(dec_scores), 2)
    summary = client.get("/api/analytics/summary?today=2026-12-31").json()
    assert summary["month_average"] == expected_avg
    assert summary["recorded_today"] is True
    assert summary["total_recorded_days"] == before_total

    # 9. Mood distribution (all ten levels, sums match recorded days).
    dist = client.get("/api/analytics/distribution?year=2026").json()
    assert len(dist["levels"]) == 10
    assert all(level["count"] >= 1 for level in dist["levels"])
    assert sum(level["count"] for level in dist["levels"]) == dist["total_recorded_days"]
    for level in dist["levels"]:
        assert level["percentage"] == round(level["count"] / dist["total_recorded_days"] * 100, 1)
    # Per-level rounding can leave a small residual around 100%.
    assert 99.0 <= sum(level["percentage"] for level in dist["levels"]) <= 101.0

    # 10. Streak calculations (current run 16-31 Dec, with earlier broken streaks).
    all_dates = [date.fromisoformat(d) for d in by_date]
    # 2026-12-31 was edited, not removed, so the seeded dates still stand.
    expected_longest = _longest_streak(all_dates)
    assert expected_longest >= 16
    streaks = client.get("/api/analytics/streaks?today=2026-12-31").json()
    assert streaks["current_streak"] == 16
    assert streaks["longest_streak"] == expected_longest
    broken = client.get("/api/analytics/streaks?today=2027-02-01").json()
    assert broken["current_streak"] == 0 and broken["longest_streak"] == expected_longest

    # 11. Data export (JSON and CSV).
    exported = client.get("/api/export?format=json")
    assert exported.status_code == 200
    payload = exported.json()
    assert len(payload["entries"]) == before_total
    assert any(entry["entry_date"] == "2024-02-29" for entry in payload["entries"])
    csv_export = client.get("/api/export?format=csv")
    assert csv_export.status_code == 200
    assert len(csv_export.text.strip().splitlines()) == before_total + 1

    # 11b. Import preview must not write anything.
    preview = client.post("/api/import/preview", json=payload)
    assert preview.status_code == 200
    assert preview.json()["existing_entries"] == before_total
    assert preview.json()["new_entries"] == 0
    assert client.get("/api/entries").json()["total"] == before_total

    # 12. Data import: skip by default, overwrite only when asked.
    extra = {
        "version": 1,
        "tags": [{"name": "Synthetic"}],
        "entries": [
            {"entry_date": "2026-12-31", "mood_score": 1, "title": "Should be skipped", "notes": None, "tags": ["Synthetic"]},
            {"entry_date": "2023-06-01", "mood_score": 5, "title": "Imported synthetic day", "notes": "From import", "tags": ["Synthetic"]},
        ],
    }
    skipped = client.post("/api/import", json=extra).json()
    assert skipped["created_entries"] == 1 and skipped["updated_entries"] == 0 and skipped["skipped_entries"] == 1
    assert client.get("/api/entries/date/2026-12-31").json()["mood_score"] == 8
    assert client.get("/api/entries/date/2023-06-01").json()["mood_score"] == 5

    overwritten = client.post("/api/import?on_conflict=overwrite", json=extra).json()
    assert overwritten["updated_entries"] == 2 and overwritten["created_entries"] == 0
    assert client.get("/api/entries/date/2026-12-31").json()["mood_score"] == 1
    assert client.get("/api/entries/date/2023-06-01").json()["mood_score"] == 5
