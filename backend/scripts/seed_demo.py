"""Seed a local SQLite demo database through the frontend proxy.

For local UI checks only. Never run this against the Supabase production database.
Usage: python scripts/seed_demo.py [http://127.0.0.1:3000/api]
"""

import sys
import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000/api").rstrip("/")
c = httpx.Client(base_url=BASE, timeout=30)

TAGS = ["Work", "Family", "Friends", "Health", "Learning", "Travel", "Personal", "Achievements"]

ENTRIES = [
    ("2026-01-01", 8, "A fresh start", "Slow morning, long walk. Wrote down three hopes for the year.", ["Personal", "Health"]),
    ("2026-01-12", 6, None, "Back to routine. Nothing special, nothing bad.", ["Work"]),
    ("2026-02-14", 9, "Dinner with everyone", "Cooked for the family. The kitchen was loud and warm.", ["Family", "Friends"]),
    ("2026-03-03", 4, "Rough week", "Too many deadlines at once. Slept badly.", ["Work"]),
    ("2026-03-21", 7, "First spring walk", "The park was full of blossom.", ["Health", "Personal"]),
    ("2026-04-10", 5, None, None, ["Work"]),
    ("2026-05-05", 8, "Finished the course", "Six weeks of evening study paid off.", ["Learning", "Achievements"]),
    ("2026-06-18", 10, "Trip to the coast", "Cold water, bright sky, no phone signal. Perfect.", ["Travel", "Friends"]),
    ("2026-07-09", 3, "Overwhelmed", "Everything felt heavier than it should.", ["Health"]),
    ("2026-07-20", 6, "Slow recovery", "Better than last week. Small steps.", ["Health", "Personal"]),
    ("2026-08-15", 7, "Quiet weekend", "Read two chapters and cooked a proper meal.", ["Personal", "Learning"]),
    ("2026-09-02", 5, None, "First day back after the break.", ["Work"]),
    ("2026-09-28", 8, "Good presentation", "The team liked the plan.", ["Work", "Achievements"]),
    ("2026-10-17", 4, "Rainy and tired", None, ["Health"]),
    ("2026-10-30", 7, "Evening with friends", "Long talk over tea.", ["Friends"]),
    ("2026-11-11", 6, None, "Steady day.", ["Work", "Learning"]),
    ("2026-11-26", 9, "Thankful", "A quiet dinner and a long call home.", ["Family"]),
    ("2026-12-20", 5, None, "A bit flat, but I still went for a walk.", ["Health"]),
    ("2026-12-24", 7, "Family evening", "Board games until midnight.", ["Family"]),
    ("2026-12-25", 8, "Christmas morning", "Slow breakfast and a walk in the cold.", ["Family", "Health"]),
    ("2026-12-26", 6, None, None, ["Personal"]),
    ("2026-12-27", 7, "Catching up", "Tidied the desk and planned the week.", ["Productivity", "Work"]),
    ("2026-12-28", 8, "Started a new book", "Read for an hour before bed. Felt calm.", ["Learning", "Personal"]),
    ("2026-12-29", 6, None, "Ordinary day. That is fine.", ["Work"]),
]


def main() -> None:
    for name in TAGS:
        r = c.post("/tags", json={"name": name})
        if r.status_code not in (201, 409):
            print("tag", name, r.status_code, r.text[:120])
    tags = {t["name"]: t["id"] for t in c.get("/tags").json()}
    for entry_date, score, title, notes, tag_names in ENTRIES:
        r = c.post(
            "/entries",
            json={
                "entry_date": entry_date,
                "mood_score": score,
                "title": title,
                "notes": notes,
                "tag_ids": [tags[name] for name in tag_names if name in tags],
            },
        )
        if r.status_code not in (201, 409):
            print("entry", entry_date, r.status_code, r.text[:120])
    print("entries total:", c.get("/entries").json()["total"])


if __name__ == "__main__":
    main()
