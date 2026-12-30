"use client";

import { CheckCircle2, FilePenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatLong, formatMedium } from "@/lib/dates";
import { getMood } from "@/lib/moods";
import type { Entry, MoodScore } from "@/lib/types";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { MoodSelector } from "@/components/mood/MoodSelector";
import { inputClass } from "./EntryForm";

interface TodayCheckInProps {
  date: string;
  entry: Entry | null;
  onOpenFull: () => void;
}

/**
 * Inline check-in for today. Saving updates the existing record by id (never
 * creates a second one) and keeps the entry's title and tags untouched.
 */
export function TodayCheckIn({ date, entry, onOpenFull }: TodayCheckInProps) {
  const { toast } = useToast();
  const refresh = useRefreshData();
  const [mood, setMood] = useState<MoodScore | null>(entry?.mood_score ?? null);
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const entryKey = entry ? `${entry.id}|${entry.updated_at}|${entry.mood_score}|${entry.notes ?? ""}` : "none";
  useEffect(() => {
    setMood(entry?.mood_score ?? null);
    setNotes(entry?.notes ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryKey]);

  const savedMood = entry?.mood_score ?? null;
  const savedNotes = entry?.notes ?? "";
  const dirty = mood !== savedMood || notes !== savedNotes;
  const moodInfo = getMood(entry?.mood_score);

  const handleSave = async () => {
    if (!mood || saving) return;
    setSaving(true);
    const cleanNotes = notes.trim() ? notes.trim() : null;
    try {
      if (entry) {
        await api.updateEntry(entry.id, {
          mood_score: mood,
          title: entry.title,
          notes: cleanNotes,
          tag_ids: entry.tags.map((tag) => tag.id),
        });
        toast(`Check-in updated for ${formatMedium(entry.entry_date)}`);
      } else {
        await api.createEntry({ entry_date: date, mood_score: mood, title: null, notes: cleanNotes, tag_ids: [] });
        toast(`Check-in saved for ${formatMedium(date)}`);
      }
      refresh();
    } catch (error) {
      if (!entry && error instanceof ApiError && error.status === 409) {
        toast("An entry already exists for today. Showing it now.", "info");
        refresh();
      } else {
        toast(errorMessage(error), "error");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            {entry ? <CheckCircle2 size={13} className="text-accent" aria-hidden="true" /> : null}
            {entry ? "Today's check-in · recorded" : "Today's check-in · not recorded yet"}
          </p>
          <h2 className="mt-1.5 font-display text-xl font-semibold tracking-tight sm:text-2xl">
            {entry && moodInfo ? `${entry.mood_score} · ${entry.mood_label}` : "How are you feeling today?"}
          </h2>
          <p className="mt-1 text-sm text-text-2">
            {entry && moodInfo
              ? `${formatLong(entry.entry_date)} — ${moodInfo.description}`
              : `${formatLong(date)}. Pick the colour that fits your day.`}
          </p>
        </div>
        {entry ? (
          <Button variant="secondary" size="sm" onClick={onOpenFull}>
            <FilePenLine size={14} aria-hidden="true" />
            Title, tags &amp; more
          </Button>
        ) : null}
      </div>

      {entry && (entry.title || entry.tags.length > 0) ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {entry.title ? (
            <span className="rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text">
              {entry.title}
            </span>
          ) : null}
          {entry.tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-2"
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: tag.color ?? "var(--muted)" }}
                aria-hidden="true"
              />
              {tag.name}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-5">
        <MoodSelector value={mood} onChange={setMood} idPrefix="today-mood" />
      </div>

      <div className="mt-4">
        <label htmlFor="today-note" className="mb-1.5 block text-sm font-medium">
          Journal note <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="today-note"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          placeholder="What shaped today?"
          className={`${inputClass} min-h-[5.5rem] resize-y leading-relaxed`}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {entry
            ? dirty
              ? "Unsaved changes — save to update this day."
              : "Saved. You can edit this day at any time."
            : "One tap is enough. You can add details later."}
        </p>
        <div className="flex items-center gap-2">
          {dirty ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMood(savedMood);
                setNotes(savedNotes);
              }}
              disabled={saving}
            >
              Reset
            </Button>
          ) : null}
          <Button onClick={() => void handleSave()} loading={saving} disabled={!mood || !dirty}>
            {entry ? "Save changes" : "Save check-in"}
          </Button>
        </div>
      </div>
    </div>
  );
}
