"use client";

import { ChevronRight, FileText } from "lucide-react";
import { formatLong, monthName, parseISODate } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import { MoodBadge } from "@/components/mood/MoodBadge";

export function EntryRow({ entry, onOpen }: { entry: Entry; onOpen: (entry: Entry) => void }) {
  const date = parseISODate(entry.entry_date);
  return (
    <button
      type="button"
      onClick={() => onOpen(entry)}
      className="group flex w-full items-start gap-3.5 rounded-2xl p-3 text-left transition-colors hover:bg-surface-2 sm:gap-4 sm:p-3.5"
    >
      <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-surface-2">
        <span className="text-lg font-semibold leading-none tabular-nums text-text">{date.getDate()}</span>
        <span className="mt-1 text-[10px] font-medium text-muted">
          {monthName(date.getMonth() + 1).slice(0, 3)} {date.getFullYear()}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <MoodBadge score={entry.mood_score} size="sm" />
          <span className="text-xs text-muted">{formatLong(entry.entry_date)}</span>
        </span>
        {entry.title ? <span className="mt-1.5 block text-[15px] font-medium leading-snug text-text">{entry.title}</span> : null}
        {entry.notes ? (
          <span className="mt-1 line-clamp-3 block whitespace-pre-line text-[15px] leading-relaxed text-text-2">{entry.notes}</span>
        ) : (
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted">
            <FileText size={12} aria-hidden="true" />
            No notes
          </span>
        )}
        {entry.tags.length > 0 ? (
          <span className="mt-2.5 flex flex-wrap gap-1.5">
            {entry.tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-2"
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: tag.color ?? "var(--muted)" }}
                  aria-hidden="true"
                />
                {tag.name}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      <ChevronRight size={16} className="mt-1 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-text-2" aria-hidden="true" />
    </button>
  );
}
