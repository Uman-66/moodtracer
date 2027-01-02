# Monthly Tasks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add monthly tasks with done tracking, a primary Tasks tab, and JSON backup export/import.

**Architecture:** New `tasks` table in `moodtracer.db`, four plugin methods in `MoodtracerDbPlugin`, task fields in the backup parser/exporter, a `/tasks` page and tab entry, and import preview/save support in Settings.

**Tech Stack:** Next.js static export (React, TypeScript), Capacitor Android native SQLite plugin (Java), Vitest.

**Spec:** `docs/superpowers/specs/2027-01-02-monthly-tasks-design.md`

## Global Constraints
- No new npm dependencies, services or network use.
- Existing mood/productivity entries and triggers stay unchanged.
- Tasks are editable; month is `YYYY-MM`; title is trimmed, 1..200 chars.
- Backup import of tasks skips by `month + lowercase(title)` and keeps `is_done`.

## Review Focus
- Re-importing the same backup twice must not duplicate tasks.
- Old backups without `tasks` must still preview and import.
- A month with 0 tasks must not divide by zero in the progress percentage.
- Existing native method names/shapes used by other screens must not change.

---

### Task 1: Types and API layer

**Files:**
- Modify: `frontend/src/lib/types.ts`, `frontend/src/lib/local-db.ts`, `frontend/src/lib/api.ts`
- Test: covered by Task 2 page tests

**Interfaces:**
- Produces: `Task`, `TaskList`, `BackupTask`; `api.listTasks(month)`, `api.createTask(month, title)`, `api.setTaskDone(id, isDone)`, `api.deleteTask(id)`; optional `BackupFile.tasks`, `ImportPreview.{total_tasks,new_tasks,existing_tasks}`, `ImportResult.{created_tasks,skipped_tasks}`.

- [ ] Add types and native/web API methods.
- [ ] Typecheck.

### Task 2: Native SQLite + backup

**Files:**
- Modify: `frontend/android/app/src/main/java/com/moodtracer/app/MoodtracerDbPlugin.java`

**Interfaces:**
- Produces: `listTasks`, `createTask`, `setTaskDone`, `deleteTask` plugin methods; `tasks` in `exportData` JSON, `previewImport`, `importBackup`.

- [ ] Create table/index in `initMoodSchema`.
- [ ] Implement task methods and validation (`validateMonth`).
- [ ] Add `tasks` parsing, preview counts, import and export.
- [ ] Compiled by the GitHub Actions APK build.

### Task 3: Tasks page and tests

**Files:**
- Create: `frontend/src/app/tasks/page.tsx`, `frontend/src/app/tasks/page.test.tsx`

**Interfaces:**
- Consumes: `api.*Task*`, `useApi`, `useToday`, `useToast`, `useRefreshData`, `Button`, `ConfirmDialog`, `EmptyState`, `ErrorBlock`, `LoadingBlock`.

- [ ] Write `page.test.tsx`: renders counts and tasks, adds a task, toggles done, deletes after confirm, switches month.
- [ ] Run test, see it fail (page missing).
- [ ] Implement `/tasks` page.
- [ ] Run test to see it pass.

### Task 4: Navigation tab

**Files:**
- Modify: `frontend/src/components/layout/AppShell.tsx`, `frontend/src/components/layout/AppShell.test.tsx`

- [ ] Add `/tasks` to `NAV_ITEMS` and `MOBILE_PRIMARY_ITEMS`; switch grid to 6 columns.
- [ ] Update AppShell test for 5 primary tabs and `NAV_ITEMS.length - 5` More links.

### Task 5: Settings import/export integration

**Files:**
- Modify: `frontend/src/app/settings/page.tsx`

- [ ] Count new tasks in preview and Save button label.
- [ ] Show task rows in import preview.
- [ ] Include created task count in import toast; mention tasks in JSON export copy.

### Task 6: Verification and APK

- [ ] Run `npm run typecheck`, `npm test`, Capacitor static build.
- [ ] Browser-check `/tasks`, tab bar, and Settings import preview.
- [ ] Commit, push, run `build-apk.yml`, download and replace `moodtracer-debug.apk`.
