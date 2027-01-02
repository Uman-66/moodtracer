import { getNativeDb, isNativeDbAvailable, type ExportPayload, type SaveExportResult } from "./local-db";
import type {
  BackupFile,
  Consistency,
  Distribution,
  Entry,
  EntryList,
  EntryPayload,
  ImportPreview,
  ImportResult,
  MonthCalendar,
  MonthlyComparison,
  ProductivityEntry,
  ProductivityEntryList,
  ProductivityScore,
  Summary,
  Tag,
  TagWithCount,
  Task,
  TaskList,
  TaskMonthProgress,
  Trends,
  WeekCalendar,
  WeekStart,
  YearCalendar,
} from "./types";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type QueryValue = string | number | boolean | null | undefined;

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/+$/, "");

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function qs(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function describeDetail(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const loc = Array.isArray((item as { loc?: unknown[] }).loc)
          ? (item as { loc: unknown[] }).loc.filter((part) => part !== "body").join(".")
          : "";
        const msg = typeof (item as { msg?: unknown }).msg === "string" ? (item as { msg: string }).msg : "Invalid value";
        return loc ? `${loc}: ${msg}` : msg;
      })
      .filter(Boolean);
    return parts.length ? parts.join("; ") : null;
  }
  return null;
}

async function nativeCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const obj = err && typeof err === "object" ? (err as { code?: unknown; message?: unknown }) : null;
    const rawCode = obj?.code;
    const status = typeof rawCode === "number" ? rawCode : typeof rawCode === "string" && /^\d+$/.test(rawCode) ? Number(rawCode) : 500;
    const message = typeof obj?.message === "string" && obj.message ? obj.message : "Database request failed.";
    throw new ApiError(status, message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(`/api${path}`), {
      ...init,
      cache: "no-store",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload && typeof payload === "object" ? describeDetail((payload as { detail?: unknown }).detail) : null;
    const fallback =
      response.status === 404
        ? "Not found"
        : response.status === 409
          ? "This record already exists"
          : response.status >= 500
            ? "The server had a problem. Try again."
            : `Request failed (${response.status})`;
    throw new ApiError(response.status, detail ?? fallback);
  }
  return payload as T;
}

const body = (data: unknown) => JSON.stringify(data);

