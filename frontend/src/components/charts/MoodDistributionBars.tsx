import type { DistributionLevel } from "@/lib/types";

export function MoodDistributionBars({ levels, dense = false }: { levels: DistributionLevel[]; dense?: boolean }) {
  const max = Math.max(1, ...levels.map((level) => level.count));
  return (
    <ul className={`grid gap-x-6 gap-y-2 ${dense ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
      {levels.map((level) => (
        <li key={level.score} className="flex items-center gap-2.5 text-xs">
          <span
            className="inline-block h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/10"
            style={{ backgroundColor: level.color }}
            aria-hidden="true"
          />
          <span className="w-28 shrink-0 text-muted sm:w-32">
            <span className="font-semibold text-text tabular-nums">{level.score}</span> {level.label}
          </span>
          <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2">
            <span
              className="block h-full rounded-full transition-all duration-300"
              style={{ width: `${(level.count / max) * 100}%`, backgroundColor: level.color }}
            />
          </span>
          <span className="w-14 shrink-0 text-right tabular-nums text-muted">
            {level.count} {level.count === 1 ? "day" : "days"}
          </span>
        </li>
      ))}
    </ul>
  );
}
