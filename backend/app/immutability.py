from sqlalchemy import Engine, text


_SQLITE_TRIGGERS = (
    """
    CREATE TRIGGER IF NOT EXISTS trg_daily_entries_immutable_update
    BEFORE UPDATE ON daily_entries
    BEGIN
        SELECT RAISE(ABORT, 'Mood entries are permanent and cannot be changed');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_daily_entries_immutable_delete
    BEFORE DELETE ON daily_entries
    BEGIN
        SELECT RAISE(ABORT, 'Mood entries are permanent and cannot be deleted');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_productivity_entries_immutable_update
    BEFORE UPDATE ON productivity_entries
    BEGIN
        SELECT RAISE(ABORT, 'Productivity entries are permanent and cannot be changed');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_productivity_entries_immutable_delete
    BEFORE DELETE ON productivity_entries
    BEGIN
        SELECT RAISE(ABORT, 'Productivity entries are permanent and cannot be deleted');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_daily_entry_tags_immutable_update
    BEFORE UPDATE ON daily_entry_tags
    BEGIN
        SELECT RAISE(ABORT, 'Saved mood tags are permanent');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_daily_entry_tags_immutable_delete
    BEFORE DELETE ON daily_entry_tags
    BEGIN
        SELECT RAISE(ABORT, 'Saved mood tags are permanent');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_referenced_tags_immutable_update
    BEFORE UPDATE ON tags
    WHEN EXISTS (SELECT 1 FROM daily_entry_tags WHERE tag_id = OLD.id)
    BEGIN
        SELECT RAISE(ABORT, 'Tags used by saved mood entries are permanent');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS trg_referenced_tags_immutable_delete
    BEFORE DELETE ON tags
    WHEN EXISTS (SELECT 1 FROM daily_entry_tags WHERE tag_id = OLD.id)
    BEGIN
        SELECT RAISE(ABORT, 'Tags used by saved mood entries are permanent');
    END
    """,
)


def install_sqlite_immutability_triggers(engine: Engine) -> None:
    with engine.begin() as connection:
        tables = set(
            connection.scalars(text("SELECT name FROM sqlite_master WHERE type = 'table'")).all()
        )
        for table, trigger in zip(
            ("daily_entries", "daily_entries", "productivity_entries", "productivity_entries",
             "daily_entry_tags", "daily_entry_tags", "tags", "tags"),
            _SQLITE_TRIGGERS,
            strict=True,
        ):
            if table in tables:
                connection.exec_driver_sql(trigger)
