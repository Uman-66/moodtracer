import { getMood, moodInk } from "@/lib/moods";

const SIZES = {
  sm: "h-6 gap-1.5 px-2 text-xs",
  md: "h-8 gap-2 px-2.5 text-sm",
  lg: "h-11 gap-2.5 px-3.5 text-base",
} as const;

export function MoodBadge({
  score,
  size = "md",
  showLabel = true,
}: {
  score: number | null | undefined;
  size?: keyof typeof SIZES;
  showLabel?: boolean;
}) {
  const mood = getMood(score);
  if (!mood) {
    return (
      <span className={`inline-flex items-center rounded-full border border-border bg-surface-2 font-medium text-muted ${SIZES[size]}`}>
        No entry
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${SIZES[size]}`}
      style={{ backgroundColor: mood.color, color: moodInk(mood.score) }}
    >
      <span className="tabular-nums">{mood.score}</span>
      {showLabel ? <span>{mood.label}</span> : null}
    </span>
  );
}
