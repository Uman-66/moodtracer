import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataProvider } from "@/components/providers/DataProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { api } from "@/lib/api";
import type { Task, TaskMonthProgress } from "@/lib/types";
import TasksPage from "./page";

vi.mock("@/lib/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/hooks")>();
  return { ...actual, useToday: () => "2027-01-02" };
});

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      listTasks: vi.fn(),
      listTaskYear: vi.fn(),
      createTask: vi.fn(),
      setTaskDone: vi.fn(),
      deleteTask: vi.fn(),
    },
  };
});

const openTask: Task = {
  id: "task-open",
  month: "2027-01",
  title: "Buy milk",
  is_done: false,
  completed_at: null,
  created_at: "2027-01-01T10:00:00Z",
  updated_at: "2027-01-01T10:00:00Z",
};

const doneTask: Task = {
  id: "task-done",
  month: "2027-01",
  title: "Call the bank",
  is_done: true,
  completed_at: "2027-01-02T09:00:00Z",
  created_at: "2027-01-01T11:00:00Z",
  updated_at: "2027-01-02T09:00:00Z",
};

const yearProgress: TaskMonthProgress[] = Array.from({ length: 12 }, (_, index) => {
  const month = `2027-${String(index + 1).padStart(2, "0")}`;
  if (index === 0) return { month, done: 1, total: 2 };
  if (index === 2) return { month, done: 2, total: 2 };
  return { month, done: 0, total: 0 };
});

function renderPage() {
  return render(
    <DataProvider>
      <ToastProvider>
        <TasksPage />
      </ToastProvider>
    </DataProvider>,
  );
}

