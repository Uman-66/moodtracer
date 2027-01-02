import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataProvider } from "@/components/providers/DataProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { api } from "@/lib/api";
import type { Task } from "@/lib/types";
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
    vi.mocked(api.createTask).mockReset();
    vi.mocked(api.setTaskDone).mockReset();
    vi.mocked(api.deleteTask).mockReset();
    vi.mocked(api.listTasks).mockResolvedValue({ month: "2027-01", items: [openTask, doneTask] });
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
});
