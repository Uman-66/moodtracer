"use client";

import { memo, useCallback, useMemo, useState } from "react";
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

interface PrecomputedDay extends VerticalYearDay {
  monthIndex: number;
  dayOfMonth: number;
  weekday: number;
  formattedDate: string;
  ariaLabel: string;
  pixelColor: string;
  glowColor: string;
  ringColor: string;
  tooltipBelow: boolean;
}

const GRID_COLUMNS = "1rem repeat(12, minmax(0, 1fr))";
const DAY_ROWS = Array.from({ length: 31 }, (_, i) => i + 1);
const MONTH_HEADERS = Array.from({ length: 12 }, (_, i) => {
  const name = monthName(i + 1);
  return { index: i, name, short: name.slice(0, 3) };
});

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function dateAt(year: number, dayOffset: number): string {
  return new Date(Date.UTC(year, 0, dayOffset + 1)).toISOString().slice(0, 10);
}

function weekdayIndexUtc(isoDate: string): number {
  const y = Number(isoDate.slice(0, 4));
  const m = Number(isoDate.slice(5, 7));
  const d = Number(isoDate.slice(8, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

interface DayPixelCellProps {
  day: PrecomputedDay;
  category: "mood" | "productivity";
  isSelected: boolean;
  isToday: boolean;
  isActive: boolean;
  onHover: (date: string) => void;
  onSelect: (date: string) => void;
}

const DayPixelCell = memo(function DayPixelCell({
  day,
  category,
  isSelected,
  isToday,
  isActive,
  onHover,
  onSelect,
}: DayPixelCellProps) {
  const tooltipId = `year-pixel-tooltip-${day.date}`;

  return (
    <button
      type="button"
      data-date={day.date}
      data-month={day.monthIndex + 1}
      data-day={day.dayOfMonth}
      data-weekday={day.weekday}
      aria-label={day.ariaLabel}
      aria-describedby={isActive ? tooltipId : undefined}
      aria-pressed={isSelected || undefined}
      onClick={() => onSelect(day.date)}
      onMouseEnter={() => onHover(day.date)}
      onFocus={() => onHover(day.date)}
      className="year-pixel relative flex min-h-5 min-w-0 w-full items-center justify-center justify-self-center rounded-full hover:z-20 focus-visible:z-20"
      style={isActive ? { zIndex: 40 } : undefined}
    >
      <span
        data-year-pixel
        aria-hidden="true"
        className={`pixel-tile relative flex size-[clamp(11px,2.8vw,14px)] items-center justify-center rounded-full transition-opacity duration-150 ease-out ${
          isSelected
            ? "ring-2 ring-accent ring-offset-1 ring-offset-bg"
            : isToday
              ? "ring-1 ring-text ring-offset-1 ring-offset-bg"
              : ""
        }`}
        style={{
          backgroundColor: day.pixelColor,
          outline: isActive ? `2px solid ${day.ringColor}` : undefined,
          outlineOffset: isActive ? "1.5px" : undefined,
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
            day.tooltipBelow ? "top-[calc(100%+8px)]" : "bottom-[calc(100%+8px)]"
          } ${
            day.monthIndex === 0
              ? "left-0"
              : day.monthIndex === 11
                ? "right-0"
                : "left-1/2 -translate-x-1/2"
          }`}
        >
          <span className="block text-[11px] font-medium text-text">{day.formattedDate}</span>
          <span className="mt-0.5 block text-[10px] text-text-2">
            {day.has_entry ? (
              <>
                <span style={{ color: day.glowColor }}>
                  {category === "mood" ? "Mood" : "Focus"} {day.score}
                </span>
                {" · "}
                {day.label}
              </>
            ) : (
              "No entry"
            )}
          </span>
        </span>
      ) : null}
    </button>
  );
});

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

  const { dayByDate, monthBuckets, recordedCount, totalDays, latestRecorded } = useMemo(() => {
    const inputMap = new Map<string, VerticalYearDay>();
    for (const day of days) inputMap.set(day.date, day);

    const total = daysInYear(year);
    const byDate = new Map<string, PrecomputedDay>();
    const buckets: Map<number, PrecomputedDay>[] = Array.from({ length: 12 }, () => new Map());
    let recorded = 0;
    let latest: PrecomputedDay | null = null;

    for (let index = 0; index < total; index++) {
      const date = dateAt(year, index);
      const raw = inputMap.get(date);
      const hasEntry = Boolean(raw?.has_entry);
      const score = hasEntry ? (raw?.score ?? null) : null;
      const label = hasEntry ? (raw?.label ?? null) : null;
      const hasNotes = Boolean(raw?.has_notes);
      const monthIndex = Number(date.slice(5, 7)) - 1;
      const dayOfMonth = Number(date.slice(8, 10));
      const formattedDate = formatLong(date);
      const scoreLabel = hasEntry ? `${category} ${score}, ${label}` : `no ${category} entry`;
      const color = hasEntry && score !== null ? colorForScore(score) : null;

      const cell: PrecomputedDay = {
        date,
        score,
        label,
        has_entry: hasEntry,
        has_notes: hasNotes,
        monthIndex,
        dayOfMonth,
        weekday: weekdayIndexUtc(date),
        formattedDate,
        ariaLabel: `${formattedDate}, ${scoreLabel}${hasNotes ? ", has notes" : ""}`,
        pixelColor: color ?? "var(--empty-cell)",
        glowColor: color ?? "#c1d9e6",
        ringColor: color ?? "var(--text-2)",
        tooltipBelow: dayOfMonth <= 2,
      };

      byDate.set(date, cell);
      buckets[monthIndex].set(dayOfMonth, cell);
      if (hasEntry) {
        recorded++;
        latest = cell;
      }
    }

    return {
      dayByDate: byDate,
      monthBuckets: buckets,
      recordedCount: recorded,
      totalDays: total,
      latestRecorded: latest,
    };
  }, [days, year, category, colorForScore]);

  const handleHover = useCallback((date: string) => {
    setActiveDate(date);
  }, []);

  const handleSelect = useCallback(
    (date: string) => {
      setActiveDate(date);
      onSelectDate(date);
    },
    [onSelectDate],
  );

  const readoutDay = (activeDate ? dayByDate.get(activeDate) : undefined) ?? latestRecorded;

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div
        className="grid gap-x-px pb-1 sm:gap-x-1"
        style={{ gridTemplateColumns: GRID_COLUMNS }}
        aria-hidden="true"
      >
        <span className="text-right font-mono text-[8px] text-muted sm:text-[9px]">Day</span>
        {MONTH_HEADERS.map((month) => (
          <span
            key={month.name}
            className="truncate text-center font-mono text-[8px] text-text-2 sm:text-[10px]"
            title={month.name}
          >
            {month.short}
          </span>
        ))}
      </div>

      <div
        role="group"
        aria-label={`${year}${category === "mood" ? "" : " productivity"} Year in Pixels: ${recordedCount} of ${totalDays} days recorded`}
        className="pixel-grid space-y-0"
        onMouseLeave={() => setActiveDate(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveDate(null);
        }}
      >
        {DAY_ROWS.map((dayOfMonth) => (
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
            {MONTH_HEADERS.map((month) => {
              const day = monthBuckets[month.index].get(dayOfMonth);
              if (!day) {
                return <span key={month.name} className="h-0 w-0" aria-hidden="true" />;
              }
              return (
                <DayPixelCell
                  key={day.date}
                  day={day}
                  category={category}
                  isSelected={selectedDate === day.date}
                  isToday={today === day.date}
                  isActive={activeDate === day.date}
                  onHover={handleHover}
                  onSelect={handleSelect}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div
        role="status"
        aria-live="polite"
        className="mt-4 flex min-h-[18px] flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] leading-relaxed text-muted"
      >
        {readoutDay ? (
          <>
            <span className="text-text-2">{readoutDay.formattedDate}</span>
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
