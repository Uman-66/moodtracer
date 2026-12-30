-- Moodtracer schema. Apply in Supabase SQL editor or with `supabase db push`.
-- Calendar dates are DATE (never timestamps). Timestamps are UTC (timestamptz).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- daily_entries: one row per calendar day, mood 1..10
-- ---------------------------------------------------------------------------
create table if not exists public.daily_entries (
    id uuid primary key default gen_random_uuid(),
    entry_date date not null,
    mood_score integer not null,
    title text,
    notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint daily_entries_entry_date_key unique (entry_date),
    constraint ck_daily_entries_mood_score check (mood_score between 1 and 10),
    constraint ck_daily_entries_title_len check (title is null or char_length(title) <= 200)
);

-- Unique constraint above is the date index. Score index supports distribution/mood filters.
create index if not exists ix_daily_entries_mood_score on public.daily_entries (mood_score);

-- ---------------------------------------------------------------------------
-- tags
-- ---------------------------------------------------------------------------
create table if not exists public.tags (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    color text,
    created_at timestamptz not null default now(),
    constraint tags_name_key unique (name),
    constraint ck_tags_name_len check (char_length(btrim(name)) between 1 and 50),
    constraint ck_tags_color_hex check (color is null or color ~ '^#[0-9A-Fa-f]{6}$')
);

-- Tag names are unique without regard to case ("Work" = "work").
create unique index if not exists ix_tags_name_lower on public.tags (lower(name));

-- ---------------------------------------------------------------------------
-- daily_entry_tags: many-to-many link with cascading deletes
-- ---------------------------------------------------------------------------
create table if not exists public.daily_entry_tags (
    id uuid primary key default gen_random_uuid(),
    daily_entry_id uuid not null references public.daily_entries (id) on delete cascade,
    tag_id uuid not null references public.tags (id) on delete cascade,
    constraint uq_daily_entry_tags_entry_tag unique (daily_entry_id, tag_id)
);

create index if not exists ix_daily_entry_tags_tag_id on public.daily_entry_tags (tag_id);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists trg_daily_entries_updated_at on public.daily_entries;
create trigger trg_daily_entries_updated_at
    before update on public.daily_entries
    for each row
    execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Lock down Supabase's auto-generated REST API.
-- The FastAPI backend connects as the table owner (postgres), which bypasses RLS.
-- anon/authenticated keys get no access to these tables.
-- ---------------------------------------------------------------------------
alter table public.daily_entries enable row level security;
alter table public.tags enable row level security;
alter table public.daily_entry_tags enable row level security;

revoke all on public.daily_entries, public.tags, public.daily_entry_tags from anon, authenticated;
