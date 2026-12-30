"use client";

import { ChevronRight, FileText } from "lucide-react";
import { formatLong, parseISODate } from "@/lib/dates";
import { monthName } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import { MoodBadge } from "@/components/mood/MoodBadge";

export function EntryRow({ entry, onOpen }: { entry: Entry; onOpen: (entry: Entry) => void }) {
  const date = parseISODate(entry.entry_date);
  return (
    <button
      type="button"
      onClick={() => onOpen(entry)}
      className="flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-surface-2"
    >
      <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-surface-2">
        <span className="text-lg font-semibold leading-none tabular-nums">{date.getDate()}</span>
        <span className="mt-0.5 text-[10px] uppercase tracking-wide text-muted">
          {monthName(date.getMonth() + 1).slice(0, 3)} {date.getFullYear()}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <MoodBadge score={entry.mood_score} size="sm" />
          <span className="text-xs text-muted">{formatLong(entry.entry_date)}</span>
        </span>
        {entry.title ? <span className="mt-1 block truncate text-sm font-medium">{entry.title}</span> : null}
        {entry.notes ? (
          <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-muted">{entry.notes}</span>
        ) : (
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
            <FileText size={12} aria-hidden="true" />
            No notes
          </span>
        )}
        {entry.tags.length > 0 ? (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {entry.tags.map((tag) => (
              <span key={tag.id} className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                {tag.name}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      <ChevronRight size={16} className="mt-1 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}
