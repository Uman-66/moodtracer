"use client";

import { ChevronLeft, ChevronRight, Flame, Percent, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { relativeDayLabel } from "@/lib/dates";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { MoodTrendChart } from "@/components/charts/MoodTrendChart";
import { DistributionChart } from "@/components/charts/DistributionChart";
import { MonthlyComparisonChart } from "@/components/charts/MonthlyComparisonChart";
import { YearGrid } from "@/components/calendar/YearGrid";
import type { DaySummary } from "@/lib/types";

const TREND_OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "365 days" },
];

function ExtremeDays({ label, summary, today, onPick }: { label: string; summary: DaySummary | null; today: string | null; onPick: (date: string) => void }) {
  const mood = getMood(summary?.mood_score);
  return (
    <div className="rounded-2xl border border-border bg-bg p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      {summary && mood ? (
        <>
          <div className="mt-2 flex items-center gap-2.5">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-base font-bold tabular-nums"
              style={{ backgroundColor: mood.color, color: moodInk(summary.mood_score) }}
            >
              {summary.mood_score}
            </span>
            <div>
              <p className="font-semibold leading-tight">{mood.label}</p>
              <p className="text-xs text-muted">
                {summary.count} {summary.count === 1 ? "day" : "days"} with this score
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {summary.dates.map((date) => (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium transition-colors hover:bg-surface-2"
                title="Open this day"
              >
                {today ? relativeDayLabel(date, today) : date}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">No recorded days in this year yet.</p>
      )}
    </div>
  );
}

export default function InsightsPage() {
  const today = useToday();
  const { openForDate } = useEntryModal();
  const [trendDays, setTrendDays] = useState(30);
  const [year, setYear] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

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

  const checkinRate = trend && trend.days > 0 ? Math.round((trend.recorded_days / trend.days) * 1000) / 10 : null;

  return (
    <div>
      <PageHeader
        title="Insights"
        description="Descriptive statistics calculated from your own check-ins. These are patterns in your records, not a diagnosis or medical advice."
      />

      {/* Mood over time */}
      <Card className="mb-6">
        <CardTitle
          action={<SegmentedControl options={TREND_OPTIONS} value={trendDays} onChange={setTrendDays} ariaLabel="Trend period" size="sm" />}
        >
          Mood over time
        </CardTitle>
        {trendState.error ? (
          <ErrorBlock message={trendState.error} onRetry={trendState.reload} />
        ) : trendLoading ? (
          <LoadingBlock label="Loading trend…" />
        ) : !trend || trend.points.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No entries in this period"
            description={`Nothing was recorded in the last ${trendDays} days. Try a longer period or add today's check-in.`}
            action={today ? <Button size="sm" onClick={() => void openForDate(today)}>Add today&apos;s mood</Button> : undefined}
          />
        ) : (
          <>
            <MoodTrendChart points={trend.points} height={280} />
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              <span>
                Average <span className="font-semibold text-text tabular-nums">{formatAverage(trend.average)}</span>
              </span>
              <span>
                Highest <span className="font-semibold text-text tabular-nums">{trend.highest ?? "—"}</span>
              </span>
              <span>
                Lowest <span className="font-semibold text-text tabular-nums">{trend.lowest ?? "—"}</span>
              </span>
              <span>
                Recorded <span className="font-semibold text-text tabular-nums">{trend.recorded_days}</span> of {trend.days} days
              </span>
            </div>
          </>
        )}
      </Card>

      {/* Check-in consistency */}
      <section aria-label="Check-in consistency" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={`Check-in rate (${trendDays} days)`}
          icon={Percent}
          value={trendLoading || checkinRate === null ? "…" : `${checkinRate}%`}
          hint={trend ? `${trend.recorded_days} of ${trend.days} days recorded` : undefined}
        />
        <StatCard
          label="Current streak"
          icon={Flame}
          value={summaryState.loading || !today ? "…" : `${summary?.current_streak ?? 0} ${summary?.current_streak === 1 ? "day" : "days"}`}
          hint="Consecutive days up to today"
        />
        <StatCard
          label="Longest streak"
          icon={Flame}
          value={summaryState.loading || !today ? "…" : `${summary?.longest_streak ?? 0} ${summary?.longest_streak === 1 ? "day" : "days"}`}
          hint="Best run of consecutive days"
        />
        <StatCard
          label="Total recorded days"
          icon={TrendingUp}
          value={summaryState.loading || !today ? "…" : (summary?.total_recorded_days ?? 0)}
          hint="All time"
        />
      </section>

      {/* Year selector */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="icon" aria-label="Previous year" disabled={!year} onClick={() => year && setYear(year - 1)}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Button>
            <h2 className="min-w-24 px-1 text-center font-display text-xl font-semibold tracking-tight">{year ?? "…"}</h2>
            <Button variant="secondary" size="icon" aria-label="Next year" disabled={!year} onClick={() => year && setYear(year + 1)}>
              <ChevronRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Distribution, comparison and heatmap use this year.</span>
            <Button variant="ghost" size="sm" disabled={!year || year === currentYear} onClick={() => currentYear && setYear(currentYear)}>
              This year
            </Button>
          </div>
        </div>
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Mood distribution</CardTitle>
          {distState.error ? (
            <ErrorBlock message={distState.error} onRetry={distState.reload} />
          ) : yearLoading || distState.loading ? (
            <LoadingBlock label="Loading distribution…" />
          ) : !dist || dist.total_recorded_days === 0 ? (
            <EmptyState title="No moods recorded this year" description="Distribution shows how many days got each score from 1 to 10." />
          ) : (
            <>
              <DistributionChart levels={dist.levels} />
              <p className="mt-2 text-xs text-muted">
                {dist.total_recorded_days} recorded {dist.total_recorded_days === 1 ? "day" : "days"} · average{" "}
                <span className="font-semibold text-text tabular-nums">{formatAverage(dist.average)}</span>
              </p>
            </>
          )}
        </Card>

        <Card>
          <CardTitle>Monthly comparison</CardTitle>
          {monthlyState.error ? (
            <ErrorBlock message={monthlyState.error} onRetry={monthlyState.reload} />
          ) : yearLoading || monthlyState.loading ? (
            <LoadingBlock label="Loading monthly comparison…" />
          ) : !monthly || monthly.months.every((month) => month.recorded_days === 0) ? (
            <EmptyState title="No months to compare" description="Monthly averages appear once you record days in this year." />
          ) : (
            <>
              <MonthlyComparisonChart months={monthly.months} />
              <p className="mt-2 text-xs text-muted">Gray bars are months with no records. They are shown as empty, not as zero.</p>
            </>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <CardTitle>Best and lowest days in {year ?? "…"}</CardTitle>
        {yearLoading ? (
          <LoadingBlock label="Loading highlights…" />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <p className="text-xs text-muted sm:col-span-2">
              When several days share the same score, every date is listed.
            </p>
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Mood calendar heatmap</CardTitle>
        {yearState.error ? (
          <ErrorBlock message={yearState.error} onRetry={yearState.reload} />
        ) : yearLoading || !yearData ? (
          <LoadingBlock label="Loading heatmap…" />
        ) : (
          <>
            <YearGrid
              data={yearData}
              today={today}
              selectedDate={selected}
              onSelectDate={(date) => {
                setSelected(date);
                void openForDate(date);
              }}
            />
            <p className="mt-4 text-xs text-muted">
              One continuous grid for the whole year. Each square is a day, coloured by its mood score; gray means no entry. Click a square to view or add that day.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
