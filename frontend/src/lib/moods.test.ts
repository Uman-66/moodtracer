import { describe, expect, it } from "vitest";
import { MOODS, cellColor, formatAverage, getMood, moodColor, moodInk, moodLabel } from "./moods";

const EXPECTED: Array<[number, string, string]> = [
  [1, "Terrible", "#B71C1C"],
  [2, "Very Bad", "#D32F2F"],
  [3, "Bad", "#E64A19"],
  [4, "Low", "#F57C00"],
  [5, "Below Average", "#FBC02D"],
  [6, "Okay", "#DCE775"],
  [7, "Good", "#9CCC65"],
  [8, "Very Good", "#66BB6A"],
  [9, "Excellent", "#2EAD59"],
  [10, "Outstanding", "#087F46"],
];

describe("mood colour utility", () => {
  it("maps exactly 10 levels with the specified labels and colours", () => {
    expect(MOODS).toHaveLength(10);
    for (const [score, label, color] of EXPECTED) {
      expect(getMood(score)?.label).toBe(label);
      expect(getMood(score)?.color).toBe(color);
    }
  });

  it("returns the mood color for every valid score and neutral for missing", () => {
    for (const [score, , color] of EXPECTED) {
      expect(moodColor(score)).toBe(color);
    }
    expect(moodColor(null)).toBe("#363d5e");
    expect(moodColor(undefined)).toBe("#363d5e");
    expect(moodColor(0)).toBe("#363d5e");
    expect(moodColor(11)).toBe("#363d5e");
    expect(cellColor(null)).not.toBe(moodColor(5));
    expect(moodLabel(null)).toBe("No entry");
  });

  it("picks readable ink for light and dark mood colours", () => {
    expect(moodInk(1)).toBe("#FFFFFF");
    expect(moodInk(10)).toBe("#FFFFFF");
    expect(moodInk(5)).toBe("#16210F");
    expect(moodInk(null)).toBe("var(--muted)");
  });

  it("formats averages and shows a dash for missing values", () => {
    expect(formatAverage(7)).toBe("7.0");
    expect(formatAverage(6.666)).toBe("6.7");
    expect(formatAverage(null)).toBe("—");
    expect(formatAverage(undefined)).toBe("—");
  });
});
