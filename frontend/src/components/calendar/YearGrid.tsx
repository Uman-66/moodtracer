"use client";

import { useMemo, useState } from "react";
import { formatLong, monthName } from "@/lib/dates";
import { cellColor, moodColor, moodInk } from "@/lib/moods";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { dayAriaLabel } from "./helpers";

const CELL = 15;
const GAP = 2;
const STEP = CELL + GAP;
const MONTH_ROW = 20;

/** Weekday labels on the left: Monday-first rows, labels on Mon / Wed / Fri. */
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

function mondayWeekday(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return (new Date(year, month - 1, day).getDay() + 6) % 7;
}

interface TooltipState {
  day: CalendarDay;
  x: number;
  y: number;
}

interface YearGridProps {
  data: YearCalendar;
  onSelectDate: (date: string) => void;
  today?: string | null;
  selectedDate?: string | null;
}

/**
 * Year in Pixels: every day of the year in one continuous grid.
 * Weeks run left to right (one column per week, Monday to Sunday top to bottom)
 * so 1 January flows straight into 31 December without separate month charts.
 */
export function YearGrid({ data, onSelectDate, today, selectedDate }: YearGridProps) {
  const [tip, setTip] = useState<TooltipState | null>(null);

  const days = useMemo(() => data.months.flatMap((month) => month.days), [data]);
  const firstWeekday = days.length > 0 ? mondayWeekday(days[0].date) : 0;
  const weekCount = Math.ceil((firstWeekday + days.length) / 7);

  const monthStarts = useMemo(() => {
    const starts: { label: string; column: number }[] = [];
    days.forEach((day, index) => {
      if (index === 0 || day.day === 1) {
        starts.push({
          label: monthName(Number(day.date.slice(5, 7))),
          column: Math.floor((firstWeekday + index) / 7),
        });
      }
    });
    return starts;
  }, [days, firstWeekday]);

  const slots = useMemo(() => {
    const items: (CalendarDay | null)[] = [];
    for (let slot = 0; slot < weekCount * 7; slot += 1) {
      const dayIndex = slot - firstWeekday;
      items.push(dayIndex >= 0 && dayIndex < days.length ? days[dayIndex] : null);
    }
    return items;
  }, [days, firstWeekday, weekCount]);

  const showTip = (day: CalendarDay, x: number, y: number) => setTip({ day, x, y });

  return (
    <div className="relative">
      <div className="scrollbar-thin overflow-x-auto pb-2">
        <div className="inline-flex min-w-max gap-2">
          <div
            className="sticky left-0 z-10 grid shrink-0 bg-surface pr-0.5"
            style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP, paddingTop: MONTH_ROW }}
            aria-hidden="true"
          >
            {WEEKDAY_LABELS.map((label, index) => (
              <span
                key={index}
                className="flex items-center justify-end text-[10px] font-medium leading-none text-muted"
                style={{ height: CELL }}
              >
                {label}
              </span>
            ))}
          </div>

          <div>
            <div style={{ height: MONTH_ROW }}>
              <div className="grid" style={{ gridTemplateColumns: `repeat(${weekCount}, ${CELL}px)`, columnGap: GAP }}>
                {monthStarts.map((start) => (
                  <span
                    key={`${start.label}-${start.column}`}
                    className="whitespace-nowrap pt-1 text-[10px] font-medium leading-none text-muted"
                    style={{ gridColumnStart: start.column + 1 }}
                  >
                    {start.label}
                  </span>
                ))}
              </div>
            </div>

            <div
              role="group"
              aria-label={`${data.year} Year in Pixels: ${data.stats.recorded_days} of ${data.total_days} days recorded`}
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${weekCount}, ${CELL}px)`,
                gridTemplateRows: `repeat(7, ${CELL}px)`,
                gridAutoFlow: "column",
                gap: GAP,
              }}
            >
              {slots.map((day, index) => {
                if (!day) return <span key={`blank-${index}`} aria-hidden="true" style={{ width: CELL, height: CELL }} />;
                const isToday = today === day.date;
                const isSelected = selectedDate === day.date;
                const ring = isSelected
                  ? "ring-2 ring-accent ring-offset-1 ring-offset-surface"
                  : isToday
                    ? "ring-1 ring-text"
                    : "";
                return (
                  <button
                    key={day.date}
                    type="button"
                    data-date={day.date}
                    aria-label={dayAriaLabel(day)}
                    aria-pressed={isSelected || undefined}
                    onClick={() => onSelectDate(day.date)}
                    onMouseEnter={(event) => showTip(day, event.clientX, event.clientY)}
                    onMouseMove={(event) => showTip(day, event.clientX, event.clientY)}
                    onMouseLeave={() => setTip(null)}
                    onFocus={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      showTip(day, rect.left + rect.width / 2, rect.top);
                    }}
                    onBlur={() => setTip(null)}
                    className={`relative rounded-[4px] transition-[transform,filter] duration-100 hover:z-10 hover:scale-125 hover:brightness-110 focus-visible:z-10 focus-visible:scale-125 ${ring}`}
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
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {tip ? (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] w-max max-w-[260px] -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs shadow-pop"
          style={{
            left: Math.min(Math.max(tip.x, 120), typeof window !== "undefined" ? window.innerWidth - 120 : tip.x),
            top: tip.y - 12,
          }}
        >
          <p className="font-semibold text-text">{formatLong(tip.day.date)}</p>
          {tip.day.has_entry ? (
            <>
              <p className="mt-1 flex items-center gap-1.5 text-text-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: moodColor(tip.day.mood_score) }}
                  aria-hidden="true"
                />
                <span className="font-medium text-text">
                  {tip.day.mood_score} · {tip.day.mood_label}
                </span>
              </p>
              <p className="mt-0.5 text-muted">
                {tip.day.has_notes ? "Has notes" : "No notes"}
                {tip.day.title ? ` · ${tip.day.title}` : ""}
              </p>
              <p className="mt-0.5 text-muted">Click to open</p>
            </>
          ) : (
            <p className="mt-1 text-muted">No entry · Click to add</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
