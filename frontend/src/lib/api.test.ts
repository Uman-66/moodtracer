import { beforeEach, describe, expect, it, vi } from "vitest";

const nativeMock = vi.hoisted(() => ({
  available: false,
  plugin: {
    health: vi.fn(),
    listEntries: vi.fn(),
    getEntryByDate: vi.fn(),
    createEntry: vi.fn(),
    getWeek: vi.fn(),
    getMonth: vi.fn(),
    getYear: vi.fn(),
    getSummary: vi.fn(),
    getDistribution: vi.fn(),
    getTrends: vi.fn(),
    getMonthlyComparison: vi.fn(),
    getConsistency: vi.fn(),
    listTags: vi.fn(),
    createTag: vi.fn(),
    updateTag: vi.fn(),
    deleteTag: vi.fn(),
    listProductivityEntries: vi.fn(),
    getProductivityEntryByDate: vi.fn(),
    createProductivityEntry: vi.fn(),
    exportData: vi.fn(),
    previewImport: vi.fn(),
    importBackup: vi.fn(),
  },
}));

vi.mock("./local-db", () => ({
  isNativeDbAvailable: () => nativeMock.available,
  getNativeDb: () => nativeMock.plugin,
}));

import { ApiError, api, productivityApi } from "./api";

describe("api native SQLite bridge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nativeMock.available = true;
  });

  it("routes getEntryByDate to native plugin and returns null when missing", async () => {
    nativeMock.plugin.getEntryByDate.mockResolvedValueOnce({ found: false, entry: null });
    expect(await api.getEntryByDate("2026-01-01")).toBeNull();
    expect(nativeMock.plugin.getEntryByDate).toHaveBeenCalledWith({ date: "2026-01-01" });
  });

  it("maps native plugin error codes to ApiError", async () => {
    nativeMock.plugin.createEntry.mockRejectedValueOnce({
      code: "409",
      message: "An entry already exists for 2026-01-01",
    });
    await expect(
      api.createEntry({
        entry_date: "2026-01-01",
        mood_score: 7,
        title: null,
        notes: null,
        tag_ids: [],
      }),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "An entry already exists for 2026-01-01",
    } satisfies Partial<ApiError>);
  });

  it("unwraps listTags items from native plugin response", async () => {
    const tags = [{ id: "t1", name: "Work", color: null, entry_count: 2 }];
    nativeMock.plugin.listTags.mockResolvedValueOnce({ items: tags });
    expect(await api.listTags()).toEqual(tags);
  });

  it("routes productivity calls to native plugin independently", async () => {
    const entry = {
      id: "p1",
      entry_date: "2026-01-02",
      score: 8,
      title: "Deep focus",
      notes: null,
      created_at: "2026-01-02T10:00:00Z",
      updated_at: "2026-01-02T10:00:00Z",
    };
    nativeMock.plugin.getProductivityEntryByDate.mockResolvedValueOnce({ found: true, entry });
    expect(await productivityApi.getEntryByDate("2026-01-02")).toEqual(entry);
    expect(nativeMock.plugin.getEntryByDate).not.toHaveBeenCalled();
  });

  it("routes exportData directly to native plugin", async () => {
    const payload = { content: '{"version":1}', mimeType: "application/json", filename: "moodtracer-backup.json" };
    nativeMock.plugin.exportData.mockResolvedValueOnce(payload);
    expect(await api.exportData("json")).toEqual(payload);
  });
});
