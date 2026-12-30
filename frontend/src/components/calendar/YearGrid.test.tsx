import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CalendarDay, YearCalendar } from "@/lib/types";

function buildYear(year: number, overrides: Record<string, Partial<CalendarDay>> = {}): YearCalendar {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const monthLengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const months = monthLengths.map((length, index) => {
    const month = index + 1;
    const days: CalendarDay[] = Array.from({ length }, (_, i) => {
      const dayNumber = i + 1;
      const date = `${year}-${String(month).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
      const extra = overrides[date] ?? {};
      return {
        date,
        day: dayNumber,
        weekday: (new Date(year, index, dayNumber).getDay() + 6) % 7,
        has_entry: false,
        mood_score: null,
        mood_label: null,
        mood_color: null,
        has_notes: false,
        has_title: false,
        entry_id: null,
        title: null,
        ...extra,
      };
    });
    return {
      month,
      month_name: monthNames[index],
      days_in_month: length,
      leading_blanks: (new Date(year, index, 1).getDay() + 6) % 7,
      days,
    };
  });
  const totalDays = isLeap ? 366 : 365;
  return {
    year,
    is_leap_year: isLeap,
    total_days: totalDays,
    months,
    stats: {
      average: null,
      highest: null,
      lowest: null,
      recorded_days: 0,
      total_days: totalDays,
      distribution: [],
      monthly_averages: [],
    },
  };
}

import { YearGrid } from "./YearGrid";

describe("YearGrid (Year in Pixels)", () => {
  it("renders every day of a common year and a leap year", () => {
    const onSelect = vi.fn();
    const { rerender, container } = render(<YearGrid data={buildYear(2026)} onSelectDate={onSelect} />);
    expect(container.querySelectorAll("button[data-date]")).toHaveLength(365);
    expect(screen.getByRole("heading", { name: "February" })).toBeInTheDocument();

    rerender(<YearGrid data={buildYear(2024)} onSelectDate={onSelect} />);
    const buttons2024 = container.querySelectorAll("button[data-date]");
    expect(buttons2024).toHaveLength(366);
    expect(container.querySelector('button[data-date="2024-02-29"]')).not.toBeNull();
  });

  it("uses mood colour for recorded days and neutral gray for missing days", () => {
    const data = buildYear(2026, {
      "2026-12-30": {
        has_entry: true,
        mood_score: 9,
        mood_label: "Excellent",
        mood_color: "#2EAD59",
        has_notes: true,
        entry_id: "entry-1",
      },
    });
    const { container } = render(<YearGrid data={data} onSelectDate={() => undefined} />);

    const recorded = container.querySelector('button[data-date="2026-12-30"]') as HTMLElement;
    expect(recorded).toHaveStyle({ backgroundColor: "#2EAD59" });
    expect(recorded).toHaveAccessibleName("Wednesday, 30 December 2026, mood 9 Excellent, has notes");

    const empty = container.querySelector('button[data-date="2026-12-29"]') as HTMLElement;
    expect(empty).toHaveAccessibleName("Tuesday, 29 December 2026, no entry");
    expect(empty.style.backgroundColor).toBe("var(--empty-cell)");
  });

  it("shows a tooltip on hover and opens the day on click", () => {
    const onSelect = vi.fn();
    const data = buildYear(2026, {
      "2026-06-15": {
        has_entry: true,
        mood_score: 7,
        mood_label: "Good",
        mood_color: "#9CCC65",
        has_notes: false,
        entry_id: "entry-2",
      },
    });
    const { container } = render(<YearGrid data={data} onSelectDate={onSelect} />);

    const day = container.querySelector('button[data-date="2026-06-15"]') as HTMLElement;
    fireEvent.mouseEnter(day, { clientX: 300, clientY: 400 });
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Monday, 15 June 2026");
    expect(tooltip).toHaveTextContent("7 · Good");
    expect(tooltip).not.toHaveTextContent("Has notes");

    fireEvent.mouseLeave(day);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.click(day);
    expect(onSelect).toHaveBeenCalledWith("2026-06-15");
  });

  it("shows a tooltip when a missing day receives keyboard focus", () => {
    const data = buildYear(2026);
    const { container } = render(<YearGrid data={data} onSelectDate={() => undefined} />);
    const day = container.querySelector('button[data-date="2026-01-01"]') as HTMLElement;
    fireEvent.focus(day);
    expect(screen.getByRole("tooltip")).toHaveTextContent("No entry");
  });
});
