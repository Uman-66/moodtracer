from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .config import get_settings
from .errors import ServiceUnavailableError


@lru_cache
def _session_factory() -> sessionmaker[Session]:
    database_url = get_settings().productivity_database_url
    if not database_url:
        raise ServiceUnavailableError("Productivity PostgreSQL is not configured")
    engine = create_engine(database_url, pool_pre_ping=True, pool_recycle=300)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_productivity_db() -> Generator[Session, None, None]:
    db = _session_factory()()
    try:
        yield db
    finally:
        db.close()
