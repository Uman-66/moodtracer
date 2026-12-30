"use client";

import { FileText } from "lucide-react";
import { formatShort, weekdayShort } from "@/lib/dates";
import { cellColor, moodInk } from "@/lib/moods";
import type { WeekCalendar } from "@/lib/types";
import { dayAriaLabel, dayTooltipText } from "./helpers";

interface WeekStripProps {
  data: WeekCalendar;
  today: string | null;
  onSelectDate: (date: string) => void;
}

export function WeekStrip({ data, today, onSelectDate }: WeekStripProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {data.days.map((day) => {
        const isToday = today === day.date;
        const has = day.has_entry;
        return (
          <button
            key={day.date}
            type="button"
            data-date={day.date}
            onClick={() => onSelectDate(day.date)}
            aria-label={dayAriaLabel(day)}
            title={dayTooltipText(day)}
            className={`flex flex-col rounded-2xl border bg-surface p-3.5 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/50 sm:p-4 ${
              isToday ? "border-accent ring-1 ring-accent" : "border-border"
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{weekdayShort(day.date)}</span>
              <span className={`text-xs tabular-nums ${isToday ? "font-semibold text-accent" : "text-muted"}`}>
                {isToday ? "Today" : formatShort(day.date)}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3 lg:flex-col lg:items-start">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold tabular-nums"
                style={{ backgroundColor: cellColor(day.mood_score), color: has ? moodInk(day.mood_score) : "var(--muted)" }}
                aria-hidden="true"
              >
                {has ? day.mood_score : "–"}
              </span>
              <div className="min-w-0">
                {has ? (
                  <>
                    <p className="truncate text-sm font-semibold leading-tight">{day.mood_label}</p>
                    <p className="mt-0.5 text-xs text-muted">Score {day.mood_score}/10</p>
                  </>
                ) : (
                  <p className="text-sm text-muted">No entry</p>
                )}
              </div>
            </div>
            <div className="mt-3 flex min-h-5 items-center gap-1.5 text-xs text-muted">
              {has && day.has_notes ? (
                <>
                  <FileText size={13} aria-hidden="true" />
                  <span>Notes added</span>
                </>
              ) : has ? (
                <span>No notes</span>
              ) : (
                <span className="opacity-0">—</span>
              )}
            </div>
            {has && day.title ? <p className="mt-1 line-clamp-2 text-xs leading-snug text-text">{day.title}</p> : null}
          </button>
        );
      })}
    </div>
  );
}
