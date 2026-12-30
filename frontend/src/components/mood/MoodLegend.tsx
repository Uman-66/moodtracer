import { MOODS } from "@/lib/moods";

/**
 * Full legend: swatch + score + label (calendar pages).
 * Compact legend: swatch + score numbers only, for the dashboard's chart.
 * Labels stay available to assistive tech and on hover in both variants.
 */
export function MoodLegend({
  showMissing = false,
  compact = false,
  className = "",
}: {
  showMissing?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <ul
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[10.5px] ${className}`}
        aria-label="Mood color legend"
      >
        {MOODS.map((mood) => (
          <li
            key={mood.score}
            className="flex items-center gap-1"
            title={`${mood.score} ${mood.label}`}
            aria-label={`${mood.score} ${mood.label}`}
          >
            <span
              className="inline-block h-[10px] w-[10px] shrink-0 rounded-[2px]"
              style={{ backgroundColor: mood.color }}
              aria-hidden="true"
            />
            <span className="font-mono tabular-nums text-text-2">{mood.score}</span>
          </li>
        ))}
        {showMissing ? (
          <li className="ml-1 flex items-center gap-1.5" title="No entry">
            <span
              className="inline-block h-[10px] w-[10px] shrink-0 rounded-[2px]"
              style={{ backgroundColor: "var(--empty-cell)" }}
              aria-hidden="true"
            />
            <span className="text-text-2">No entry</span>
          </li>
        ) : null}
      </ul>
    );
  }

  return (
    <ul
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] ${className}`}
      aria-label="Mood color legend"
    >
      {MOODS.map((mood) => (
        <li key={mood.score} className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 shrink-0 rounded-[2px]"
            style={{ backgroundColor: mood.color }}
            aria-hidden="true"
          />
          <span className="text-text-2">
            <span className="font-mono font-medium tabular-nums text-text">{mood.score}</span> {mood.label}
          </span>
        </li>
      ))}
      {showMissing ? (
        <li className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 shrink-0 rounded-[2px]"
            style={{ backgroundColor: "var(--empty-cell)" }}
            aria-hidden="true"
          />
          <span className="text-text-2">No entry</span>
        </li>
      ) : null}
    </ul>
  );
}
