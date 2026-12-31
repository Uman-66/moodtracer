# Moodtracer — Personal Mood Tracker (Year in Pixels)

A single-user mood journal. Every day gets one mood score from 1 to 10, one fixed colour and an optional note, title and tags. The year view shows all 365/366 days as small coloured squares so the emotional shape of a year is visible at a glance.

- **Frontend:** Next.js (App Router) · React · TypeScript · Tailwind CSS · Astryx (Theme, SegmentedControl) · Lucide icons · Recharts
- **Backend:** Python · FastAPI · Pydantic · SQLAlchemy 2 · psycopg 3
- **Database:** PostgreSQL (Supabase) in production · SQLite for local development and tests
- **Productivity:** its own PostgreSQL connection, table, API, history, statistics and Year in Pixels
- **No login, no accounts, no profiles, no social features.**

```
.
├── backend/                  FastAPI service
│   ├── app/
│   │   ├── main.py           app factory, CORS, optional token gate, error handlers, /health
│   │   ├── config.py         env settings (DATABASE_URL, CORS_ORIGINS, APP_TIMEZONE, APP_ACCESS_TOKEN)
│   │   ├── database.py       engine + session
│   │   ├── models.py         daily_entries, tags, daily_entry_tags
│   │   ├── productivity_models.py  independent productivity_entries model
│   │   ├── schemas.py        Pydantic request/response models
│   │   ├── moods.py          canonical 10-level mood → colour mapping
│   │   ├── routers/          entries, calendar, analytics, tags, data (export/import)
│   │   └── services/         analytics, calendars, backup (all calculations live here)
│   ├── scripts/seed_test_data.py  isolated synthetic test database (never production)
│   ├── scripts/synthetic_data.py   deterministic 2024 + 2026 synthetic dataset
│   ├── tests/                pytest suite (includes the 12 synthetic scenarios)
│   ├── migrations/           Productivity-only PostgreSQL migration
│   ├── requirements.txt
│   └── .env.example
├── frontend/                 Next.js app
│   ├── src/app/              Mood pages plus /productivity and its separate journal
│   ├── src/app/api/[...path]/route.ts  same-origin proxy to the FastAPI backend
│   ├── src/components/       layout, mood, calendar, charts, entries, ui, providers
│   ├── src/lib/              api client, types, mood-colour utility, local-date helpers, hooks
│   └── .env.example
├── design/                   standalone Hairline figure of the year grid
│   ├── year-pixels.js        figure source
│   ├── hairline-year-pixels.html  self-contained bench page
│   └── hairline-year-pixels-look.png / -blind.png / -motion.png
├── screenshots/              before, after and synthetic-data captures
├── supabase/migrations/20261230000001_init_mood_tracker.sql
├── backend/migrations/20261231000001_productivity_entries.sql
├── render.yaml
└── README.md
```

## Mood system

Ten levels, red (bad) → green (excellent). The mapping lives in exactly two places and must stay identical: `backend/app/moods.py` (canonical, sent to the UI in every entry payload) and `frontend/src/lib/moods.ts` (rendering utility).

| Score | Label | Colour |
|---|---|---|
| 1 | Terrible | `#B71C1C` |
| 2 | Very Bad | `#D32F2F` |
| 3 | Bad | `#E64A19` |
| 4 | Low | `#F57C00` |
| 5 | Below Average | `#FBC02D` |
| 6 | Okay | `#DCE775` |
| 7 | Good | `#9CCC65` |
| 8 | Very Good | `#66BB6A` |
| 9 | Excellent | `#2EAD59` |
| 10 | Outstanding | `#087F46` |

Days without an entry use a neutral blue-gray `--empty-cell` that adapts to the selected theme, never a mood colour. Numeric scores and labels always accompany colours. A full legend appears on every calendar page.

## Interface

