# Monthly Tasks — Design

## Intent
Add a dedicated Tasks tab to the Moodtracer app. The user keeps a list of tasks for each month, can add tasks at any time during (or outside) that month, marks tasks done, and sees how many tasks are solved out of the total for the month.

## What the user gets
- A new bottom navigation tab **Tasks** (a primary tab, not inside More) and a **Tasks** link in the desktop sidebar.
- A month switcher (previous / next / This month). Any month can be opened, and tasks can be added to that month at any time.
- A progress summary for the selected month: `done of total tasks done`, percentage, and a progress bar.
- Add a task by typing a title and pressing **Add task**.
- Toggle a task done or open with its checkbox. Delete a task with a confirmation dialog.
- Empty state when the month has no tasks.

## Data model (SQLite, `moodtracer.db`)
Table `tasks`:
- `id CHAR(32)` primary key (UUID without dashes)
- `month CHAR(7)` — `YYYY-MM`
- `title TEXT NOT NULL` — trimmed, 1..200 characters
- `is_done INTEGER NOT NULL DEFAULT 0` — 0 or 1
- `completed_at DATETIME NULL` — UTC timestamp when marked done
- `created_at DATETIME NOT NULL`, `updated_at DATETIME NOT NULL`
- index `ix_tasks_month (month)`

Tasks are editable and deletable on purpose: unlike mood entries they are a working list. Existing databases get the new table on next open; no existing table changes.

## API (native plugin = backend for the APK)
- `listTasks({ month }) -> { month, items: Task[] }` — open tasks first, then done, oldest first.
- `createTask({ month, title }) -> Task`
- `setTaskDone({ id, is_done }) -> Task`
- `deleteTask({ id }) -> {}`
- Web fallback routes `/api/tasks` added in `api.ts` for parity; the APK uses the native plugin.

## Backup integration (JSON only)
- Export adds top-level `"tasks"`: `[{ month, title, is_done }]`.
- Preview adds `total_tasks`, `new_tasks`, `existing_tasks`.
- Import adds new tasks; a task is skipped when a task with the same month and same title (case-insensitive) already exists, so re-import is safe. Imported done state is kept.
- Old backups without `tasks` still import normally. CSV export stays mood entries only.
- Settings import preview lists task counts, the Save button includes new tasks, and the result toast reports created tasks.

## UI
- `/tasks` page uses the existing glass cards, month navigation and toast patterns.
- Bottom nav becomes 6 columns: Home, Tasks, Productivity, Year, Journal, More. More keeps the other 6 sections.

## Non-goals
- No reminders, notifications, recurring task templates, due dates or per-day task scheduling.
- No task editing beyond done toggle and delete.

## Constraints
- Offline only, local SQLite, no new dependencies or services.
- Existing mood/productivity data, colors, immutability rules and calendar behavior must not change.
