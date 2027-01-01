"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { relativeDayLabel } from "@/lib/dates";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatStrip } from "@/components/ui/StatStrip";
import dynamic from "next/dynamic";

const MoodTrendChart = dynamic(() => import("@/components/charts/MoodTrendChart").then((m) => m.MoodTrendChart), { ssr: false, loading: () => null });
const DistributionChart = dynamic(() => import("@/components/charts/DistributionChart").then((m) => m.DistributionChart), { ssr: false, loading: () => null });
const MonthlyComparisonChart = dynamic(() => import("@/components/charts/MonthlyComparisonChart").then((m) => m.MonthlyComparisonChart), { ssr: false, loading: () => null });
import type { DaySummary } from "@/lib/types";

const TREND_OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "365 days" },
];

function ExtremeDays({
  label,
  summary,
  today,
  onPick,
}: {
  label: string;
  summary: DaySummary | null;
  today: string | null;
  onPick: (date: string) => void;
}) {
  const mood = getMood(summary?.mood_score);
  return (
    <div className="min-w-0 sm:px-6 sm:first:pl-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-hairline">
      <p className="text-[11.5px] text-muted">{label}</p>
      {summary && mood ? (
        <>
          <div className="mt-3 flex items-center gap-3.5">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-base font-semibold tabular-nums"
              style={{ backgroundColor: mood.color, color: moodInk(summary.mood_score) }}
            >
              {summary.mood_score}
            </span>
            <div>
              <p className="font-display text-[24px] leading-none text-text">{mood.label}</p>
              <p className="mt-1.5 text-[11px] text-muted">
                {summary.count} {summary.count === 1 ? "day" : "days"} with this score
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {summary.dates.map((date) => (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                aria-label={`Open ${date}`}
                className="rounded-[6px] border border-hairline px-2 py-1 font-mono text-[10.5px] text-text-2 transition-colors hover-surface hover:text-text"
              >
                {today ? relativeDayLabel(date, today) : date}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">No recorded days in this year yet.</p>
      )}
    </div>
  );
}

export default function InsightsPage() {
  const today = useToday();
  const { openForDate } = useEntryModal();
  const [trendDays, setTrendDays] = useState(30);
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    if (today && year === null) setYear(Number(today.slice(0, 4)));
  }, [today, year]);

  const summaryState = useApi(() => (today ? api.getSummary(today) : Promise.resolve(null)), [today]);
  const trendState = useApi(() => (today ? api.getTrends(trendDays, today) : Promise.resolve(null)), [today, trendDays]);
  const distState = useApi(() => (year ? api.getDistribution({ year }) : Promise.resolve(null)), [year]);
  const monthlyState = useApi(() => (year ? api.getMonthlyComparison(year) : Promise.resolve(null)), [year]);
  const yearState = useApi(() => (year ? api.getYear(year) : Promise.resolve(null)), [year]);

  const summary = summaryState.data;
  const trend = trendState.data;
  const dist = distState.data;
  const monthly = monthlyState.data;
  const yearData = yearState.data;
  const currentYear = today ? Number(today.slice(0, 4)) : null;
  const trendLoading = !today || trendState.loading;
  const yearLoading = !year || yearState.loading;
  const summaryLoading = summaryState.loading || !today;

  const checkinRate = trend && trend.days > 0 ? Math.round((trend.recorded_days / trend.days) * 1000) / 10 : null;

  const consistencyItems = [
    {
      label: "Check-in rate",
      value: trendLoading || checkinRate === null ? "…" : `${checkinRate}%`,
      hint: trend ? `${trend.recorded_days} of ${trend.days} days recorded` : "Recorded-day consistency",
    },
    {
      label: "Current streak",
      value: summaryLoading
        ? "…"
        : `${summary?.current_streak ?? 0} ${summary?.current_streak === 1 ? "day" : "days"}`,
      hint: "Days in a row up to today",
    },
    {
      label: "Longest streak",
      value: summaryLoading
        ? "…"
        : `${summary?.longest_streak ?? 0} ${summary?.longest_streak === 1 ? "day" : "days"}`,
      hint: "Best run so far",
    },
    {
      label: "Total recorded days",
      value: summaryLoading ? "…" : (summary?.total_recorded_days ?? 0),
      hint: "All time",
    },
  ];

  return (
    <div>
      <PageHeader title="Insights" />

      {/* Mood over time */}
      <Card className="mb-10">
        <CardTitle>Mood over time</CardTitle>
        <div
          id="mood-trend-panel"
          role="tabpanel"
          aria-labelledby={`mood-trend-tab-${trendDays}`}
          tabIndex={0}
          className="min-w-0 outline-none"
        >
          {trendState.error ? (
            <ErrorBlock message={trendState.error} onRetry={trendState.reload} />
          ) : trendLoading ? (
            <LoadingBlock label="Loading trend…" />
          ) : !trend || trend.points.length === 0 ? (
            <EmptyState
              title="No entries in this period"
              description={`Nothing was recorded in the last ${trendDays} days. Try a longer period or add today's check-in.`}
              action={
                today ? (
                  <Button size="sm" onClick={() => void openForDate(today)}>
                    Add today&apos;s mood
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <MoodTrendChart points={trend.points} height={280} />
              <div className="mt-5 flex flex-wrap gap-x-7 gap-y-2 border-t border-hairline pt-4 font-mono text-[10.5px] text-muted">
                <span>
                  Average <span className="font-medium tabular-nums text-text">{formatAverage(trend.average)}</span>
                </span>
                <span>
                  Recorded{" "}
                  <span className="font-medium tabular-nums text-text">
                    {trend.recorded_days} of {trend.days} days
                  </span>
                </span>
              </div>
            </>
          )}
        </div>
        <div className="mt-5">
          <Tabs
            options={TREND_OPTIONS}
            value={trendDays}
            onChange={setTrendDays}
            ariaLabel="Trend period"
            idPrefix="mood-trend"
            panelId="mood-trend-panel"
          />
        </div>
      </Card>

      {/* Streaks and consistency */}
      <StatStrip items={consistencyItems} columns={4} className="mb-14" />

      {/* Year navigation */}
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
          <h2 className="min-w-20 px-1 text-center font-display text-[28px] leading-none tabular-nums text-text">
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
        <Button
          variant="ghost"
          size="sm"
          disabled={!year || year === currentYear}
          onClick={() => currentYear && setYear(currentYear)}
        >
          This year
        </Button>
      </div>

      <div className="mb-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Mood distribution</CardTitle>
          {distState.error ? (
            <ErrorBlock message={distState.error} onRetry={distState.reload} />
          ) : yearLoading || distState.loading ? (
            <LoadingBlock label="Loading distribution…" />
          ) : !dist || dist.total_recorded_days === 0 ? (
            <EmptyState
              title="No moods recorded this year"
              description="Distribution shows how many days got each score from 1 to 10."
            />
          ) : (
            <>
              <DistributionChart levels={dist.levels} />
              <p className="mt-3 font-mono text-[10.5px] text-muted">
                Average <span className="text-text">{formatAverage(dist.average)}</span> across{" "}
                {dist.total_recorded_days} recorded {dist.total_recorded_days === 1 ? "day" : "days"}
              </p>
            </>
          )}
        </Card>

        <Card>
          <CardTitle>Monthly averages</CardTitle>
          {monthlyState.error ? (
            <ErrorBlock message={monthlyState.error} onRetry={monthlyState.reload} />
          ) : yearLoading || monthlyState.loading ? (
            <LoadingBlock label="Loading monthly comparison…" />
          ) : !monthly || monthly.months.every((month) => month.recorded_days === 0) ? (
            <EmptyState
              title="No months to compare"
              description="Monthly averages appear once you record days in this year."
            />
          ) : (
            <MonthlyComparisonChart months={monthly.months} />
          )}
        </Card>
      </div>

      <Card>
        <CardTitle>Best and lowest days in {year ?? "…"}</CardTitle>
        {yearLoading ? (
          <LoadingBlock label="Loading highlights…" />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <ExtremeDays
              label="Highest recorded mood"
              summary={yearData?.stats.highest ?? null}
              today={today}
              onPick={(date) => void openForDate(date)}
            />
            <ExtremeDays
              label="Lowest recorded mood"
              summary={yearData?.stats.lowest ?? null}
              today={today}
              onPick={(date) => void openForDate(date)}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
