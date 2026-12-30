import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Table,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


daily_entry_tags = Table(
    "daily_entry_tags",
    Base.metadata,
    Column("id", Uuid, primary_key=True, default=uuid.uuid4),
    Column("daily_entry_id", Uuid, ForeignKey("daily_entries.id", ondelete="CASCADE"), nullable=False),
    Column("tag_id", Uuid, ForeignKey("tags.id", ondelete="CASCADE"), nullable=False),
    UniqueConstraint("daily_entry_id", "tag_id", name="uq_daily_entry_tags_entry_tag"),
    Index("ix_daily_entry_tags_entry_id", "daily_entry_id"),
    Index("ix_daily_entry_tags_tag_id", "tag_id"),
)


class DailyEntry(Base):
    __tablename__ = "daily_entries"
    __table_args__ = (
        CheckConstraint("mood_score >= 1 AND mood_score <= 10", name="ck_daily_entries_mood_score"),
        Index("ix_daily_entries_mood_score", "mood_score"),
        Index("ix_daily_entries_entry_date_desc", "entry_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    entry_date: Mapped[date] = mapped_column(Date, nullable=False, unique=True)
    mood_score: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    tags: Mapped[list["Tag"]] = relationship(
        secondary=daily_entry_tags,
        back_populates="entries",
        lazy="selectin",
        order_by="Tag.name",
    )


class Tag(Base):
    __tablename__ = "tags"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    color: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    entries: Mapped[list[DailyEntry]] = relationship(
        secondary=daily_entry_tags, back_populates="tags", lazy="select"
    )


# Case-insensitive uniqueness for tag names ("Work" and "work" are the same tag).
Index("ix_tags_name_lower", func.lower(Tag.name), unique=True)
