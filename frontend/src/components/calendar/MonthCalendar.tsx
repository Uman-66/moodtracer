"use client";

import { weekdayOrder } from "@/lib/dates";
import { cellColor, moodInk } from "@/lib/moods";
import type { MonthCalendar as MonthCalendarData, WeekStart } from "@/lib/types";
import { dayAriaLabel, dayTooltipText } from "./helpers";

interface MonthCalendarProps {
  data: MonthCalendarData;
  weekStart: WeekStart;
  today: string | null;
  selectedDate?: string | null;
  onSelectDate: (date: string) => void;
}

export function MonthCalendar({ data, weekStart, today, selectedDate, onSelectDate }: MonthCalendarProps) {
  const headers = weekdayOrder(weekStart);
  return (
    <div>
      <div className="mb-2.5 grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] text-muted sm:gap-2">
        {headers.map((header) => (
          <div key={header.short}>{header.short}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {Array.from({ length: data.leading_blanks }).map((_, index) => (
          <div key={`blank-${index}`} aria-hidden="true" className="aspect-square rounded-[8px] bg-surface-2/25" />
        ))}
        {data.days.map((day) => {
          const isToday = today === day.date;
          const isSelected = selectedDate === day.date;
          const has = day.has_entry;
          const ring = isSelected
            ? "ring-2 ring-text ring-offset-2 ring-offset-surface"
            : isToday
              ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
              : "";
          return (
            <button
              key={day.date}
              type="button"
              data-date={day.date}
              onClick={() => onSelectDate(day.date)}
              aria-label={dayAriaLabel(day)}
              aria-pressed={isSelected || undefined}
              title={dayTooltipText(day)}
              className={`group relative flex aspect-square flex-col justify-between overflow-hidden rounded-[8px] p-1.5 text-left transition-[filter] duration-150 ease-out hover:z-10 hover:brightness-110 focus-visible:z-10 sm:p-3 ${ring}`}
              style={{
                backgroundColor: cellColor(day.mood_score),
                color: has ? moodInk(day.mood_score) : "var(--text-2)",
              }}
            >
              <span className={`font-mono text-[10.5px] leading-none tabular-nums sm:text-[12px] ${has ? "" : "opacity-70"}`}>
                {day.day}
                {isToday ? <span className="sr-only"> (today)</span> : null}
              </span>
              {has ? (
                <span className="flex items-end justify-between gap-1">
                  <span className="hidden min-w-0 truncate text-[10px] font-medium leading-tight md:block">
                    {day.mood_label}
                  </span>
                  <span className="ml-auto flex flex-col items-end gap-1">
                    <span className="text-[13px] font-semibold leading-none tabular-nums sm:text-sm">{day.mood_score}</span>
                    {day.has_notes ? (
                      <span
                        role="img"
                        aria-label="Has notes"
                        title="Has notes"
                        className="inline-block h-1 w-1 rounded-full"
                        style={{ backgroundColor: "currentColor" }}
                      />
                    ) : null}
                  </span>
                </span>
              ) : (
                <span className="hidden text-[10px] leading-none md:block">
                  <span className="opacity-0 transition-opacity duration-150 group-hover:opacity-80">Add</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
