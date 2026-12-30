"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Flame, Plus, Sparkles, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatLong, formatMonthYear, greeting } from "@/lib/dates";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import type { Entry } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { MoodLegend } from "@/components/mood/MoodLegend";
import { YearGrid } from "@/components/calendar/YearGrid";
import { EntryRow } from "@/components/entries/EntryRow";
import { TodayCheckIn } from "@/components/entries/TodayCheckIn";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { summaryDatesLabel } from "@/components/calendar/helpers";

export default function DashboardPage() {
  const today = useToday();
  const { defaultView } = useSettings();
  const { openForDate, openView } = useEntryModal();
  const [hour, setHour] = useState<number | null>(null);
  const defaultViewLabel = defaultView.charAt(0).toUpperCase() + defaultView.slice(1);

  useEffect(() => {
    setHour(new Date().getHours());
  }, []);

  const todayReady = today !== null;
  const currentYear = today ? Number(today.slice(0, 4)) : null;

  const summaryState = useApi(() => (today ? api.getSummary(today) : Promise.resolve(null)), [today]);
  const todayEntryState = useApi(() => (today ? api.getEntryByDate(today) : Promise.resolve(null)), [today]);
  const recentState = useApi(() => api.listEntries({ limit: 5 }), []);
  const yearState = useApi(() => (currentYear ? api.getYear(currentYear) : Promise.resolve(null)), [currentYear]);

  const summary = summaryState.data;
  const todayEntry = todayEntryState.data;
  const recent = recentState.data;
  const yearData = yearState.data;
  const best = summary?.best_day ?? null;
  const bestMood = getMood(best?.mood_score);
  const recorded = summary?.recorded_today || Boolean(todayEntry);

  const heading = hour === null ? "Welcome back" : greeting(hour);
  const contextLine = !todayReady
    ? ""
    : recorded
      ? "Today's check-in is in. Refine it below whenever you like."
      : "A quick check-in takes ten seconds.";

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {today ? <p className="text-sm text-text-2">{formatLong(today)}</p> : <p className="text-sm text-muted">&nbsp;</p>}
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{heading}</h1>
          {contextLine ? <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-text-2">{contextLine}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${defaultView}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-surface-2"
          >
            <CalendarDays size={16} aria-hidden="true" />
            Open {defaultViewLabel} view
          </Link>
          <Button onClick={() => today && void openForDate(today)} disabled={!todayReady}>
            <Plus size={16} aria-hidden="true" />
            {recorded ? "Today's entry" : "Today's check-in"}
          </Button>
        </div>
      </header>

      {/* Today's check-in */}
      <Card className="mb-6">
        {!todayReady || todayEntryState.loading ? (
          <LoadingBlock label="Checking today…" />
        ) : todayEntryState.error ? (
          <ErrorBlock message={todayEntryState.error} onRetry={todayEntryState.reload} />
        ) : (
          <TodayCheckIn
            date={today as string}
            entry={todayEntry}
            onOpenFull={() => (todayEntry ? openView(todayEntry) : today && void openForDate(today))}
          />
        )}
      </Card>

      {/* Statistics */}
      {summaryState.error ? (
        <Card className="mb-6">
          <ErrorBlock message={summaryState.error} onRetry={summaryState.reload} />
        </Card>
      ) : (
        <section aria-label="Current statistics" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label="Average mood"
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
            label="Recorded days"
            icon={Sparkles}
            value={summaryState.loading || !todayReady ? "…" : (summary?.total_recorded_days ?? 0)}
            hint="All time"
          />
          <StatCard
            label="Current streak"
            icon={Flame}
            value={
              summaryState.loading || !todayReady
                ? "…"
                : `${summary?.current_streak ?? 0} ${summary?.current_streak === 1 ? "day" : "days"}`
            }
            hint={`Longest: ${summary?.longest_streak ?? 0} ${summary?.longest_streak === 1 ? "day" : "days"}`}
          />
          <StatCard
            label="Best day"
            icon={TrendingUp}
            value={
              summaryState.loading || !todayReady ? (
                "…"
              ) : best && bestMood ? (
                <span className="flex items-center gap-2">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold tabular-nums"
                    style={{ backgroundColor: bestMood.color, color: moodInk(best.mood_score) }}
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
        </section>
      )}

      {/* Year in Pixels */}
      <Card className="mb-6">
        <CardTitle
          action={
            <Link href="/yearly" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              Open year view
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          }
        >
          Year in Pixels{currentYear ? ` · ${currentYear}` : ""}
        </CardTitle>
        {yearState.error ? (
          <ErrorBlock message={yearState.error} onRetry={yearState.reload} />
        ) : yearState.loading || !yearData ? (
          <LoadingBlock label="Loading your year…" />
        ) : (
          <>
            {yearData.stats.recorded_days === 0 ? (
              <p className="mb-4 text-sm text-text-2">
                No entries yet in {yearData.year}. Click any square to add that day.
              </p>
            ) : null}
            <YearGrid
              data={yearData}
              today={today}
              onSelectDate={(date) => void openForDate(date)}
            />
            <div className="mt-4 border-t border-border pt-4">
              <MoodLegend showMissing />
              <p className="mt-2 text-xs text-muted">
                One continuous grid for the whole year. Hover a square for details, click it to open or add that day.
              </p>
            </div>
          </>
        )}
      </Card>

      {/* Recent activity */}
      <Card>
        <CardTitle
          action={
            <Link href="/journal" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              Open journal
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          }
        >
          Recent activity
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
          <div className="-mx-2 flex flex-col gap-0.5 sm:-mx-3">
            {recent.items.map((entry: Entry) => (
              <EntryRow key={entry.id} entry={entry} onOpen={openView} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
