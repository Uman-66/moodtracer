"""Deterministic synthetic mood data for the isolated test environment.

Never import into production. Every generated entry carries the "Synthetic" tag
so test records are always identifiable.

Coverage:
- 2024 (leap year, 366 days) and 2026 (365 days) of history
- missing days and broken streaks
- consecutive streaks (including a run ending on 2026-12-31)
- all ten mood scores
- entries with notes and without notes, with and without titles
- multiple tags per entry
- good periods and difficult periods
- leap day (2024-02-29)
"""

from __future__ import annotations

import random
from datetime import date, timedelta
from typing import Any

RANDOM_SEED = 20261231

TAGS: list[dict[str, str]] = [
    {"name": "Synthetic", "color": "#A78BFA"},
    {"name": "Work", "color": "#80A9D6"},
    {"name": "Family", "color": "#E9A77E"},
    {"name": "Friends", "color": "#D98CA3"},
    {"name": "Health", "color": "#72B7AD"},
    {"name": "Learning", "color": "#8B7ACB"},
    {"name": "Travel", "color": "#A78BFA"},
    {"name": "Rest", "color": "#B5B1BE"},
]

CONTEXT_TAGS = ["Work", "Family", "Friends", "Health", "Learning", "Travel", "Rest"]

TITLES_BY_BAND = {
    "low": [
        "A heavy day",
        "Running on empty",
        "Quietly difficult",
        "Needed a pause",
        "Slow start",
    ],
    "mid": [
        "An ordinary day",
        "Steady hours",
        "Small wins",
        "Nothing dramatic",
        "A balanced day",
    ],
    "high": [
        "Light and easy",
        "A really good day",
        "Something clicked",
        "Warm evening",
        "Full of energy",
    ],
}

NOTES_BY_BAND = {
    "low": [
        "Synthetic note: slept badly and everything felt heavier than usual. Kept things small and made tea.",
        "Synthetic note: too many small tasks stacked up. Took a short walk at lunch and felt a little better.",
        "Synthetic note: low energy all day. Cancelled one plan and had an early night.",
        "Synthetic note: a difficult meeting left me drained. Wrote a few lines to clear my head.",
    ],
    "mid": [
        "Synthetic note: a normal working day. Finished what mattered and left the rest for tomorrow.",
        "Synthetic note: cooked something simple, read a chapter, and went to bed on time.",
        "Synthetic note: steady day with a few interruptions. Nothing worth worrying about.",
        "Synthetic note: spent an hour tidying the desk and planning the rest of the week.",
    ],
    "high": [
        "Synthetic note: good conversation with a friend and a long walk in the evening light.",
        "Synthetic note: the plan finally came together. Felt calm and pleased with the day.",
        "Synthetic note: slow morning, productive afternoon, and a film after dinner.",
        "Synthetic note: bright weather, good food, and enough energy for everything I wanted to do.",
    ],
}


def _band(score: int) -> str:
    if score <= 4:
        return "low"
    if score <= 7:
        return "mid"
    return "high"


def _date_range(start: date, end: date) -> list[date]:
    days = (end - start).days
    return [start + timedelta(days=offset) for offset in range(days + 1)]


