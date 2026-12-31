import { moodColor, moodInk } from "@/lib/moods";
import type { MonthCalendar as MonthCalendarData, WeekStart } from "@/lib/types";
import { MonthPixelGrid } from "./MonthPixelGrid";

interface MonthCalendarProps {
  data: MonthCalendarData;
  weekStart: WeekStart;
  today: string | null;
  selectedDate?: string | null;
  onSelectDate: (date: string) => void;
}

export function MonthCalendar({ data, weekStart, today, selectedDate, onSelectDate }: MonthCalendarProps) {
  return (
    <MonthPixelGrid
      year={data.year}
      month={data.month}
      weekStart={weekStart}
      leadingBlanks={data.leading_blanks}
      days={data.days.map((day) => ({
        date: day.date,
        day: day.day,
        score: day.mood_score,
        label: day.mood_label,
        has_entry: day.has_entry,
        has_notes: day.has_notes,
      }))}
      category="mood"
      colorForScore={moodColor}
      inkForScore={moodInk}
      today={today}
      selectedDate={selectedDate}
      onSelectDate={onSelectDate}
    />
  );
}
