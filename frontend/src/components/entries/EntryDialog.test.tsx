import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Entry } from "@/lib/types";
import { api } from "@/lib/api";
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
      updateEntry: vi.fn(),
      deleteEntry: vi.fn(),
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
  vi.mocked(api.updateEntry).mockReset();
  vi.mocked(api.deleteEntry).mockReset();
  vi.mocked(api.createTag).mockReset();
  modal = null;
});

describe("Editing an existing entry", () => {
  it("opens details (not the form) when a recorded day is selected, with an Edit button", async () => {
    vi.mocked(api.getEntryByDate).mockResolvedValue(entry);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-01");
    });

    const dialog = await screen.findByRole("dialog", { name: "Tuesday, 1 December 2026" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Old note")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Edit entry/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(api.getEntryByDate).toHaveBeenCalledWith("2026-12-01");
  });

  it("edits mood, title, notes and tags, and PUTs the same entry id without changing the date", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate).mockResolvedValue(entry);
    vi.mocked(api.updateEntry).mockImplementation(async (id, payload) => ({
      ...entry,
      id,
      mood_score: payload.mood_score ?? entry.mood_score,
      title: payload.title ?? null,
      notes: payload.notes ?? null,
    }));
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-01");
    });

    await user.click(await screen.findByRole("button", { name: /Edit entry/i }));

    // Prefilled form; the date is fixed while editing.
    expect(screen.getByRole("radio", { name: "4 Low" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText(/Title/i)).toHaveValue("Old title");
    expect(screen.getByLabelText(/Journal/i)).toHaveValue("Old note");
    expect(screen.getByRole("button", { name: /Health/ })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector("#entry-date")).toBeNull();
    expect(screen.getAllByText("Tuesday, 1 December 2026").length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("radio", { name: "8 Very Good" }));
    await user.clear(screen.getByLabelText(/Title/i));
    await user.clear(screen.getByLabelText(/Journal/i));
    await user.type(screen.getByLabelText(/Journal/i), "Feeling better");
    await user.click(screen.getByRole("button", { name: /Health/ }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(api.updateEntry).toHaveBeenCalledTimes(1));
    expect(api.updateEntry).toHaveBeenCalledWith("entry-1", {
      mood_score: 8,
      title: null,
      notes: "Feeling better",
      tag_ids: [],
    });
    expect(api.createEntry).not.toHaveBeenCalled();
    expect(await screen.findByText(/Entry updated for 1 Dec 2026/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Tuesday, 1 December 2026" })).not.toBeInTheDocument());
  });

  it("opens a new check-in form for an empty day", async () => {
    vi.mocked(api.getEntryByDate).mockResolvedValue(null);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-02");
    });
    expect(await screen.findByRole("dialog", { name: "New check-in" })).toBeInTheDocument();
    expect(document.querySelector("#entry-date")).toHaveValue("2026-12-02");
    expect(screen.getByRole("button", { name: "Save entry" })).toBeDisabled();
  });
});

describe("Unsaved changes protection", () => {
  it("asks before discarding edits when Cancel is clicked, and keep-editing stays in the form", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate).mockResolvedValue(entry);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-01");
    });
    await user.click(await screen.findByRole("button", { name: /Edit entry/i }));
    await user.click(screen.getByRole("radio", { name: "9 Excellent" }));

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Discard unsaved changes?")).toBeInTheDocument();
    expect(screen.getByText(/have not been saved/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByText("Discard unsaved changes?")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Tuesday, 1 December 2026" })).toBeInTheDocument();
    expect(api.updateEntry).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Tuesday, 1 December 2026" })).not.toBeInTheDocument());
    expect(api.updateEntry).not.toHaveBeenCalled();
  });

  it("closes a clean form with Escape without asking", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getEntryByDate).mockResolvedValue(null);
    renderModal();
    await act(async () => {
      await modal!.openForDate("2026-12-03");
    });
    expect(await screen.findByRole("dialog", { name: "New check-in" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New check-in" })).not.toBeInTheDocument());
    expect(screen.queryByText("Discard unsaved changes?")).not.toBeInTheDocument();
  });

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
