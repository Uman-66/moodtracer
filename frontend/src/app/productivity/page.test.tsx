import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataProvider } from "@/components/providers/DataProvider";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { productivityApi } from "@/lib/api";
import type { ProductivityEntry } from "@/lib/types";
import ProductivityPage from "./page";

vi.mock("@/lib/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/hooks")>();
  return { ...actual, useToday: () => "2026-12-31" };
});

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    productivityApi: {
      ...actual.productivityApi,
      listEntries: vi.fn(),
      getEntryByDate: vi.fn(),
      createEntry: vi.fn(),
    },
  };
});

const savedEntry: ProductivityEntry = {
  id: "productivity-1",
  entry_date: "2026-12-31",
  score: 8,
  title: "Quiet progress",
  notes: "Kept the work small and focused.",
  created_at: "2026-12-31T12:00:00Z",
  updated_at: "2026-12-31T12:00:00Z",
};

describe("Productivity permanent entries", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/productivity?date=2026-12-31");
    vi.mocked(productivityApi.listEntries).mockResolvedValue({
      items: [savedEntry],
      total: 1,
      limit: 366,
      offset: 0,
    });
    vi.mocked(productivityApi.getEntryByDate).mockResolvedValue(savedEntry);
    vi.mocked(productivityApi.createEntry).mockReset();
  });

  it("renders saved dates as read-only and never offers edit or delete actions", async () => {
    render(
      <DataProvider>
        <SettingsProvider>
          <ToastProvider>
            <ProductivityPage />
          </ToastProvider>
        </SettingsProvider>
      </DataProvider>,
    );

    expect(await screen.findAllByText("Quiet progress")).not.toHaveLength(0);
    expect(screen.getAllByText("Kept the work small and focused.")).not.toHaveLength(0);
    expect(screen.getByText(/Saved permanently/)).toBeInTheDocument();
    expect(await screen.findByRole("group", { name: "December 2026 productivity calendar" })).toBeInTheDocument();
    expect(productivityApi.listEntries).toHaveBeenCalledWith({
      start: "2026-12-01",
      end: "2026-12-31",
      limit: 31,
    });
    expect(screen.queryByRole("group", { name: /Choose a productivity score/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit|delete|save permanently/i })).not.toBeInTheDocument();
    expect(productivityApi.createEntry).not.toHaveBeenCalled();
  });

  it("ignores a cleared date instead of querying year zero", async () => {
    render(
      <DataProvider>
        <SettingsProvider>
          <ToastProvider>
            <ProductivityPage />
          </ToastProvider>
        </SettingsProvider>
      </DataProvider>,
    );

    expect(await screen.findByRole("group", { name: "December 2026 productivity calendar" })).toBeInTheDocument();
    const input = screen.getByLabelText("Productivity entry date");
    expect(input).toHaveValue("2026-12-31");
    const callsBefore = vi.mocked(productivityApi.listEntries).mock.calls.length;

    fireEvent.change(input, { target: { value: "" } });

    await waitFor(() => expect(input).toHaveValue("2026-12-31"));
    expect(vi.mocked(productivityApi.listEntries).mock.calls.length).toBe(callsBefore);
    expect(screen.queryByText(/Input should be a valid date/)).not.toBeInTheDocument();
    for (const [params] of vi.mocked(productivityApi.listEntries).mock.calls) {
      expect(params?.start).not.toBe("0-01-01");
    }
  });
});
