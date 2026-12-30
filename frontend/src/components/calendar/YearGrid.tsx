"use client";

import { useMemo, useState } from "react";
import { formatLong, monthName } from "@/lib/dates";
import { cellColor } from "@/lib/moods";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { dayAriaLabel } from "./helpers";

const CELL = 14;
const GAP = 3;
const MONTH_ROW = 21;
const REACH = 2.6;

/** Weekday labels on the left: Monday-first rows, labels on Mon / Wed / Fri. */
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

function mondayWeekday(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return (new Date(year, month - 1, day).getDay() + 6) % 7;
}

/** Smooth 0..1 falloff from the hovered cell; the field stays quiet past REACH. */
function liftAt(col: number, row: number, hoverCol: number, hoverRow: number): number {
  const distance = Math.hypot(col - hoverCol, (row - hoverRow) * 0.85);
  const t = Math.max(0, 1 - distance / REACH);
  return t * t * (3 - 2 * t);
}

interface HoveredDay {
  day: CalendarDay;
  col: number;
  row: number;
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
 * The grid answers the pointer the way a field does: cells near the pointer
 * lift and brighten with distance falloff, while the readout names the day.
 */
export function YearGrid({ data, onSelectDate, today, selectedDate }: YearGridProps) {
  const [hovered, setHovered] = useState<HoveredDay | null>(null);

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

  const latestRecorded = useMemo(() => {
    for (let i = days.length - 1; i >= 0; i -= 1) {
      if (days[i].has_entry) return days[i];
    }
    return null;
  }, [days]);

  const readoutDay = hovered?.day ?? latestRecorded;

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto pb-2">
        <div className="mx-auto flex w-max gap-2">
          <div
            className="sticky left-0 z-20 grid shrink-0 bg-bg/95 pr-1 backdrop-blur-[2px]"
            style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP, paddingTop: MONTH_ROW }}
            aria-hidden="true"
          >
            {WEEKDAY_LABELS.map((label, index) => (
              <span
                key={index}
                className="flex items-center justify-end pr-0.5 font-mono text-[9px] leading-none text-muted"
                style={{ height: CELL }}
              >
                {label}
              </span>
            ))}
          </div>

          <div>
            <div style={{ height: MONTH_ROW }}>
              <div
                className="relative grid"
                style={{ gridTemplateColumns: `repeat(${weekCount}, ${CELL}px)`, columnGap: GAP }}
              >
                {monthStarts.map((start) => (
                  <span
                    key={`${start.label}-${start.column}`}
                    className="whitespace-nowrap pt-1 font-mono text-[10px] leading-none text-muted"
                    style={{ gridColumnStart: start.column + 1 }}
                  >
                    {start.label.length > 3 ? (
                      <>
                        <span className="sr-only">{start.label}</span>
                        <span aria-hidden="true">{start.label.slice(0, 3)}</span>
                      </>
                    ) : (
                      start.label
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div
              role="group"
              aria-label={`${data.year} Year in Pixels: ${data.stats.recorded_days} of ${data.total_days} days recorded`}
              onMouseLeave={() => setHovered(null)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHovered(null);
              }}
              className="relative grid"
              style={{
                gridTemplateColumns: `repeat(${weekCount}, ${CELL}px)`,
                gridTemplateRows: `repeat(7, ${CELL}px)`,
                gridAutoFlow: "column",
                gap: GAP,
              }}
            >
              {slots.map((day, index) => {
                if (!day) return <span key={`blank-${index}`} aria-hidden="true" style={{ width: CELL, height: CELL }} />;
                const col = Math.floor(index / 7);
                const row = index % 7;
                const isToday = today === day.date;
                const isSelected = selectedDate === day.date;
                const isHovered = hovered?.day.date === day.date;
                const lift = hovered ? liftAt(col, row, hovered.col, hovered.row) : 0;
                const ring = isSelected
                  ? "ring-2 ring-accent ring-offset-2 ring-offset-bg"
                  : isToday
                    ? "ring-1 ring-text ring-offset-2 ring-offset-bg"
                    : "";
                return (
                  <button
                    key={day.date}
                    type="button"
                    data-date={day.date}
                    aria-label={dayAriaLabel(day)}
                    aria-pressed={isSelected || undefined}
                    onClick={() => onSelectDate(day.date)}
                    onMouseEnter={() => setHovered({ day, col, row })}
                    onFocus={() => setHovered({ day, col, row })}
                    className={`relative rounded-[3px] transition-[transform,filter] duration-150 ease-out focus-visible:z-10 ${ring}`}
                    style={{
                      backgroundColor: cellColor(day.mood_score),
                      transform:
                        lift > 0
                          ? `translateY(${(-2.5 * lift).toFixed(2)}px) scale(${(1 + 0.14 * lift).toFixed(3)})`
                          : undefined,
                      filter: lift > 0 ? `brightness(${(1 + 0.18 * lift).toFixed(3)})` : undefined,
                      zIndex: isHovered ? 10 : lift > 0.25 ? 5 : undefined,
                      outline: isHovered ? "1.5px solid var(--text)" : undefined,
                      outlineOffset: isHovered ? "1px" : undefined,
                    }}
                  >
                    {day.has_entry && day.has_notes ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-[2px] top-[2px] h-[2px] w-[2px] rounded-full bg-white/70"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className="mt-4 flex min-h-[18px] flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] leading-relaxed text-muted"
      >
        {readoutDay ? (
          <>
            <span className="text-text-2">{formatLong(readoutDay.date)}</span>
            {readoutDay.has_entry ? (
              <>
                <span className="text-text">
                  {readoutDay.mood_label}, {readoutDay.mood_score} of 10
                </span>
                <span>{readoutDay.has_notes ? "Has notes" : "No notes"}</span>
              </>
            ) : (
              <span>No entry</span>
            )}
          </>
        ) : (
          <span>No days recorded yet</span>
        )}
      </div>
    </div>
  );
}
