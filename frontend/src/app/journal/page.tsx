"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { formatMonthYear } from "@/lib/dates";
import { MOODS } from "@/lib/moods";
import { fieldClass } from "@/lib/ui";
import { useApi, useDebounced, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { EntryRow } from "@/components/entries/EntryRow";
import type { Entry } from "@/lib/types";

const PAGE_SIZE = 10;

const filterLabelClass = "mb-1.5 block text-[11.5px] text-muted";

export default function JournalPage() {
  const today = useToday();
  const { openView, openForDate } = useEntryModal();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 300);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [mood, setMood] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(0);

  const tagsState = useApi(() => api.listTags(), []);
  const tags = useMemo(() => tagsState.data ?? [], [tagsState.data]);

  const hasFilters = Boolean(query.trim() || fromDate || toDate || mood || tag);
  const filterKey = `${debouncedQuery}|${fromDate}|${toDate}|${mood}|${tag}`;

  useEffect(() => {
    setPage(0);
  }, [filterKey]);

  const listState = useApi(
    () =>
      api.listEntries({
        q: debouncedQuery.trim() || undefined,
        start: fromDate || undefined,
        end: toDate || undefined,
        mood: mood ? Number(mood) : undefined,
        tag: tag || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        order: "desc",
      }),
    [debouncedQuery, fromDate, toDate, mood, tag, page],
  );

  const data = listState.data;
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Group the current page into diary-like month sections, keeping newest first.
  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of data?.items ?? []) {
      const key = entry.entry_date.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) bucket.push(entry);
      else map.set(key, [entry]);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      label: formatMonthYear(Number(key.slice(0, 4)), Number(key.slice(5, 7))),
      items,
    }));
  }, [data]);

  const clearFilters = () => {
    setQuery("");
    setFromDate("");
    setToDate("");
    setMood("");
    setTag("");
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Journal"
        actions={
          today ? (
            <Button onClick={() => void openForDate(today)}>Today&apos;s check-in</Button>
          ) : null
        }
      />

      {/* Search and filters */}
      <div className="glass-card mb-8 rounded-[20px] border bg-surface p-4 sm:p-5">
        <div>
          <label htmlFor="journal-search" className="sr-only">
            Search title or notes
          </label>
          <input
            id="journal-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your journal"
            className={`${fieldClass} h-10`}
          />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="journal-from" className={filterLabelClass}>
              From
            </label>
            <input
              id="journal-from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className={`${fieldClass} h-9 px-3 py-1.5 font-mono text-xs`}
            />
          </div>
          <div>
            <label htmlFor="journal-to" className={filterLabelClass}>
              To
            </label>
            <input
              id="journal-to"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className={`${fieldClass} h-9 px-3 py-1.5 font-mono text-xs`}
            />
          </div>
          <div>
            <label htmlFor="journal-mood" className={filterLabelClass}>
              Mood
            </label>
            <select
              id="journal-mood"
              value={mood}
              onChange={(event) => setMood(event.target.value)}
              className={`${fieldClass} h-9 px-3 py-1.5 text-[13px]`}
            >
              <option value="">All moods</option>
              {MOODS.map((item) => (
                <option key={item.score} value={item.score}>
                  {item.score} {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="journal-tag" className={filterLabelClass}>
              Tag
            </label>
            <select
              id="journal-tag"
              value={tag}
              onChange={(event) => setTag(event.target.value)}
              className={`${fieldClass} h-9 px-3 py-1.5 text-[13px]`}
            >
              <option value="">All tags</option>
              {tags.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {hasFilters ? (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-3.5">
            <p className="font-mono text-[10.5px] text-text-2">
              {listState.loading ? "Searching…" : `${total} ${total === 1 ? "entry matches" : "entries match"}`}
            </p>
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X size={13} aria-hidden="true" />
              Clear filters
            </Button>
          </div>
        ) : null}
      </div>

      {listState.error ? (
        <div className="glass-card rounded-[20px] border bg-surface p-4 sm:p-5">
          <ErrorBlock message={listState.error} onRetry={listState.reload} />
        </div>
      ) : listState.loading ? (
        <div className="glass-card rounded-[20px] border bg-surface p-4 sm:p-5">
          <LoadingBlock label="Loading journal…" />
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="glass-card rounded-[20px] border bg-surface p-4 sm:p-5">
          <EmptyState
            title={hasFilters ? "No entries match these filters" : "Your journal is empty"}
            description={
              hasFilters
                ? "Try a different search word, date range, mood or tag."
                : "Entries appear here as soon as you record a mood."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : today ? (
                <Button size="sm" onClick={() => void openForDate(today)}>
                  Add today&apos;s mood
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label} className="mb-10">
              <div className="mb-2.5 flex items-center gap-4">
                <h2 className="font-display text-[24px] leading-none tracking-[-0.005em] text-text">{group.label}</h2>
                <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
                <span className="font-mono text-[10.5px] tabular-nums text-muted">
                  {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
                </span>
              </div>
              <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
                <div className="flex flex-col gap-1">
                  {group.items.map((entry) => (
                    <EntryRow key={entry.id} entry={entry} onOpen={openView} />
                  ))}
                </div>
              </div>
            </section>
          ))}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[10.5px] text-muted">
              Showing {page * PAGE_SIZE + 1} to {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                <ChevronLeft size={13} aria-hidden="true" />
                Previous
              </Button>
              <span className="px-1 font-mono text-[10.5px] tabular-nums text-muted">
                Page {page + 1} of {pageCount}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page + 1 >= pageCount}
                onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
              >
                Next
                <ChevronRight size={13} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
