import type { DistributionLevel } from "@/lib/types";

export function MoodDistributionBars({ levels, dense = false }: { levels: DistributionLevel[]; dense?: boolean }) {
  const max = Math.max(1, ...levels.map((level) => level.count));
  return (
    <ul className={`grid gap-x-8 gap-y-3 ${dense ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
      {levels.map((level) => (
        <li key={level.score} className="flex items-center gap-2.5 text-xs">
          <span
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]"
            style={{ backgroundColor: level.color }}
            aria-hidden="true"
          />
          <span className="w-28 shrink-0 truncate text-text-2 sm:w-32">
            <span className="font-mono font-medium tabular-nums text-text">{level.score}</span> {level.label}
          </span>
          <span className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-[1px] bg-surface-3">
            <span
              className="block h-full"
              style={{ width: `${(level.count / max) * 100}%`, backgroundColor: level.color }}
            />
          </span>
          <span className="w-14 shrink-0 text-right font-mono tabular-nums text-muted">
            {level.count} {level.count === 1 ? "day" : "days"}
          </span>
        </li>
      ))}
    </ul>
  );
}
