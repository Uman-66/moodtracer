import { cellColor } from "@/lib/moods";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { VerticalYearGrid } from "./VerticalYearGrid";

interface YearGridProps {
  data: YearCalendar;
  onSelectDate: (date: string) => void;
  today?: string | null;
  selectedDate?: string | null;
}

/**
 * Mood Year in Pixels uses the shared month-column calendar grid.
 */
export function YearGrid({ data, onSelectDate, today, selectedDate }: YearGridProps) {
  return (
    <VerticalYearGrid
      year={data.year}
      days={data.months.flatMap((month) =>
        month.days.map((day: CalendarDay) => ({
          date: day.date,
          score: day.mood_score,
          label: day.mood_label,
          has_entry: day.has_entry,
          has_notes: day.has_notes,
        })),
      )}
      category="mood"
      colorForScore={(score) => cellColor(score)}
      onSelectDate={onSelectDate}
      today={today}
      selectedDate={selectedDate}
    />
  );
}
