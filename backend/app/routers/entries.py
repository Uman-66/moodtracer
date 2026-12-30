import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..errors import BadRequestError, ConflictError, NotFoundError
from ..models import DailyEntry, Tag, utcnow
from ..schemas import EntryCreate, EntryListOut, EntryOut, EntryUpdate, serialize_entry

router = APIRouter(prefix="/api/entries", tags=["entries"])


def get_entry_or_404(db: Session, entry_id: uuid.UUID) -> DailyEntry:
    entry = db.get(DailyEntry, entry_id)
    if entry is None:
        raise NotFoundError("Entry not found")
    return entry


def _resolve_tags(db: Session, tag_ids: list[uuid.UUID]) -> list[Tag]:
    if not tag_ids:
        return []
    tags = db.scalars(select(Tag).where(Tag.id.in_(tag_ids))).all()
    found = {tag.id for tag in tags}
    missing = [str(tag_id) for tag_id in tag_ids if tag_id not in found]
    if missing:
        raise BadRequestError(f"Unknown tag id(s): {', '.join(missing)}")
    return list(tags)


def _commit_or_conflict(db: Session, message: str) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError(message) from None


@router.get("", response_model=EntryListOut)
def list_entries(
    start: date | None = None,
    end: date | None = None,
    q: str | None = Query(default=None, max_length=200),
    mood: int | None = Query(default=None, ge=1, le=10),
    tag: str | None = Query(default=None, max_length=50),
    tag_id: uuid.UUID | None = None,
    has_notes: bool | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    order: Literal["asc", "desc"] = "desc",
    db: Session = Depends(get_db),
):
    if start and end and start > end:
        raise BadRequestError("'start' must be on or before 'end'")

    conditions = []
    if start:
        conditions.append(DailyEntry.entry_date >= start)
    if end:
        conditions.append(DailyEntry.entry_date <= end)
    if mood is not None:
        conditions.append(DailyEntry.mood_score == mood)
    if tag:
        conditions.append(DailyEntry.tags.any(func.lower(Tag.name) == tag.strip().lower()))
    if tag_id:
        conditions.append(DailyEntry.tags.any(Tag.id == tag_id))
    if has_notes is True:
        conditions.append(DailyEntry.notes.is_not(None))
    if has_notes is False:
        conditions.append(DailyEntry.notes.is_(None))
    if q and q.strip():
        needle = q.strip()
        conditions.append(
            or_(
                DailyEntry.title.icontains(needle, autoescape=True),
                DailyEntry.notes.icontains(needle, autoescape=True),
            )
        )

    total = db.scalar(select(func.count()).select_from(DailyEntry).where(*conditions)) or 0
    ordering = DailyEntry.entry_date.asc() if order == "asc" else DailyEntry.entry_date.desc()
    entries = db.scalars(select(DailyEntry).where(*conditions).order_by(ordering).limit(limit).offset(offset)).all()
    return EntryListOut(items=[serialize_entry(e) for e in entries], total=int(total), limit=limit, offset=offset)


@router.get("/date/{entry_date}", response_model=EntryOut)
def get_entry_by_date(entry_date: date, db: Session = Depends(get_db)):
    entry = db.scalar(select(DailyEntry).where(DailyEntry.entry_date == entry_date))
    if entry is None:
        raise NotFoundError(f"No entry for {entry_date.isoformat()}")
    return serialize_entry(entry)


@router.get("/{entry_id}", response_model=EntryOut)
def get_entry(entry_id: uuid.UUID, db: Session = Depends(get_db)):
    return serialize_entry(get_entry_or_404(db, entry_id))


@router.post("", response_model=EntryOut, status_code=201)
def create_entry(payload: EntryCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(DailyEntry).where(DailyEntry.entry_date == payload.entry_date))
    if existing is not None:
        raise ConflictError(f"An entry already exists for {payload.entry_date.isoformat()}")

    entry = DailyEntry(
        entry_date=payload.entry_date,
        mood_score=payload.mood_score,
        title=payload.title,
        notes=payload.notes,
        tags=_resolve_tags(db, payload.tag_ids),
    )
    db.add(entry)
    _commit_or_conflict(db, f"An entry already exists for {payload.entry_date.isoformat()}")
    db.refresh(entry)
    return serialize_entry(entry)


@router.put("/{entry_id}", response_model=EntryOut)
def update_entry(entry_id: uuid.UUID, payload: EntryUpdate, db: Session = Depends(get_db)):
    entry = get_entry_or_404(db, entry_id)
    data = payload.model_dump(exclude_unset=True)
    if "entry_date" in data and data["entry_date"] is None:
        raise BadRequestError("'entry_date' cannot be null")
    if "mood_score" in data and data["mood_score"] is None:
        raise BadRequestError("'mood_score' cannot be null")

    new_date = data.get("entry_date", entry.entry_date)
    if new_date != entry.entry_date:
        clash = db.scalar(select(DailyEntry).where(DailyEntry.entry_date == new_date, DailyEntry.id != entry.id))
        if clash is not None:
            raise ConflictError(f"An entry already exists for {new_date.isoformat()}")
        entry.entry_date = new_date

    for field in ("mood_score", "title", "notes"):
        if field in data:
            setattr(entry, field, data[field])
    if "tag_ids" in data and data["tag_ids"] is not None:
        entry.tags = _resolve_tags(db, data["tag_ids"])

    # Bump explicitly so a tag-only edit also changes updated_at (SQLite has no trigger).
    entry.updated_at = utcnow()

    _commit_or_conflict(db, f"An entry already exists for {entry.entry_date.isoformat()}")
    db.refresh(entry)
    return serialize_entry(entry)


@router.delete("/{entry_id}", status_code=204)
def delete_entry(entry_id: uuid.UUID, db: Session = Depends(get_db)):
    entry = get_entry_or_404(db, entry_id)
    db.delete(entry)
    db.commit()
    return Response(status_code=204)
