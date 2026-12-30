import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MOODS } from "@/lib/moods";
import { MoodLegend } from "./MoodLegend";

describe("MoodLegend", () => {
  it("explains all 10 levels with number and label", () => {
    render(<MoodLegend />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(10);
    for (const mood of MOODS) {
      expect(screen.getByText(mood.label)).toBeInTheDocument();
      expect(items[mood.score - 1]).toHaveTextContent(`${mood.score}`);
    }
  });

  it("can show the neutral no-entry swatch", () => {
    render(<MoodLegend showMissing />);
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
    expect(screen.getByText("No entry")).toBeInTheDocument();
  });
});
