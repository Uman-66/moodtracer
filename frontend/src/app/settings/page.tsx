"use client";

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
import type { BackupFile, DefaultView, ImportPreview, WeekStart } from "@/lib/types";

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

interface PendingImport {
  fileName: string;
  backup: BackupFile;
  preview: ImportPreview;
  mode: "skip" | "overwrite";
}

const linkButtonClass =
  "inline-flex h-9 items-center justify-center rounded-[10px] border border-hairline px-3.5 text-[13px] font-medium text-text transition-colors duration-150 hover:border-border-strong hover:bg-white/[0.045]";

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export default function SettingsPage() {
  const { defaultView, setDefaultView, weekStart, setWeekStart } = useSettings();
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
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />

      <div className="space-y-8">
        <Card>
          <CardTitle>Preferences</CardTitle>
          <div className="divide-y divide-hairline">
            <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] font-medium text-text">Default calendar view</p>
                <p className="mt-1 text-xs leading-relaxed text-text-2">
                  Opened by the calendar link on the Overview page.
                </p>
              </div>
              <SegmentedControl options={VIEW_OPTIONS} value={defaultView} onChange={setDefaultView} ariaLabel="Default calendar view" />
            </div>
            <div className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] font-medium text-text">Week starts on</p>
                <p className="mt-1 text-xs leading-relaxed text-text-2">
                  Sets the weekly view and the weekday order of monthly calendars.
                </p>
              </div>
              <SegmentedControl options={WEEK_OPTIONS} value={weekStart} onChange={setWeekStart} ariaLabel="Week starting day" />
            </div>
            <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] font-medium text-text">Appearance</p>
                <p className="mt-1 text-xs leading-relaxed text-text-2">
                  One dark theme, so your mood colours stay the focus.
                </p>
              </div>
              <span className="text-[13px] text-text-2">Dark only</span>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Your data</CardTitle>
          <div className="space-y-7">
            <div>
              <h3 className="text-[13px] font-medium text-text">Export</h3>
              <p className="mb-4 mt-1.5 text-xs leading-relaxed text-text-2">
                JSON includes entries, tags and their links, and can be imported again. CSV is for spreadsheets only.
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={api.exportUrl("json")} download className={linkButtonClass}>
                  Export JSON backup
                </a>
                <a href={api.exportUrl("csv")} download className={linkButtonClass}>
                  Export CSV
                </a>
              </div>
            </div>

            <div className="border-t border-hairline pt-6">
              <h3 className="text-[13px] font-medium text-text">Import backup</h3>
              <p className="mb-4 mt-1.5 text-xs leading-relaxed text-text-2">
                Choose a Moodtracer JSON backup. You see what will change before anything is saved, and existing
                entries stay as they are unless you choose to replace them.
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
                Choose backup file
              </Button>
            </div>
          </div>
        </Card>

        <section className="border-t border-hairline pt-6 text-[12.5px] leading-relaxed text-text-2" aria-label="About Moodtracer">
          <p>
            <span className="font-medium text-text">Moodtracer 1.2.0</span>. A personal, single-user mood journal with a
            continuous Year in Pixels view.
          </p>
        </section>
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
                {pending.preview.new_entries + (pending.mode === "overwrite" ? pending.preview.existing_entries : 0) === 1
                  ? "entry"
                  : "entries"}
              </Button>
            </>
          }
        >
          <div className="space-y-5 text-sm">
            <p className="leading-relaxed text-text-2">
              This backup has <span className="font-semibold text-text">{pending.preview.total_entries}</span>{" "}
              {pending.preview.total_entries === 1 ? "entry" : "entries"}
              {pending.preview.first_date && pending.preview.last_date
                ? ` from ${pending.preview.first_date} to ${pending.preview.last_date}`
                : ""}{" "}
              and <span className="font-semibold text-text">{pending.preview.total_tags}</span>{" "}
              {pending.preview.total_tags === 1 ? "tag" : "tags"}. Nothing has been saved yet.
            </p>
            <ul className="space-y-2.5 rounded-[12px] bg-surface-2/50 p-5 text-[13px]">
              <li className="flex justify-between gap-3">
                <span className="text-text-2">New entries to add</span>
                <span className="font-semibold tabular-nums text-text">{pending.preview.new_entries}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-text-2">Dates that already have an entry</span>
                <span className="font-semibold tabular-nums text-text">{pending.preview.existing_entries}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-text-2">New tags to create</span>
                <span className="font-semibold tabular-nums text-text">{pending.preview.new_tags}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-text-2">Tags that already exist (kept as they are)</span>
                <span className="font-semibold tabular-nums text-text">{pending.preview.existing_tags}</span>
              </li>
            </ul>

            {pending.preview.existing_entries > 0 ? (
              <fieldset className="space-y-2.5">
                <legend className="mb-2 text-[13px] font-medium text-text">For dates that already exist:</legend>
                <label className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-hairline p-3.5 transition-colors has-[:checked]:border-accent/60 has-[:checked]:bg-accent-soft">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={pending.mode === "skip"}
                    onChange={() => setPending({ ...pending, mode: "skip" })}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span>
                    <span className="block text-[13px] font-medium text-text">Keep my existing entries (recommended)</span>
                    <span className="mt-1 block text-xs leading-relaxed text-text-2">
                      {pending.preview.existing_entries} existing{" "}
                      {pending.preview.existing_entries === 1 ? "entry is" : "entries are"} left untouched and skipped.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-hairline p-3.5 transition-colors has-[:checked]:border-danger/60 has-[:checked]:bg-danger-soft">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={pending.mode === "overwrite"}
                    onChange={() => setPending({ ...pending, mode: "overwrite" })}
                    className="mt-0.5 accent-[var(--danger)]"
                  />
                  <span>
                    <span className="block text-[13px] font-medium text-text">Replace my existing entries with the backup</span>
                    <span className="mt-1 block text-xs leading-relaxed text-text-2">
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