describe("Monthly tasks page", () => {
  beforeEach(() => {
    vi.mocked(api.listTasks).mockReset();
    vi.mocked(api.listTaskYear).mockReset();
    vi.mocked(api.createTask).mockReset();
    vi.mocked(api.setTaskDone).mockReset();
    vi.mocked(api.deleteTask).mockReset();
    vi.mocked(api.listTasks).mockResolvedValue({ month: "2027-01", items: [openTask, doneTask] });
    vi.mocked(api.listTaskYear).mockResolvedValue(yearProgress);
    vi.mocked(api.createTask).mockResolvedValue({
      ...openTask,
      id: "task-new",
      title: "Walk",
    });
    vi.mocked(api.setTaskDone).mockResolvedValue({ ...openTask, is_done: true });
    vi.mocked(api.deleteTask).mockResolvedValue(undefined);
  });

  it("shows the monthly progress and task list", async () => {
    renderPage();

    expect(await screen.findByText("1 of 2 tasks done")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Monthly task progress" })).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByText("Buy milk")).toBeInTheDocument();
    expect(screen.getByText("Call the bank")).toBeInTheDocument();
    expect(api.listTasks).toHaveBeenCalledWith("2027-01");
  });

  it("adds a task to the selected month", async () => {
    renderPage();
    await screen.findByText("1 of 2 tasks done");

    const input = screen.getByLabelText("New task title");
    fireEvent.change(input, { target: { value: "  Walk  " } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));

    await waitFor(() => expect(api.createTask).toHaveBeenCalledWith("2027-01", "Walk"));
    expect(await screen.findByText(/Task added/)).toBeInTheDocument();
  });

  it("marks a task done and deletes a task after confirmation", async () => {
    renderPage();
    await screen.findByText("1 of 2 tasks done");

    fireEvent.click(screen.getByRole("checkbox", { name: 'Mark "Buy milk" as done' }));
    await waitFor(() => expect(api.setTaskDone).toHaveBeenCalledWith("task-open", true));

    fireEvent.click(screen.getByRole("button", { name: "Delete task Buy milk" }));
    expect(await screen.findByRole("dialog", { name: "Delete task?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api.deleteTask).toHaveBeenCalledWith("task-open"));
  });

  it("shows a yearly chart of done and total tasks per month and opens a month from it", async () => {
    vi.mocked(api.listTasks).mockImplementation((month) =>
      Promise.resolve({
        month,
        items: month === "2027-03" ? [{ ...doneTask, id: "task-march", title: "March task" }] : month === "2027-01" ? [openTask, doneTask] : [],
      }),
    );
    renderPage();

    expect(await screen.findByText("3 of 4 tasks done in 2027")).toBeInTheDocument();
    expect(api.listTaskYear).toHaveBeenCalledWith(2027);
    const chart = screen.getByRole("group", { name: "Tasks done by month in 2027" });
    expect(within(chart).getByRole("button", { name: "January 2027: 1 of 2 tasks done" })).toHaveAttribute("aria-current", "true");
    expect(within(chart).getByRole("button", { name: "February 2027: no tasks" })).toBeInTheDocument();
    expect(within(chart).getByRole("button", { name: "March 2027: 2 of 2 tasks done" })).toBeInTheDocument();

    fireEvent.click(within(chart).getByRole("button", { name: "March 2027: 2 of 2 tasks done" }));

    expect(await screen.findByRole("heading", { name: "March 2027" })).toBeInTheDocument();
    await waitFor(() => expect(api.listTasks).toHaveBeenCalledWith("2027-03"));
    expect(await screen.findByText("1 of 1 tasks done")).toBeInTheDocument();
    expect(within(chart).getByRole("button", { name: "March 2027: 2 of 2 tasks done" })).toHaveAttribute("aria-current", "true");
  });

  it("shows zero progress when the year has no tasks yet", async () => {
    vi.mocked(api.listTaskYear).mockResolvedValue(
      yearProgress.map((month) => ({ ...month, done: 0, total: 0 })),
    );
    renderPage();

    expect(await screen.findByText("0 of 0 tasks done in 2027")).toBeInTheDocument();
    const chart = screen.getByRole("group", { name: "Tasks done by month in 2027" });
    expect(within(chart).getByRole("button", { name: "January 2027: no tasks" })).toBeInTheDocument();
    expect(within(chart).getByRole("button", { name: "December 2027: no tasks" })).toBeInTheDocument();
  });

  it("switches months and shows an empty state", async () => {
    vi.mocked(api.listTasks).mockResolvedValueOnce({ month: "2027-01", items: [openTask, doneTask] });
    vi.mocked(api.listTasks).mockResolvedValue({ month: "2026-12", items: [] });
    renderPage();
    await screen.findByText("1 of 2 tasks done");

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));

    expect(await screen.findByText("December 2026")).toBeInTheDocument();
    await waitFor(() => expect(api.listTasks).toHaveBeenCalledWith("2026-12"));
    expect(await screen.findByText("No tasks for December 2026")).toBeInTheDocument();
    expect(screen.getByText("0 of 0 tasks done")).toBeInTheDocument();
  });

  it("does not report zero progress when the month fails to load", async () => {
    vi.mocked(api.listTasks).mockRejectedValue(new Error("Database is locked"));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Database is locked");
    expect(screen.queryByText("0 of 0 tasks done")).not.toBeInTheDocument();
    expect(screen.queryByText("No tasks yet for this month.")).not.toBeInTheDocument();
    expect(screen.getByText("Progress unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeDisabled();
  });

  it("keeps text typed while the previous task is still saving", async () => {
    let resolveCreate!: (task: Task) => void;
    vi.mocked(api.createTask).mockImplementation(
      () =>
        new Promise<Task>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    renderPage();
    await screen.findByText("1 of 2 tasks done");

    const input = screen.getByLabelText("New task title");
    fireEvent.change(input, { target: { value: "Walk" } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    await waitFor(() => expect(api.createTask).toHaveBeenCalledWith("2027-01", "Walk"));

    fireEvent.change(input, { target: { value: "Read a chapter" } });
    resolveCreate({ ...openTask, id: "task-new", title: "Walk" });

    await waitFor(() => expect(input).toHaveValue("Read a chapter"));
  });

  it("lets a second task be toggled while the first toggle is still saving", async () => {
    let resolveFirst!: (task: Task) => void;
    vi.mocked(api.setTaskDone)
      .mockImplementationOnce(
        () =>
          new Promise<Task>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({ ...doneTask, is_done: false });
    renderPage();
    await screen.findByText("1 of 2 tasks done");

    const openCheckbox = screen.getByRole("checkbox", { name: 'Mark "Buy milk" as done' });
    const doneCheckbox = screen.getByRole("checkbox", { name: 'Mark "Call the bank" as not done' });
    fireEvent.click(openCheckbox);
    await waitFor(() => expect(api.setTaskDone).toHaveBeenCalledWith("task-open", true));
    expect(openCheckbox).toBeDisabled();
    expect(doneCheckbox).not.toBeDisabled();

    fireEvent.click(doneCheckbox);
    await waitFor(() => expect(api.setTaskDone).toHaveBeenCalledWith("task-done", false));

    resolveFirst({ ...openTask, is_done: true });
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: 'Mark "Buy milk" as done' })).not.toBeDisabled(),
    );
  });
});
