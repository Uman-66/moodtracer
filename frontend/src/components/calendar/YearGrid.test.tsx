import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CalendarDay, YearCalendar } from "@/lib/types";
import { YearGrid } from "./YearGrid";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function buildYear(year: number, overrides: Record<string, Partial<CalendarDay>> = {}): YearCalendar {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const monthLengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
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
      month_name: MONTH_NAMES[index],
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

describe("YearGrid (continuous Year in Pixels)", () => {
  it("renders every day of the year in one continuous grid, in date order", () => {
    const { container, rerender } = render(<YearGrid data={buildYear(2026)} onSelectDate={() => undefined} />);
    const buttons2026 = Array.from(container.querySelectorAll<HTMLElement>("button[data-date]"));
    expect(buttons2026).toHaveLength(365);
    expect(buttons2026[0]).toHaveAttribute("data-date", "2026-01-01");
    expect(buttons2026[364]).toHaveAttribute("data-date", "2026-12-31");

    // One grid (not 12 separate month charts), week columns with 7 weekday rows.
    const grids = container.querySelectorAll("[role=group]");
    expect(grids).toHaveLength(1);
    const grid = grids[0] as HTMLElement;
    expect(grid.style.gridAutoFlow).toBe("column");
    expect(grid.style.gridTemplateRows).toContain("repeat(7");
    // 2026 starts on Thursday: 3 blanks + 365 days = 368 slots = 53 weeks x 7 rows.
    expect(grid.children).toHaveLength(53 * 7);
    expect(buttons2026[0]).toHaveAttribute("aria-label", expect.stringContaining("1 January 2026"));

    rerender(<YearGrid data={buildYear(2024)} onSelectDate={() => undefined} />);
    const buttons2024 = container.querySelectorAll("button[data-date]");
    expect(buttons2024).toHaveLength(366);
    expect(container.querySelector('button[data-date="2024-02-29"]')).not.toBeNull();
    expect(container.querySelector('button[data-date="2024-12-31"]')).not.toBeNull();
    expect((grids[0] as HTMLElement).children).toHaveLength(53 * 7);
  });

  it("labels the months once along the top and the weekdays on the left", () => {
    render(<YearGrid data={buildYear(2026)} onSelectDate={() => undefined} />);
    for (const name of MONTH_NAMES) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(screen.getByText("Wed")).toBeInTheDocument();
    expect(screen.getByText("Fri")).toBeInTheDocument();
  });

  it("uses the mood colour for recorded days and neutral gray for missing days", () => {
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

  it("shows date, mood score, label and note availability in the readout, and opens the day on click", () => {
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
    fireEvent.mouseEnter(day);
    const readout = screen.getByRole("status");
    expect(readout).toHaveTextContent("Monday, 15 June 2026");
    expect(readout).toHaveTextContent("Good, 7 of 10");
    expect(readout).toHaveTextContent("No notes");
    expect(readout).not.toHaveTextContent("Has notes");

    fireEvent.click(day);
    expect(onSelect).toHaveBeenCalledWith("2026-06-15");
  });

  it("lifts the cells near the pointer and leaves far days still", () => {
    const data = buildYear(2026, {
      "2026-06-15": { has_entry: true, mood_score: 7, mood_label: "Good", mood_color: "#9CCC65" },
    });
    const { container } = render(<YearGrid data={data} onSelectDate={() => undefined} />);
    const day = container.querySelector('button[data-date="2026-06-15"]') as HTMLElement;
    const neighbour = container.querySelector('button[data-date="2026-06-16"]') as HTMLElement;
    const far = container.querySelector('button[data-date="2026-01-01"]') as HTMLElement;

    fireEvent.mouseEnter(day);
    expect(day.style.transform).toMatch(/translateY/);
    expect(neighbour.style.transform).toMatch(/translateY/);
    expect(far.style.transform).toBe("");
  });

  it("updates the readout when a missing day receives keyboard focus", () => {
    const data = buildYear(2026);
    const { container } = render(<YearGrid data={data} onSelectDate={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("No days recorded yet");
    const day = container.querySelector('button[data-date="2026-01-01"]') as HTMLElement;
    fireEvent.focus(day);
    const readout = screen.getByRole("status");
    expect(readout).toHaveTextContent("Thursday, 1 January 2026");
    expect(readout).toHaveTextContent("No entry");
  });

  it("marks today and the selected day", () => {
    const { container } = render(
      <YearGrid data={buildYear(2026)} today="2026-12-30" selectedDate="2026-12-05" onSelectDate={() => undefined} />,
    );
    const today = container.querySelector('button[data-date="2026-12-30"]') as HTMLElement;
    const selected = container.querySelector('button[data-date="2026-12-05"]') as HTMLElement;
    expect(today.className).toContain("ring-text");
    expect(selected.className).toContain("ring-accent");
    expect(selected).toHaveAttribute("aria-pressed", "true");
  });
});
