"use client";

import { useMemo } from "react";
import { cellColor } from "@/lib/moods";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { VerticalYearGrid, type VerticalYearDay } from "./VerticalYearGrid";

interface YearGridProps {
  data: YearCalendar;
  onSelectDate: (date: string) => void;
  today?: string | null;
  selectedDate?: string | null;
}

const MOOD_COLOR = (score: number) => cellColor(score);

/**
 * Mood Year in Pixels uses the shared month-column calendar grid.
 */
export function YearGrid({ data, onSelectDate, today, selectedDate }: YearGridProps) {
  const days = useMemo<VerticalYearDay[]>(
    () =>
      data.months.flatMap((month) =>
        month.days.map((day: CalendarDay) => ({
          date: day.date,
          score: day.mood_score,
          label: day.mood_label,
          has_entry: day.has_entry,
          has_notes: day.has_notes,
        })),
      ),
    [data.months],
  );

  return (
    <VerticalYearGrid
      year={data.year}
      days={days}
      category="mood"
      colorForScore={MOOD_COLOR}
      onSelectDate={onSelectDate}
      today={today}
      selectedDate={selectedDate}
    />
  );
}
