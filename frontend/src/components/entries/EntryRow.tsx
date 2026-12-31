"use client";

import { ChevronRight } from "lucide-react";
import { formatLong, monthName, parseISODate } from "@/lib/dates";
import { moodInk } from "@/lib/moods";
import type { Entry } from "@/lib/types";

export function EntryRow({ entry, onOpen }: { entry: Entry; onOpen: (entry: Entry) => void }) {
  const date = parseISODate(entry.entry_date);
  return (
    <button
      type="button"
      onClick={() => onOpen(entry)}
      className="group flex w-full items-start gap-4 rounded-[14px] px-3 py-4 text-left transition-[background-color,transform] duration-200 ease-out hover:-translate-y-0.5 hover:bg-[var(--hover-surface)]"
    >
      <span className="flex w-10 shrink-0 flex-col items-center pt-0.5" aria-hidden="true">
        <span className="font-display text-[26px] leading-none tabular-nums text-text">{date.getDate()}</span>
        <span className="mt-1.5 font-mono text-[9.5px] leading-none text-muted">
          {monthName(date.getMonth() + 1).slice(0, 3)}
        </span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            className="inline-flex h-5 w-6 items-center justify-center rounded-[4px] text-[11px] font-semibold tabular-nums"
            style={{ backgroundColor: entry.mood_color, color: moodInk(entry.mood_score) }}
          >
            {entry.mood_score}
          </span>
          <span className="text-[12.5px] font-medium text-text-2">{entry.mood_label}</span>
          <span className="font-mono text-[10.5px] text-muted">{formatLong(entry.entry_date)}</span>
        </span>
        {entry.title ? (
          <span className="mt-2 block font-display text-[20px] leading-snug text-text">{entry.title}</span>
        ) : null}
        {entry.notes ? (
          <span className="mt-1.5 line-clamp-2 block whitespace-pre-line text-[13.5px] leading-relaxed text-text-2">
            {entry.notes}
          </span>
        ) : null}
        {entry.tags.length > 0 ? (
          <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
            {entry.tags.map((tag) => (
              <span key={tag.id} className="inline-flex items-center gap-1.5 text-[11px] text-muted">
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

      <ChevronRight
        size={15}
        className="mt-2 shrink-0 text-muted/50 transition-colors duration-150 group-hover:text-text-2"
        aria-hidden="true"
      />
    </button>
  );
}
