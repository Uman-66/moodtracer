import type { CalendarDay, DaySummary } from "@/lib/types";
import { formatLong } from "@/lib/dates";

export function dayAriaLabel(day: CalendarDay): string {
  if (!day.has_entry) return `${formatLong(day.date)}, no entry`;
  const notes = day.has_notes ? ", has notes" : "";
  return `${formatLong(day.date)}, mood ${day.mood_score} ${day.mood_label}${notes}`;
}

export function dayTooltipText(day: CalendarDay): string {
  if (!day.has_entry) return `${formatLong(day.date)} — No entry`;
  return `${formatLong(day.date)} — ${day.mood_score} ${day.mood_label}${day.has_notes ? " · Has notes" : ""}`;
}

export function summaryDatesLabel(summary: DaySummary | null, max = 3): string {
  if (!summary) return "—";
  const shown = summary.dates.slice(0, max);
  const rest = summary.dates.length - shown.length;
  return `${shown.join(", ")}${rest > 0 ? ` +${rest} more` : ""}`;
}
