import type { ReactNode } from "react";

export interface StatStripItem {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Optional small dot before the value, used to tie a metric to a mood colour. */
  dotColor?: string;
}

/**
 * A row of frosted-glass metric tiles. Each metric keeps its own glass card so
 * the summary reads like the rest of the glass interface.
 */
export function StatStrip({
  items,
  columns = 3,
  className = "",
}: {
  items: StatStripItem[];
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const grid =
    columns === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : columns === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-3";
  return (
    <div className={`grid ${grid} gap-4 ${className}`}>
      {items.map((item) => (
        <div
          key={item.label}
          className="glass-card min-w-0 rounded-[18px] border bg-surface p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 text-[11.5px] text-muted">
            {item.dotColor ? (
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.dotColor }}
                aria-hidden="true"
              />
            ) : null}
            {item.label}
          </p>
          <p className="mt-2.5 break-words font-display text-[28px] leading-none tracking-[-0.01em] tabular-nums text-text sm:text-[30px]">
            {item.value}
          </p>
          {item.hint ? <p className="mt-2 text-xs leading-snug text-text-2">{item.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}
