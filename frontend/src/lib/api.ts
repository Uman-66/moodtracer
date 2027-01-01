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
  } = {}) => request<EntryList>(`/entries${qs(params)}`),
  getEntryByDate: (date: string) => request<Entry | null>(`/entries/date/${date}`).catch((error: ApiError) => {
    if (error.status === 404) return null;
    throw error;
  }),
  createEntry: (payload: EntryPayload) => request<Entry>("/entries", { method: "POST", body: body(payload) }),

  // Calendar
  getWeek: (date: string, weekStart: WeekStart) => request<WeekCalendar>(`/calendar/weekly${qs({ date, week_start: weekStart })}`),
  getMonth: (year: number, month: number, weekStart: WeekStart) =>
    request<MonthCalendar>(`/calendar/monthly${qs({ year, month, week_start: weekStart })}`),
  getYear: (year: number) => request<YearCalendar>(`/calendar/yearly${qs({ year })}`),

  // Analytics
  getSummary: (today: string) => request<Summary>(`/analytics/summary${qs({ today })}`),
  getDistribution: (params: { start?: string; end?: string; year?: number } = {}) =>
    request<Distribution>(`/analytics/distribution${qs(params)}`),
  getTrends: (days: number, today: string) => request<Trends>(`/analytics/trends${qs({ days, today })}`),
  getMonthlyComparison: (year: number) => request<MonthlyComparison>(`/analytics/monthly-comparison${qs({ year })}`),
  getConsistency: (start: string, end: string) => request<Consistency>(`/analytics/consistency${qs({ start, end })}`),

  // Tags
  listTags: () => request<TagWithCount[]>("/tags"),
  createTag: (name: string) => request<Tag>("/tags", { method: "POST", body: body({ name }) }),
  updateTag: (id: string, payload: { name?: string; color?: string | null }) =>
    request<Tag>(`/tags/${id}`, { method: "PUT", body: body(payload) }),
  deleteTag: (id: string) => request<void>(`/tags/${id}`, { method: "DELETE" }),

  // Data
  previewImport: (backup: BackupFile) => request<ImportPreview>("/import/preview", { method: "POST", body: body(backup) }),
  importBackup: (backup: BackupFile) => request<ImportResult>("/import", { method: "POST", body: body(backup) }),
  exportUrl: (format: "json" | "csv") => apiUrl(`/api/export${qs({ format })}`),
};

export const productivityApi = {
  listEntries: (params: { start?: string; end?: string; limit?: number; offset?: number } = {}) =>
    request<ProductivityEntryList>(`/productivity/entries${qs(params)}`),
  getEntryByDate: (date: string) =>
    request<ProductivityEntry>(`/productivity/entries/date/${date}`).catch((error: ApiError) => {
      if (error.status === 404) return null;
      throw error;
    }),
  createEntry: (payload: { entry_date: string; score: ProductivityScore; title: string | null; notes: string | null }) =>
    request<ProductivityEntry>("/productivity/entries", { method: "POST", body: body(payload) }),
};

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Try again.";
}
