import type { MoodScore } from "./types";

/**
 * The single mood-color utility for the frontend.
 * The same 10 values live in backend/app/moods.py; keep both in sync.
 */
export interface MoodLevel {
  score: MoodScore;
  label: string;
  color: string;
  description: string;
}

export const MOODS: readonly MoodLevel[] = [
  { score: 1, label: "Terrible", color: "#B71C1C", description: "A very hard day" },
  { score: 2, label: "Very Bad", color: "#D32F2F", description: "Mostly difficult" },
  { score: 3, label: "Bad", color: "#E64A19", description: "Clearly off" },
  { score: 4, label: "Low", color: "#F57C00", description: "Below my usual self" },
  { score: 5, label: "Below Average", color: "#FBC02D", description: "A bit flat" },
  { score: 6, label: "Okay", color: "#DCE775", description: "Steady and fine" },
  { score: 7, label: "Good", color: "#9CCC65", description: "A pleasant day" },
  { score: 8, label: "Very Good", color: "#66BB6A", description: "Bright and uplifting" },
  { score: 9, label: "Excellent", color: "#2EAD59", description: "A great day" },
  { score: 10, label: "Outstanding", color: "#087F46", description: "One of the best" },
];

export const MOOD_BY_SCORE: Record<MoodScore, MoodLevel> = Object.fromEntries(
  MOODS.map((mood) => [mood.score, mood]),
) as Record<MoodScore, MoodLevel>;

/** Neutral gray for days without an entry. Never a mood color. */
export const NEUTRAL_COLOR = "#363d5e";
export const EMPTY_CELL_VAR = "var(--empty-cell)";

function isMoodScore(value: number | null | undefined): value is MoodScore {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 10;
}

export function getMood(score: number | null | undefined): MoodLevel | null {
  return isMoodScore(score) ? MOOD_BY_SCORE[score] : null;
}

export function moodLabel(score: number | null | undefined): string {
  return getMood(score)?.label ?? "No entry";
}

export function moodColor(score: number | null | undefined): string {
  return getMood(score)?.color ?? NEUTRAL_COLOR;
}

/** Background color for a calendar square: mood color, or the neutral empty-cell color. */
export function cellColor(score: number | null | undefined): string {
  const mood = getMood(score);
  return mood ? mood.color : EMPTY_CELL_VAR;
}

/** Text color with readable contrast on a mood color (never color alone: numbers/labels are always shown). */
export function moodInk(score: number | null | undefined): string {
  const mood = getMood(score);
  if (!mood) return "var(--muted)";
  const hex = mood.color.slice(1);
  const channels = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.2 ? "#16210F" : "#FFFFFF";
}

export function formatAverage(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(1).replace(/\.0$/, ".0");
}
