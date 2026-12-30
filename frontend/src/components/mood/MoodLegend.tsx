import { MOODS } from "@/lib/moods";

export function MoodLegend({ showMissing = false, className = "" }: { showMissing?: boolean; className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-xs ${className}`} aria-label="Mood color legend">
      {MOODS.map((mood) => (
        <li key={mood.score} className="flex items-center gap-1.5">
          <span
            className="inline-block h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/10"
            style={{ backgroundColor: mood.color }}
            aria-hidden="true"
          />
          <span className="text-muted">
            <span className="font-semibold text-text tabular-nums">{mood.score}</span> {mood.label}
          </span>
        </li>
      ))}
      {showMissing ? (
        <li className="flex items-center gap-1.5">
          <span
            className="inline-block h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/10"
            style={{ backgroundColor: "var(--empty-cell)" }}
            aria-hidden="true"
          />
          <span className="text-muted">No entry</span>
        </li>
      ) : null}
    </ul>
  );
}
