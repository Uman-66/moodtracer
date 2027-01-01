"""Export and import personal data without changing records already saved."""

import csv
import io
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import DailyEntry, Tag
from ..moods import MOOD_BY_SCORE
from ..productivity_models import ProductivityEntry
from ..schemas import BackupFile, ImportPreview, ImportResult


def export_payload(session: Session, prod_session: Session | None = None) -> dict:
    tags = session.scalars(select(Tag).order_by(func.lower(Tag.name))).all()
    entries = session.scalars(select(DailyEntry).order_by(DailyEntry.entry_date.asc())).all()
    return {
        "version": 1,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "tags": [{"name": tag.name, "color": tag.color} for tag in tags],
        "entries": [
            {
                "entry_date": entry.entry_date.isoformat(),
                "mood_score": entry.mood_score,
                "title": entry.title,
                "notes": entry.notes,
                "tags": [tag.name for tag in entry.tags],
            }
            for entry in entries
        ],
        "productivity_entries": [
            {
                "entry_date": entry.entry_date.isoformat(),
                "score": entry.score,
                "title": entry.title,
                "notes": entry.notes,
            }
            for entry in (
                prod_session.scalars(select(ProductivityEntry).order_by(ProductivityEntry.entry_date.asc())).all()
                if prod_session is not None
                else []
            )
        ],
    }


def export_csv(session: Session) -> str:
    entries = session.scalars(select(DailyEntry).order_by(DailyEntry.entry_date.asc())).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(["entry_date", "mood_score", "mood_label", "title", "notes", "tags", "created_at", "updated_at"])
    for entry in entries:
        writer.writerow(
            [
                entry.entry_date.isoformat(),
                entry.mood_score,
                MOOD_BY_SCORE[entry.mood_score]["label"],
                entry.title or "",
                entry.notes or "",
                "; ".join(tag.name for tag in entry.tags),
                entry.created_at.isoformat(),
                entry.updated_at.isoformat(),
            ]
        )
    return buffer.getvalue()


def _collect_tag_names(backup: BackupFile) -> dict[str, str | None]:
    """Return lower-case name -> display name/color map in first-seen order."""
    wanted: dict[str, tuple[str, str | None]] = {}
    for tag in backup.tags:
        wanted.setdefault(tag.name.lower(), (tag.name, tag.color))
    for entry in backup.entries:
        for name in entry.tags:
            wanted.setdefault(name.lower(), (name, None))
    return wanted


def preview_import(session: Session, backup: BackupFile, prod_session: Session | None = None) -> ImportPreview:
    existing_dates = set(session.scalars(select(DailyEntry.entry_date)).all())
    existing_tag_names = set(session.scalars(select(func.lower(Tag.name))).all())
    import_dates = {entry.entry_date for entry in backup.entries}
    wanted_tags = _collect_tag_names(backup)
    new_tags = [name for key, (name, _) in wanted_tags.items() if key not in existing_tag_names]
    existing_tags = [name for key, (name, _) in wanted_tags.items() if key in existing_tag_names]
    dates = sorted(import_dates)

    # Productivity counts.
    total_prod = len(backup.productivity_entries)
    new_prod = 0
    existing_prod = 0
    if prod_session is not None:
        existing_prod_dates = set(prod_session.scalars(select(ProductivityEntry.entry_date)).all())
        import_prod_dates = {e.entry_date for e in backup.productivity_entries}
        new_prod = len(import_prod_dates - existing_prod_dates)
        existing_prod = len(import_prod_dates & existing_prod_dates)

    return ImportPreview(
        total_entries=len(backup.entries),
        total_tags=len(wanted_tags),
        new_entries=len(import_dates - existing_dates),
        existing_entries=len(import_dates & existing_dates),
        new_tags=len(new_tags),
        existing_tags=len(existing_tags),
        first_date=dates[0] if dates else None,
        last_date=dates[-1] if dates else None,
        total_productivity_entries=total_prod,
        new_productivity_entries=new_prod,
        existing_productivity_entries=existing_prod,
    )


def run_import(session: Session, backup: BackupFile, prod_session: Session | None = None) -> ImportResult:
    tags_by_key = {name.lower(): tag for name, tag in ((t.name, t) for t in session.scalars(select(Tag)).all())}
    created_tags = 0
    wanted = _collect_tag_names(backup)
    for key, (name, color) in wanted.items():
        if key not in tags_by_key:
            tag = Tag(name=name, color=color)
            session.add(tag)
            tags_by_key[key] = tag
            created_tags += 1
    session.flush()

    existing = {entry.entry_date: entry for entry in session.scalars(select(DailyEntry)).all()}
    created_entries = skipped_entries = 0

    for item in backup.entries:
        tags = [tags_by_key[name.lower()] for name in item.tags]
        current = existing.get(item.entry_date)
        if current is not None:
            skipped_entries += 1
            continue
        entry = DailyEntry(
            entry_date=item.entry_date,
            mood_score=item.mood_score,
            title=item.title,
            notes=item.notes,
            tags=tags,
        )
        session.add(entry)
        existing[item.entry_date] = entry
        created_entries += 1

    # Productivity import.
    created_prod = 0
    skipped_prod = 0
    if prod_session is not None:
        existing_prod = {e.entry_date: e for e in prod_session.scalars(select(ProductivityEntry)).all()}
        for item in backup.productivity_entries:
            if item.entry_date in existing_prod:
                skipped_prod += 1
                continue
            prod_session.add(ProductivityEntry(
                entry_date=item.entry_date,
                score=item.score,
                title=item.title,
                notes=item.notes,
            ))
            created_prod += 1
        prod_session.flush()

    return ImportResult(
        mode="skip",
        created_entries=created_entries,
        updated_entries=0,
        skipped_entries=skipped_entries,
        created_tags=created_tags,
        created_productivity_entries=created_prod,
        skipped_productivity_entries=skipped_prod,
    )