**Blue glass themes.** Choose Light or Dark in Settings. Dark layers midnight navy with blue and violet haze; Light uses an icy blue canvas with frosted white-blue surfaces. Both modes share a fine texture, translucent panels, quiet highlights, backdrop blur and diffuse shadows. The selected mode is stored locally and applied to native controls and the mobile browser bar. The ten Mood score colours and separate Productivity palette stay unchanged. Astryx (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli` pinned to 0.7.36) provides the app theme wrapper and controls in Settings and Insights; the rest of the tokens and components are local.

**Typography and identity.** Instrument Serif for page titles, section headings and journal reading, Geist for interface text and Geist Mono for dates, counts and readouts. The brand mark is a short rising line with three dots, next to the serif `Moodtracer` wordmark and "A year in pixels" tagline. Navigation and section headings are sentence case; mobile navigation uses compact icon tabs along the bottom edge. Trend charts use smooth curves, square marks and restrained motion.

**Dashboard.** Five calm sections: (A) "Your days, your story." with the date, today's check-in status and a short line; (B) the daily check-in card with ten mood tiles, the selected mood label and description, an optional note, and a one-time save; (C) "Year in pixels" with a year selector, recorded-day count, compact legend and the continuous grid; (D) three metrics: average mood this month, days tracked this month and the current check-in streak; (E) the latest three entries with a "View all" link to the Journal. Advanced statistics live on the Insights page.

**Permanent entries.** Entries are append-only. Existing dates open read-only in Mood and Productivity; edits and deletes are rejected by the APIs with `409 Conflict`. Duplicate creates are rejected and imports always skip already-saved dates. SQLite installs immutability triggers at startup. PostgreSQL deployments need the corresponding manual migrations (`backend/migrations/20261231000002_mood_entries_immutable.sql` for Mood and `backend/migrations/20261231000003_productivity_entries_immutable.sql` for the separate Productivity database) before direct SQL updates/deletes are protected. Referenced mood tags and their saved links are also locked.

**Month and Year pixels.** Month views keep a weekday-aligned calendar, with compact score tiles sized for touch and a focus/hover zoom ripple. Both Mood and Productivity have their own monthly view; Productivity's is part of its dedicated page and reads only productivity entries. Year in Pixels uses a shared layout (`frontend/src/components/calendar/VerticalYearGrid.tsx`): twelve month columns run left to right and day numbers 1–31 run top to bottom. Invalid dates stay blank; leap years include February 29. At narrow widths, each year cell has a 20×24px tap target around a smaller visible swatch, keeping the grid compact while making dates easier to select by touch. Its softly shaded tiles also lift and ripple on hover, focus or tap. Tooltips show the exact date and score label or "No entry"; reduced-motion preferences are respected. Mood and Productivity keep independent records, statistics and score palettes.

**Hairline figure.** `design/hairline-year-pixels.html` is a standalone, self-contained page of the Year in Pixels grid drawn in the Hairline style: a rounded tray of 60 square pixels in 12 month columns and 5 week rows, with a mood dune at rest, a 3 × 3 dot mark on the June peak, and a pointer that lifts a mound around the chosen pixel on springs. The slider sets the field radius (1.5, 2.6, 4.5 cells), the theme button switches light and dark, and Play walks a tour of three pixels. Open the file directly, or add `?play=1` to start the tour. `design/year-pixels.js` is the source; `hairline-year-pixels-look.png`, `-blind.png` and `-motion.png` are its look sheet, thumbnail pair and motion strip.

**Browser QA captures.** Screenshots are in `screenshots/after/`, including the Mood and Productivity pages, both Year in Pixels views, Journal, Insights, and mobile layouts at 360px and 390px. `mood-dashboard-light-2026.png`, `mood-dashboard-dark-2026.png` and `settings-light-theme.png` show the two selectable glass modes. Productivity screenshots show the explicit unavailable state unless `PRODUCTIVITY_DATABASE_URL` is configured.

## Database

Migration: `supabase/migrations/20261230000001_init_mood_tracker.sql`.

- `daily_entries` — `id uuid pk`, `entry_date date not null unique`, `mood_score integer not null check (1..10)`, `title text`, `notes text`, `created_at timestamptz`, `updated_at timestamptz` (trigger-maintained). Index on `mood_score`.
- `tags` — `id uuid pk`, `name text not null unique`, `color text`, `created_at timestamptz`. Case-insensitive unique index on `lower(name)`.
- `daily_entry_tags` — `id uuid pk`, `daily_entry_id → daily_entries(id) on delete cascade`, `tag_id → tags(id) on delete cascade`, unique `(daily_entry_id, tag_id)`, index on `tag_id`.

No weekly/monthly/yearly values are stored. All statistics are calculated from `daily_entries` on request. The migration also enables Row Level Security and revokes all privileges on the three tables from `anon` and `authenticated`, so Supabase's auto-generated REST API cannot read or write them. Only the backend (connecting as the table owner over Postgres) has access.

Apply it with the Supabase SQL editor (paste the file) or `supabase db push`.

SQLite installs append-only triggers at application startup. For an existing PostgreSQL mood database, apply `backend/migrations/20261231000002_mood_entries_immutable.sql` manually to add update/delete protection; the app does not run this migration automatically.

### Separate Productivity database

Productivity uses its own `productivity_entries` table and the server-only `PRODUCTIVITY_DATABASE_URL`. It is separate from mood SQLAlchemy metadata, does not use `DATABASE_URL`, does not read or write Supabase tables, and returns 503 until its own PostgreSQL URL is configured. Apply `backend/migrations/20261231000001_productivity_entries.sql` followed by `backend/migrations/20261231000003_productivity_entries_immutable.sql` manually to that separate PostgreSQL database; the app does not provision infrastructure or run these migrations automatically.

The PostgreSQL constraints enforce one productivity record per date and scores from 1 to 10. Input is also validated by the API, which returns 409 for duplicate dates. Database credentials remain in the backend environment and are never exposed to the browser. `PRODUCTIVITY_DATABASE_URL` must point to a separate PostgreSQL database, not the mood database.

## Date and timezone strategy

- A calendar day is stored as a PostgreSQL `DATE` and carried as a `YYYY-MM-DD` string in the API. It is never converted through a timestamp, so a day cannot shift.
- The browser sends its own local calendar date as `today` (dashboard summary, streaks, trends) and as `entry_date` when saving. The backend derives `today` from `APP_TIMEZONE` (default `UTC`) only for direct API calls that omit it.
- Timestamps (`created_at`, `updated_at`) are stored in UTC (`timestamptz`).
- One entry per date is enforced by the unique constraint and returns `409` on conflict. Entry dates are date-only values; they never pass through a timestamp or shift because of timezone conversion.

## API

Interactive docs: `/docs` (Swagger) and `/redoc`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Health check (DB ping), no secrets |
| GET | `/api/entries?start=&end=&q=&mood=&tag=&tag_id=&has_notes=&limit=&offset=&order=` | List / search / paginate entries |
| GET | `/api/entries/{entry_id}` | One entry |
| GET | `/api/entries/date/{entry_date}` | One entry by date (404 if none) |
| POST | `/api/entries` | Create (409 if the date already has an entry) |
| PUT | `/api/entries/{entry_id}` | Rejected with 409; entries are permanent |
| DELETE | `/api/entries/{entry_id}` | Rejected with 409; entries are permanent |
| GET | `/api/calendar/weekly?date=&week_start=monday\|sunday` | Week days + stats |
| GET | `/api/calendar/monthly?year=&month=&week_start=` | Month calendar + stats |
| GET | `/api/calendar/yearly?year=` | Year in Pixels grid + stats |
| GET | `/api/analytics/summary?today=` | Month/year averages, totals, best/lowest day, streaks |
| GET | `/api/analytics/distribution?year=\|start=&end=` | Counts and percentages per score |
| GET | `/api/analytics/trends?days=&today=` | Recorded points in the window + average |
| GET | `/api/analytics/streaks?today=` | Current and longest streak |
| GET | `/api/analytics/monthly-comparison?year=` | 12 monthly averages (`null` for empty months) |
| GET | `/api/analytics/consistency?start=&end=` | Check-in percentage for a range |
| GET | `/api/tags` | Tags with entry counts |
| POST | `/api/tags` | Create tag (409 on case-insensitive duplicate) |
| PUT | `/api/tags/{tag_id}` | Rename / recolour unused tag (409 if attached to an entry) |
| DELETE | `/api/tags/{tag_id}` | Delete unused tag (409 if attached to an entry) |
| GET | `/api/export?format=json\|csv` | Download backup |
| POST | `/api/import/preview` | Dry-run: what would change |
| POST | `/api/import?on_conflict=skip` | Import; conflicting dates are always skipped |
| GET | `/api/productivity/entries?start=&end=&limit=&offset=` | List productivity entries |
| GET | `/api/productivity/entries/date/{entry_date}` | Productivity entry by date |
| GET | `/api/productivity/entries/{entry_id}` | One productivity entry |
| POST | `/api/productivity/entries` | Create productivity entry (409 if date is taken) |
| PUT | `/api/productivity/entries/{entry_id}` | Rejected with 409; entries are permanent |
| DELETE | `/api/productivity/entries/{entry_id}` | Rejected with 409; entries are permanent |

Errors are always `{"detail": "..."}`. Validation errors return 422, missing records 404, duplicates 409. Unexpected errors return a generic 500 without database details. Request bodies and journal text are never logged.

## Test environment (synthetic data only)

Development and visual QA use a separate local SQLite file, `backend/moodtracer.test.db`. It is never the personal database (`backend/moodtracer.db`) and never Supabase. No second Supabase project is configured, so the isolated local database is the test environment. The seeding script refuses any non-SQLite `DATABASE_URL` and any SQLite file that is not named `moodtracer.test.db`.

The synthetic dataset is deterministic and covers 2024 (leap year, 366 days) and 2026 (365 days) with missing days, broken streaks, consecutive streaks, all ten mood scores, notes with and without titles, multiple tags, and good and difficult periods. Every synthetic entry carries the `Synthetic` tag so test records are always identifiable.

```bash
cd backend
.venv/Scripts/python.exe scripts/seed_test_data.py
DATABASE_URL=sqlite:///./moodtracer.test.db .venv/Scripts/python.exe -m uvicorn app.main:app --port 8001

# in a second terminal (frontend against the test backend)
cd frontend
npm run build
API_URL=http://127.0.0.1:8001 npx next start --hostname 127.0.0.1 --port 3001
```

In PowerShell, set `$env:DATABASE_URL = "sqlite:///./moodtracer.test.db"` (and `$env:API_URL = "http://127.0.0.1:8001"`) before the commands. Production configuration and `backend/moodtracer.db` are never modified by these steps, and synthetic records are never imported into the real journal. `backend/tests/test_synthetic_scenarios.py` runs end-to-end checks against generated synthetic data: create an entry, reject edits and deletes of saved entries, reject duplicate dates, validate monthly and weekly calendars and Year in Pixels, check mood averages, distribution and streaks, and exercise export and append-only imports.

## Local development

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --port 8000
```

Without configuration the backend uses SQLite (`backend/moodtracer.db`) and creates its tables on startup. OpenAPI docs: http://127.0.0.1:8000/docs

Mood remains on its existing local database by default. The Productivity URL and migrations are optional for starting locally; without the URL, Productivity APIs return 503. To enable Productivity, replace the placeholders with credentials for a separately managed PostgreSQL database, apply both Productivity migrations before starting the backend, and keep the URL in the backend environment only. The app neither provisions the database nor applies migrations automatically, and SQLite is not accepted for this connection.

To enable Productivity, run this from `backend` after provisioning the separate database; use this `uvicorn` command instead of the one above:

```powershell
$env:PRODUCTIVITY_DATABASE_URL = "postgresql://<user>:<password>@127.0.0.1:5432/moodtracer_productivity"
psql $env:PRODUCTIVITY_DATABASE_URL -v ON_ERROR_STOP=1 -f .\migrations\20261231000001_productivity_entries.sql
psql $env:PRODUCTIVITY_DATABASE_URL -v ON_ERROR_STOP=1 -f .\migrations\20261231000003_productivity_entries_immutable.sql
python -m uvicorn app.main:app --reload --port 8000
```

Run tests:

```bash
cd backend
.venv/Scripts/python.exe -m pytest
```

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:3000. Keep the backend running in its own terminal.

The browser only talks to `/api/*` on the same origin. The route handler `src/app/api/[...path]/route.ts` forwards requests to `API_URL` (default `http://127.0.0.1:8000`) and adds `APP_ACCESS_TOKEN` on the server when it is set. No backend URL or secret is exposed to the browser.

Run checks:

```bash
npm run typecheck
npm test
npm run build
```

## Deployment

### 1. Supabase

1. In the Supabase project, open **SQL Editor** and run `supabase/migrations/20261230000001_init_mood_tracker.sql` (or use `supabase db push`).
2. Copy the Postgres connection string from **Project Settings → Database** (session pooler, port 5432). Render needs the pooler host because it does not provide a fixed IPv6 address.

### 2. Render (backend)

`render.yaml` at the repository root describes the service (`moodtracer-api`, root directory `backend`, health check `/health`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).

Either create a Blueprint from the repo or create a Web Service manually with those values and set:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase Postgres URI (`postgresql://...`; the app converts it to psycopg) |
| `CORS_ORIGINS` | `https://<your-vercel-domain>` (comma separated, no trailing slash) |
| `APP_TIMEZONE` | `UTC` (or your timezone) |
| `APP_ACCESS_TOKEN` | optional shared secret; leave empty for an open API, or set a long random value |

Verify `https://<render-service>.onrender.com/health` returns `{"status":"ok","database":"ok"}`.

### 3. Vercel (frontend)

Import the repository, set **Root Directory** to `frontend`, framework Next.js. Environment variables (server-side only — do **not** prefix with `NEXT_PUBLIC_`):

| Variable | Value |
|---|---|
| `API_URL` | `https://<render-service>.onrender.com` |
| `APP_ACCESS_TOKEN` | same value as on Render, if you set one there |

Deploy, then confirm `CORS_ORIGINS` on Render contains the final Vercel production domain and that `/api/...` calls from the deployed frontend succeed.

## Security notes (no-authentication design)

There is deliberately no login. The consequences:

- **Anyone who knows the deployed URL can read and write the whole journal** (including private notes) unless access is restricted. An unlisted URL is not protection.
- The database credentials and service-role key never appear in the frontend. All database access happens in the FastAPI backend; the frontend only calls the same-origin `/api` proxy.
- Supabase RLS is enabled with no policies and `anon`/`authenticated` privileges are revoked, so the Supabase public API keys cannot reach the tables.
- CORS is restricted to the configured frontend origin(s) in production.
- **Optional shared-secret gate:** set `APP_ACCESS_TOKEN` on Render (and the same value in Vercel's server-side env). Every `/api/*` request then needs the header `X-App-Token`, which the Next.js proxy adds server-side. The browser never sees the token and there is still no account or login screen. This is a simple barrier for a personal deployment; it is not user authentication.
- If the app must be readable by only one person on the public internet, add platform-level protection instead of relying on the app: Vercel Deployment Protection (password/SSO), Render private access, or a network-level access list. Alternatively restrict access at the proxy layer (for example HTTP Basic auth in the Next.js middleware with credentials stored as env vars).
- Because there is no per-user identity, rate limiting and audit logging are not implemented. The API validates every input, caps title length (200) and note length (100,000 characters) and never returns stack traces or database errors.

## Data export and import

- `GET /api/export?format=json` returns `{version: 1, exported_at, tags: [{name, color}], entries: [{entry_date, mood_score, title, notes, tags: [names]}]}`.
- `GET /api/export?format=csv` returns a flat CSV for spreadsheets.
- Import is two-step: `POST /api/import/preview` validates the file (version 1, unique valid dates, mood 1–10) and reports new vs existing entries and tags without writing. The Settings page shows this summary and asks whether existing dates should be skipped (default) or overwritten. Only then does `POST /api/import` write, in one transaction. Invalid files return 422 and change nothing.

## Known limitations

- Single user: there is no tenant isolation between users because there are no users.
- The Render free plan sleeps after idle time; the first request after that is slower.
- Frontend browser end-to-end tests (real browser clicks) are not part of the automated suite; the checks are component tests plus a production build and live API smoke tests.
