"use client";

import { CalendarRange, ChevronLeft, ChevronRight, Flame, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { addDays, weekRangeLabel } from "@/lib/dates";
import { formatAverage } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { WeekStrip } from "@/components/calendar/WeekStrip";
import { MoodDistributionBars } from "@/components/charts/MoodDistributionBars";
import { summaryDatesLabel } from "@/components/calendar/helpers";
import { MoodLegend } from "@/components/mood/MoodLegend";

export default function WeeklyPage() {
  const today = useToday();
  const { weekStart } = useSettings();
  const { openForDate } = useEntryModal();
  const [anchor, setAnchor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (today && anchor === null) setAnchor(today);
  }, [today, anchor]);

  const state = useApi(
    () => (anchor ? api.getWeek(anchor, weekStart) : Promise.resolve(null)),
    [anchor, weekStart],
  );
  const data = state.data;

  const goToWeek = (newAnchor: string) => {
    // Keep the same weekday inside the new week.
    setAnchor(newAnchor);
  };

  const selectDate = (date: string) => {
    setSelected(date);
    void openForDate(date);
  };

  const stats = data?.stats;

  return (
    <div>
      <PageHeader
        title="Weekly"
        description="A seven-day view of how the week felt. Click a day to review it or add a missing check-in."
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
              aria-label="Previous week"
              disabled={!data}
              onClick={() => data && goToWeek(addDays(data.start_date, -7))}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </Button>
            <div className="min-w-0 px-1">
              <p className="font-display text-lg font-semibold leading-tight tracking-tight sm:text-xl">
                {data ? weekRangeLabel(data.start_date, data.end_date) : "…"}
              </p>
              <p className="text-xs text-muted">Week starts on {weekStart === "monday" ? "Monday" : "Sunday"}</p>
            </div>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next week"
              disabled={!data}
              onClick={() => data && goToWeek(addDays(data.start_date, 7))}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!today || (data ? data.start_date <= (today ?? "") && (today ?? "") <= data.end_date : true)}
            onClick={() => today && setAnchor(today)}
          >
            This week
          </Button>
        </div>
      </Card>

      {state.error ? (
        <Card>
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </Card>
      ) : state.loading || !data || !stats ? (
        <Card>
          <LoadingBlock label="Loading week…" />
        </Card>
      ) : (
        <div className="space-y-6">
          <section aria-label="Weekly statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              label="Weekly average"
              icon={CalendarRange}
              value={formatAverage(stats.average)}
              hint={stats.average === null ? "No entries this week" : "Recorded days only"}
            />
            <StatCard
              label="Highest mood"
              icon={TrendingUp}
              value={stats.highest ? `${stats.highest.mood_score} · ${stats.highest.count === 1 ? "day" : `${stats.highest.count} days`}` : "—"}
              hint={stats.highest ? summaryDatesLabel(stats.highest, 2) : "No entries this week"}
            />
            <StatCard
              label="Lowest mood"
              icon={TrendingDown}
              value={stats.lowest ? `${stats.lowest.mood_score} · ${stats.lowest.count === 1 ? "day" : `${stats.lowest.count} days`}` : "—"}
              hint={stats.lowest ? summaryDatesLabel(stats.lowest, 2) : "No entries this week"}
            />
            <StatCard
              label="Recorded days"
              icon={Flame}
              value={`${stats.recorded_days} / ${stats.total_days}`}
              hint={`${stats.missing_days} ${stats.missing_days === 1 ? "day" : "days"} without an entry`}
            />
          </section>

          <Card>
            <CardTitle>Seven days</CardTitle>
            {stats.recorded_days === 0 ? (
              <div className="mb-4">
                <EmptyState
                  title="Nothing recorded this week"
                  description="Click any day below to add a check-in. Only days you fill in get a colour."
                />
              </div>
            ) : null}
            <WeekStrip data={data} today={today} selectedDate={selected} onSelectDate={selectDate} />
            <div className="mt-5 border-t border-border pt-4">
              <MoodLegend showMissing />
            </div>
          </Card>

          <Card>
            <CardTitle>Mood distribution this week</CardTitle>
            {stats.recorded_days === 0 ? (
              <p className="text-sm text-muted">No moods recorded in this week, so there is nothing to distribute yet.</p>
            ) : (
              <MoodDistributionBars levels={stats.distribution} dense />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
