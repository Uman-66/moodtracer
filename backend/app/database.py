from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from .config import get_settings

settings = get_settings()

if settings.is_sqlite:
    is_memory = ":memory:" in settings.database_url or settings.database_url.rstrip("/") in ("sqlite:", "sqlite")
    engine = create_engine(
        settings.database_url,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool if is_memory else None,
    )
else:
    # pool_pre_ping keeps long-lived Render workers healthy across Supabase idle timeouts.
    engine = create_engine(settings.database_url, pool_pre_ping=True, pool_recycle=300)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
