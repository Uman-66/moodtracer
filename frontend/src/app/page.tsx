"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { formatLong, formatMonthYear } from "@/lib/dates";
import { formatAverage, getMood } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import type { Entry } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatStrip } from "@/components/ui/StatStrip";
import { MoodLegend } from "@/components/mood/MoodLegend";
import { YearGrid } from "@/components/calendar/YearGrid";
import { EntryRow } from "@/components/entries/EntryRow";
import { TodayCheckIn } from "@/components/entries/TodayCheckIn";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";

export default function DashboardPage() {
  const today = useToday();
  const { defaultView } = useSettings();
  const { openForDate, openView } = useEntryModal();
  const [year, setYear] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const defaultViewLabel = defaultView.charAt(0).toUpperCase() + defaultView.slice(1);

  useEffect(() => {
    if (today && year === null) setYear(Number(today.slice(0, 4)));
  }, [today, year]);

  const todayReady = today !== null;
  const currentYear = today ? Number(today.slice(0, 4)) : null;
  const currentMonth = today ? Number(today.slice(5, 7)) : null;

  const summaryState = useApi(() => (today ? api.getSummary(today) : Promise.resolve(null)), [today]);
  const todayEntryState = useApi(() => (today ? api.getEntryByDate(today) : Promise.resolve(null)), [today]);
  const recentState = useApi(() => api.listEntries({ limit: 3 }), []);
  const yearState = useApi(() => (year ? api.getYear(year) : Promise.resolve(null)), [year]);
  const viewingDifferentYear = Boolean(year && currentYear && year !== currentYear);
  const monthState = useApi(
    () => (viewingDifferentYear && currentYear && currentMonth ? api.getMonth(currentYear, currentMonth, "monday") : Promise.resolve(null)),
    [viewingDifferentYear, currentYear, currentMonth],
  );

  const summary = summaryState.data;
  const todayEntry = todayEntryState.data;
  const recent = recentState.data;
  const yearData = yearState.data;
  const recorded = summary?.recorded_today || Boolean(todayEntry);
  const loadingSummary = summaryState.loading || !todayReady;
  const monthStats = useMemo(() => {
    if (viewingDifferentYear) {
      return monthState.data?.stats
        ? { recorded_days: monthState.data.stats.recorded_days, total_days: monthState.data.stats.total_days }
        : null;
    }
    if (!yearData || !currentMonth) return null;
    const avgEntry = yearData.stats.monthly_averages[currentMonth - 1];
    const monthObj = yearData.months[currentMonth - 1];
    if (!avgEntry || !monthObj) return null;
    return { recorded_days: avgEntry.recorded_days, total_days: monthObj.days_in_month };
  }, [viewingDifferentYear, monthState.data, yearData, currentMonth]);
  const monthLoading = viewingDifferentYear ? monthState.loading : yearState.loading;
  const monthLabel =
    currentYear && currentMonth ? formatMonthYear(currentYear, currentMonth) : "This month";

  const average = summary?.month_average ?? null;
  const averageMood = average !== null ? getMood(Math.round(average)) : null;

  const insights = [
    {
      label: "Average mood",
      value: loadingSummary ? "…" : formatAverage(average),
      hint: average === null && !loadingSummary ? "No entries yet this month" : monthLabel,
      dotColor: averageMood?.color,
    },
    {
      label: "Days tracked",
      value: !todayReady || monthLoading ? "…" : (monthStats?.recorded_days ?? 0),
      hint: monthStats ? `of ${monthStats.total_days} days in ${monthLabel}` : "This month",
    },
    {
      label: "Current streak",
      value: loadingSummary
        ? "…"
        : `${summary?.current_streak ?? 0} ${summary?.current_streak === 1 ? "day" : "days"}`,
      hint: (summary?.current_streak ?? 0) > 0 ? "Consecutive check-ins" : "Start with today",
    },
  ];

  return (
    <div>
      {/* Section A: today header */}
      <header className="dashboard-header mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="hero-eyebrow font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-accent">Overview</p>
          <h1 className="hero-title mt-2 font-display text-[46px] leading-[0.95] tracking-[-0.02em] text-text sm:text-[58px]">
            Today
          </h1>
          <div className="hero-meta mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[12.5px] font-medium text-muted sm:text-[13px]">
            <span className="tabular-nums">{today ? formatLong(today) : " "}</span>
            <span className={`inline-flex items-center gap-1.5 ${recorded ? "text-teal" : "text-muted"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${recorded ? "bg-teal" : "bg-muted"}`} aria-hidden="true" />
              {recorded ? "Check-in complete" : "Check-in open"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/${defaultView}`}
            className="inline-flex h-10 items-center rounded-[12px] border border-[var(--glass-border)] bg-[var(--glass-2)] px-3.5 text-xs font-medium text-text-2 backdrop-blur-md transition-[transform,background-color,color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--glass-3)] hover:text-text"
          >
            Open {defaultViewLabel} calendar
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--glass-border)] bg-[var(--glass-2)] text-text-2 backdrop-blur-md transition-[transform,background-color,color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--glass-3)] hover:text-text"
          >
            <Settings size={17} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Section B: daily mood check-in */}
      <section
        aria-label="Today's check-in"
        className="glass-spotlight rounded-[24px] border p-5 sm:p-9"
      >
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
      </section>

      {/* Section C: Year in Pixels */}
      <section aria-labelledby="yip-title" className="mt-16">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <h2
            id="yip-title"
            className="font-display text-[28px] leading-none tracking-[-0.01em] text-text sm:text-[32px]"
          >
            Year in pixels
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous year"
              disabled={!year}
              onClick={() => year && setYear(year - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] text-text-2 transition-colors hover-surface hover:text-text disabled:opacity-40"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="min-w-14 text-center font-display text-[22px] leading-none tabular-nums text-text">
              {year ?? "…"}
            </span>
            <button
              type="button"
              aria-label="Next year"
              disabled={!year}
              onClick={() => year && setYear(year + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] text-text-2 transition-colors hover-surface hover:text-text disabled:opacity-40"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <Link
              href="/yearly"
              className="ml-3 text-xs font-medium text-text-2 underline decoration-border-strong underline-offset-4 transition-colors hover:text-text"
            >
              Open full year
            </Link>
          </div>
        </div>

        <div className="glass-card rounded-[20px] border bg-surface p-5 sm:p-7">
          {yearState.error ? (
            <ErrorBlock message={yearState.error} onRetry={yearState.reload} />
          ) : yearState.loading || !yearData ? (
            <LoadingBlock label="Loading your year…" />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-text-2">
                  <span className="text-text">{yearData.stats.recorded_days}</span> of {yearData.total_days} days
                  recorded
                </p>
                {currentYear && year !== currentYear ? (
                  <button
                    type="button"
                    onClick={() => setYear(currentYear)}
                    className="text-xs font-medium text-accent underline underline-offset-4 transition-opacity hover:opacity-80"
                  >
                    Back to {currentYear}
                  </button>
                ) : null}
              </div>
              <div className="glass-inset rounded-[16px] border p-4 sm:p-6">
                <YearGrid
                  data={yearData}
                  today={today}
                  selectedDate={selectedDate}
                  onSelectDate={(date) => {
                    setSelectedDate(date);
                    void openForDate(date);
                  }}
                />
              </div>
              <div className="mt-5">
                <MoodLegend compact showMissing />
              </div>
            </>
          )}
        </div>
      </section>

      {/* Section D: three quiet insights */}
      <section aria-label="This month at a glance" className="mt-14">
        <StatStrip items={insights} columns={3} />
      </section>

      {/* Section E: recent entries */}
      <section aria-labelledby="recent-title" className="mt-16">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2
            id="recent-title"
            className="font-display text-[28px] leading-none tracking-[-0.01em] text-text sm:text-[32px]"
          >
            Recent entries
          </h2>
          <Link
            href="/journal"
            className="pb-0.5 text-xs font-medium text-text-2 underline decoration-border-strong underline-offset-4 transition-colors hover:text-text"
          >
            View all
          </Link>
        </div>
        <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
          {recentState.error ? (
            <div className="py-4">
              <ErrorBlock message={recentState.error} onRetry={recentState.reload} />
            </div>
          ) : recentState.loading ? (
            <div className="py-4">
              <LoadingBlock label="Loading entries…" />
            </div>
          ) : !recent || recent.items.length === 0 ? (
            <EmptyState
              title="No entries yet"
              description="Your latest check-ins will show up here."
              action={
                today ? (
                  <Button size="sm" onClick={() => void openForDate(today)}>
                    Add today&apos;s mood
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="flex flex-col gap-1">
              {recent.items.slice(0, 3).map((entry: Entry) => (
                <EntryRow key={entry.id} entry={entry} onOpen={openView} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
