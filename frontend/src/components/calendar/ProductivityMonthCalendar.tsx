"use client";

import { useMemo } from "react";
import { MonthPixelGrid, type MonthPixelDay } from "./MonthPixelGrid";
import { getProductivityLevel, productivityColor, productivityInk } from "@/lib/productivity";
import type { ProductivityEntry, WeekStart } from "@/lib/types";

interface ProductivityMonthCalendarProps {
  year: number;
  month: number;
  weekStart: WeekStart;
  entries: ProductivityEntry[];
  today: string | null;
  selectedDate?: string | null;
  onSelectDate: (date: string) => void;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function weekdayAt(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function ProductivityMonthCalendar({
  year,
  month,
  weekStart,
  entries,
  today,
  selectedDate,
  onSelectDate,
}: ProductivityMonthCalendarProps) {
  const { days, leadingBlanks } = useMemo(() => {
    const entryByDate = new Map(entries.map((entry) => [entry.entry_date, entry]));
    const count = daysInMonth(year, month);
    const firstWeekday = weekdayAt(year, month, 1);
    const blanks = weekStart === "sunday" ? firstWeekday : (firstWeekday + 6) % 7;
    const monthDays: MonthPixelDay[] = Array.from({ length: count }, (_, index) => {
      const day = index + 1;
      const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const entry = entryByDate.get(date);
      return {
        date,
        day,
        score: entry?.score ?? null,
        label: entry ? getProductivityLevel(entry.score).label : null,
        has_entry: Boolean(entry),
        has_notes: Boolean(entry?.notes),
      };
    });
    return { days: monthDays, leadingBlanks: blanks };
  }, [entries, month, weekStart, year]);

  return (
    <MonthPixelGrid
      year={year}
      month={month}
      weekStart={weekStart}
      leadingBlanks={leadingBlanks}
      days={days}
      category="productivity"
      colorForScore={productivityColor}
      inkForScore={productivityInk}
      today={today}
      selectedDate={selectedDate}
      onSelectDate={onSelectDate}
    />
  );
}
