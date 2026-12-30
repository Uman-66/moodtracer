import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorBlock, LoadingBlock } from "./States";
import { EntryDialog } from "@/components/entries/EntryDialog";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { DataProvider } from "@/components/providers/DataProvider";
import { api } from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      listTags: vi.fn().mockResolvedValue([]),
      deleteEntry: vi.fn().mockResolvedValue(undefined),
      getEntryByDate: vi.fn(),
      createEntry: vi.fn(),
      updateEntry: vi.fn(),
      createTag: vi.fn(),
    },
  };
});

describe("Loading, error and empty states", () => {
  it("shows a polite loading status", () => {
    render(<LoadingBlock label="Loading days…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading days…");
  });

  it("shows an error alert with a retry action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorBlock message="Network is down" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Network is down");
    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state with its action", () => {
    render(<EmptyState title="Nothing here" description="Add your first day." />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Add your first day.")).toBeInTheDocument();
  });
});

describe("Deleting an entry", () => {
  it("asks for confirmation before deleting, then closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const entry = {
      id: "entry-1",
      entry_date: "2026-12-30",
      mood_score: 8 as const,
      mood_label: "Very Good",
      mood_color: "#66BB6A",
      title: "A fine day",
      notes: "Long walk outside.",
      tags: [],
      created_at: "2026-12-30T10:00:00+00:00",
      updated_at: "2026-12-30T10:00:00+00:00",
    };

    render(
      <ToastProvider>
        <DataProvider>
          <EntryDialog state={{ mode: "view", entry }} onClose={onClose} onSwitchToEdit={() => undefined} />
        </DataProvider>
      </ToastProvider>,
    );

    expect(screen.getByRole("dialog", { name: "Wednesday, 30 December 2026" })).toBeInTheDocument();
    expect(screen.getByText("Long walk outside.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Delete$/ }));
    expect(api.deleteEntry).not.toHaveBeenCalled();
    expect(screen.getByText(/This cannot be undone/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete entry" }));
    expect(api.deleteEntry).toHaveBeenCalledWith("entry-1");
    expect(await screen.findByText(/Entry deleted for 30 Dec 2026/)).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });
});
