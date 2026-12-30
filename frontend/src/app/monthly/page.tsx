"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { addMonths, formatMonthYear } from "@/lib/dates";
import { formatAverage, getMood } from "@/lib/moods";
import { useApi, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { StatStrip } from "@/components/ui/StatStrip";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { summaryDatesLabel } from "@/components/calendar/helpers";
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

  const highestMood = stats?.highest ? getMood(stats.highest.mood_score) : null;
  const lowestMood = stats?.lowest ? getMood(stats.lowest.mood_score) : null;
  const averageMood = stats && stats.average !== null ? getMood(Math.round(stats.average)) : null;

  const summaryItems = stats
    ? [
        {
          label: "Average mood",
          value: formatAverage(stats.average),
          hint:
            stats.average === null
              ? "No entries this month"
              : `${stats.recorded_days} recorded ${stats.recorded_days === 1 ? "day" : "days"}`,
          dotColor: averageMood?.color,
        },
        {
          label: "Days tracked",
          value: `${stats.recorded_days} of ${stats.total_days}`,
          hint: `${stats.missing_days} ${stats.missing_days === 1 ? "day" : "days"} without an entry`,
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
        title="Monthly"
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
            aria-label="Previous month"
            disabled={!view}
            onClick={() => view && setView(addMonths(view.year, view.month, -1))}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <h2 className="min-w-44 px-1 text-center font-display text-[26px] leading-none tracking-[-0.01em] text-text sm:min-w-52 sm:text-[32px]">
            {view ? formatMonthYear(view.year, view.month) : "…"}
          </h2>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next month"
            disabled={!view}
            onClick={() => view && setView(addMonths(view.year, view.month, 1))}
          >
            <ChevronRight size={16} aria-hidden="true" />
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

      {state.error ? (
        <div className="rounded-[16px] border border-hairline bg-surface p-6 sm:p-8">
          <ErrorBlock message={state.error} onRetry={state.reload} />
        </div>
      ) : state.loading || !data || !stats || !view ? (
        <div className="rounded-[16px] border border-hairline bg-surface p-6 sm:p-8">
          <LoadingBlock label="Loading month…" />
        </div>
      ) : (
        <div className="space-y-10">
          <section
            aria-label={`${formatMonthYear(data.year, data.month)} calendar`}
            className="rounded-[16px] border border-hairline bg-surface p-5 sm:p-8"
          >
            <div className="mx-auto max-w-3xl">
              <MonthCalendar
                data={data}
                weekStart={weekStart}
                today={today}
                selectedDate={selected}
                onSelectDate={handleSelectDate}
              />
            </div>
            <div className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center gap-x-5 gap-y-3 border-t border-hairline pt-5">
              <MoodLegend showMissing />
            </div>
          </section>

          <StatStrip items={summaryItems} columns={4} />
        </div>
      )}
    </div>
  );
}