def _build_year(year: int, rng: random.Random) -> list[dict[str, Any]]:
    """Return entries for one year with deliberate streaks, gaps and mood arcs."""
    entries: dict[str, dict[str, Any]] = {}

    def add(day: date, score: int, *, title: bool, notes: bool, tags: list[str]) -> None:
        ba = _band(score)
        entries[day.isoformat()] = {
            "entry_date": day.isoformat(),
            "mood_score": score,
            "title": rng.choice(TITLES_BY_BAND[ba]) if title else None,
            "notes": rng.choice(NOTES_BY_BAND[ba]) if notes else None,
            "tags": ["Synthetic", *tags],
        }

    def fill(start: date, end: date, scores: list[int], *, gap_every: int = 0, skip_first: int = 0) -> None:
        for index, day in enumerate(_date_range(start, end)):
            if index < skip_first:
                continue
            if gap_every and index % gap_every == gap_every - 1:
                continue
            score = scores[index % len(scores)]
            add(
                day,
                score,
                title=rng.random() < 0.45,
                notes=rng.random() < 0.72,
                tags=rng.sample(CONTEXT_TAGS, k=rng.randint(1, 3)),
            )

    if year == 2024:
        # A full leap year with realistic gaps and a gentle seasonal arc.
        fill(date(2024, 1, 1), date(2024, 1, 31), [6, 7, 7, 8, 6, 5, 7], gap_every=9)
        fill(date(2024, 2, 1), date(2024, 2, 28), [5, 6, 4, 5, 6, 7, 6], gap_every=8)
        add(date(2024, 2, 29), 8, title=True, notes=True, tags=["Health", "Learning"])  # leap day
        fill(date(2024, 3, 1), date(2024, 5, 31), [7, 8, 8, 9, 7, 6, 8], gap_every=10)
        fill(date(2024, 6, 1), date(2024, 8, 31), [8, 9, 10, 8, 7, 8, 9], gap_every=7)
        fill(date(2024, 9, 1), date(2024, 10, 31), [6, 5, 4, 6, 7, 5, 6], gap_every=6)
        fill(date(2024, 11, 1), date(2024, 12, 31), [7, 8, 7, 6, 8, 9, 7], gap_every=8)
        # Guarantee every mood score exists in the leap year.
        for score in range(1, 11):
            day = date(2024, 3, score)
            add(day, score, title=True, notes=(score % 2 == 0), tags=["Work", "Health"])

    if year == 2026:
        # Streak 1: 1-10 January (10 days).
        fill(date(2026, 1, 1), date(2026, 1, 10), [7, 8, 6, 7, 8, 7, 6, 8, 7, 7])
        # Gap: 11-14 January missing (broken streak).
        fill(date(2026, 1, 15), date(2026, 1, 31), [5, 6, 4, 5, 6, 6, 5], gap_every=5)
        # Difficult period: February.
        fill(date(2026, 2, 1), date(2026, 2, 20), [3, 2, 4, 3, 1, 4, 2, 3])
        # Gap: 21-25 February missing.
        fill(date(2026, 2, 26), date(2026, 2, 28), [5, 6, 5])
        # Recovery and good spring.
        fill(date(2026, 3, 1), date(2026, 3, 31), [6, 7, 8, 7, 8, 7, 6], gap_every=8)
        fill(date(2026, 4, 1), date(2026, 4, 30), [7, 8, 6, 7, 9, 8, 7], gap_every=5)
        # Longest streak: 1-14 May (14 days), high period.
        fill(date(2026, 5, 1), date(2026, 5, 14), [8, 9, 8, 9, 10, 8, 9, 8, 9, 8, 10, 9, 8, 9])
        # Gap: 15-19 May missing.
        fill(date(2026, 5, 20), date(2026, 5, 31), [8, 7, 8, 9, 8, 7, 8, 9, 8, 8, 7, 8], gap_every=9)
        fill(date(2026, 6, 1), date(2026, 6, 30), [8, 7, 9, 8, 7, 8, 9, 8, 7, 8], gap_every=4)
        # Difficult July.
        fill(date(2026, 7, 1), date(2026, 7, 20), [4, 3, 5, 4, 3, 4, 5, 4])
        fill(date(2026, 7, 21), date(2026, 7, 31), [6, 6, 7, 6, 7, 6, 6, 7, 6, 6, 7], gap_every=6)
        fill(date(2026, 8, 1), date(2026, 8, 31), [7, 8, 7, 8, 7, 9, 8, 7], gap_every=5)
        fill(date(2026, 9, 1), date(2026, 9, 30), [7, 6, 7, 8, 7, 6, 7, 8, 7, 8], gap_every=7)
        fill(date(2026, 10, 1), date(2026, 10, 31), [6, 7, 5, 6, 7, 6, 8, 7, 6, 7], gap_every=4)
        fill(date(2026, 11, 1), date(2026, 11, 30), [7, 7, 8, 7, 6, 8, 7, 8, 7, 7], gap_every=6)
        # Current streak: 20-31 December (12 days), ending on "today".
        fill(date(2026, 12, 1), date(2026, 12, 19), [6, 7, 8, 7, 6, 7, 8, 7, 7, 6], gap_every=5)
        fill(date(2026, 12, 20), date(2026, 12, 31), [7, 8, 8, 7, 9, 8, 7, 8, 9, 8, 9, 9])
        # Guarantee every mood score exists in 2026 and add explicit no-note / no-title cases.
        for score in range(1, 11):
            day = date(2026, 4, score)
            add(day, score, title=(score % 3 == 0), notes=(score % 3 != 0), tags=["Work", "Rest"])
        add(date(2026, 12, 24), 9, title=True, notes=False, tags=["Family"])
        add(date(2026, 12, 25), 8, title=False, notes=True, tags=["Family", "Friends", "Rest"])

    return [entries[key] for key in sorted(entries)]


def build_synthetic_backup() -> dict[str, Any]:
    """Deterministic backup payload (version 1) for 2024 and 2026."""
    rng = random.Random(RANDOM_SEED)
    entries = _build_year(2024, rng) + _build_year(2026, rng)
    return {
        "version": 1,
        "exported_at": "2026-12-31T00:00:00+00:00",
        "tags": TAGS,
        "entries": entries,
    }


def seed_database(engine) -> dict[str, int]:  # noqa: ANN001 - SQLAlchemy Engine
    """Replace all rows in the given engine with the synthetic dataset."""
    from app.models import Base, DailyEntry, Tag, daily_entry_tags  # local import keeps script path simple
    from sqlalchemy import delete, insert, select
    from sqlalchemy.orm import Session

    payload = build_synthetic_backup()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with Session(engine) as session:
        tag_by_name: dict[str, Tag] = {}
        for tag in payload["tags"]:
            row = Tag(name=tag["name"], color=tag["color"])
            session.add(row)
            tag_by_name[tag["name"]] = row
        session.flush()

        links: list[dict[str, Any]] = []
        for item in payload["entries"]:
            entry = DailyEntry(
                entry_date=date.fromisoformat(item["entry_date"]),
                mood_score=item["mood_score"],
                title=item["title"],
                notes=item["notes"],
            )
            session.add(entry)
            session.flush()
            for name in item["tags"]:
                links.append({"daily_entry_id": entry.id, "tag_id": tag_by_name[name].id})
        if links:
            session.execute(insert(daily_entry_tags), links)
        session.commit()

        entry_count = len(session.scalars(select(DailyEntry.id)).all())
        tag_count = len(session.scalars(select(Tag.id)).all())
    return {"entries": entry_count, "tags": tag_count, "links": len(links)}
