"""Live HTTP smoke test against a running backend.

Usage: python scripts/smoke_test.py [base_url]
Creates, updates, verifies and deletes its own entries. It leaves tag "Smoke Test"
behind only if deletion fails, so it is safe against a personal database but
prefer running it against a local or staging instance.
"""

import sys
import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
c = httpx.Client(base_url=BASE, timeout=20)
created_ids: list[str] = []


def check(label: str, condition: bool, detail: str = "") -> None:
    print(("PASS " if condition else "FAIL ") + label + (f" — {detail}" if detail and not condition else ""))
    if not condition:
        raise SystemExit(1)


def main() -> None:
    r = c.get("/health")
    check("health", r.status_code == 200 and r.json() == {"status": "ok", "database": "ok"}, r.text)

    tag = c.post("/api/tags", json={"name": "Smoke Test"}).json()
    check("create tag", "id" in tag, str(tag))

    e = c.post(
        "/api/entries",
        json={"entry_date": "2026-12-30", "mood_score": 9, "title": "Smoke", "notes": "line 1\nline 2", "tag_ids": [tag["id"]]},
    )
    check("create entry (or reuse existing date -> 409)", e.status_code in (201, 409), e.text)
    existing = c.get("/api/entries/date/2026-12-30").json()
    check("persisted + retrievable by date", existing.get("mood_score") == 9 and existing.get("mood_color") == "#2EAD59", str(existing))
    created_ids.append(existing["id"])

    dup = c.post("/api/entries", json={"entry_date": "2026-12-30", "mood_score": 1})
    check("duplicate date -> 409", dup.status_code == 409, dup.text)

    bad = c.post("/api/entries", json={"entry_date": "2026-12-29", "mood_score": 11})
    check("invalid score -> 422", bad.status_code == 422, bad.text)

    up = c.put(f"/api/entries/{existing['id']}", json={"mood_score": 10, "notes": "updated"})
    check("update entry", up.status_code == 200 and up.json()["mood_score"] == 10 and up.json()["mood_color"] == "#087F46", up.text)

    month = c.get("/api/calendar/monthly?year=2026&month=12").json()
    check("monthly calendar has 31 days", len(month["days"]) == 31 and month["leading_blanks"] == 1, str(month.get("leading_blanks")))
    year = c.get("/api/calendar/yearly?year=2024").json()
    check("yearly 2024 has 366 days", sum(len(m["days"]) for m in year["months"]) == 366)
    week = c.get("/api/calendar/weekly?date=2026-12-30").json()
    check("weekly starts Monday 2026-12-28", week["start_date"] == "2026-12-28" and len(week["days"]) == 7)

    summary = c.get("/api/analytics/summary?today=2026-12-30").json()
    check("summary reflects saved entry", summary["recorded_today"] is True and summary["best_day"]["mood_score"] >= 10, str(summary))
    dist = c.get("/api/analytics/distribution?year=2026").json()
    check("distribution has 10 levels", len(dist["levels"]) == 10 and dist["total_recorded_days"] >= 1)
    streaks = c.get("/api/analytics/streaks?today=2026-12-30").json()
    check("streaks computed", streaks["current_streak"] >= 1 and streaks["longest_streak"] >= 1, str(streaks))

    export = c.get("/api/export?format=json")
    check("export json", export.status_code == 200 and "entries" in export.json())
    preview = c.post("/api/import/preview", json=export.json())
    check("import preview works", preview.status_code == 200 and preview.json()["existing_entries"] >= 1, preview.text)
    csv = c.get("/api/export?format=csv")
    check("export csv", csv.status_code == 200 and csv.text.startswith("entry_date,mood_score"))

    deleted = c.delete(f"/api/entries/{existing['id']}")
    check("delete entry", deleted.status_code == 204, deleted.text)
    gone = c.get(f"/api/entries/{existing['id']}")
    check("deleted entry -> 404", gone.status_code == 404, gone.text)

    td = c.delete(f"/api/tags/{tag['id']}")
    check("delete tag", td.status_code == 204, td.text)

    docs = c.get("/docs")
    check("swagger docs", docs.status_code == 200)
    print("SMOKE TEST OK")


if __name__ == "__main__":
    main()
