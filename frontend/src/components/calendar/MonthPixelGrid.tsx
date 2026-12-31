"use client";

import { useState } from "react";
import { formatLong, formatMonthYear, weekdayOrder } from "@/lib/dates";
import type { WeekStart } from "@/lib/types";

export interface MonthPixelDay {
  date: string;
  day: number;
  score: number | null;
  label: string | null;
  has_entry: boolean;
  has_notes?: boolean;
}

interface MonthPixelGridProps {
  year: number;
  month: number;
  weekStart: WeekStart;
  leadingBlanks: number;
  days: MonthPixelDay[];
  category: "mood" | "productivity";
  colorForScore: (score: number) => string;
  inkForScore: (score: number) => string;
  today: string | null;
  selectedDate?: string | null;
  onSelectDate: (date: string) => void;
}

function dateWeekday(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

export function MonthPixelGrid({
  year,
  month,
  weekStart,
  leadingBlanks,
  days,
  category,
  colorForScore,
  inkForScore,
  today,
  selectedDate,
  onSelectDate,
}: MonthPixelGridProps) {
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const headers = weekdayOrder(weekStart);

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-x-1 text-center font-mono text-[9px] text-muted sm:gap-x-2 sm:text-[10px]" aria-hidden="true">
        {headers.map((header) => (
          <div key={header.short}>{header.short}</div>
        ))}
      </div>
      <div
        role="group"
        aria-label={`${formatMonthYear(year, month)} ${category} calendar`}
        className="month-pixel-grid grid grid-cols-7 gap-x-1 gap-y-0.5 sm:gap-x-2 sm:gap-y-1"
        onMouseLeave={() => setActiveDate(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveDate(null);
        }}
      >
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden="true" className="min-h-9" />
        ))}
        {days.map((day) => {
          const gridIndex = leadingBlanks + day.day - 1;
          const row = Math.floor(gridIndex / 7);
          const column = gridIndex % 7;
          const isActive = activeDate === day.date;
          const isSelected = selectedDate === day.date;
          const isToday = today === day.date;
          const pixelColor =
            day.has_entry && day.score !== null ? colorForScore(day.score) : "var(--empty-cell)";
          const pixelInk = day.has_entry && day.score !== null ? inkForScore(day.score) : "var(--muted)";
          const tooltipId = `month-pixel-tooltip-${day.date}`;
          const scoreLabel = day.has_entry
            ? `${category} ${day.score} ${day.label}`
            : category === "mood"
              ? "no entry"
              : "no productivity entry";
          const scale = isActive ? 1.08 : 1;
          const lift = isActive ? 1 : 0;
          const ring = isSelected
            ? "ring-2 ring-text ring-offset-1 ring-offset-surface"
            : isToday
              ? "ring-1 ring-accent ring-offset-1 ring-offset-surface"
              : "";
          const tooltipBelow = row === 0;
          const tooltipAlignment =
            column === 0 ? "left-0" : column === 6 ? "right-0" : "left-1/2 -translate-x-1/2";

          return (
            <button
              key={day.date}
              type="button"
              data-date={day.date}
              data-weekday={dateWeekday(day.date)}
              data-grid-row={row}
              data-grid-column={column}
              aria-label={`${formatLong(day.date)}, ${scoreLabel}${day.has_notes ? ", has notes" : ""}`}
              aria-describedby={isActive ? tooltipId : undefined}
              aria-pressed={isSelected || undefined}
              onClick={() => {
                setActiveDate(day.date);
                onSelectDate(day.date);
              }}
              onMouseEnter={() => setActiveDate(day.date)}
              onFocus={() => setActiveDate(day.date)}
              className="relative z-0 flex min-h-9 w-full items-center justify-center rounded-md transition-[filter] duration-150 hover:z-10 focus-visible:z-20"
              style={{ zIndex: isActive ? 40 : undefined }}
            >
              <span
                data-month-pixel
                aria-hidden="true"
                className={`pixel-tile relative flex size-[clamp(22px,6.4vw,30px)] items-center justify-center rounded-[5px] font-mono text-[9px] tabular-nums transition-[transform,filter,box-shadow] duration-200 ease-out ${ring}`}
                style={{
                  backgroundColor: pixelColor,
                  color: pixelInk,
                  transform: isActive ? `scale(${scale}) translateY(-${lift}px)` : undefined,
                  transformOrigin: "center",
                  filter: isActive ? "brightness(1.1) saturate(1.08)" : undefined,
                  boxShadow: isActive
                    ? `0 2px 10px -3px ${pixelColor}bb, 0 0 10px ${pixelColor}44`
                    : undefined,
                }}
              >
                {day.day}
                {day.has_entry && day.has_notes ? (
                  <span className="absolute right-[3px] top-[3px] size-1 rounded-full bg-white/90" />
                ) : null}
              </span>
              {isActive ? (
                <span
                  id={tooltipId}
                  role="tooltip"
                  className={`pointer-events-none absolute z-50 w-max max-w-[min(220px,calc(100vw-32px))] rounded-[9px] border border-hairline bg-surface-3 px-3 py-2 text-left shadow-pop ${
                    tooltipBelow ? "top-[calc(100%+5px)]" : "bottom-[calc(100%+5px)]"
                  } ${tooltipAlignment}`}
                >
                  <span className="block text-[11px] font-medium text-text">{formatLong(day.date)}</span>
                  <span className="mt-0.5 block text-[10px] text-text-2">
                    {day.has_entry && day.score !== null ? (
                      <>
                        <span style={{ color: pixelColor }}>
                          {category === "mood" ? "Mood" : "Focus"} {day.score}
                        </span>
                        {" · "}{day.label}
                      </>
                    ) : (
                      "No entry"
                    )}
                  </span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
