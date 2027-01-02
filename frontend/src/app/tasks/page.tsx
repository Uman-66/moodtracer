"use client";

import { ChevronLeft, ChevronRight, ListChecks, Plus, Square, SquareCheckBig, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { addMonths, formatMonthYear, timestampLabel } from "@/lib/dates";
import { useApi, useToday } from "@/lib/hooks";
import { fieldClass } from "@/lib/ui";
import type { Task } from "@/lib/types";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { TaskYearChart } from "@/components/charts/TaskYearChart";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorBlock, LoadingBlock } from "@/components/ui/States";

export default function TasksPage() {
  const today = useToday();
  const refresh = useRefreshData();
  const { toast } = useToast();
  const [view, setView] = useState<{ year: number; month: number } | null>(null);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [togglingIds, setTogglingIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (today && view === null) {
      setView({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) });
    }
  }, [today, view]);

  const monthKey = view ? `${view.year}-${String(view.month).padStart(2, "0")}` : null;
  const state = useApi(() => (monthKey ? api.listTasks(monthKey) : Promise.resolve(null)), [monthKey]);
  const chartYear = today ? Number(today.slice(0, 4)) : null;
  const chartState = useApi(() => (chartYear ? api.listTaskYear(chartYear) : Promise.resolve(null)), [chartYear]);
  const data = state.data;
  const ready = Boolean(view && data && !state.error);
  const tasks = data?.items ?? [];
  const total = tasks.length;
  const done = tasks.filter((task) => task.is_done).length;
  const open = total - done;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const monthLabel = view ? formatMonthYear(view.year, view.month) : "…";
  const currentYear = today ? Number(today.slice(0, 4)) : null;
  const currentMonth = today ? Number(today.slice(5, 7)) : null;
  const isCurrentMonth = view !== null && view.year === currentYear && view.month === currentMonth;

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const clean = title.trim();
    if (!monthKey || !clean || adding) return;
    setAdding(true);
    try {
      await api.createTask(monthKey, clean);
      setTitle((current) => (current.trim() === clean ? "" : current));
      toast(`Task added for ${monthLabel}`);
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (task: Task) => {
    if (togglingIds.includes(task.id)) return;
    setTogglingIds((ids) => [...ids, task.id]);
    try {
      await api.setTaskDone(task.id, !task.is_done);
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setTogglingIds((ids) => ids.filter((id) => id !== task.id));
    }
  };

  const handleDelete = async () => {
    if (!deleting || removing) return;
    const target = deleting;
    setRemoving(true);
    try {
      await api.deleteTask(target.id);
      setDeleting(null);
      toast("Task removed");
      refresh();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Tasks" description="Monthly tasks. Add them at any time, then mark them done." />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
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
          <h2 className="min-w-40 px-1 text-center font-display text-[26px] leading-none tracking-[-0.01em] text-text sm:min-w-48 sm:text-[30px]">
            {monthLabel}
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
          onClick={() =>
            today && setView({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) })
          }
        >
          This month
        </Button>
      </div>

      <section
        aria-label="Monthly task progress"
        className="glass-card rounded-[20px] border bg-surface p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11.5px] text-muted">Progress</p>
            <p className="mt-2 font-display text-[30px] leading-none tabular-nums text-text sm:text-[34px]">
              {ready ? `${done} of ${total} tasks done` : state.error ? "Progress unavailable" : "Loading progress…"}
            </p>
          </div>
          <p className="flex items-center gap-2 font-mono text-[13px] tabular-nums text-text-2">
            <ListChecks size={16} aria-hidden="true" />
            <span>{ready ? `${percent}%` : "—"}</span>
          </p>
        </div>
        {ready ? (
          <div
            role="progressbar"
            aria-label="Monthly task progress"
            aria-valuemin={0}
            aria-valuemax={Math.max(total, 1)}
            aria-valuenow={done}
            className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        ) : (
          <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true" />
        )}
        <p className="mt-3 text-xs text-text-2">
          {!ready
            ? state.error
              ? "Task progress could not be loaded for this month."
              : "Loading this month's tasks…"
            : total === 0
              ? "No tasks yet for this month."
              : open === 0
                ? "All tasks for this month are done."
                : `${open} ${open === 1 ? "task" : "tasks"} still open.`}
        </p>

        <form onSubmit={handleAdd} className="mt-6 border-t border-hairline pt-5">
          <label htmlFor="new-task-title" className="mb-2 block text-[12px] font-medium text-text-2">
            New task
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="new-task-title"
              type="text"
              aria-label="New task title"
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={`Add a task for ${monthLabel}`}
              className={`${fieldClass} h-10 min-w-0 flex-1 basis-52`}
            />
            <Button type="submit" loading={adding} disabled={!title.trim() || !monthKey || !ready}>
              <Plus size={15} aria-hidden="true" />
              Add task
            </Button>
          </div>
        </form>
      </section>

      <section aria-label="Task list" className="mt-8">
        {state.error ? (
          <div className="glass-card rounded-[20px] border bg-surface p-5 sm:p-7">
            <ErrorBlock message={state.error} onRetry={state.reload} />
          </div>
        ) : state.loading || !data || !view ? (
          <div className="glass-card rounded-[20px] border bg-surface p-5 sm:p-7">
            <LoadingBlock label="Loading tasks…" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
            <EmptyState
              title={`No tasks for ${monthLabel}`}
              description="Add a task above. You can add tasks at any time in the month."
            />
          </div>
        ) : (
          <div className="glass-card rounded-[20px] border bg-surface p-2 sm:p-4">
            <ul className="flex flex-col gap-1" aria-label={`Tasks for ${monthLabel}`}>
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-[14px] px-2 py-2.5 transition-colors hover-surface sm:px-3"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={task.is_done}
                    aria-label={task.is_done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                    disabled={togglingIds.includes(task.id)}
                    onClick={() => void handleToggle(task)}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors disabled:opacity-50 ${
                      task.is_done
                        ? "border-accent/50 bg-accent/15 text-accent"
                        : "border-hairline text-muted hover:border-border-strong hover:text-text"
                    }`}
                  >
                    {task.is_done ? (
                      <SquareCheckBig size={18} aria-hidden="true" />
                    ) : (
                      <Square size={18} aria-hidden="true" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`break-words text-[14px] leading-snug ${
                        task.is_done ? "text-muted line-through" : "font-medium text-text"
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.is_done && task.completed_at ? (
                      <p className="mt-0.5 font-mono text-[10px] text-muted">Done {timestampLabel(task.completed_at)}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleting(task)}
                    aria-label={`Delete task ${task.title}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors hover-surface hover:text-danger"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <Card className="mt-10">
        <CardTitle hint={`Tasks done in each month of ${chartYear ?? "this year"}.`}>Yearly tasks</CardTitle>
        {chartState.error ? (
          <ErrorBlock message={chartState.error} onRetry={chartState.reload} />
        ) : chartState.loading || !chartState.data || !chartYear ? (
          <LoadingBlock label="Loading yearly tasks…" />
        ) : (
          <TaskYearChart
            year={chartYear}
            months={chartState.data}
            selectedMonth={view ? monthKey : null}
            onSelectMonth={(month) =>
              setView({ year: Number(month.slice(0, 4)), month: Number(month.slice(5, 7)) })
            }
          />
        )}
      </Card>

      {deleting ? (
        <ConfirmDialog
          title="Delete task?"
          message={`"${deleting.title}" will be removed from ${monthLabel}.`}
          confirmLabel="Delete"
          cancelLabel="Keep task"
          loading={removing}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            if (!removing) setDeleting(null);
          }}
        />
      ) : null}
    </div>
  );
}
