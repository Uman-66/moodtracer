import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PRODUCTIVITY_LEVELS } from "@/lib/productivity";
import type { ProductivityEntry } from "@/lib/types";
import { ProductivityMonthCalendar } from "./ProductivityMonthCalendar";

function entry(date: string, score: number): ProductivityEntry {
  return {
    id: date,
    entry_date: date,
    score: score as ProductivityEntry["score"],
    title: null,
    notes: null,
    created_at: `${date}T12:00:00`,
    updated_at: `${date}T12:00:00`,
  };
}

describe("ProductivityMonthCalendar", () => {
  it("keeps leap-day dates aligned, shows productivity-only values, and selects the real date", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <ProductivityMonthCalendar
        year={2024}
        month={2}
        weekStart="monday"
        entries={[entry("2024-02-29", 8)]}
        today="2024-02-29"
        onSelectDate={onSelect}
      />,
    );
    const leapDay = container.querySelector('button[data-date="2024-02-29"]') as HTMLButtonElement;
    const missingDay = container.querySelector('button[data-date="2024-02-28"]') as HTMLButtonElement;

    expect(container.querySelectorAll("button[data-date]")).toHaveLength(29);
    expect(container.querySelector('button[data-date="2024-02-01"]')).toHaveAttribute("data-weekday", "4");
    expect(leapDay).toHaveAttribute("aria-label", "Thursday, 29 February 2024, productivity 8 Very focused");
    expect(leapDay.querySelector("[data-month-pixel]")).toHaveStyle({
      backgroundColor: PRODUCTIVITY_LEVELS[7].color,
    });
    expect((missingDay.querySelector("[data-month-pixel]") as HTMLElement).style.backgroundColor).toBe("var(--empty-cell)");

    fireEvent.mouseEnter(leapDay);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Focus 8 · Very focused");
    fireEvent.click(leapDay);
    expect(onSelect).toHaveBeenCalledWith("2024-02-29");
  });
});
