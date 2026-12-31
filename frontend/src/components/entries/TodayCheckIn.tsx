"use client";

import { useEffect, useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatLong, formatMedium } from "@/lib/dates";
import { getMood, moodInk } from "@/lib/moods";
import type { Entry, MoodScore } from "@/lib/types";
import { fieldClass } from "@/lib/ui";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { MoodSelector } from "@/components/mood/MoodSelector";

interface TodayCheckInProps {
  date: string;
  entry: Entry | null;
  onOpenFull: () => void;
}

/**
 * The dashboard allows creating today's entry and only reads it after saving.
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

  const moodInfo = getMood(entry?.mood_score);

  const handleSave = async () => {
    if (!mood || saving) return;
    setSaving(true);
    const cleanNotes = notes.trim() ? notes.trim() : null;
    try {
      await api.createEntry({ entry_date: date, mood_score: mood, title: null, notes: cleanNotes, tag_ids: [] });
      toast(`Check-in saved permanently for ${formatMedium(date)}`);
      refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast("Today already has a permanent entry. Showing it now.", "info");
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="spotlight-label text-[11.5px] text-muted">{entry ? "Today's check-in" : "Today's check-in is open"}</p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.05] tracking-[-0.01em] text-text sm:text-[36px]">
            How are you feeling today?
          </h2>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-text-2">
            {entry && moodInfo
              ? `You recorded ${moodInfo.label} on ${formatLong(date)}. This entry is kept as saved.`
              : "Pick the colour that fits your day. A mood alone is enough."}
          </p>
        </div>
        {entry ? (
          <button
            type="button"
            onClick={onOpenFull}
            className="rounded-[8px] px-2 py-1 text-xs font-medium text-text-2 underline decoration-border-strong underline-offset-4 transition-colors hover:text-text"
          >
            View saved entry
          </button>
        ) : null}
      </div>

      {entry ? (
        <div className="glass-inset mt-7 rounded-[18px] border p-5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-[14px] font-mono text-lg shadow-[0_10px_24px_-12px_rgba(40,80,130,0.45)]"
              style={{ backgroundColor: entry.mood_color, color: moodInk(entry.mood_score) }}
            >
              {entry.mood_score}
            </span>
            <div>
              <p className="text-sm font-medium text-text">{entry.mood_label}</p>
              <p className="text-xs text-muted">Permanently saved · {formatLong(entry.entry_date)}</p>
            </div>
          </div>
          {entry.notes ? <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-text-2">{entry.notes}</p> : null}
        </div>
      ) : (
        <>
          <div className="mt-7">
            <MoodSelector value={mood} onChange={setMood} idPrefix="today-mood" />
          </div>
          <div className="mt-6">
            <label htmlFor="today-note" className="mb-2 block text-[12px] font-medium text-text-2">
              Add a note <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="today-note"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="A line about today. What shaped it, what do you want to keep?"
              className={`${fieldClass} min-h-[96px] resize-y rounded-[12px] px-4 py-3.5 text-[14px] leading-relaxed`}
            />
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => void handleSave()} loading={saving} disabled={!mood}>
              Save permanently
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
