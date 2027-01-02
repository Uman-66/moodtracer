"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, MoveUpRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductivityMonthCalendar } from "@/components/calendar/ProductivityMonthCalendar";
import { VerticalYearGrid } from "@/components/calendar/VerticalYearGrid";
import { Button } from "@/components/ui/Button";
import { ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useApi, useToday } from "@/lib/hooks";
import { addMonths, formatLong, formatMonthYear, timestampLabel } from "@/lib/dates";
import { errorMessage, productivityApi } from "@/lib/api";
import { getProductivityLevel, productivityColor, productivityInk, PRODUCTIVITY_LEVELS } from "@/lib/productivity";
import type { ProductivityScore } from "@/lib/types";

function ProductivityLegend() {
  return (
    <div
      role="group"
      aria-label="Productivity score colors"
      className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted"
    >
      <span>Less focused</span>
      {PRODUCTIVITY_LEVELS.map((level) => (
        <span
          key={level.score}
          className="h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: level.color }}
          title={`${level.score} · ${level.label}`}
        />
      ))}
      <span>In the zone</span>
      <span className="ml-2 h-3 w-3 rounded-[3px]" style={{ backgroundColor: "var(--empty-cell)" }} />
      <span>No entry</span>
    </div>
  );
}

function isSelectableDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1900 || year > 2200) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export default function ProductivityPage() {
  const today = useToday();
  const { weekStart } = useSettings();
  const refresh = useRefreshData();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [monthView, setMonthView] = useState<{ year: number; month: number } | null>(null);
  const [score, setScore] = useState<ProductivityScore | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!today) return;
    const requestedDate = new URLSearchParams(window.location.search).get("date");
    const initialDate = requestedDate && isSelectableDate(requestedDate) ? requestedDate : today;
    setSelectedDate((current) => current ?? initialDate);
    setYear((current) => current ?? Number(initialDate.slice(0, 4)));
    setMonthView(
      (current) =>
        current ?? {
          year: Number(initialDate.slice(0, 4)),
          month: Number(initialDate.slice(5, 7)),
        },
    );
  }, [today]);

  const yearStart = year ? `${year}-01-01` : undefined;
  const yearEnd = year ? `${year}-12-31` : undefined;
  const monthStart = monthView ? `${monthView.year}-${String(monthView.month).padStart(2, "0")}-01` : undefined;
  const monthDays = monthView ? new Date(Date.UTC(monthView.year, monthView.month, 0)).getUTCDate() : null;
  const monthEnd =
    monthView && monthDays
      ? `${monthView.year}-${String(monthView.month).padStart(2, "0")}-${String(monthDays).padStart(2, "0")}`
      : undefined;
  const yearState = useApi(
    () => (yearStart && yearEnd ? productivityApi.listEntries({ start: yearStart, end: yearEnd, limit: 366 }) : Promise.resolve(null)),
    [yearStart, yearEnd],
  );
  const monthState = useApi(
    () => (monthStart && monthEnd ? productivityApi.listEntries({ start: monthStart, end: monthEnd, limit: 31 }) : Promise.resolve(null)),
    [monthStart, monthEnd],
  );
  const selectedState = useApi(
    () => (selectedDate ? productivityApi.getEntryByDate(selectedDate) : Promise.resolve(null)),
    [selectedDate],
  );
  const recentState = useApi(() => productivityApi.listEntries({ limit: 5 }), []);

  useEffect(() => {
    if (!selectedDate || selectedState.loading) return;
    setScore(null);
    setTitle("");
    setNotes("");
  }, [selectedDate, selectedState.loading, selectedState.data]);

  const yearEntries = useMemo(() => yearState.data?.items ?? [], [yearState.data]);
  const monthEntries = useMemo(() => monthState.data?.items ?? [], [monthState.data]);
  const gridDays = useMemo(
    () =>
      yearEntries.map((entry) => ({
        date: entry.entry_date,
        score: entry.score,
        label: getProductivityLevel(entry.score).label,
        has_entry: true,
        has_notes: Boolean(entry.notes),
      })),
    [yearEntries],
  );
  const yearAverage = useMemo(
    () => (yearEntries.length ? yearEntries.reduce((sum, entry) => sum + entry.score, 0) / yearEntries.length : null),
    [yearEntries],
  );
  const highFocusDays = useMemo(
    () => yearEntries.filter((entry) => entry.score >= 8).length,
    [yearEntries],
  );
  const selectedEntry = selectedState.data?.entry_date === selectedDate ? selectedState.data : null;
  const selectedLevel = score ? getProductivityLevel(score) : null;
  const currentYear = today ? Number(today.slice(0, 4)) : null;
  const currentMonth = today ? Number(today.slice(5, 7)) : null;

  const selectDate = useCallback((date: string) => {
    if (!isSelectableDate(date)) return;
    setSelectedDate(date);
    setScore(null);
    setTitle("");
    setNotes("");
    const dateYear = Number(date.slice(0, 4));
    if (dateYear !== year) setYear(dateYear);
    setMonthView({ year: dateYear, month: Number(date.slice(5, 7)) });
  }, [year]);

  const selectCalendarDate = useCallback((date: string) => {
    selectDate(date);
    document.getElementById("productivity-check-in")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }, [selectDate]);

  const saveEntry = async () => {
    if (!selectedDate || score === null || selectedEntry) return;
    setSaving(true);
    try {
      const payload = { score, title: title.trim() || null, notes: notes.trim() || null };
      await productivityApi.createEntry({ entry_date: selectedDate, ...payload });
      toast(`Productivity entry saved permanently for ${formatLong(selectedDate)}`);
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Productivity, at your pace."
        description="Notice the shape of your focus, one honest day at a time."
        actions={
          <Link
            href="/productivity/journal"
            className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-hairline px-3.5 text-[13px] text-text-2 transition-colors hover-surface hover:text-text"
          >
            Productivity journal <MoveUpRight size={14} aria-hidden="true" />
          </Link>
        }
      />

      <section
        aria-labelledby="productivity-check-in"
        className="glass-spotlight rounded-[24px] border p-5 sm:p-8"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">A little reflection</p>
            <h2 id="productivity-check-in" className="mt-2 scroll-mt-24 font-display text-[28px] leading-none text-text">
              How did your day flow?
            </h2>
          </div>
          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            Entry date
            <input
              aria-label="Productivity entry date"
              type="date"
              min="1900-01-01"
              max="2200-12-31"
              value={selectedDate ?? ""}
              onChange={(event) => selectDate(event.target.value)}
              className="h-9 rounded-[9px] border border-hairline bg-[var(--glass-inset-fill)] backdrop-blur-md px-2.5 font-mono text-xs text-text outline-none transition-colors focus:border-accent"
            />
          </label>
        </div>

        {selectedDate ? <p className="mb-3 text-[12px] text-text-2">{formatLong(selectedDate)}</p> : null}
        {selectedState.error ? (
          <div className="py-3"><ErrorBlock message={selectedState.error} onRetry={selectedState.reload} /></div>
        ) : selectedState.loading ? (
          <LoadingBlock label="Checking this day…" />
        ) : selectedEntry ? (
          <article className="glass-inset rounded-[18px] border p-5">
            <div className="flex items-center gap-3">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-[10px] font-mono text-lg"
                style={{ backgroundColor: productivityColor(selectedEntry.score), color: productivityInk(selectedEntry.score) }}
              >
                {selectedEntry.score}
              </span>
              <div>
                <p className="font-display text-[22px] text-text">{getProductivityLevel(selectedEntry.score).label}</p>
                <p className="font-mono text-[10px] text-muted">Saved permanently · {timestampLabel(selectedEntry.created_at)}</p>
              </div>
            </div>
            {selectedEntry.title ? <h3 className="mt-5 font-display text-[21px] text-text">{selectedEntry.title}</h3> : null}
            {selectedEntry.notes ? <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-text-2">{selectedEntry.notes}</p> : null}
          </article>
        ) : (
          <>
            <div role="group" aria-label="Choose a productivity score from 1 to 10" className="grid grid-cols-5 gap-2">
              {PRODUCTIVITY_LEVELS.map((level) => {
                const isSelected = score === level.score;
                return (
                  <button
                    key={level.score}
                    type="button"
                    aria-label={`${level.score}: ${level.label}`}
                    aria-pressed={isSelected}
                    onClick={() => setScore(level.score)}
                    className="flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[10px] border px-1 transition-[transform,background-color,border-color,box-shadow] duration-150 hover:-translate-y-0.5 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    style={{
                      borderColor: isSelected ? level.color : "var(--hairline)",
                      backgroundColor: isSelected ? level.color : "var(--surface-2)",
                      boxShadow: isSelected ? `0 6px 20px ${level.color}35` : undefined,
                    }}
                  >
                    <span className={`font-mono text-[15px] tabular-nums ${isSelected ? "" : "text-text"}`} style={isSelected ? { color: productivityInk(level.score) } : undefined}>
                      {level.score}
                    </span>
                    <span className={`w-full whitespace-normal text-center text-[9px] leading-[1.05] ${isSelected ? "" : "text-muted"}`} style={isSelected ? { color: productivityInk(level.score) } : undefined}>
                      {level.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className="mt-3 min-h-5 text-[12px] text-text-2">
              {selectedLevel ? (
                <>
                  <span className="font-medium" style={{ color: selectedLevel.color }}>{selectedLevel.label}</span>
                  <span> · {score} out of 10</span>
                </>
              ) : (
                "Choose the description that best fits your day."
              )}
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[11px] text-muted">
                Title <span className="sr-only">optional</span>
                <input
                  aria-label="Productivity entry title"
                  value={title}
                  maxLength={200}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="A small headline for the day"
                  className="h-10 rounded-[9px] border border-hairline bg-[var(--glass-inset-fill)] backdrop-blur-md px-3 text-[13px] text-text outline-none transition-colors placeholder:text-muted/70 focus:border-accent"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[11px] text-muted sm:row-span-2">
                Notes <span className="sr-only">optional</span>
                <textarea
                  aria-label="Productivity entry notes"
                  value={notes}
                  maxLength={100_000}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="What helped you focus? What got in the way?"
                  rows={3}
                  className="min-h-[92px] resize-y rounded-[9px] border border-hairline bg-[var(--glass-inset-fill)] backdrop-blur-md px-3 py-2.5 text-[13px] leading-relaxed text-text outline-none transition-colors placeholder:text-muted/70 focus:border-accent"
                />
              </label>
              <div className="flex flex-wrap items-end gap-2 sm:row-start-2">
                <Button onClick={() => void saveEntry()} loading={saving} disabled={!selectedDate || score === null}>
                  Save permanently
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="productivity-month" className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">One tile for every date</p>
            <h2 id="productivity-month" className="mt-2 font-display text-[27px] leading-none text-text">
              Month in Pixels
            </h2>
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous productivity month"
              disabled={!monthView}
              onClick={() => monthView && setMonthView(addMonths(monthView.year, monthView.month, -1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <span className="min-w-32 px-1 text-center font-display text-[19px] tabular-nums text-text">
              {monthView ? formatMonthYear(monthView.year, monthView.month) : "…"}
            </span>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next productivity month"
              disabled={!monthView}
              onClick={() => monthView && setMonthView(addMonths(monthView.year, monthView.month, 1))}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!today || (monthView?.year === currentYear && monthView?.month === currentMonth)}
              onClick={() => {
                if (currentYear && currentMonth) setMonthView({ year: currentYear, month: currentMonth });
              }}
            >
              Today
            </Button>
          </div>
        </div>
        <div className="glass-card rounded-[20px] border bg-surface p-4 sm:p-6">
          {monthState.error ? (
            <ErrorBlock message={monthState.error} onRetry={monthState.reload} />
          ) : monthState.loading || !monthState.data || !monthView || monthDays === null ? (
            <LoadingBlock label="Loading productivity month…" />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[10px] text-text-2 sm:text-[11px]">
                <span><strong className="font-medium text-text">{monthEntries.length}</strong> days tracked</span>
                <span>
                  <strong className="font-medium text-text">
                    {monthEntries.length ? (monthEntries.reduce((sum, entry) => sum + entry.score, 0) / monthEntries.length).toFixed(1) : "—"}
                  </strong>{" "}
                  monthly average
                </span>
                <span><strong className="font-medium text-text">{monthDays - monthEntries.length}</strong> open days</span>
              </div>
              <div className="glass-inset rounded-[16px] border px-2 py-3 sm:p-5">
                <ProductivityMonthCalendar
                  year={monthView.year}
                  month={monthView.month}
                  weekStart={weekStart}
                  entries={monthEntries}
                  today={today}
                  selectedDate={selectedDate}
                  onSelectDate={selectCalendarDate}
                />
              </div>
              <ProductivityLegend />
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="productivity-year" className="mt-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Your year, in focus</p>
            <h2 id="productivity-year" className="mt-2 font-display text-[30px] leading-none text-text">
              Year in Pixels
            </h2>
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1">
            <Button variant="secondary" size="icon" aria-label="Previous year" disabled={!year} onClick={() => year && setYear(year - 1)}>
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <span className="min-w-14 text-center font-display text-[23px] tabular-nums text-text">{year ?? "…"}</span>
            <Button variant="secondary" size="icon" aria-label="Next year" disabled={!year} onClick={() => year && setYear(year + 1)}>
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="sm" disabled={!currentYear || year === currentYear} onClick={() => currentYear && setYear(currentYear)}>
              This year
            </Button>
          </div>
        </div>
        <div className="glass-card rounded-[20px] border bg-surface p-5 sm:p-7">
          {yearState.error ? (
            <ErrorBlock message={yearState.error} onRetry={yearState.reload} />
          ) : yearState.loading || !yearState.data || year === null ? (
            <LoadingBlock label="Loading productivity year…" />
          ) : (
            <>
              <div className="mb-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] text-text-2">
                <span><strong className="font-medium text-text">{yearState.data.total}</strong> days tracked</span>
                <span><strong className="font-medium text-text">{yearAverage === null ? "—" : yearAverage.toFixed(1)}</strong> average</span>
                <span><strong className="font-medium text-text">{highFocusDays}</strong> days at 8+</span>
              </div>
              <div className="glass-inset mx-auto w-full max-w-[640px] rounded-[12px] border border-hairline p-3 sm:p-5">
                <VerticalYearGrid
                  year={year}
                  days={gridDays}
                  category="productivity"
                  colorForScore={productivityColor}
                  today={today}
                  selectedDate={selectedDate}
                  onSelectDate={selectCalendarDate}
                />
              </div>
              <ProductivityLegend />
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="recent-productivity" className="mt-14">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">A few recent reflections</p>
            <h2 id="recent-productivity" className="mt-2 font-display text-[26px] leading-none text-text">Recent days</h2>
          </div>
          <Link href="/productivity/journal" className="text-xs text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
            Full journal
          </Link>
        </div>
        <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
          {recentState.error ? (
            <div className="py-4"><ErrorBlock message={recentState.error} onRetry={recentState.reload} /></div>
          ) : recentState.loading ? (
            <div className="py-4"><LoadingBlock label="Loading recent days…" /></div>
          ) : !recentState.data?.items.length ? (
            <div className="py-8 text-center">
              <p className="font-display text-[20px] text-text">A little room for a first reflection.</p>
              <p className="mt-1 text-xs text-muted">Your productivity entries will gather here, one day at a time.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {recentState.data.items.map((entry) => {
                const level = getProductivityLevel(entry.score);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      selectDate(entry.entry_date);
                      document.getElementById("productivity-check-in")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="flex min-h-16 w-full items-center gap-3 py-3 text-left transition-colors hover-surface"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] font-mono text-sm" style={{ backgroundColor: level.color, color: productivityInk(level.score) }}>
                      {entry.score}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-text">{entry.title || level.label}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">{entry.notes || formatLong(entry.entry_date)}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-muted">{entry.entry_date}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
