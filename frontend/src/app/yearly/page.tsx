"use client";

import { CalendarRange, ChevronLeft, ChevronRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { YearGrid } from "@/components/calendar/YearGrid";
import { summaryDatesLabel } from "@/components/calendar/helpers";
import { MoodLegend } from "@/components/mood/MoodLegend";
import { MoodDistributionBars } from "@/components/charts/MoodDistributionBars";
import { MonthlyComparisonChart } from "@/components/charts/MonthlyComparisonChart";
import type { MonthlyComparisonMonth } from "@/lib/types";

export default function YearlyPage() {
  const today = useToday();
  const { openForDate } = useEntryModal();
  const [year, setYear] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (today && year === null) setYear(Number(today.slice(0, 4)));
  }, [today, year]);

  const state = useApi(() => (year ? api.getYear(year) : Promise.resolve(null)), [year]);
  const data = state.data;
  const stats = data?.stats;
  const currentYear = today ? Number(today.slice(0, 4)) : null;

  const comparisonMonths: MonthlyComparisonMonth[] = stats
    ? stats.monthly_averages.map((item, index) => ({
        month: item.month,
        month_name: item.month_name,
        average: item.average,
        recorded_days: item.recorded_days,
        total_days: data?.months[index]?.days_in_month ?? 30,
        highest: null,
        lowest: null,
      }))
    : [];

  const selectDate = (date: string) => {
    setSelected(date);
    void openForDate(date);
  };

  return (
    <div>
      <PageHeader
        title="Year in Pixels"
        description="Every day of the year in one continuous grid. Mood colours for the days you recorded, neutral gray for the rest."
        actions={
          today ? (
            <Button variant="secondary" onClick={() => void openForDate(today)}>
              <Plus size={16} aria-hidden="true" />
              Today&apos;s check-in
            </Button>
          ) : null
        }
      />

      <Card className="mb-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="icon" aria-label="Previous year" disabled={!year} onClick={() => year && setYear(year - 1)}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Button>
            <h2 className="min-w-24 px-2 text-center font-display text-2xl font-semibold tracking-tight sm:min-w-28 sm:text-3xl">
              {year ?? "…"}
            </h2>
            <Button variant="secondary" size="icon" aria-label="Next year" disabled={!year} onClick={() => year && setYear(year + 1)}>
              <ChevronRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {data?.is_leap_year ? (
              <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs text-text-2">Leap year · 366 days</span>
            ) : null}
            <Button variant="ghost" size="sm" disabled={!year || year === currentYear} onClick={() => currentYear && setYear(currentYear)}>
              This year
            </Button>
          </div>
        </div>

        {state.error ? (
          <ErrorBlock message={state.error} onRetry={state.reload} />
        ) : state.loading || !data || !stats ? (
          <LoadingBlock label="Loading year…" />
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-text-2">
                {stats.recorded_days} of {stats.total_days} days recorded
              </p>
              <p className="text-xs text-muted sm:hidden">Swipe sideways to see the full year</p>
            </div>
            {stats.recorded_days === 0 ? (
              <p className="mb-4 rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text-2">
                No entries yet for {year}. Click any square to add a day.
              </p>
            ) : null}
            <YearGrid data={data} today={today} selectedDate={selected} onSelectDate={selectDate} />
            <div className="mt-5 border-t border-border pt-4">
              <MoodLegend showMissing />
              <p className="mt-2 text-xs text-muted">
                Hover or focus a square for its date, mood and notes. Click a day to open it — recorded days can be edited
                right away, empty days open a new check-in.
              </p>
            </div>
          </>
        )}
      </Card>

      {state.error || state.loading || !stats || !year ? null : (
        <div className="space-y-6">
          <section aria-label="Yearly statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              label="Annual average"
              icon={CalendarRange}
              value={formatAverage(stats.average)}
              hint={stats.average === null ? "No entries this year" : "Recorded days only"}
            />
            <StatCard
              label="Recorded days"
              value={`${stats.recorded_days} / ${stats.total_days}`}
              hint={`${Math.round((stats.recorded_days / stats.total_days) * 100)}% of the year`}
            />
            <StatCard
              label="Best day"
              icon={TrendingUp}
              value={
                stats.highest ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold tabular-nums"
                      style={{ backgroundColor: getMood(stats.highest.mood_score)?.color, color: moodInk(stats.highest.mood_score) }}
                    >
                      {stats.highest.mood_score}
                    </span>
                    <span className="text-base font-semibold">{getMood(stats.highest.mood_score)?.label}</span>
                  </span>
                ) : (
                  "—"
                )
              }
              hint={stats.highest ? summaryDatesLabel(stats.highest, 2) : "No entries this year"}
            />
            <StatCard
              label="Lowest day"
              icon={TrendingDown}
              value={
                stats.lowest ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold tabular-nums"
                      style={{ backgroundColor: getMood(stats.lowest.mood_score)?.color, color: moodInk(stats.lowest.mood_score) }}
                    >
                      {stats.lowest.mood_score}
                    </span>
                    <span className="text-base font-semibold">{getMood(stats.lowest.mood_score)?.label}</span>
                  </span>
                ) : (
                  "—"
                )
              }
              hint={stats.lowest ? summaryDatesLabel(stats.lowest, 2) : "No entries this year"}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardTitle>Mood distribution</CardTitle>
              <MoodDistributionBars levels={stats.distribution} dense />
              <p className="mt-4 text-xs text-muted">
                {stats.recorded_days === 0
                  ? "Record your first entry and the distribution will appear here."
                  : `${stats.recorded_days} recorded ${stats.recorded_days === 1 ? "day" : "days"} across 10 mood levels.`}
              </p>
            </Card>
            <Card>
              <CardTitle>Monthly averages</CardTitle>
              {stats.recorded_days === 0 ? (
                <p className="py-6 text-sm text-muted">No months to compare yet for {year}.</p>
              ) : (
                <MonthlyComparisonChart months={comparisonMonths} />
              )}
              <p className="mt-3 text-xs text-muted">Gray bars mark months with no recorded days. They are not zero.</p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
