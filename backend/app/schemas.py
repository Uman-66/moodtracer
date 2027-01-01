import re
import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .moods import MOOD_BY_SCORE
from .productivity_schemas import ProductivityScore

HEX_COLOR = re.compile(r"^#[0-9A-Fa-f]{6}$")
MAX_NOTES = 100_000
MAX_TITLE = 200

MoodScore = Annotated[int, Field(ge=1, le=10)]


def _clean_text(value: str | None, max_len: int | None = None) -> str | None:
    if value is None:
        return None
    value = value.replace("\r\n", "\n").strip()
    if not value:
        return None
    if max_len is not None and len(value) > max_len:
        raise ValueError(f"must be at most {max_len} characters")
    return value


class TagBase(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    color: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("name cannot be empty")
        return value

    @field_validator("color")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not HEX_COLOR.match(value):
            raise ValueError("color must be a hex value like #4F7CAC")
        return value.upper()


class TagCreate(TagBase):
    pass


class TagUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    color: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = " ".join(value.split())
        if not value:
            raise ValueError("name cannot be empty")
        return value

    @field_validator("color")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not HEX_COLOR.match(value):
            raise ValueError("color must be a hex value like #4F7CAC")
        return value.upper()


class TagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    color: str | None
    created_at: datetime


class TagWithCount(TagOut):
    entry_count: int = 0


class EntryCreate(BaseModel):
    entry_date: date
    mood_score: MoodScore
    title: str | None = Field(default=None, max_length=MAX_TITLE)
    notes: str | None = Field(default=None, max_length=MAX_NOTES)
    tag_ids: list[uuid.UUID] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_TITLE)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_NOTES)

    @field_validator("tag_ids")
    @classmethod
    def _tag_ids(cls, value: list[uuid.UUID]) -> list[uuid.UUID]:
        return list(dict.fromkeys(value))


class EntryOut(BaseModel):
    id: uuid.UUID
    entry_date: date
    mood_score: int
    mood_label: str
    mood_color: str
    title: str | None
    notes: str | None
    tags: list[TagOut]
    created_at: datetime
    updated_at: datetime


class EntryListOut(BaseModel):
    items: list[EntryOut]
    total: int
    limit: int
    offset: int


class BackupTag(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    color: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("name cannot be empty")
        return value

    @field_validator("color")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not HEX_COLOR.match(value):
            raise ValueError("color must be a hex value like #4F7CAC")
        return value.upper()


class BackupEntry(BaseModel):
    entry_date: date
    mood_score: MoodScore
    title: str | None = Field(default=None, max_length=MAX_TITLE)
    notes: str | None = Field(default=None, max_length=MAX_NOTES)
    tags: list[str] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_TITLE)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_NOTES)

    @field_validator("tags")
    @classmethod
    def _tags(cls, value: list[str]) -> list[str]:
        names: list[str] = []
        seen: set[str] = set()
        for raw in value:
            name = " ".join(str(raw).split())
            if not name:
                continue
            if len(name) > 50:
                raise ValueError(f"tag name '{name[:20]}...' is longer than 50 characters")
            key = name.lower()
            if key not in seen:
                seen.add(key)
                names.append(name)
        return names


class BackupProductivityEntry(BaseModel):
    entry_date: date
    score: ProductivityScore
    title: str | None = Field(default=None, max_length=MAX_TITLE)
    notes: str | None = Field(default=None, max_length=MAX_NOTES)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_TITLE)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_text(value, MAX_NOTES)


class BackupFile(BaseModel):
    """Backup format produced by GET /api/export?format=json."""

    model_config = ConfigDict(extra="ignore")

    version: Literal[1] = 1
    exported_at: datetime | None = None
    tags: list[BackupTag] = Field(default_factory=list)
    entries: list[BackupEntry] = Field(default_factory=list)
    productivity_entries: list[BackupProductivityEntry] = Field(default_factory=list)

    @field_validator("entries")
    @classmethod
    def _unique_dates(cls, value: list[BackupEntry]) -> list[BackupEntry]:
        seen: set[date] = set()
        for item in value:
            if item.entry_date in seen:
                raise ValueError(f"backup contains duplicate date {item.entry_date.isoformat()}")
            seen.add(item.entry_date)
        return value


class ImportPreview(BaseModel):
    total_entries: int
    total_tags: int
    new_entries: int
    existing_entries: int
    new_tags: int
    existing_tags: int
    first_date: date | None
    last_date: date | None
    total_productivity_entries: int = 0
    new_productivity_entries: int = 0
    existing_productivity_entries: int = 0


class ImportResult(BaseModel):
    mode: Literal["skip"]
    created_entries: int
    updated_entries: int
    skipped_entries: int
    created_tags: int
    created_productivity_entries: int = 0
    skipped_productivity_entries: int = 0


class StreakInfo(BaseModel):
    current_streak: int
    longest_streak: int
    total_recorded_days: int
    last_recorded_date: date | None


class DaySummary(BaseModel):
    mood_score: int
    dates: list[date]
    count: int


class MessageOut(BaseModel):
    message: str


class HealthOut(BaseModel):
    status: Literal["ok"] = "ok"
    database: Literal["ok"] = "ok"


def serialize_entry(entry) -> EntryOut:
    mood = MOOD_BY_SCORE[entry.mood_score]
    return EntryOut(
        id=entry.id,
        entry_date=entry.entry_date,
        mood_score=entry.mood_score,
        mood_label=mood["label"],
        mood_color=mood["color"],
        title=entry.title,
        notes=entry.notes,
        tags=[TagOut.model_validate(tag) for tag in entry.tags],
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )
