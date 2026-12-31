"use client";

import { useMemo, useState } from "react";
import { formatLong, monthName } from "@/lib/dates";

export interface VerticalYearDay {
  date: string;
  score: number | null;
  label: string | null;
  has_entry: boolean;
  has_notes?: boolean;
}

interface VerticalYearGridProps {
  year: number;
  days: VerticalYearDay[];
  category: "mood" | "productivity";
  colorForScore: (score: number) => string;
  onSelectDate: (date: string) => void;
  today?: string | null;
  selectedDate?: string | null;
}

const GRID_COLUMNS = "1rem repeat(12, minmax(0, 1fr))";

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function dateAt(year: number, dayOffset: number): string {
  return new Date(Date.UTC(year, 0, dayOffset + 1)).toISOString().slice(0, 10);
}

function weekdayIndex(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00.000Z`).getUTCDay();
}

export function VerticalYearGrid({
  year,
  days,
  category,
  colorForScore,
  onSelectDate,
  today,
  selectedDate,
}: VerticalYearGridProps) {
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const yearDays = useMemo(() => {
    const dayMap = new Map(days.map((day) => [day.date, day]));
    return Array.from({ length: daysInYear(year) }, (_, index) => {
      const date = dateAt(year, index);
      return (
        dayMap.get(date) ?? {
          date,
          score: null,
          label: null,
          has_entry: false,
          has_notes: false,
        }
      );
    });
  }, [days, year]);

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, monthIndex) => {
        const daysByDate = new Map(
          yearDays
            .filter((day) => Number(day.date.slice(5, 7)) === monthIndex + 1)
            .map((day) => [Number(day.date.slice(8, 10)), day]),
        );
        return {
          name: monthName(monthIndex + 1),
          days: daysByDate,
        };
      }),
    [yearDays],
  );

  const latestRecorded = useMemo(
    () => [...yearDays].reverse().find((day) => day.has_entry) ?? null,
    [yearDays],
  );
  const readoutDay = yearDays.find((day) => day.date === activeDate) ?? latestRecorded;
  const activeMonthIndex = activeDate ? Number(activeDate.slice(5, 7)) - 1 : null;
  const activeDayOfMonth = activeDate ? Number(activeDate.slice(8, 10)) : null;

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div
        className="grid gap-x-px pb-1 sm:gap-x-1"
        style={{ gridTemplateColumns: GRID_COLUMNS }}
        aria-hidden="true"
      >
        <span className="text-right font-mono text-[8px] text-muted sm:text-[9px]">Day</span>
        {months.map((month) => (
          <span
            key={month.name}
            className="truncate text-center font-mono text-[8px] text-text-2 sm:text-[10px]"
            title={month.name}
          >
            {month.name.slice(0, 3)}
          </span>
        ))}
      </div>

      <div
        role="group"
        aria-label={`${year}${category === "mood" ? "" : " productivity"} Year in Pixels: ${yearDays.filter((day) => day.has_entry).length} of ${yearDays.length} days recorded`}
        className="pixel-grid space-y-0"
        onMouseLeave={() => setActiveDate(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveDate(null);
        }}
      >
        {Array.from({ length: 31 }, (_, dayIndex) => {
          const dayOfMonth = dayIndex + 1;
          return (
            <div
              key={dayOfMonth}
              data-day-row={dayOfMonth}
              className="grid items-center gap-x-px sm:gap-x-1"
              style={{ gridTemplateColumns: GRID_COLUMNS }}
            >
              <span
                className="text-right font-mono text-[8px] leading-none tabular-nums text-muted sm:text-[9px]"
                aria-hidden="true"
              >
                {dayOfMonth}
              </span>
              {months.map((month, monthIndex) => {
                const day = month.days.get(dayOfMonth);
                if (!day) {
                  return <span key={month.name} className="h-0 w-0" aria-hidden="true" />;
                }

                const isSelected = selectedDate === day.date;
                const isToday = today === day.date;
                const isActive = activeDate === day.date;
                const distanceFromActive =
                  activeMonthIndex === null || activeDayOfMonth === null
                    ? Number.POSITIVE_INFINITY
                    : Math.hypot(monthIndex - activeMonthIndex, dayOfMonth - activeDayOfMonth);
                const waveStrength = Math.max(0, 1 - distanceFromActive / 3);
                const scoreLabel = day.has_entry ? `${category} ${day.score}, ${day.label}` : `no ${category} entry`;
                const pixelColor =
                  day.has_entry && day.score !== null ? colorForScore(day.score) : "var(--empty-cell)";
                const glowColor = day.has_entry && day.score !== null ? colorForScore(day.score) : "#c1d9e6";
                const tooltipId = `year-pixel-tooltip-${day.date}`;
                const dateTooltipBelow = dayOfMonth <= 2;
                const pixelScale = isActive ? 1.7 : 1 + waveStrength * 0.38;
                const pixelLift = isActive ? 2 : waveStrength * 1.2;

                return (
                  <button
                    key={day.date}
                    type="button"
                    data-date={day.date}
                    data-month={monthIndex + 1}
                    data-day={dayOfMonth}
                    data-weekday={weekdayIndex(day.date)}
                    aria-label={`${formatLong(day.date)}, ${scoreLabel}${day.has_notes ? ", has notes" : ""}`}
                    aria-describedby={isActive ? tooltipId : undefined}
                    aria-pressed={isSelected || undefined}
                    onClick={() => {
                      setActiveDate(day.date);
                      onSelectDate(day.date);
                    }}
                    onMouseEnter={() => setActiveDate(day.date)}
                    onFocus={() => setActiveDate(day.date)}
                    className="year-pixel relative flex min-h-5 min-w-0 w-full items-center justify-center justify-self-center rounded-full hover:z-20 focus-visible:z-20"
                    style={{
                      zIndex: isActive ? 40 : waveStrength > 0 ? Math.round(10 + waveStrength * 15) : undefined,
                    }}
                  >
                    <span
                      data-year-pixel
                      aria-hidden="true"
                      className={`pixel-tile relative flex size-[clamp(11px,2.8vw,14px)] items-center justify-center rounded-full transition-[transform,filter,box-shadow] duration-300 ease-[cubic-bezier(.2,.8,.2,1.15)] ${
                        isSelected
                          ? "ring-2 ring-accent ring-offset-1 ring-offset-bg"
                          : isToday
                            ? "ring-1 ring-text ring-offset-1 ring-offset-bg"
                            : ""
                      }`}
                      style={{
                        backgroundColor: pixelColor,
                        transform:
                          isActive || waveStrength > 0
                            ? `scale(${Number(pixelScale.toFixed(2))}) translateY(-${Number(pixelLift.toFixed(2))}px)`
                            : undefined,
                        transformOrigin: "center",
                        filter: isActive
                          ? "brightness(1.12) saturate(1.08)"
                          : waveStrength > 0
                            ? "brightness(1.06) saturate(1.03)"
                            : undefined,
                        boxShadow: isActive
                          ? `0 4px 9px -2px ${glowColor}bb, 0 0 13px ${glowColor}66`
                          : waveStrength > 0
                            ? `0 2px 7px -4px ${glowColor}aa`
                            : undefined,
                      }}
                    >
                      {day.has_entry && day.has_notes ? (
                        <span aria-hidden="true" className="absolute right-px top-px size-[3px] rounded-full bg-white/80" />
                      ) : null}
                    </span>
                    {isActive ? (
                      <span
                        id={tooltipId}
                        role="tooltip"
                        className={`pointer-events-none absolute z-50 w-max max-w-[min(220px,calc(100vw-32px))] rounded-[9px] border border-hairline bg-surface-3 px-3 py-2 text-left shadow-pop ${
                          dateTooltipBelow ? "top-[calc(100%+8px)]" : "bottom-[calc(100%+8px)]"
                        } ${
                          monthIndex === 0
                            ? "left-0"
                            : monthIndex === 11
                              ? "right-0"
                              : "left-1/2 -translate-x-1/2"
                        }`}
                      >
                        <span className="block text-[11px] font-medium text-text">{formatLong(day.date)}</span>
                        <span className="mt-0.5 block text-[10px] text-text-2">
                          {day.has_entry ? (
                            <>
                              <span style={{ color: glowColor }}>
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
          );
        })}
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
                  {category === "mood" ? "Mood" : "Productivity"} {readoutDay.score}, {readoutDay.label}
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
