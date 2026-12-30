"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, CircleDashed, Clock3, Flame, Plus, Sparkles, TrendingUp } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { formatLong, formatMonthYear, relativeDayLabel } from "@/lib/dates";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import type { Entry } from "@/lib/types";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { MoodBadge } from "@/components/mood/MoodBadge";
import { MoodTrendChart } from "@/components/charts/MoodTrendChart";
import { EntryRow } from "@/components/entries/EntryRow";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { summaryDatesLabel } from "@/components/calendar/helpers";
import { useSettings } from "@/components/providers/SettingsProvider";

const TREND_OPTIONS = [
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "365 days" },
];

export default function DashboardPage() {
  const today = useToday();
  const { defaultView } = useSettings();
  const { openForDate, openView } = useEntryModal();
  const [trendDays, setTrendDays] = useState(30);
  const defaultViewLabel = defaultView.charAt(0).toUpperCase() + defaultView.slice(1);

  const summaryState = useApi(() => (today ? api.getSummary(today) : Promise.resolve(null)), [today]);
  const todayEntryState = useApi(() => (today ? api.getEntryByDate(today) : Promise.resolve(null)), [today]);
  const recentState = useApi(() => api.listEntries({ limit: 8 }), []);
  const trendState = useApi(
    () => (today ? api.getTrends(trendDays, today) : Promise.resolve(null)),
    [today, trendDays],
  );

  const summary = summaryState.data;
  const todayEntry = todayEntryState.data;
  const recent = recentState.data;
  const trend = trendState.data;
  const todayReady = today !== null;

  const best = summary?.best_day ?? null;
  const lowest = summary?.lowest_day ?? null;
  const bestMood = getMood(best?.mood_score);
  const lowestMood = getMood(lowest?.mood_score);
  const checkInLabel = summary?.recorded_today || todayEntry ? "Edit today's entry" : "Add today's mood";

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={today ? formatLong(today) : "Your personal mood journal"}
        actions={
          <>
            <Link
              href={`/${defaultView}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <CalendarDays size={16} aria-hidden="true" />
              Open {defaultViewLabel} view
            </Link>
            <Button onClick={() => today && void openForDate(today)} disabled={!todayReady}>
              <Plus size={16} aria-hidden="true" />
              {checkInLabel}
            </Button>
          </>
        }
      />

      {/* A. Today's check-in */}
      <Card className="mb-6 overflow-hidden">
        {!todayReady || todayEntryState.loading ? (
          <LoadingBlock label="Checking today…" />
        ) : todayEntryState.error ? (
          <ErrorBlock message={todayEntryState.error} onRetry={todayEntryState.reload} />
        ) : todayEntry ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-bold tabular-nums"
                style={{ backgroundColor: todayEntry.mood_color, color: moodInk(todayEntry.mood_score) }}
              >
                {todayEntry.mood_score}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
                  <CheckCircle2 size={14} className="text-accent" aria-hidden="true" />
                  Today&apos;s check-in · recorded
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <MoodBadge score={todayEntry.mood_score} size="md" />
                  <span className="text-sm text-muted">{formatLong(todayEntry.entry_date)}</span>
                </div>
                {todayEntry.title ? <p className="mt-1.5 line-clamp-1 text-sm font-medium">{todayEntry.title}</p> : null}
              </div>
            </div>
            <Button variant="secondary" onClick={() => void openForDate(todayEntry.entry_date)}>
              Edit today&apos;s entry
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed border-border bg-surface-2 text-muted">
                <CircleDashed size={26} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Today&apos;s check-in</p>
                <p className="mt-1 font-display text-xl font-semibold tracking-tight">Not checked in yet</p>
                <p className="mt-0.5 text-sm text-muted">How are you feeling today? One tap is enough.</p>
              </div>
            </div>
            <Button onClick={() => today && void openForDate(today)}>
              <Plus size={16} aria-hidden="true" />
              Add today&apos;s mood
            </Button>
          </div>
        )}
      </Card>

      {/* B. Current statistics */}
      {summaryState.error ? (
        <Card className="mb-6">
          <ErrorBlock message={summaryState.error} onRetry={summaryState.reload} />
        </Card>
      ) : (
        <section aria-label="Current statistics" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Month average"
            icon={CalendarDays}
            value={summaryState.loading || !todayReady ? "…" : formatAverage(summary?.month_average)}
            hint={
              summary?.month_average === null && !summaryState.loading
                ? "No entries this month yet"
                : today
                  ? formatMonthYear(Number(today.slice(0, 4)), Number(today.slice(5, 7)))
                  : undefined
            }
          />
          <StatCard
            label="Year average"
            icon={TrendingUp}
            value={summaryState.loading || !todayReady ? "…" : formatAverage(summary?.year_average)}
            hint={summary?.year_average === null && !summaryState.loading ? "No entries this year yet" : today?.slice(0, 4)}
          />
          <StatCard
            label="Recorded days"
            icon={Sparkles}
            value={summaryState.loading || !todayReady ? "…" : (summary?.total_recorded_days ?? 0)}
            hint="All time"
          />
          <StatCard
            label="Current streak"
            icon={Flame}
            value={summaryState.loading || !todayReady ? "…" : `${summary?.current_streak ?? 0} ${summary?.current_streak === 1 ? "day" : "days"}`}
            hint={`Longest: ${summary?.longest_streak ?? 0} ${summary?.longest_streak === 1 ? "day" : "days"}`}
          />
          <StatCard
            label="Best mood day"
            icon={TrendingUp}
            value={
              summaryState.loading || !todayReady ? (
                "…"
              ) : best && bestMood ? (
                <span className="flex items-center gap-2">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold tabular-nums"
                    style={{ backgroundColor: bestMood.color, color: "#fff" }}
                  >
                    {best.mood_score}
                  </span>
                  <span className="text-base font-semibold">{bestMood.label}</span>
                </span>
              ) : (
                "—"
              )
            }
            hint={best ? summaryDatesLabel(best, 2) : summaryState.loading ? "" : "No entries yet"}
          />
          <StatCard
            label="Lowest mood day"
            icon={Clock3}
            value={
              summaryState.loading || !todayReady ? (
                "…"
              ) : lowest && lowestMood ? (
                <span className="flex items-center gap-2">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold tabular-nums"
                    style={{ backgroundColor: lowestMood.color, color: "#fff" }}
                  >
                    {lowest.mood_score}
                  </span>
                  <span className="text-base font-semibold">{lowestMood.label}</span>
                </span>
              ) : (
                "—"
              )
            }
            hint={lowest ? summaryDatesLabel(lowest, 2) : summaryState.loading ? "" : "No entries yet"}
          />
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
        {/* D. Mood trend */}
        <Card className="xl:col-span-3">
          <CardTitle
            action={<SegmentedControl options={TREND_OPTIONS} value={trendDays} onChange={setTrendDays} ariaLabel="Trend period" size="sm" />}
          >
            Mood trend
          </CardTitle>
          {trendState.error ? (
            <ErrorBlock message={trendState.error} onRetry={trendState.reload} />
          ) : !todayReady || trendState.loading ? (
            <LoadingBlock label="Loading trend…" />
          ) : !trend || trend.points.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No mood data in this period"
              description="Record a mood for a day and the trend line will appear here."
              action={
                today ? (
                  <Button size="sm" onClick={() => void openForDate(today)}>
                    <Plus size={14} aria-hidden="true" />
                    Add today&apos;s mood
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <MoodTrendChart points={trend.points} />
              <p className="mt-3 text-xs text-muted">
                Average <span className="font-semibold text-text tabular-nums">{formatAverage(trend.average)}</span> · {trend.recorded_days}{" "}
                {trend.recorded_days === 1 ? "day" : "days"} recorded in the last {trend.days} days
              </p>
            </>
          )}
        </Card>

        {/* C. Recent entries */}
        <Card className="xl:col-span-2">
          <CardTitle
            action={
              <Link href="/journal" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                Open journal
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            }
          >
            Recent entries
          </CardTitle>
          {recentState.error ? (
            <ErrorBlock message={recentState.error} onRetry={recentState.reload} />
          ) : recentState.loading ? (
            <LoadingBlock label="Loading entries…" />
          ) : !recent || recent.items.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No entries yet"
              description="Your latest check-ins will show up here. Start with today."
            />
          ) : (
            <div className="-mx-2 flex flex-col gap-1">
              {recent.items.map((entry: Entry) => (
                <EntryRow key={entry.id} entry={entry} onOpen={openView} />
              ))}
            </div>
          )}
        </Card>
      </div>

      <p className="mt-6 text-center text-xs text-muted">
        {today ? `${relativeDayLabel(today, today)}'s check-in is ${summary?.recorded_today ? "complete" : "still open"}.` : ""}
      </p>
    </div>
  );
}
