import type { WeekStart } from "./types";

/**
 * All date helpers work on the local calendar date (yyyy-mm-dd strings) so a
 * selected day never shifts because of UTC conversion.
 */
export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, amount: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12 + 12) % 12 + 1 };
}

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? "";
}

/** Monday = 0 ... Sunday = 6 for an ISO date. */
export function weekdayIndex(iso: string): number {
  return (parseISODate(iso).getDay() + 6) % 7;
}

export function weekdayShort(iso: string): string {
  return WEEKDAY_SHORT[weekdayIndex(iso)];
}

export function weekdayLong(iso: string): string {
  return WEEKDAY_LONG[weekdayIndex(iso)];
}

export function formatLong(iso: string): string {
  const date = parseISODate(iso);
  return `${WEEKDAY_LONG[(date.getDay() + 6) % 7]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMedium(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getDate()} ${monthName(date.getMonth() + 1).slice(0, 3)} ${date.getFullYear()}`;
}

export function formatShort(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getDate()} ${monthName(date.getMonth() + 1).slice(0, 3)}`;
}

export function formatMonthYear(year: number, month: number): string {
  return `${monthName(month)} ${year}`;
}

export function relativeDayLabel(iso: string, today: string): string {
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  if (iso === addDays(today, 1)) return "Tomorrow";
  return formatMedium(iso);
}

/** Ordered weekday headers according to the week-start preference. */
export function weekdayOrder(weekStart: WeekStart): { short: string; long: string }[] {
  const mondayFirst = WEEKDAY_SHORT.map((short, i) => ({ short, long: WEEKDAY_LONG[i] }));
  return weekStart === "sunday" ? [mondayFirst[6], ...mondayFirst.slice(0, 6)] : mondayFirst;
}

export function startOfWeek(iso: string, weekStart: WeekStart): string {
  const offset = weekStart === "sunday" ? 6 : 0;
  const diff = (weekdayIndex(iso) - offset + 7) % 7;
  return addDays(iso, -diff);
}

export function weekRangeLabel(startIso: string, endIso: string): string {
  const start = parseISODate(startIso);
  const end = parseISODate(endIso);
  if (start.getFullYear() === end.getFullYear()) {
    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()}–${end.getDate()} ${monthName(end.getMonth() + 1)} ${end.getFullYear()}`;
    }
    return `${start.getDate()} ${monthName(start.getMonth() + 1).slice(0, 3)} – ${end.getDate()} ${monthName(end.getMonth() + 1).slice(0, 3)} ${end.getFullYear()}`;
  }
  return `${formatMedium(startIso)} – ${formatMedium(endIso)}`;
}

export function timestampLabel(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return "";
  const day = toISODate(date);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${formatMedium(day)}, ${time}`;
}

export function greeting(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
