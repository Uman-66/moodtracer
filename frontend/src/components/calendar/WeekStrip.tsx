"use client";

import { formatShort, weekdayShort } from "@/lib/dates";
import { cellColor, moodInk } from "@/lib/moods";
import type { WeekCalendar } from "@/lib/types";
import { dayAriaLabel, dayTooltipText } from "./helpers";

interface WeekStripProps {
  data: WeekCalendar;
  today: string | null;
  selectedDate?: string | null;
  onSelectDate: (date: string) => void;
}

export function WeekStrip({ data, today, selectedDate, onSelectDate }: WeekStripProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {data.days.map((day) => {
        const isToday = today === day.date;
        const isSelected = selectedDate === day.date;
        const has = day.has_entry;
        const ring = isSelected
          ? "ring-1 ring-text/70"
          : isToday
            ? "ring-1 ring-accent/60"
            : "hover:bg-white/[0.03]";
        return (
          <button
            key={day.date}
            type="button"
            data-date={day.date}
            onClick={() => onSelectDate(day.date)}
            aria-label={dayAriaLabel(day)}
            aria-pressed={isSelected || undefined}
            title={dayTooltipText(day)}
            className={`group flex min-h-[132px] flex-col rounded-[10px] p-3.5 text-left transition-colors duration-150 ${ring}`}
            style={{
              backgroundColor: has
                ? `color-mix(in srgb, ${cellColor(day.mood_score)} 10%, var(--surface))`
                : "color-mix(in srgb, var(--surface) 55%, transparent)",
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[10px] text-muted">{weekdayShort(day.date)}</span>
              <span className={`font-mono text-[10px] tabular-nums ${isToday ? "text-accent" : "text-muted"}`}>
                {isToday ? "Today" : formatShort(day.date)}
              </span>
            </div>

            <div className="mt-3.5 flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[15px] font-semibold tabular-nums"
                style={{
                  backgroundColor: has ? cellColor(day.mood_score) : "var(--surface-2)",
                  color: has ? moodInk(day.mood_score) : "var(--muted)",
                }}
                aria-hidden="true"
              >
                {has ? day.mood_score : "–"}
              </span>
              <div className="min-w-0">
                {has ? (
                  <p className="truncate text-[13px] font-medium leading-tight text-text">{day.mood_label}</p>
                ) : (
                  <p className="text-[12px] leading-tight text-muted">No entry</p>
                )}
              </div>
            </div>

            {has && day.title ? (
              <p className="mt-3 line-clamp-2 font-display text-[16px] leading-tight text-text/95">{day.title}</p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
