"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { addDays, weekRangeLabel } from "@/lib/dates";
import { formatAverage, getMood } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatStrip } from "@/components/ui/StatStrip";
import dynamic from "next/dynamic";
import { WeekStrip } from "@/components/calendar/WeekStrip";
import type { TrendPoint } from "@/lib/types";

const MoodTrendChart = dynamic(
  () => import("@/components/charts/MoodTrendChart").then((m) => m.MoodTrendChart),
  { ssr: false, loading: () => null },
);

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

  const selectDate = (date: string) => {
    setSelected(date);
    void openForDate(date);
  };

  const stats = data?.stats;
  const averageMood = stats && stats.average !== null ? getMood(Math.round(stats.average)) : null;
  const points: TrendPoint[] =
    data?.days
      .filter((day) => day.has_entry && day.mood_score !== null)
      .map((day) => ({
        date: day.date,
        mood_score: day.mood_score!,
        mood_label: day.mood_label ?? "",
        mood_color: day.mood_color ?? "",
      })) ?? [];

  const summaryItems = stats
    ? [
        {
          label: "Weekly average",
          value: formatAverage(stats.average),
          hint: stats.average === null ? "No entries this week" : "Across the days you recorded",
          dotColor: averageMood?.color,
        },
        {
          label: "Days recorded",
          value: `${stats.recorded_days} of ${stats.total_days}`,
          hint:
            stats.missing_days === 0
              ? "A full week of check-ins"
              : `${stats.missing_days} ${stats.missing_days === 1 ? "day" : "days"} still open`,
        },
      ]
    : [];

  return (
    <div>
      <PageHeader
        title="Weekly"
        actions={
          today ? (
            <Button variant="secondary" onClick={() => void openForDate(today)}>
              Today&apos;s check-in
            </Button>
          ) : null
        }
      />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Previous week"
            disabled={!data}
            onClick={() => data && setAnchor(addDays(data.start_date, -7))}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <div className="min-w-0 px-1">
            <h2 className="font-display text-[25px] leading-[1.05] tracking-[-0.01em] text-text sm:text-[32px]">
              {data ? weekRangeLabel(data.start_date, data.end_date) : "…"}
            </h2>
            <p className="mt-2 font-mono text-[10.5px] text-muted">
              Week starts {weekStart === "monday" ? "Monday" : "Sunday"}
            </p>
          </div>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next week"
            disabled={!data}
            onClick={() => data && setAnchor(addDays(data.start_date, 7))}
          >
            <ChevronRight size={16} aria-hidden="true" />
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

      {state.error ? (
        <div className="glass-card rounded-[20px] border bg-surface p-6 sm:p-8">
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </div>
      ) : state.loading || !data || !stats ? (
        <div className="glass-card rounded-[20px] border bg-surface p-6 sm:p-8">
          <LoadingBlock label="Loading week…" />
        </div>
      ) : (
        <div className="space-y-10">
          <StatStrip items={summaryItems} columns={2} />

          <section aria-labelledby="seven-days-title">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="seven-days-title" className="font-display text-[24px] leading-none text-text">
                Seven days
              </h2>
              {stats.recorded_days === 0 ? (
                <p className="text-xs text-text-2">No entries this week. Pick a day to add one.</p>
              ) : null}
            </div>
            <WeekStrip data={data} today={today} selectedDate={selected} onSelectDate={selectDate} />
          </section>

          {points.length > 0 ? (
            <Card>
              <CardTitle>Mood progression</CardTitle>
              <MoodTrendChart points={points} height={200} />
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
