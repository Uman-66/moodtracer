import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  daysInMonth,
  formatLong,
  formatMonthYear,
  parseISODate,
  startOfWeek,
  toISODate,
  weekdayIndex,
  weekdayOrder,
  weekRangeLabel,
} from "./dates";

describe("local calendar date helpers", () => {
  it("keeps the local date without UTC shift", () => {
    const date = new Date(2026, 11, 30, 23, 30);
    expect(toISODate(date)).toBe("2026-12-30");
    expect(parseISODate("2026-12-30").getDate()).toBe(30);
    expect(parseISODate("2026-12-30").getMonth()).toBe(11);
    expect(parseISODate("2026-12-30").getFullYear()).toBe(2026);
  });

  it("adds days across month, year and leap boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
  });

  it("adds months across year boundaries", () => {
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths(2026, 3, -14)).toEqual({ year: 2025, month: 1 });
  });

  it("knows month lengths including leap years", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
    expect(daysInMonth(2026, 12)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
  });

  it("uses Monday as weekday 0 and supports Sunday week start", () => {
    expect(weekdayIndex("2026-12-28")).toBe(0); // Monday
    expect(weekdayIndex("2026-12-30")).toBe(2); // Wednesday
    expect(weekdayIndex("2027-01-03")).toBe(6); // Sunday
    expect(startOfWeek("2026-12-30", "monday")).toBe("2026-12-28");
    expect(startOfWeek("2026-12-30", "sunday")).toBe("2026-12-27");
    expect(weekdayOrder("monday")[0].short).toBe("Mon");
    expect(weekdayOrder("monday")[6].short).toBe("Sun");
    expect(weekdayOrder("sunday")[0].short).toBe("Sun");
    expect(weekdayOrder("sunday")[1].short).toBe("Mon");
  });

  it("formats dates for the UI", () => {
    expect(formatLong("2026-12-30")).toBe("Wednesday, 30 December 2026");
    expect(formatMonthYear(2026, 12)).toBe("December 2026");
    expect(weekRangeLabel("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(weekRangeLabel("2026-12-28", "2027-01-03")).toContain("Jan");
    expect(weekRangeLabel("2026-12-07", "2026-12-13")).toBe("7–13 December 2026");
    expect(weekRangeLabel("2026-11-30", "2026-12-06")).toBe("30 Nov – 6 Dec 2026");
  });
});
