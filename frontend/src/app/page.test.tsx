import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Entry, MonthCalendar, Summary, YearCalendar } from "@/lib/types";
import { api } from "@/lib/api";
import { DataProvider } from "@/components/providers/DataProvider";
import { EntryModalProvider } from "@/components/providers/EntryModalProvider";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import DashboardPage from "./page";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      listTags: vi.fn(),
      getSummary: vi.fn(),
      getEntryByDate: vi.fn(),
      listEntries: vi.fn(),
      getYear: vi.fn(),
      getMonth: vi.fn(),
      createEntry: vi.fn(),
      createTag: vi.fn(),
    },
  };
});

vi.mock("@/lib/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/hooks")>();
  return { ...actual, useToday: () => "2026-12-31" };
});

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function makeEntry(day: number, score: Entry["mood_score"], title: string): Entry {
  const date = `2026-12-${String(day).padStart(2, "0")}`;
  return {
    id: `entry-${day}`,
    entry_date: date,
    mood_score: score,
    mood_label: "Good",
    mood_color: "#9CCC65",
    title,
    notes: null,
    tags: [],
    created_at: `${date}T10:00:00Z`,
    updated_at: `${date}T10:00:00Z`,
  };
}

function makeMonth(): MonthCalendar {
  const days = Array.from({ length: 31 }, (_, index) => {
    const day = index + 1;
    const date = `2026-12-${String(day).padStart(2, "0")}`;
    const has = day >= 20;
    return {
      date,
      day,
      weekday: (new Date(2026, 11, day).getDay() + 6) % 7,
      has_entry: has,
      mood_score: has ? (7 as const) : null,
      mood_label: has ? "Good" : null,
      mood_color: has ? "#9CCC65" : null,
      has_notes: false,
      has_title: false,
      entry_id: has ? `e-${day}` : null,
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
      average: 7,
      highest: { mood_score: 7, dates: ["2026-12-31"], count: 12 },
      lowest: { mood_score: 7, dates: ["2026-12-31"], count: 12 },
      recorded_days: 12,
      total_days: 31,
      missing_days: 19,
      distribution: [],
    },
  };
}

function makeYear(): YearCalendar {
  const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const months = monthLengths.map((length, index) => {
    const month = index + 1;
    const days = Array.from({ length }, (_, i) => {
      const day = i + 1;
      const date = `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const has = month === 12 && day >= 20;
      return {
        date,
        day,
        weekday: (new Date(2026, index, day).getDay() + 6) % 7,
        has_entry: has,
        mood_score: has ? (7 as const) : null,
        mood_label: has ? "Good" : null,
        mood_color: has ? "#9CCC65" : null,
        has_notes: false,
        has_title: false,
        entry_id: has ? `e-${day}` : null,
        title: null,
      };
    });
    return {
      month,
      month_name: MONTH_NAMES[index],
      days_in_month: length,
      leading_blanks: (new Date(2026, index, 1).getDay() + 6) % 7,
      days,
    };
  });
  const monthly_averages = monthLengths.map((length, index) => ({
    month: index + 1,
    month_name: MONTH_NAMES[index],
    average: index === 11 ? 7 : null,
    recorded_days: index === 11 ? 12 : 0,
  }));
  return {
    year: 2026,
    is_leap_year: false,
    total_days: 365,
    months,
    stats: {
      average: 7,
      highest: null,
      lowest: null,
      recorded_days: 12,
      total_days: 365,
      distribution: [],
      monthly_averages,
    },
  };
}

const summary: Summary = {
  today: "2026-12-31",
  recorded_today: true,
  month_average: 7.1,
  year_average: 6.8,
  total_recorded_days: 210,
  best_day: null,
  lowest_day: null,
  current_streak: 8,
  longest_streak: 14,
  last_recorded_date: "2026-12-31",
};

function renderDashboard() {
  return render(
    <SettingsProvider>
      <ToastProvider>
        <DataProvider>
          <EntryModalProvider>
            <DashboardPage />
          </EntryModalProvider>
        </DataProvider>
      </ToastProvider>
    </SettingsProvider>,
  );
}

beforeEach(() => {
  vi.mocked(api.getSummary).mockResolvedValue(summary);
  vi.mocked(api.getEntryByDate).mockResolvedValue(makeEntry(31, 7, "Today's entry"));
  vi.mocked(api.listEntries).mockResolvedValue({
    items: [
      makeEntry(31, 7, "Entry one"),
      makeEntry(30, 8, "Entry two"),
      makeEntry(29, 6, "Entry three"),
      makeEntry(28, 5, "Entry four"),
      makeEntry(27, 4, "Entry five"),
    ],
    total: 5,
    limit: 3,
    offset: 0,
  });
  vi.mocked(api.getYear).mockResolvedValue(makeYear());
  vi.mocked(api.getMonth).mockResolvedValue(makeMonth());
});

describe("Dashboard", () => {
  it("shows the welcome header, today's check-in and the signature year chart", async () => {
    renderDashboard();
    expect(screen.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "How are you feeling today?" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Year in pixels" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /2026 Year in Pixels: 12 of 365 days recorded/ })).toBeInTheDocument();
  });

  it("shows only the three key insights instead of a wall of statistics", async () => {
    renderDashboard();
    expect(await screen.findByText("Average mood")).toBeInTheDocument();
    expect(screen.getByText("Days tracked")).toBeInTheDocument();
    expect(screen.getByText("Current streak")).toBeInTheDocument();
    expect(screen.queryByText("Yearly average")).not.toBeInTheDocument();
    expect(screen.queryByText(/Longest/)).not.toBeInTheDocument();
    expect(screen.queryByText("Best day")).not.toBeInTheDocument();
    // Days tracked for December comes from the month calendar (12 of 31).
    const insights = screen.getByRole("region", { name: "This month at a glance" });
    expect(within(insights).getByText("12")).toBeInTheDocument();
    expect(within(insights).getByText("of 31 days in December 2026")).toBeInTheDocument();
  });

  it("lists only the latest three entries and links to the full journal", async () => {
    renderDashboard();
    expect(await screen.findByText("Entry one")).toBeInTheDocument();
    expect(screen.getByText("Entry two")).toBeInTheDocument();
    expect(screen.getByText("Entry three")).toBeInTheDocument();
    expect(screen.queryByText("Entry four")).not.toBeInTheDocument();
    expect(screen.queryByText("Entry five")).not.toBeInTheDocument();
    expect(api.listEntries).toHaveBeenCalledWith({ limit: 3 });
    const viewAll = screen.getByRole("link", { name: /View all/ });
    expect(viewAll).toHaveAttribute("href", "/journal");
    await waitFor(() => expect(screen.getAllByRole("button", { name: /mood/i }).length).toBeGreaterThanOrEqual(1));
  });
});
