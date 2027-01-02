"use client";

import { formatMonthYear, monthName } from "@/lib/dates";
import type { TaskMonthProgress } from "@/lib/types";

interface TaskYearChartProps {
  year: number;
  months: TaskMonthProgress[];
  selectedMonth: string | null;
  onSelectMonth: (month: string) => void;
}

/**
 * Twelve month columns for one calendar year. Bar height shows the share of
 * tasks done; the label above each bar shows done/total for that month.
 */
export function TaskYearChart({ year, months, selectedMonth, onSelectMonth }: TaskYearChartProps) {
  const totalDone = months.reduce((sum, item) => sum + item.done, 0);
  const totalTasks = months.reduce((sum, item) => sum + item.total, 0);
  const yearPercent = totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="font-display text-[24px] leading-none tabular-nums text-text sm:text-[28px]">
          {totalDone} of {totalTasks} tasks done in {year}
        </p>
        <p className="font-mono text-[12px] tabular-nums text-text-2">{yearPercent}%</p>
      </div>

      <div
        role="group"
        aria-label={`Tasks done by month in ${year}`}
        className="mt-6 grid grid-cols-12 items-end gap-0.5 sm:gap-2"
      >
        {months.map((item) => {
          const monthNumber = Number(item.month.slice(5, 7));
          const label = formatMonthYear(year, monthNumber);
          const empty = item.total === 0;
          const percent = empty ? 0 : Math.round((item.done / item.total) * 100);
          const selected = selectedMonth === item.month;
          const accessibleLabel = empty
            ? `${label}: no tasks`
            : `${label}: ${item.done} of ${item.total} tasks done`;

          return (
            <button
              key={item.month}
              type="button"
              onClick={() => onSelectMonth(item.month)}
              aria-label={accessibleLabel}
              aria-current={selected ? "true" : undefined}
              title={accessibleLabel}
              className={`flex min-w-0 flex-col items-center gap-1.5 rounded-[10px] pb-1.5 pt-2 transition-colors ${
                selected ? "bg-accent/10" : "hover-surface"
              }`}
            >
              <span
                className={`whitespace-nowrap font-mono text-[8px] leading-none tabular-nums sm:text-[10px] ${
                  empty ? "text-muted" : selected ? "text-accent" : "text-text-2"
                }`}
              >
                {empty ? "–" : `${item.done}/${item.total}`}
              </span>
              <span className="relative flex h-24 w-full items-end justify-center sm:h-32" aria-hidden="true">
                <span className="absolute inset-0 rounded-t-[4px] bg-surface-2/70" />
                {empty ? null : (
                  <span
                    className={`relative w-full max-w-3.5 rounded-t-[4px] transition-[height] duration-300 sm:max-w-4 ${
                      selected ? "bg-accent" : "bg-accent/75"
                    }`}
                    style={{ height: `${Math.max(percent, 4)}%` }}
                  />
                )}
              </span>
              <span
                className={`text-[9.5px] leading-none sm:text-[10.5px] ${
                  selected ? "font-semibold text-text" : "text-muted"
                }`}
              >
                {monthName(monthNumber).slice(0, 3)}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 border-t border-hairline pt-3 text-[11px] text-muted">
        Bar height shows how many tasks are done. Tap a month to open it.
      </p>
    </div>
  );
}
