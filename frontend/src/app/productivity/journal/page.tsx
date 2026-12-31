"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";
import { useApi } from "@/lib/hooks";
import { formatLong } from "@/lib/dates";
import { productivityApi } from "@/lib/api";
import { getProductivityLevel, productivityInk } from "@/lib/productivity";

const PAGE_SIZE = 50;

export default function ProductivityJournalPage() {
  const [page, setPage] = useState(0);
  const state = useApi(() => productivityApi.listEntries({ limit: PAGE_SIZE, offset: page * PAGE_SIZE }), [page]);
  const entries = state.data?.items ?? [];
  const total = state.data?.total ?? 0;
  const pageCount = Math.ceil(total / PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title="Productivity journal"
        description="A private record of what you made space for, day by day."
        actions={
          <Link href="/productivity" className="text-xs text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
            Back to productivity
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-muted">
        <span>{total} {total === 1 ? "day" : "days"} recorded</span>
        {pageCount > 1 ? <span>Page {page + 1} of {pageCount}</span> : null}
      </div>
      <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
        {state.error ? (
          <div className="py-5"><ErrorBlock message={state.error} onRetry={state.reload} /></div>
        ) : state.loading && !state.data ? (
          <div className="py-5"><LoadingBlock label="Opening your productivity journal…" /></div>
        ) : entries.length === 0 ? (
          <EmptyState
            title="Your journal is waiting"
            description="Save a productivity reflection and it will be kept here, separate from your mood journal."
            action={
              <Link href="/productivity" className="text-xs font-medium text-accent underline underline-offset-4">
                Record a day
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-1">
            {entries.map((entry) => {
              const level = getProductivityLevel(entry.score);
              return (
                <Link
                  key={entry.id}
                  href={`/productivity?date=${entry.entry_date}`}
                  className="flex min-h-[76px] items-center gap-4 rounded-[14px] px-2 py-3 transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-[var(--hover-surface)]"
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] font-mono text-[15px] text-accent-ink"
                    style={{ backgroundColor: level.color, color: productivityInk(level.score) }}
                  >
                    {entry.score}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-text">{entry.title || level.label}</span>
                    <span className="mt-1 block truncate text-[12px] text-text-2">{entry.notes || "No notes for this day."}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[12px] text-text-2">{formatLong(entry.entry_date)}</span>
                    <span className="mt-1 block font-mono text-[10px] text-muted">{level.label}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      {pageCount > 1 ? (
        <div className="mt-5 flex items-center justify-between">
          <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>
            <ChevronLeft size={14} aria-hidden="true" /> Previous
          </Button>
          <Button variant="secondary" size="sm" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => current + 1)}>
            Next <ChevronRight size={14} aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
