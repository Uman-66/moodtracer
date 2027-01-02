"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Capacitor } from "@capacitor/core";
import { api, errorMessage } from "@/lib/api";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { AppearanceMode, BackupFile, DefaultView, ImportPreview, WeekStart } from "@/lib/types";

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

const APPEARANCE_OPTIONS: { value: AppearanceMode; label: string }[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

interface PendingImport {
  fileName: string;
  backup: BackupFile;
  preview: ImportPreview;
}

const linkButtonClass =
  "inline-flex h-9 items-center justify-center rounded-[10px] border border-hairline px-3.5 text-[13px] font-medium text-text transition-colors duration-150 hover:border-border-strong hover-surface";

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export default function SettingsPage() {
  const { defaultView, setDefaultView, weekStart, setWeekStart, appearance, setAppearance } = useSettings();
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
      setPending({ fileName: file.name, backup: parsed as BackupFile, preview });
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  const handleExport = async (format: "json" | "csv") => {
    const stamp = new Date().toISOString().slice(0, 10);
    const fileName = `moodtracer-backup-${stamp}.${format}`;
    try {
      const exported = await api.exportData(format);
      const mime = format === "json" ? "application/json" : "text/csv";
      if (Capacitor.isNativePlatform()) {
        // The Android WebView cannot download blobs and has no Web Share API,
        // so the native plugin saves the file (Downloads on Android 10+,
        // share sheet on older versions).
        const result = await api.saveExport({ filename: fileName, mimeType: mime, content: exported.content });
        if (result.saved && result.location) {
          toast(`Saved to ${result.location}.`);
        } else {
          toast(`Choose an app to save ${fileName}.`);
        }
        return;
      }
      const blob = new Blob([exported.content], { type: mime });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast(`Downloaded ${fileName}.`);
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  const newMoodEntries = pending ? pending.preview.new_entries : 0;
  const newProdEntries = pending ? (pending.preview.new_productivity_entries ?? 0) : 0;
  const newTasks = pending ? (pending.preview.new_tasks ?? 0) : 0;
  const totalTasksInBackup = pending ? (pending.preview.total_tasks ?? 0) : 0;
  const existingTasksInBackup = pending ? (pending.preview.existing_tasks ?? 0) : 0;
  const existingProdInBackup = pending ? (pending.preview.existing_productivity_entries ?? 0) : 0;
  const newImportCount = newMoodEntries + newProdEntries + newTasks + (pending ? pending.preview.new_tags : 0);
  const newImportLabelParts: string[] = [];
  if (newMoodEntries > 0) {
    newImportLabelParts.push(`${newMoodEntries} ${newMoodEntries === 1 ? "entry" : "entries"}`);
  }
  if (newProdEntries > 0) {
    newImportLabelParts.push(`${newProdEntries} productivity ${newProdEntries === 1 ? "entry" : "entries"}`);
  }
  if (newTasks > 0) {
    newImportLabelParts.push(`${newTasks} ${newTasks === 1 ? "task" : "tasks"}`);
  }
  const newImportLabel =
    newImportLabelParts.length > 1
      ? `${newImportLabelParts.slice(0, -1).join(", ")} and ${newImportLabelParts[newImportLabelParts.length - 1]}`
      : (newImportLabelParts[0] ?? "");

  const handleImport = async () => {
    if (!pending) return;
    setImporting(true);
    try {
      const result = await api.importBackup(pending.backup);
      const added: string[] = [];
      if (result.created_entries > 0) {
        added.push(`${result.created_entries} mood ${result.created_entries === 1 ? "entry" : "entries"}`);
      }
      const createdProd = result.created_productivity_entries ?? 0;
      if (createdProd > 0) {
        added.push(`${createdProd} productivity ${createdProd === 1 ? "entry" : "entries"}`);
      }
      if (result.created_tags > 0) {
        added.push(`${result.created_tags} ${result.created_tags === 1 ? "tag" : "tags"}`);
      }
      const createdTasks = result.created_tasks ?? 0;
      if (createdTasks > 0) {
        added.push(`${createdTasks} ${createdTasks === 1 ? "task" : "tasks"}`);
      }
      toast(added.length ? `Import complete: ${added.join(", ")} added.` : "Import complete: nothing new to add.");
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
                  Choose frosted blue glass or a deeper midnight finish.
                </p>
              </div>
              <SegmentedControl
                options={APPEARANCE_OPTIONS}
                value={appearance}
                onChange={setAppearance}
                ariaLabel="Appearance theme"
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Your data</CardTitle>
          <div className="space-y-7">
            <div>
              <h3 className="text-[13px] font-medium text-text">Export</h3>
              <p className="mb-4 mt-1.5 text-xs leading-relaxed text-text-2">
                JSON includes mood entries, productivity entries, tasks, tags and their links. Existing entries and tasks are always kept unchanged during import.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void handleExport("json")} className={linkButtonClass}>
                  Export JSON backup
                </button>
                <button type="button" onClick={() => void handleExport("csv")} className={linkButtonClass}>
                  Export CSV
                </button>
              </div>
            </div>

            <div className="border-t border-hairline pt-6">
              <h3 className="text-[13px] font-medium text-text">Import backup</h3>
              <p className="mb-4 mt-1.5 text-xs leading-relaxed text-text-2">
                Choose a Moodtracer JSON backup. You see what will be added first; entries already saved for a date
                are permanent and are always kept unchanged. Existing tasks with the same month and title are skipped.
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
            <span className="font-medium text-text">Moodtracer 1.4.0</span>. A personal, single-user mood journal with a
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
              <Button onClick={() => void handleImport()} loading={importing} disabled={newImportCount === 0}>
                {newImportLabel
                  ? `Save ${newImportLabel} to app`
                  : pending.preview.new_tags > 0
                    ? `Save ${pending.preview.new_tags} ${pending.preview.new_tags === 1 ? "tag" : "tags"} to app`
                    : "Nothing new to save"}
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
                : ""},{" "}
              <span className="font-semibold text-text">{pending.preview.total_tags}</span>{" "}
              {pending.preview.total_tags === 1 ? "tag" : "tags"}
              {totalTasksInBackup > 0 ? (
                <>
                  {" "}
                  and <span className="font-semibold text-text">{totalTasksInBackup}</span>{" "}
                  {totalTasksInBackup === 1 ? "task" : "tasks"}
                </>
              ) : null}
              . Nothing has been saved yet.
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
              {(pending.preview.total_productivity_entries ?? 0) > 0 ? (
                <>
                  <li className="flex justify-between gap-3">
                    <span className="text-text-2">Productivity entries to add</span>
                    <span className="font-semibold tabular-nums text-text">{pending.preview.new_productivity_entries ?? 0}</span>
                  </li>
                  <li className="flex justify-between gap-3">
                    <span className="text-text-2">Productivity dates already saved</span>
                    <span className="font-semibold tabular-nums text-text">{pending.preview.existing_productivity_entries ?? 0}</span>
                  </li>
                </>
              ) : null}
              {totalTasksInBackup > 0 ? (
                <>
                  <li className="flex justify-between gap-3">
                    <span className="text-text-2">New tasks to add</span>
                    <span className="font-semibold tabular-nums text-text">{newTasks}</span>
                  </li>
                  <li className="flex justify-between gap-3">
                    <span className="text-text-2">Tasks that already exist (kept as they are)</span>
                    <span className="font-semibold tabular-nums text-text">{existingTasksInBackup}</span>
                  </li>
                </>
              ) : null}
            </ul>

            <p className="text-xs text-muted">
              {pending.preview.existing_entries > 0 || existingProdInBackup > 0 || existingTasksInBackup > 0
                ? [
                    pending.preview.existing_entries > 0
                      ? `${pending.preview.existing_entries} existing ${pending.preview.existing_entries === 1 ? "date is" : "dates are"} skipped`
                      : null,
                    existingProdInBackup > 0
                      ? `${existingProdInBackup} existing productivity ${existingProdInBackup === 1 ? "date is" : "dates are"} skipped`
                      : null,
                    existingTasksInBackup > 0
                      ? `${existingTasksInBackup} existing ${existingTasksInBackup === 1 ? "task is" : "tasks are"} skipped`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ") + "."
                : "No existing dates or tasks conflict with this backup."}
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
