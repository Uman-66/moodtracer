import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..errors import BadRequestError, ConflictError, NotFoundError
from ..productivity_database import get_productivity_db
from ..productivity_models import ProductivityEntry
from ..productivity_schemas import (
    ProductivityEntryCreate,
    ProductivityEntryListOut,
    ProductivityEntryOut,
)

router = APIRouter(prefix="/api/productivity/entries", tags=["productivity"])


def _commit_or_conflict(db: Session, entry_date: date) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError(f"A productivity entry already exists for {entry_date.isoformat()}") from None


def _entry_or_404(db: Session, entry_id: uuid.UUID) -> ProductivityEntry:
    entry = db.get(ProductivityEntry, entry_id)
    if entry is None:
        raise NotFoundError("Productivity entry not found")
    return entry


@router.get("", response_model=ProductivityEntryListOut)
def list_productivity_entries(
    start: date | None = None,
    end: date | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_productivity_db),
):
    if start and end and start > end:
        raise BadRequestError("'start' must be on or before 'end'")
    conditions = []
    if start:
        conditions.append(ProductivityEntry.entry_date >= start)
    if end:
        conditions.append(ProductivityEntry.entry_date <= end)
    total = db.scalar(select(func.count()).select_from(ProductivityEntry).where(*conditions)) or 0
    entries = db.scalars(
        select(ProductivityEntry)
        .where(*conditions)
        .order_by(ProductivityEntry.entry_date.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return ProductivityEntryListOut(
        items=entries,
        total=int(total),
        limit=limit,
        offset=offset,
    )


@router.get("/date/{entry_date}", response_model=ProductivityEntryOut)
def get_productivity_entry_by_date(entry_date: date, db: Session = Depends(get_productivity_db)):
    entry = db.scalar(select(ProductivityEntry).where(ProductivityEntry.entry_date == entry_date))
    if entry is None:
        raise NotFoundError(f"No productivity entry for {entry_date.isoformat()}")
    return entry


@router.get("/{entry_id}", response_model=ProductivityEntryOut)
def get_productivity_entry(entry_id: uuid.UUID, db: Session = Depends(get_productivity_db)):
    return _entry_or_404(db, entry_id)


@router.post("", response_model=ProductivityEntryOut, status_code=201)
def create_productivity_entry(payload: ProductivityEntryCreate, db: Session = Depends(get_productivity_db)):
    existing = db.scalar(select(ProductivityEntry).where(ProductivityEntry.entry_date == payload.entry_date))
    if existing is not None:
        raise ConflictError(f"A productivity entry already exists for {payload.entry_date.isoformat()}")
    entry = ProductivityEntry(**payload.model_dump())
    db.add(entry)
    _commit_or_conflict(db, payload.entry_date)
    db.refresh(entry)
    return entry


@router.put("/{entry_id}")
def update_productivity_entry(entry_id: uuid.UUID, db: Session = Depends(get_productivity_db)):
    _entry_or_404(db, entry_id)
    raise ConflictError("Productivity entries are permanent and cannot be changed")


@router.delete("/{entry_id}")
def delete_productivity_entry(entry_id: uuid.UUID, db: Session = Depends(get_productivity_db)):
    _entry_or_404(db, entry_id)
    raise ConflictError("Productivity entries are permanent and cannot be deleted")
