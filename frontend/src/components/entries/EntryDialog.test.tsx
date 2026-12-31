import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "@/lib/api";
import type { Entry } from "@/lib/types";
import { DataProvider } from "@/components/providers/DataProvider";
import { EntryModalProvider, useEntryModal } from "@/components/providers/EntryModalProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      listTags: vi.fn(),
      getEntryByDate: vi.fn(),
      createEntry: vi.fn(),
      createTag: vi.fn(),
    },
  };
});

const entry: Entry = {
  id: "entry-1",
  entry_date: "2026-12-01",
  mood_score: 4,
  mood_label: "Low",
  mood_color: "#F57C00",
  title: "Old title",
  notes: "Old note",
  tags: [{ id: "t1", name: "Health", color: null, created_at: "2026-12-01T10:00:00Z" }],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

let modal: ReturnType<typeof useEntryModal> | null = null;

function Harness() {
  const value = useEntryModal();
  useEffect(() => {
    modal = value;
  }, [value]);
  return null;
}

function renderModal() {
  render(
    <ToastProvider>
      <DataProvider>
        <EntryModalProvider>
          <Harness />
        </EntryModalProvider>
      </DataProvider>
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.mocked(api.listTags).mockResolvedValue([{ id: "t1", name: "Health", color: null, created_at: "", entry_count: 1 }]);
  vi.mocked(api.getEntryByDate).mockReset();
  vi.mocked(api.createEntry).mockReset();
  vi.mocked(api.createTag).mockReset();
  modal = null;
});

describe("Permanent mood entries", () => {
  it("opens saved entries as read-only records with no edit or delete controls", async () => {
    vi.mocked(api.getEntryByDate).mockResolvedValue(entry);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-01");
    });

    const dialog = await screen.findByRole("dialog", { name: "Tuesday, 1 December 2026" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Old note")).toBeInTheDocument();
    expect(screen.getByText(/Saved permanently/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit|delete/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(api.getEntryByDate).toHaveBeenCalledWith("2026-12-01");
  });

  it("opens a new form for an empty day and creates one permanent entry", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate).mockResolvedValue(null);
    vi.mocked(api.createEntry).mockResolvedValue(entry);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-02");
    });
    expect(await screen.findByRole("dialog", { name: "New check-in" })).toBeInTheDocument();
    expect(document.querySelector("#entry-date")).toHaveValue("2026-12-02");
    await user.click(screen.getByRole("radio", { name: "4 Low" }));
    await user.click(screen.getByRole("button", { name: "Save permanently" }));
    await waitFor(() => expect(api.createEntry).toHaveBeenCalledTimes(1));
    expect(api.createEntry).toHaveBeenCalledWith({
      entry_date: "2026-12-02",
      mood_score: 4,
      title: null,
      notes: null,
      tag_ids: [],
    });
  });

  it("shows the existing permanent entry after a duplicate-date create conflict", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(entry);
    vi.mocked(api.createEntry).mockRejectedValue(new ApiError(409, "Already exists"));
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-01");
    });
    await user.click(await screen.findByRole("radio", { name: "4 Low" }));
    await user.click(screen.getByRole("button", { name: "Save permanently" }));
    expect(await screen.findByText("Old note")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit|delete/i })).not.toBeInTheDocument();
  });
});

describe("Unsaved new-entry protection", () => {
  it("asks before discarding a new, unsaved check-in", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate).mockResolvedValue(null);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-04");
    });
    await user.click(await screen.findByRole("radio", { name: "7 Good" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Discard unsaved changes?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(screen.queryByText("Discard unsaved changes?")).not.toBeInTheDocument());
    expect(api.createEntry).not.toHaveBeenCalled();
  });
});
