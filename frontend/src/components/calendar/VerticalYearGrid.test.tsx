import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PRODUCTIVITY_LEVELS, productivityColor } from "@/lib/productivity";
import { VerticalYearGrid } from "./VerticalYearGrid";

describe("VerticalYearGrid", () => {
  it("renders calendar months in columns with valid dates and leap days", () => {
    const { container, rerender } = render(
      <VerticalYearGrid year={2026} days={[]} category="productivity" colorForScore={productivityColor} onSelectDate={() => undefined} />,
    );
    expect(container.querySelectorAll("button[data-date]")).toHaveLength(365);
    expect(container.querySelector('button[data-date="2026-01-01"]')).toHaveAttribute("data-weekday", "4");
    expect(container.querySelector('button[data-date="2026-12-31"]')).toHaveAttribute("data-weekday", "4");
    expect(container.querySelector('button[data-date="2026-04-31"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-day-row="1"]')?.children).toHaveLength(13);

    rerender(
      <VerticalYearGrid year={2024} days={[]} category="productivity" colorForScore={productivityColor} onSelectDate={() => undefined} />,
    );
    expect(container.querySelectorAll("button[data-date]")).toHaveLength(366);
    expect(container.querySelector('button[data-date="2024-02-29"]')).toHaveAttribute("data-day", "29");
    expect(container.querySelector('button[data-date="2024-02-30"]')).not.toBeInTheDocument();
    expect(screen.getByText("Feb")).toBeInTheDocument();
  });

  it("shows independent productivity colors, neutral missing days, tooltips and click-through", () => {
    const onSelect = vi.fn();
    const day = {
      date: "2026-01-01",
      score: 8,
      label: PRODUCTIVITY_LEVELS[7].label,
      has_entry: true,
      has_notes: true,
    };
    const { container } = render(
      <VerticalYearGrid
        year={2026}
        days={[
          day,
          {
            date: "2026-01-03",
            score: 10,
            label: PRODUCTIVITY_LEVELS[9].label,
            has_entry: true,
          },
        ]}
        category="productivity"
        colorForScore={productivityColor}
        onSelectDate={onSelect}
      />,
    );
    const recorded = container.querySelector('button[data-date="2026-01-01"]') as HTMLButtonElement;
    const missing = container.querySelector('button[data-date="2026-01-02"]') as HTMLButtonElement;
    const recordedPixel = recorded.querySelector("[data-year-pixel]") as HTMLElement;
    const missingPixel = missing.querySelector("[data-year-pixel]") as HTMLElement;
    expect(recordedPixel).toHaveStyle({ backgroundColor: PRODUCTIVITY_LEVELS[7].color });
    expect(recorded.getAttribute("aria-label")).toContain("productivity 8");
    expect(missingPixel.style.backgroundColor).toBe("var(--empty-cell)");
    expect(recorded.className).toContain("min-h-5");
    expect(recorded.className).toContain("rounded-full");
    expect(recordedPixel.className).toContain("size-[clamp(11px,2.8vw,14px)]");
    expect(recordedPixel.className).toContain("rounded-full");
    expect(container.querySelector('button[data-date="2026-01-03"] [data-year-pixel]')).toHaveStyle({
      backgroundColor: PRODUCTIVITY_LEVELS[9].color,
    });
    fireEvent.mouseEnter(recorded);
    expect(recordedPixel.style.transform).toBe("");
    expect(missingPixel.style.transform).toBe("");
    expect(recordedPixel.style.outline).toContain("2px solid");
    expect(missingPixel.style.outline).toBe("");
    expect(
      container.querySelector<HTMLElement>('button[data-date="2026-04-30"] [data-year-pixel]')?.style.transform,
    ).toBe("");
    expect(
      container.querySelector<HTMLElement>('button[data-date="2026-04-30"] [data-year-pixel]')?.style.outline,
    ).toBe("");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Focus 8");
    fireEvent.click(recorded);
    expect(onSelect).toHaveBeenCalledWith("2026-01-01");
    fireEvent.mouseEnter(missing);
    expect(screen.getByRole("tooltip")).toHaveTextContent("No entry");
  });
});
