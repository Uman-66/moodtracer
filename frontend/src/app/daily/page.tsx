"use client";

import { ChevronLeft, ChevronRight, FilePenLine, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { addDays, formatLong, relativeDayLabel, timestampLabel } from "@/lib/dates";
import { getMood, moodInk } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";

export default function DailyPage() {
  const today = useToday();
  const [date, setDate] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { openCreate, openEdit } = useEntryModal();
  const refresh = useRefreshData();
  const { toast } = useToast();

  useEffect(() => {
    if (today && date === null) setDate(today);
  }, [today, date]);

  const state = useApi(() => (date ? api.getEntryByDate(date) : Promise.resolve(null)), [date]);
  const entry = state.data;
  const loading = !date || state.loading;

  const handleDelete = async () => {
    if (!entry) return;
    setDeleting(true);
    try {
      await api.deleteEntry(entry.id);
      toast(`Entry deleted for ${formatLong(entry.entry_date)}`);
      setConfirmDelete(false);
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setDeleting(false);
    }
  };

  const mood = entry ? getMood(entry.mood_score) : null;

  return (
    <div>
      <PageHeader
        title="Daily"
        description="One day at a time. Step through your history or add a check-in for any date."
        actions={
          date ? (
            <Button onClick={() => (entry ? openEdit(entry) : openCreate(date))} disabled={loading}>
              {entry ? <FilePenLine size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
              {entry ? "Edit entry" : "Add mood"}
            </Button>
          ) : null
        }
      />

      <Card className="mb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="icon" aria-label="Previous day" disabled={!date} onClick={() => date && setDate(addDays(date, -1))}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Button>
            <div className="min-w-0 px-1">
              <p className="font-display text-lg font-semibold leading-tight tracking-tight sm:text-xl">{date ? formatLong(date) : "…"}</p>
              {date && today ? <p className="text-xs text-muted">{relativeDayLabel(date, today)}</p> : null}
            </div>
            <Button variant="secondary" size="icon" aria-label="Next day" disabled={!date} onClick={() => date && setDate(addDays(date, 1))}>
              <ChevronRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="daily-date" className="sr-only">
              Pick a date
            </label>
            <input
              id="daily-date"
              type="date"
              value={date ?? ""}
              min="1900-01-01"
              max="2200-12-31"
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
              className="h-9 rounded-xl border border-border bg-bg px-3 text-sm text-text outline-none transition-colors focus:border-accent"
            />
            <Button variant="ghost" size="sm" disabled={!today || date === today} onClick={() => today && setDate(today)}>
              Today
            </Button>
          </div>
        </div>
      </Card>

      {state.error ? (
        <Card>
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </Card>
      ) : loading ? (
        <Card>
          <LoadingBlock label="Loading this day…" />
        </Card>
      ) : !entry ? (
        <Card>
          <EmptyState
            title="No entry for this day"
            description="Nothing was recorded. Add a mood now, even a quick one — future you will thank you."
            action={
              date ? (
                <Button onClick={() => openCreate(date)}>
                  <Plus size={16} aria-hidden="true" />
                  Add mood for this day
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card>
          <div
            className="flex items-center gap-4 rounded-2xl p-5 sm:gap-5 sm:p-6"
            style={{ backgroundColor: mood?.color, color: moodInk(entry.mood_score) }}
          >
            <span className="font-display text-5xl font-bold leading-none tabular-nums sm:text-6xl">{entry.mood_score}</span>
            <div>
              <p className="text-xl font-semibold leading-tight sm:text-2xl">{entry.mood_label}</p>
              <p className="text-sm opacity-85">{mood?.description}</p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wide opacity-75">Score {entry.mood_score} of 10</p>
            </div>
          </div>

          {entry.title ? <h2 className="mt-6 font-display text-2xl font-semibold tracking-tight">{entry.title}</h2> : null}

          <div className="mt-4">
            <h3 className="mb-2 text-sm font-medium text-text-2">Journal</h3>
            {entry.notes ? (
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-text">{entry.notes}</p>
            ) : (
              <p className="text-sm text-muted">No journal notes for this day.</p>
            )}
          </div>

          {entry.tags.length > 0 ? (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-medium text-text-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {entry.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-text-2"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: tag.color ?? "var(--muted)" }}
                      aria-hidden="true"
                    />
                    {tag.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted">
              Saved {timestampLabel(entry.created_at)} · Updated {timestampLabel(entry.updated_at)}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} aria-hidden="true" />
                Delete
              </Button>
              <Button size="sm" onClick={() => openEdit(entry)}>
                <FilePenLine size={14} aria-hidden="true" />
                Edit entry
              </Button>
            </div>
          </div>
        </Card>
      )}

      {confirmDelete && entry ? (
        <ConfirmDialog
          title="Delete this entry?"
          message={`The mood, journal and tags for ${formatLong(entry.entry_date)} will be removed. This cannot be undone.`}
          confirmLabel="Delete entry"
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
    </div>
  );
}
