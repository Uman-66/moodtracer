"use client";

import { useState } from "react";
import { formatLong } from "@/lib/dates";
import { cellColor, moodColor, moodInk } from "@/lib/moods";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { dayAriaLabel, dayTooltipText } from "./helpers";

const WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"];

interface TooltipState {
  day: CalendarDay;
  x: number;
  y: number;
}

interface YearGridProps {
  data: YearCalendar;
  onSelectDate: (date: string) => void;
}

export function YearGrid({ data, onSelectDate }: YearGridProps) {
  const [tip, setTip] = useState<TooltipState | null>(null);

  return (
    <div className="relative">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {data.months.map((month) => (
          <section
            key={month.month}
            aria-label={`${month.month_name} ${data.year}`}
            className="rounded-2xl border border-border bg-surface p-3.5 shadow-card"
          >
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{month.month_name}</h3>
            <div className="mb-1 grid grid-cols-7 gap-[3px] text-center text-[9px] font-medium text-muted/80" aria-hidden="true">
              {WEEKDAY_INITIALS.map((initial, index) => (
                <span key={index}>{initial}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-[3px]">
              {Array.from({ length: month.leading_blanks }).map((_, index) => (
                <span key={`blank-${index}`} aria-hidden="true" />
              ))}
              {month.days.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  data-date={day.date}
                  aria-label={dayAriaLabel(day)}
                  title={dayTooltipText(day)}
                  onClick={() => onSelectDate(day.date)}
                  onMouseEnter={(event) => setTip({ day, x: event.clientX, y: event.clientY })}
                  onMouseMove={(event) => setTip({ day, x: event.clientX, y: event.clientY })}
                  onMouseLeave={() => setTip(null)}
                  onFocus={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    setTip({ day, x: rect.left + rect.width / 2, y: rect.top });
                  }}
                  onBlur={() => setTip(null)}
                  className="relative aspect-square w-full rounded-[5px] border border-black/5 transition-transform duration-100 hover:z-10 hover:scale-125 focus-visible:z-10 focus-visible:scale-125"
                  style={{ backgroundColor: cellColor(day.mood_score) }}
                >
                  {day.has_entry && day.has_notes ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-[2px] top-[2px] h-[3px] w-[3px] rounded-full"
                      style={{ backgroundColor: moodInk(day.mood_score) }}
                    />
                  ) : null}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {tip ? (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-pop"
          style={{ left: Math.min(Math.max(tip.x, 110), typeof window !== "undefined" ? window.innerWidth - 110 : tip.x), top: tip.y - 10 }}
        >
          <p className="font-semibold">{formatLong(tip.day.date)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-muted">
            {tip.day.has_entry ? (
              <>
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm border border-black/10"
                  style={{ backgroundColor: moodColor(tip.day.mood_score) }}
                  aria-hidden="true"
                />
                <span>
                  {tip.day.mood_score} · {tip.day.mood_label}
                </span>
                {tip.day.has_notes ? <span>· Has notes</span> : null}
              </>
            ) : (
              <span>No entry · Click to add</span>
            )}
          </p>
        </div>
      ) : null}
    </div>
  );
}
