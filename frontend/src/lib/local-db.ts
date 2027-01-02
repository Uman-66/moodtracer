import { Capacitor, registerPlugin } from "@capacitor/core";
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
  Trends,
  WeekCalendar,
  WeekStart,
  YearCalendar,
} from "./types";

export interface ExportPayload {
  content: string;
  mimeType: string;
  filename: string;
}

export interface SaveExportResult {
  saved: boolean;
  shared?: boolean;
  location?: string;
}

export interface MoodtracerDbNative {
  health(): Promise<{ status: string; database: string }>;
  listEntries(params: Record<string, unknown>): Promise<EntryList>;
  getEntryByDate(params: { date: string }): Promise<{ found: boolean; entry: Entry | null }>;
  createEntry(payload: EntryPayload): Promise<Entry>;
  getWeek(params: { date: string; week_start: WeekStart }): Promise<WeekCalendar>;
  getMonth(params: { year: number; month: number; week_start: WeekStart }): Promise<MonthCalendar>;
  getYear(params: { year: number }): Promise<YearCalendar>;
  getSummary(params: { today: string }): Promise<Summary>;
  getDistribution(params: { start?: string; end?: string; year?: number }): Promise<Distribution>;
  getTrends(params: { days: number; today: string }): Promise<Trends>;
  getMonthlyComparison(params: { year: number }): Promise<MonthlyComparison>;
  getConsistency(params: { start: string; end: string }): Promise<Consistency>;
  listTags(): Promise<{ items: TagWithCount[] }>;
  createTag(payload: { name: string; color?: string | null }): Promise<Tag>;
  updateTag(payload: { id: string; name?: string; color?: string | null }): Promise<Tag>;
  deleteTag(payload: { id: string }): Promise<void>;
  listProductivityEntries(params: Record<string, unknown>): Promise<ProductivityEntryList>;
  getProductivityEntryByDate(params: { date: string }): Promise<{ found: boolean; entry: ProductivityEntry | null }>;
  createProductivityEntry(payload: {
    entry_date: string;
    score: ProductivityScore;
    title: string | null;
    notes: string | null;
  }): Promise<ProductivityEntry>;
  listTasks(params: { month: string }): Promise<TaskList>;
  createTask(payload: { month: string; title: string }): Promise<Task>;
  setTaskDone(payload: { id: string; is_done: boolean }): Promise<Task>;
  deleteTask(payload: { id: string }): Promise<void>;
  exportData(params: { format: "json" | "csv" }): Promise<ExportPayload>;
  saveExport(params: { filename: string; mimeType: string; content: string }): Promise<SaveExportResult>;
  previewImport(backup: BackupFile): Promise<ImportPreview>;
  importBackup(backup: BackupFile): Promise<ImportResult>;
}

const MoodtracerDb = registerPlugin<MoodtracerDbNative>("MoodtracerDb");

export function isNativeDbAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MoodtracerDb");
  } catch {
    return false;
  }
}

export function getNativeDb(): MoodtracerDbNative {
  return MoodtracerDb;
}
