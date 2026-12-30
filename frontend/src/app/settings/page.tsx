"use client";

import { Download, FileJson, Info, Monitor, Moon, Sun, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { BackupFile, DefaultView, ImportPreview, ThemeSetting, WeekStart } from "@/lib/types";

const VIEW_OPTIONS: { value: DefaultView; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const WEEK_OPTIONS: { value: WeekStart; label: string }[] = [
  { value: "monday", label: "Monday" },
  { value: "sunday", label: "Sunday" },
];

const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

interface PendingImport {
  fileName: string;
  backup: BackupFile;
  preview: ImportPreview;
  mode: "skip" | "overwrite";
}

const linkButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-surface-2";

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export default function SettingsPage() {
  const { theme, setTheme, defaultView, setDefaultView, weekStart, setWeekStart } = useSettings();
  const { toast } = useToast();
  const refresh = useRefreshData();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      toast("That file is larger than 20 MB. Choose a Moodtracer JSON backup.", "error");
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      toast("That file is not valid JSON.", "error");
      return;
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { entries?: unknown }).entries)) {
      toast("That file is not a Moodtracer backup. It must contain an entries list.", "error");
      return;
    }
    try {
      const preview = await api.previewImport(parsed as BackupFile);
      setPending({ fileName: file.name, backup: parsed as BackupFile, preview, mode: "skip" });
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  const handleImport = async () => {
    if (!pending) return;
    setImporting(true);
    try {
      const result = await api.importBackup(pending.backup, pending.mode);
      toast(
        `Import complete: ${result.created_entries} new, ${result.updated_entries} updated, ${result.skipped_entries} skipped.`,
      );
      setPending(null);
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <PageHeader title="Settings" description="A few preferences for how Moodtracer looks and behaves, plus your data." />

      <div className="space-y-6">
        <Card>
          <CardTitle>Preferences</CardTitle>
          <div className="space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Default calendar view</p>
                <p className="text-xs text-muted">Used by the “Open calendar” shortcut on the Dashboard.</p>
              </div>
              <SegmentedControl options={VIEW_OPTIONS} value={defaultView} onChange={setDefaultView} ariaLabel="Default calendar view" />
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Week starts on</p>
                <p className="text-xs text-muted">Controls the weekly view and the weekday order of monthly calendars.</p>
              </div>
              <SegmentedControl options={WEEK_OPTIONS} value={weekStart} onChange={setWeekStart} ariaLabel="Week starting day" />
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Theme</p>
                <p className="text-xs text-muted">System follows your device’s light or dark setting.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted" aria-hidden="true">
                  {theme === "dark" ? <Moon size={16} /> : theme === "light" ? <Sun size={16} /> : <Monitor size={16} />}
                </span>
                <SegmentedControl options={THEME_OPTIONS} value={theme} onChange={setTheme} ariaLabel="Theme" />
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Your data</CardTitle>
          <div className="space-y-6">
            <div>
              <p className="text-sm font-medium">Export</p>
              <p className="mb-3 mt-0.5 text-xs text-muted">
                JSON includes every entry, every tag and the links between them, so it can be imported again. CSV is a
                spreadsheet-friendly copy (export only).
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={api.exportUrl("json")} download className={linkButtonClass}>
                  <FileJson size={16} aria-hidden="true" />
                  Export JSON backup
                </a>
                <a href={api.exportUrl("csv")} download className={linkButtonClass}>
                  <Download size={16} aria-hidden="true" />
                  Export CSV
                </a>
              </div>
            </div>

            <div className="border-t border-border pt-5">
              <p className="text-sm font-medium">Import backup</p>
              <p className="mb-3 mt-0.5 text-xs text-muted">
                Choose a JSON backup exported from Moodtracer. You will see exactly what will happen before anything is
                saved. Existing entries are never overwritten unless you choose to.
              </p>
              <input
                ref={fileInputRef}
                id="backup-file"
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => void handleFile(event)}
              />
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <Upload size={16} aria-hidden="true" />
                Choose backup file
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>About Moodtracer</CardTitle>
          <div className="flex items-start gap-3 text-sm">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
              <Info size={16} aria-hidden="true" />
            </span>
            <div className="space-y-2 text-muted">
              <p>
                <span className="font-medium text-text">Moodtracer 1.0.0</span> — a personal, single-user mood journal with
                a Year in Pixels visualisation.
              </p>
              <p>
                Ten mood levels from 1 (Terrible, deep red) to 10 (Outstanding, deep green). Every day gets one score, one
                colour and an optional journal.
              </p>
              <p>No account, no social features. Your entries live in your own database and are read through the private API.</p>
            </div>
          </div>
        </Card>
      </div>

      {pending ? (
        <Modal
          title="Review import"
          subtitle={pending.fileName}
          onClose={() => (importing ? undefined : setPending(null))}
          labelledBy="import-dialog-title"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPending(null)} disabled={importing}>
                Cancel
              </Button>
              <Button onClick={() => void handleImport()} loading={importing} disabled={pending.preview.total_entries === 0}>
                Import {pending.preview.new_entries + (pending.mode === "overwrite" ? pending.preview.existing_entries : 0)}{" "}
                {pending.preview.new_entries + (pending.mode === "overwrite" ? pending.preview.existing_entries : 0) === 1 ? "entry" : "entries"}
              </Button>
            </>
          }
        >
          <div className="space-y-4 text-sm">
            <p className="leading-relaxed text-muted">
              This backup has <span className="font-semibold text-text">{pending.preview.total_entries}</span>{" "}
              {pending.preview.total_entries === 1 ? "entry" : "entries"}
              {pending.preview.first_date && pending.preview.last_date
                ? ` from ${pending.preview.first_date} to ${pending.preview.last_date}`
                : ""}{" "}
              and <span className="font-semibold text-text">{pending.preview.total_tags}</span>{" "}
              {pending.preview.total_tags === 1 ? "tag" : "tags"}. Nothing has been saved yet.
            </p>
            <ul className="space-y-1.5 rounded-2xl bg-surface-2 p-4 text-sm">
              <li className="flex justify-between gap-3">
                <span>New entries to add</span>
                <span className="font-semibold tabular-nums">{pending.preview.new_entries}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>Dates that already have an entry</span>
                <span className="font-semibold tabular-nums">{pending.preview.existing_entries}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>New tags to create</span>
                <span className="font-semibold tabular-nums">{pending.preview.new_tags}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>Tags that already exist (kept as they are)</span>
                <span className="font-semibold tabular-nums">{pending.preview.existing_tags}</span>
              </li>
            </ul>

            {pending.preview.existing_entries > 0 ? (
              <fieldset className="space-y-2">
                <legend className="font-medium">For dates that already exist:</legend>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={pending.mode === "skip"}
                    onChange={() => setPending({ ...pending, mode: "skip" })}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span>
                    <span className="block font-medium">Keep my existing entries (recommended)</span>
                    <span className="block text-xs text-muted">
                      {pending.preview.existing_entries} existing {pending.preview.existing_entries === 1 ? "entry is" : "entries are"} left untouched and skipped.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border p-3 has-[:checked]:border-danger has-[:checked]:bg-danger-soft">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={pending.mode === "overwrite"}
                    onChange={() => setPending({ ...pending, mode: "overwrite" })}
                    className="mt-0.5 accent-[var(--danger)]"
                  />
                  <span>
                    <span className="block font-medium">Replace my existing entries with the backup</span>
                    <span className="block text-xs text-muted">
                      The mood, title, notes and tags of {pending.preview.existing_entries} existing{" "}
                      {pending.preview.existing_entries === 1 ? "date" : "dates"} will be overwritten by the backup.
                    </span>
                  </span>
                </label>
              </fieldset>
            ) : (
              <p className="text-xs text-muted">No existing dates conflict with this backup.</p>
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
