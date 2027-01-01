"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatAverage, getMood } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatStrip } from "@/components/ui/StatStrip";
import { YearGrid } from "@/components/calendar/YearGrid";
import { summaryDatesLabel } from "@/components/calendar/helpers";
import { MoodLegend } from "@/components/mood/MoodLegend";
import dynamic from "next/dynamic";
import { MoodDistributionBars } from "@/components/charts/MoodDistributionBars";
import type { MonthlyComparisonMonth } from "@/lib/types";

const MonthlyComparisonChart = dynamic(
  () => import("@/components/charts/MonthlyComparisonChart").then((m) => m.MonthlyComparisonChart),
  { ssr: false, loading: () => null },
);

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

  const averageMood = stats && stats.average !== null ? getMood(Math.round(stats.average)) : null;
  const highestMood = stats?.highest ? getMood(stats.highest.mood_score) : null;
  const lowestMood = stats?.lowest ? getMood(stats.lowest.mood_score) : null;

  const summaryItems = stats
    ? [
        {
          label: "Annual average",
          value: formatAverage(stats.average),
          hint: stats.average === null ? "No entries this year" : "Recorded days only",
          dotColor: averageMood?.color,
        },
        {
          label: "Days recorded",
          value: `${stats.recorded_days} of ${stats.total_days}`,
          hint: `${Math.round((stats.recorded_days / stats.total_days) * 100)}% of the year`,
        },
        {
          label: "Best day",
          value: highestMood?.label ?? "—",
          hint: stats.highest ? `Score ${stats.highest.mood_score}, ${summaryDatesLabel(stats.highest, 2)}` : "No entries yet",
          dotColor: highestMood?.color,
        },
        {
          label: "Lowest day",
          value: lowestMood?.label ?? "—",
          hint: stats.lowest ? `Score ${stats.lowest.mood_score}, ${summaryDatesLabel(stats.lowest, 2)}` : "No entries yet",
          dotColor: lowestMood?.color,
        },
      ]
    : [];

  return (
    <div>
      <PageHeader
        title="Year in Pixels"
        actions={
          today ? (
            <Button variant="secondary" onClick={() => void openForDate(today)}>
              Today&apos;s check-in
            </Button>
          ) : null
        }
      />

      <section aria-label="Year in Pixels chart" className="glass-card rounded-[20px] border bg-surface p-5 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous year"
              disabled={!year}
              onClick={() => year && setYear(year - 1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <h2 className="min-w-24 px-1 text-center font-display text-[30px] leading-none tabular-nums tracking-[-0.01em] text-text sm:min-w-28 sm:text-[36px]">
              {year ?? "…"}
            </h2>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next year"
              disabled={!year}
              onClick={() => year && setYear(year + 1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex items-center gap-4">
            {data?.is_leap_year ? (
              <span className="font-mono text-[10.5px] text-muted">Leap year, 366 days</span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              disabled={!year || year === currentYear}
              onClick={() => currentYear && setYear(currentYear)}
            >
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
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-text-2">
              <span>
                <span className="text-text">{stats.recorded_days}</span> of {stats.total_days} days recorded
              </span>
              <span className="text-muted">{Math.round((stats.recorded_days / stats.total_days) * 100)}% of the year</span>
            </div>
            <div className="glass-inset mx-auto w-full max-w-[640px] rounded-[12px] border border-hairline p-4 sm:p-6">
              <YearGrid data={data} today={today} selectedDate={selected} onSelectDate={selectDate} />
            </div>
            <div className="mt-6 border-t border-hairline pt-5">
              <MoodLegend showMissing />
            </div>
          </>
        )}
      </section>

      {state.error || state.loading || !stats || !year ? null : (
        <div className="mt-10 space-y-10">
          <StatStrip items={summaryItems} columns={4} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardTitle>Mood distribution</CardTitle>
              <MoodDistributionBars levels={stats.distribution} dense />
            </Card>
            <Card>
              <CardTitle>Monthly averages</CardTitle>
              {stats.recorded_days === 0 ? (
                <p className="py-8 text-sm text-muted">No months to compare yet for {year}.</p>
              ) : (
                <MonthlyComparisonChart months={comparisonMonths} />
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
