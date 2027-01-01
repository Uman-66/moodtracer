import os

from functools import lru_cache

from sqlalchemy import create_engine, event
from sqlalchemy.engine.url import make_url
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from .config import get_settings
from .errors import ServiceUnavailableError
from .immutability import install_sqlite_immutability_triggers
from .productivity_models import ProductivityBase


@lru_cache
def _session_factory() -> sessionmaker[Session]:
    settings = get_settings()
    if settings.productivity_database_url:
        # Web mode: a separate PostgreSQL database.
        engine = create_engine(settings.productivity_database_url, pool_pre_ping=True, pool_recycle=300)
        return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    if not settings.is_sqlite:
        # Web mode without configuration: productivity is unavailable.
        raise ServiceUnavailableError("Productivity PostgreSQL is not configured")

    # Offline mode: productivity data lives in its own SQLite file next to mood.db.
    db_path = make_url(settings.database_url).database
    if not db_path or db_path == ":memory:":
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    else:
        prod_path = os.path.join(os.path.dirname(db_path), "productivity.db")
        engine = create_engine(
            "sqlite:///" + prod_path,
            connect_args={"check_same_thread": False},
        )

    if not settings.productivity_database_url and settings.is_sqlite and db_path and db_path != ":memory:":
        @event.listens_for(engine, "connect")
        def _set_prod_sqlite_pragmas(dbapi_conn, _connection_record):
            cursor = dbapi_conn.cursor()
            try:
                cursor.execute("PRAGMA journal_mode=WAL")
                cursor.execute("PRAGMA synchronous=NORMAL")
                cursor.execute("PRAGMA busy_timeout=5000")
                cursor.execute("PRAGMA cache_size=-8000")
                cursor.execute("PRAGMA temp_store=MEMORY")
            finally:
                cursor.close()

    ProductivityBase.metadata.create_all(bind=engine)
    install_sqlite_immutability_triggers(engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_productivity_db():
    db = _session_factory()()
    try:
        yield db
    finally:
        db.close()