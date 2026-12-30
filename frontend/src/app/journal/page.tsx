"use client";

import { BookOpen, ChevronLeft, ChevronRight, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { MOODS } from "@/lib/moods";
import { useApi, useDebounced, useToday } from "@/lib/hooks";
import { useEntryModal } from "@/components/providers/EntryModalProvider";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { EntryRow } from "@/components/entries/EntryRow";

const PAGE_SIZE = 10;

const selectClass =
  "h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm outline-none transition-colors focus:border-accent";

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

  const clearFilters = () => {
    setQuery("");
    setFromDate("");
    setToDate("");
    setMood("");
    setTag("");
  };

  return (
    <div>
      <PageHeader
        title="Journal"
        description="Revisit the days you wrote about. Search by words, narrow by date, mood or tag."
        actions={today ? <Button onClick={() => void openForDate(today)}><Plus size={16} aria-hidden="true" />Today&apos;s check-in</Button> : null}
      />

      <Card className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <label htmlFor="journal-search" className="sr-only">
              Search title or notes
            </label>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="journal-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title or notes"
              className="h-10 w-full rounded-xl border border-border bg-bg pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted/70 focus:border-accent"
            />
          </div>
          <div>
            <label htmlFor="journal-from" className="mb-1 block text-xs font-medium text-muted">
              From date
            </label>
            <input
              id="journal-from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className={selectClass}
            />
          </div>
          <div>
            <label htmlFor="journal-to" className="mb-1 block text-xs font-medium text-muted">
              To date
            </label>
            <input id="journal-to" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={selectClass} />
          </div>
          <div>
            <label htmlFor="journal-mood" className="mb-1 block text-xs font-medium text-muted">
              Mood
            </label>
            <select id="journal-mood" value={mood} onChange={(event) => setMood(event.target.value)} className={selectClass}>
              <option value="">All moods</option>
              {MOODS.map((item) => (
                <option key={item.score} value={item.score}>
                  {item.score} · {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="journal-tag" className="mb-1 block text-xs font-medium text-muted">
              Tag
            </label>
            <select id="journal-tag" value={tag} onChange={(event) => setTag(event.target.value)} className={selectClass}>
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
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              {listState.loading ? "Filtering…" : `${total} ${total === 1 ? "entry matches" : "entries match"} your filters`}
            </p>
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X size={14} aria-hidden="true" />
              Clear filters
            </Button>
          </div>
        ) : null}
      </Card>

      <Card className="p-2 sm:p-3">
        {listState.error ? (
          <ErrorBlock message={listState.error} onRetry={listState.reload} />
        ) : listState.loading ? (
          <LoadingBlock label="Loading journal…" />
        ) : !data || data.items.length === 0 ? (
          <div className="p-3">
            <EmptyState
              icon={BookOpen}
              title={hasFilters ? "No entries match these filters" : "Your journal is empty"}
              description={
                hasFilters
                  ? "Try a different search word, date range, mood or tag."
                  : "Entries appear here as soon as you record a mood. Notes are optional."
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : today ? (
                  <Button size="sm" onClick={() => void openForDate(today)}>
                    <Plus size={14} aria-hidden="true" />
                    Add today&apos;s mood
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {data.items.map((entry) => (
                <EntryRow key={entry.id} entry={entry} onOpen={openView} />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-xs text-muted">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>
                  <ChevronLeft size={14} aria-hidden="true" />
                  Previous
                </Button>
                <span className="text-xs text-muted tabular-nums">
                  Page {page + 1} of {pageCount}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page + 1 >= pageCount}
                  onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
                >
                  Next
                  <ChevronRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