export const api = {
  // Entries
  listEntries: (params: {
    start?: string;
    end?: string;
    q?: string;
    mood?: number;
    tag?: string;
    tag_id?: string;
    has_notes?: boolean;
    limit?: number;
    offset?: number;
    order?: "asc" | "desc";
  } = {}) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().listEntries(params))
      : request<EntryList>(`/entries${qs(params)}`),
  getEntryByDate: (date: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getEntryByDate({ date })).then((res) => (res.found ? res.entry : null))
      : request<Entry | null>(`/entries/date/${date}`).catch((error: ApiError) => {
          if (error.status === 404) return null;
          throw error;
        }),
  createEntry: (payload: EntryPayload) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().createEntry(payload))
      : request<Entry>("/entries", { method: "POST", body: body(payload) }),

  // Calendar
  getWeek: (date: string, weekStart: WeekStart) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getWeek({ date, week_start: weekStart }))
      : request<WeekCalendar>(`/calendar/weekly${qs({ date, week_start: weekStart })}`),
  getMonth: (year: number, month: number, weekStart: WeekStart) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getMonth({ year, month, week_start: weekStart }))
      : request<MonthCalendar>(`/calendar/monthly${qs({ year, month, week_start: weekStart })}`),
  getYear: (year: number) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getYear({ year }))
      : request<YearCalendar>(`/calendar/yearly${qs({ year })}`),

  // Analytics
  getSummary: (today: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getSummary({ today }))
      : request<Summary>(`/analytics/summary${qs({ today })}`),
  getDistribution: (params: { start?: string; end?: string; year?: number } = {}) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getDistribution(params))
      : request<Distribution>(`/analytics/distribution${qs(params)}`),
  getTrends: (days: number, today: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getTrends({ days, today }))
      : request<Trends>(`/analytics/trends${qs({ days, today })}`),
  getMonthlyComparison: (year: number) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getMonthlyComparison({ year }))
      : request<MonthlyComparison>(`/analytics/monthly-comparison${qs({ year })}`),
  getConsistency: (start: string, end: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getConsistency({ start, end }))
      : request<Consistency>(`/analytics/consistency${qs({ start, end })}`),

  // Tags
  listTags: () =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().listTags()).then((res) => res.items)
      : request<TagWithCount[]>("/tags"),
  createTag: (name: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().createTag({ name }))
      : request<Tag>("/tags", { method: "POST", body: body({ name }) }),
  updateTag: (id: string, payload: { name?: string; color?: string | null }) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().updateTag({ id, ...payload }))
      : request<Tag>(`/tags/${id}`, { method: "PUT", body: body(payload) }),
  deleteTag: (id: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().deleteTag({ id }))
      : request<void>(`/tags/${id}`, { method: "DELETE" }),

  // Tasks (monthly list, editable)
  listTasks: (month: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().listTasks({ month }))
      : request<TaskList>(`/tasks${qs({ month })}`),
  createTask: (month: string, title: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().createTask({ month, title }))
      : request<Task>("/tasks", { method: "POST", body: body({ month, title }) }),
  setTaskDone: (id: string, isDone: boolean) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().setTaskDone({ id, is_done: isDone }))
      : request<Task>(`/tasks/${id}`, { method: "PUT", body: body({ is_done: isDone }) }),
  deleteTask: (id: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().deleteTask({ id }))
      : request<void>(`/tasks/${id}`, { method: "DELETE" }),
  listTaskYear: async (year: number): Promise<TaskMonthProgress[]> => {
    const monthKeys = Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`);
    return Promise.all(
      monthKeys.map(async (month) => {
        const { items } = await api.listTasks(month);
        return { month, total: items.length, done: items.filter((task) => task.is_done).length };
      }),
    );
  },

  // Data
  previewImport: (backup: BackupFile) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().previewImport(backup))
      : request<ImportPreview>("/import/preview", { method: "POST", body: body(backup) }),
  importBackup: (backup: BackupFile) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().importBackup(backup))
      : request<ImportResult>("/import", { method: "POST", body: body(backup) }),
  exportData: async (format: "json" | "csv"): Promise<ExportPayload> => {
    if (isNativeDbAvailable()) {
      return nativeCall(() => getNativeDb().exportData({ format }));
    }
    const response = await fetch(apiUrl(`/api/export${qs({ format })}`), { cache: "no-store" });
    if (!response.ok) throw new ApiError(response.status, "Export failed");
    const content = await response.text();
    const stamp = new Date().toISOString().slice(0, 10);
    return {
      content,
      mimeType: format === "json" ? "application/json" : "text/csv",
      filename: `moodtracer-backup-${stamp}.${format}`,
    };
  },
  saveExport: async (payload: { filename: string; mimeType: string; content: string }): Promise<SaveExportResult> => {
    if (isNativeDbAvailable()) {
      return nativeCall(() => getNativeDb().saveExport(payload));
    }
    return { saved: false };
  },
  exportUrl: (format: "json" | "csv") => apiUrl(`/api/export${qs({ format })}`),
};

export const productivityApi = {
  listEntries: (params: { start?: string; end?: string; limit?: number; offset?: number } = {}) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().listProductivityEntries(params))
      : request<ProductivityEntryList>(`/productivity/entries${qs(params)}`),
  getEntryByDate: (date: string) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().getProductivityEntryByDate({ date })).then((res) => (res.found ? res.entry : null))
      : request<ProductivityEntry>(`/productivity/entries/date/${date}`).catch((error: ApiError) => {
          if (error.status === 404) return null;
          throw error;
        }),
  createEntry: (payload: { entry_date: string; score: ProductivityScore; title: string | null; notes: string | null }) =>
    isNativeDbAvailable()
      ? nativeCall(() => getNativeDb().createProductivityEntry(payload))
      : request<ProductivityEntry>("/productivity/entries", { method: "POST", body: body(payload) }),
};

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Try again.";
}
