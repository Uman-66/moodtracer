"""Create the isolated synthetic test database (backend/moodtracer.test.db).

Safety rules:
- The database is always a local SQLite file named moodtracer.test.db.
- The script refuses to run if DATABASE_URL points at PostgreSQL or any other database.
- It never reads or writes backend/moodtracer.db (the personal development database)
  and never touches Supabase.

Usage:
    cd backend
    .venv/Scripts/python.exe scripts/seed_test_data.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
TEST_DB_PATH = BACKEND_DIR / "moodtracer.test.db"
TEST_DATABASE_URL = f"sqlite:///{TEST_DB_PATH.as_posix()}"

# Refuse to do anything if the caller explicitly points at a non-test database.
requested = os.environ.get("DATABASE_URL", "")
if requested and requested.strip():
    normalized = requested.replace("\\", "/")
    if not normalized.startswith("sqlite"):
        raise SystemExit("Refusing to seed: DATABASE_URL is not SQLite. Test data never goes to Postgres/Supabase.")
    if "moodtracer.test.db" not in normalized:
        raise SystemExit("Refusing to seed: DATABASE_URL must point to moodtracer.test.db (the isolated test database).")
    TEST_DATABASE_URL = requested

# Force the isolated test database before the app settings are imported.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["APP_TIMEZONE"] = "UTC"
os.environ["APP_ACCESS_TOKEN"] = ""
sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings  # noqa: E402
from app.database import engine  # noqa: E402
from scripts.synthetic_data import build_synthetic_backup, seed_database  # noqa: E402


def main() -> None:
    settings = get_settings()
    if not settings.is_sqlite or "moodtracer.test.db" not in settings.database_url:
        raise SystemExit("Refusing to seed: active database is not the isolated test database.")
    if engine.url.database and Path(engine.url.database).resolve() != TEST_DB_PATH.resolve():
        raise SystemExit(f"Refusing to seed: engine points at {engine.url.database}, expected {TEST_DB_PATH}")

    counts = seed_database(engine)
    backup = build_synthetic_backup()
    dates = [item["entry_date"] for item in backup["entries"]]
    print(f"Seeded isolated test database: {TEST_DB_PATH}")
    print(f"  entries: {counts['entries']} ({min(dates)} -> {max(dates)})")
    print(f"  tags: {counts['tags']}")
    print(f"  entry-tag links: {counts['links']}")
    print("  every entry carries the 'Synthetic' tag")
    print("Start the test server with:")
    print(f"  DATABASE_URL={TEST_DATABASE_URL} .venv/Scripts/python.exe -m uvicorn app.main:app --port 8001")


if __name__ == "__main__":
    main()
