export type MoodScore = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type ProductivityScore = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type WeekStart = "monday" | "sunday";
export type DefaultView = "daily" | "weekly" | "monthly" | "yearly";
export type AppearanceMode = "dark" | "light";

export interface Tag {
  id: string;
  name: string;
  color: string | null;
  created_at?: string;
}

export interface TagWithCount extends Tag {
  entry_count: number;
}

export interface Entry {
  id: string;
  entry_date: string;
  mood_score: MoodScore;
  mood_label: string;
  mood_color: string;
  title: string | null;
  notes: string | null;
  tags: Tag[];
  created_at: string;
  updated_at: string;
}

export interface EntryList {
  items: Entry[];
  total: number;
  limit: number;
  offset: number;
}

export interface EntryPayload {
  entry_date: string;
  mood_score: MoodScore;
  title: string | null;
  notes: string | null;
  tag_ids: string[];
}

export interface ProductivityEntry {
  id: string;
  entry_date: string;
  score: ProductivityScore;
  title: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductivityEntryList {
  items: ProductivityEntry[];
  total: number;
  limit: number;
  offset: number;
}

export interface DaySummary {
  mood_score: MoodScore;
  dates: string[];
  count: number;
}

export interface Summary {
  today: string;
  recorded_today: boolean;
  month_average: number | null;
  year_average: number | null;
  total_recorded_days: number;
  best_day: DaySummary | null;
  lowest_day: DaySummary | null;
  current_streak: number;
  longest_streak: number;
  last_recorded_date: string | null;
}

export interface DistributionLevel {
  score: MoodScore;
  label: string;
  color: string;
  count: number;
  percentage: number;
}

export interface Distribution {
  total_recorded_days: number;
  levels: DistributionLevel[];
  average: number | null;
  start: string | null;
  end: string | null;
}

export interface TrendPoint {
  date: string;
  mood_score: MoodScore;
  mood_label: string;
  mood_color: string;
}

export interface Trends {
  days: number;
  start: string;
  end: string;
  points: TrendPoint[];
  recorded_days: number;
  average: number | null;
  highest: number | null;
  lowest: number | null;
}

export interface MonthlyComparisonMonth {
  month: number;
  month_name: string;
  average: number | null;
  recorded_days: number;
  total_days: number;
  highest: number | null;
  lowest: number | null;
}

export interface MonthlyComparison {
  year: number;
  months: MonthlyComparisonMonth[];
}

export interface Consistency {
  start: string;
  end: string;
  total_days: number;
  recorded_days: number;
  missing_days: number;
  checkin_percentage: number;
}

export interface CalendarDay {
  date: string;
  day: number;
  weekday: number;
  has_entry: boolean;
  mood_score: MoodScore | null;
  mood_label: string | null;
  mood_color: string | null;
  has_notes: boolean;
  has_title: boolean;
  entry_id: string | null;
  title: string | null;
  notes_preview?: string | null;
  tags?: Tag[];
}

export interface CalendarStats {
  average: number | null;
  highest: DaySummary | null;
  lowest: DaySummary | null;
  recorded_days: number;
  total_days: number;
  missing_days: number;
  distribution: DistributionLevel[];
}

export interface WeekCalendar {
  start_date: string;
  end_date: string;
  week_start: WeekStart;
  days: CalendarDay[];
  stats: CalendarStats;
}

export interface MonthCalendar {
  year: number;
  month: number;
  week_start: WeekStart;
  first_weekday: number;
  leading_blanks: number;
  days_in_month: number;
  days: CalendarDay[];
  stats: CalendarStats;
}

export interface YearMonth {
  month: number;
  month_name: string;
  days_in_month: number;
  leading_blanks: number;
  days: CalendarDay[];
}

export interface MonthlyAverage {
  month: number;
  month_name: string;
  average: number | null;
  recorded_days: number;
}

export interface YearStats {
  average: number | null;
  highest: DaySummary | null;
  lowest: DaySummary | null;
  recorded_days: number;
  total_days: number;
  distribution: DistributionLevel[];
  monthly_averages: MonthlyAverage[];
}

export interface YearCalendar {
  year: number;
  is_leap_year: boolean;
  total_days: number;
  months: YearMonth[];
  stats: YearStats;
}

export interface BackupTag {
  name: string;
  color?: string | null;
}

export interface BackupEntry {
  entry_date: string;
  mood_score: number;
  title?: string | null;
  notes?: string | null;
  tags?: string[];
}

export interface BackupProductivityEntry {
  entry_date: string;
  score: number;
  title?: string | null;
  notes?: string | null;
}

export interface Task {
  id: string;
  /** Month key in YYYY-MM form. */
  month: string;
  title: string;
  is_done: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskList {
  month: string;
  items: Task[];
}

export interface TaskMonthProgress {
  /** Month key in YYYY-MM form. */
  month: string;
  total: number;
  done: number;
}

export interface BackupTask {
  month: string;
  title: string;
  is_done?: boolean;
}

export interface BackupFile {
  version: number;
  exported_at?: string | null;
  tags?: BackupTag[];
  entries: BackupEntry[];
  productivity_entries?: BackupProductivityEntry[];
  tasks?: BackupTask[];
}

export interface ImportPreview {
  total_entries: number;
  total_tags: number;
  new_entries: number;
  existing_entries: number;
  new_tags: number;
  existing_tags: number;
  first_date: string | null;
  last_date: string | null;
  total_productivity_entries?: number;
  new_productivity_entries?: number;
  existing_productivity_entries?: number;
  total_tasks?: number;
  new_tasks?: number;
  existing_tasks?: number;
}

export interface ImportResult {
  mode: "skip";
  created_entries: number;
  updated_entries: number;
  skipped_entries: number;
  created_tags: number;
  created_productivity_entries?: number;
  skipped_productivity_entries?: number;
  created_tasks?: number;
  skipped_tasks?: number;
}
