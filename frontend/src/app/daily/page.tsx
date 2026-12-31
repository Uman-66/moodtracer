"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { addDays, formatLong, relativeDayLabel, timestampLabel } from "@/lib/dates";
import { getMood, moodInk } from "@/lib/moods";
import { fieldClass } from "@/lib/ui";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";

export default function DailyPage() {
  const today = useToday();
  const [date, setDate] = useState<string | null>(null);
  const { openCreate } = useEntryModal();

  useEffect(() => {
    if (today && date === null) setDate(today);
  }, [today, date]);

  const state = useApi(() => (date ? api.getEntryByDate(date) : Promise.resolve(null)), [date]);
  const entry = state.data;
  const loading = !date || state.loading;

  const mood = entry ? getMood(entry.mood_score) : null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Daily" />

      {/* Date navigation */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Previous day"
            disabled={!date}
            onClick={() => date && setDate(addDays(date, -1))}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <h2 className="font-display text-[25px] leading-[1.05] tracking-[-0.01em] text-text sm:text-[32px]">
              {date ? formatLong(date) : "…"}
            </h2>
            {date && today ? (
              <p className="mt-2 font-mono text-[10.5px] text-muted">{relativeDayLabel(date, today)}</p>
            ) : null}
          </div>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next day"
            disabled={!date}
            onClick={() => date && setDate(addDays(date, 1))}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="daily-date" className="sr-only">
            Pick a date
          </label>
          <div className="w-[10.5rem] shrink-0">
            <input
              id="daily-date"
              type="date"
              value={date ?? ""}
              min="1900-01-01"
              max="2200-12-31"
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
              className={`${fieldClass} h-9 px-3 py-1.5 font-mono text-xs`}
            />
          </div>
          <Button variant="ghost" size="sm" disabled={!today || date === today} onClick={() => today && setDate(today)}>
            Today
          </Button>
        </div>
      </div>

      {state.error ? (
        <div className="rounded-[16px] border border-hairline bg-surface p-6 sm:p-9">
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </div>
      ) : loading ? (
        <div className="rounded-[16px] border border-hairline bg-surface p-6 sm:p-9">
          <LoadingBlock label="Loading this day…" />
        </div>
      ) : !entry ? (
        <div className="rounded-[16px] border border-hairline bg-surface px-6 py-4">
          <EmptyState
            title="Nothing recorded for this day"
            description="Add one mood to keep the day. Notes can wait."
            action={
              date ? (
                <Button onClick={() => openCreate(date)}>Add mood for this day</Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <article className="rounded-[16px] border border-hairline bg-surface px-6 py-8 sm:px-10 sm:py-10">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <span
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[12px] text-[30px] font-semibold leading-none tabular-nums sm:h-[72px] sm:w-[72px] sm:text-[34px]"
                style={{ backgroundColor: mood?.color, color: moodInk(entry.mood_score) }}
              >
                {entry.mood_score}
              </span>
              <div className="min-w-0">
                <p className="font-display text-[30px] leading-none tracking-[-0.01em] text-text sm:text-[36px]">
                  {entry.mood_label}
                </p>
                <p className="mt-2.5 text-[13px] text-text-2">{mood?.description}</p>
              </div>
            </div>
            <span className="rounded-full border border-hairline px-3 py-1 font-mono text-[10px] text-muted">Permanent</span>
          </div>

          <div className="mt-8 h-px bg-hairline" aria-hidden="true" />

          {entry.title ? (
            <h2 className="mt-8 font-display text-[28px] leading-[1.15] tracking-[-0.01em] text-text sm:text-[34px]">
              {entry.title}
            </h2>
          ) : null}

          {entry.notes ? (
            <div className="mt-6 max-w-[62ch]">
              <p className="whitespace-pre-wrap break-words font-display text-[20px] leading-[1.8] text-text/95 sm:text-[21px]">
                {entry.notes}
              </p>
            </div>
          ) : null}

          {entry.tags.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2">
              {entry.tags.map((tag) => (
                <span key={tag.id} className="inline-flex items-center gap-2 text-xs text-text-2">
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

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
            <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] text-muted">
              <span>Saved permanently {timestampLabel(entry.created_at)}</span>
            </p>
          </div>
        </article>
      )}

    </div>
  );
}
