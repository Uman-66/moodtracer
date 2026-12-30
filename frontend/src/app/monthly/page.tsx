"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { addMonths, formatLong, formatMonthYear } from "@/lib/dates";
import { formatAverage, getMood, moodInk } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { summaryDatesLabel } from "@/components/calendar/helpers";
import { MoodDistributionBars } from "@/components/charts/MoodDistributionBars";
import { MoodLegend } from "@/components/mood/MoodLegend";

export default function MonthlyPage() {
  const today = useToday();
  const { weekStart } = useSettings();
  const { openForDate } = useEntryModal();
  const [view, setView] = useState<{ year: number; month: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (today && view === null) {
      setView({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) });
    }
  }, [today, view]);

  const state = useApi(
    () => (view ? api.getMonth(view.year, view.month, weekStart) : Promise.resolve(null)),
    [view?.year, view?.month, weekStart],
  );
  const data = state.data;
  const stats = data?.stats;

  const currentYear = today ? Number(today.slice(0, 4)) : null;
  const currentMonth = today ? Number(today.slice(5, 7)) : null;
  const isCurrentMonth = view !== null && view.year === currentYear && view.month === currentMonth;

  // Existing days open their entry details (with an Edit button); empty days open a new check-in.
  const handleSelectDate = (date: string) => {
    setSelected(date);
    void openForDate(date);
  };

  return (
    <div>
      <PageHeader
        title="Monthly"
        description="A full colour-coded calendar for the month. Click any day to review it, edit an existing entry or add a new one."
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous month"
              disabled={!view}
              onClick={() => view && setView(addMonths(view.year, view.month, -1))}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </Button>
            <h2 className="min-w-40 px-1 text-center font-display text-lg font-semibold tracking-tight sm:min-w-48 sm:text-xl">
              {view ? formatMonthYear(view.year, view.month) : "…"}
            </h2>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next month"
              disabled={!view}
              onClick={() => view && setView(addMonths(view.year, view.month, 1))}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!view || isCurrentMonth}
            onClick={() => today && setView({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) })}
          >
            This month
          </Button>
        </div>
      </Card>

      {state.error ? (
        <Card>
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </Card>
      ) : state.loading || !data || !stats || !view ? (
        <Card>
          <LoadingBlock label="Loading month…" />
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <div className="mx-auto max-w-3xl">
              <MonthCalendar data={data} weekStart={weekStart} today={today} selectedDate={selected} onSelectDate={handleSelectDate} />
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <MoodLegend showMissing />
              <p className="mt-2 text-xs text-muted">
                A white ring marks today and the accent ring marks the selected day. Days with a colour have an entry — click one to open its details.
              </p>
            </div>
          </Card>

          <section aria-label="Monthly statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <StatCard
              label="Monthly average"
              icon={CalendarDays}
              value={formatAverage(stats.average)}
              hint={stats.average === null ? "No entries this month" : "Recorded days only"}
            />
            <StatCard
              label="Highest mood day"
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
              hint={stats.highest ? summaryDatesLabel(stats.highest, 2) : "No entries this month"}
            />
            <StatCard
              label="Lowest mood day"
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
              hint={stats.lowest ? summaryDatesLabel(stats.lowest, 2) : "No entries this month"}
            />
            <StatCard
              label="Recorded days"
              value={`${stats.recorded_days} / ${stats.total_days}`}
              hint={`Average ${formatAverage(stats.average)} on those days`}
            />
            <StatCard
              label="Missing days"
              value={stats.missing_days}
              hint={stats.missing_days === 1 ? "Day without an entry" : "Days without an entry"}
            />
          </section>

          <Card>
            <CardTitle>Mood distribution in {formatMonthYear(data.year, data.month)}</CardTitle>
            {stats.recorded_days === 0 ? (
              <p className="text-sm text-muted">No moods recorded this month. Click a day above to add the first one.</p>
            ) : (
              <MoodDistributionBars levels={stats.distribution} dense />
            )}
          </Card>

          <p className="text-xs text-muted">
            Showing {formatLong(`${view.year}-${String(view.month).padStart(2, "0")}-01`).replace(/^[A-Za-z]+, /, "")} to{" "}
            {formatLong(`${view.year}-${String(view.month).padStart(2, "0")}-${String(stats.total_days).padStart(2, "0")}`).replace(/^[A-Za-z]+, /, "")}
          </p>
        </div>
      )}
    </div>
  );
}
