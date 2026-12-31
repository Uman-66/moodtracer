import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MonthCalendar as MonthCalendarData } from "@/lib/types";
import { MonthCalendar } from "./MonthCalendar";

function december2026(): MonthCalendarData {
  const days = Array.from({ length: 31 }, (_, index) => {
    const day = index + 1;
    const date = `2026-12-${String(day).padStart(2, "0")}`;
    const recorded = day === 30;
    return {
      date,
      day,
      weekday: (new Date(2026, 11, day).getDay() + 6) % 7,
      has_entry: recorded,
      mood_score: recorded ? (9 as const) : null,
      mood_label: recorded ? "Excellent" : null,
      mood_color: recorded ? "#2EAD59" : null,
      has_notes: recorded,
      has_title: false,
      entry_id: recorded ? "e1" : null,
      title: null,
    };
  });
  return {
    year: 2026,
    month: 12,
    week_start: "monday",
    first_weekday: 1,
    leading_blanks: 1,
    days_in_month: 31,
    days,
    stats: {
      average: 9,
      highest: { mood_score: 9, dates: ["2026-12-30"], count: 1 },
      lowest: { mood_score: 9, dates: ["2026-12-30"], count: 1 },
      recorded_days: 1,
      total_days: 31,
      missing_days: 30,
      distribution: [],
    },
  };
}

describe("MonthCalendar", () => {
  it("renders 31 days aligned to a Monday-first week", () => {
    const { container } = render(
      <MonthCalendar data={december2026()} weekStart="monday" today="2026-12-30" onSelectDate={() => undefined} />,
    );
    const dayButtons = container.querySelectorAll("button[data-date]");
    expect(dayButtons).toHaveLength(31);
    expect(dayButtons[0]).toHaveAttribute("data-date", "2026-12-01");
    expect(dayButtons[30]).toHaveAttribute("data-date", "2026-12-31");
    // one leading blank before Tuesday 1 Dec
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(1);
  });

  it("shows mood colours for recorded days and neutral for missing days with accessible labels", () => {
    const { container } = render(
      <MonthCalendar data={december2026()} weekStart="monday" today="2026-12-30" onSelectDate={() => undefined} />,
    );
    const recorded = container.querySelector('button[data-date="2026-12-30"]') as HTMLElement;
    const recordedPixel = recorded.querySelector("[data-month-pixel]") as HTMLElement;
    expect(recordedPixel).toHaveStyle({ backgroundColor: "#2EAD59" });
    expect(recordedPixel).toHaveClass("pixel-tile");
    expect(recorded).toHaveAccessibleName("Wednesday, 30 December 2026, mood 9 Excellent, has notes");
    expect(within(recorded).getByText("30")).toBeInTheDocument();

    const missing = container.querySelector('button[data-date="2026-12-29"]') as HTMLElement;
    expect(missing).toHaveAccessibleName("Tuesday, 29 December 2026, no entry");
    expect((missing.querySelector("[data-month-pixel]") as HTMLElement).style.backgroundColor).toBe("var(--empty-cell)");
  });

  it("highlights the hovered day without zooming or moving nearby pixels", () => {
    const { container } = render(
      <MonthCalendar data={december2026()} weekStart="monday" today="2026-12-30" onSelectDate={() => undefined} />,
    );
    const active = container.querySelector('button[data-date="2026-12-30"]') as HTMLElement;
    const neighbor = container.querySelector('button[data-date="2026-12-29"]') as HTMLElement;
    const distant = container.querySelector('button[data-date="2026-12-01"]') as HTMLElement;
    const pixel = (button: HTMLElement) => button.querySelector("[data-month-pixel]") as HTMLElement;

    fireEvent.mouseEnter(active);
    expect(pixel(active).style.transform).toBe("");
    expect(pixel(neighbor).style.transform).toBe("");
    expect(pixel(distant).style.transform).toBe("");
    expect(pixel(active).style.outline).toContain("2px solid");
    expect(pixel(neighbor).style.outline).toBe("");
    expect(pixel(distant).style.outline).toBe("");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Mood 9 · Excellent");
  });

  it("opens the selected date when a day is clicked", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { container } = render(
      <MonthCalendar data={december2026()} weekStart="monday" today="2026-12-30" onSelectDate={onSelect} />,
    );
    await user.click(container.querySelector('button[data-date="2026-12-05"]') as HTMLElement);
    expect(onSelect).toHaveBeenCalledWith("2026-12-05");
  });
});
