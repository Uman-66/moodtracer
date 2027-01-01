from datetime import date, datetime
from typing import Annotated
import uuid

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

ProductivityScore = Annotated[StrictInt, Field(ge=1, le=10)]


def _clean_text(value: str | None, max_len: int) -> str | None:
    if value is None:
        return None
    value = value.replace("\r\n", "\n").strip()
    if not value:
        return None
    if len(value) > max_len:
        raise ValueError(f"must be at most {max_len} characters")
    return value


class ProductivityEntryCreate(BaseModel):
    entry_date: date
    score: ProductivityScore
    title: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=100_000)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str | None:
        return _clean_text(value, 200)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_text(value, 100_000)


class ProductivityEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    entry_date: date
    score: int
    title: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class ProductivityEntryListOut(BaseModel):
    items: list[ProductivityEntryOut]
    total: int
    limit: int
    offset: int
