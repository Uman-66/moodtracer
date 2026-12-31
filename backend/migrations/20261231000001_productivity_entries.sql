CREATE TABLE productivity_entries (
    id UUID PRIMARY KEY,
    entry_date DATE NOT NULL,
    score INTEGER NOT NULL,
    title TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_productivity_entries_entry_date UNIQUE (entry_date),
    CONSTRAINT ck_productivity_entries_score CHECK (score >= 1 AND score <= 10)
);

CREATE INDEX ix_productivity_entries_entry_date_desc
    ON productivity_entries (entry_date DESC);
