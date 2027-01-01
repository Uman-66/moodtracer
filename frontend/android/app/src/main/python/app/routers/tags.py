import uuid

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..errors import ConflictError, NotFoundError
from ..models import Tag, daily_entry_tags
from ..schemas import TagCreate, TagOut, TagUpdate, TagWithCount

router = APIRouter(prefix="/api/tags", tags=["tags"])


def _get_tag_or_404(db: Session, tag_id: uuid.UUID) -> Tag:
    tag = db.get(Tag, tag_id)
    if tag is None:
        raise NotFoundError("Tag not found")
    return tag


def _name_taken(db: Session, name: str, exclude: uuid.UUID | None = None) -> bool:
    stmt = select(Tag.id).where(func.lower(Tag.name) == name.lower())
    if exclude is not None:
        stmt = stmt.where(Tag.id != exclude)
    return db.scalar(stmt) is not None


def _ensure_tag_is_unused(db: Session, tag_id: uuid.UUID) -> None:
    if db.scalar(select(daily_entry_tags.c.daily_entry_id).where(daily_entry_tags.c.tag_id == tag_id).limit(1)):
        raise ConflictError("Tags attached to saved mood entries are permanent")


@router.get("", response_model=list[TagWithCount])
def list_tags(db: Session = Depends(get_db)):
    count_col = func.count(daily_entry_tags.c.daily_entry_id)
    rows = db.execute(
        select(Tag, count_col)
        .outerjoin(daily_entry_tags, daily_entry_tags.c.tag_id == Tag.id)
        .group_by(Tag.id)
        .order_by(func.lower(Tag.name))
    ).all()
    return [
        TagWithCount(id=tag.id, name=tag.name, color=tag.color, created_at=tag.created_at, entry_count=int(count))
        for tag, count in rows
    ]


@router.post("", response_model=TagOut, status_code=201)
def create_tag(payload: TagCreate, db: Session = Depends(get_db)):
    if _name_taken(db, payload.name):
        raise ConflictError(f"A tag named '{payload.name}' already exists")
    tag = Tag(name=payload.name, color=payload.color)
    db.add(tag)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError(f"A tag named '{payload.name}' already exists") from None
    db.refresh(tag)
    return tag


@router.put("/{tag_id}", response_model=TagOut)
def update_tag(tag_id: uuid.UUID, payload: TagUpdate, db: Session = Depends(get_db)):
    tag = _get_tag_or_404(db, tag_id)
    _ensure_tag_is_unused(db, tag.id)
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        if _name_taken(db, data["name"], exclude=tag.id):
            raise ConflictError(f"A tag named '{data['name']}' already exists")
        tag.name = data["name"]
    if "color" in data:
        tag.color = data["color"]
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError("A tag with that name already exists") from None
    db.refresh(tag)
    return tag


@router.delete("/{tag_id}", status_code=204)
def delete_tag(tag_id: uuid.UUID, db: Session = Depends(get_db)):
    tag = _get_tag_or_404(db, tag_id)
    _ensure_tag_is_unused(db, tag.id)
    db.delete(tag)
    db.commit()
    return Response(status_code=204)
