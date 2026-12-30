import type { ReactNode } from "react";

export interface StatStripItem {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Optional small dot before the value, used to tie a metric to a mood colour. */
  dotColor?: string;
}

/**
 * A strip of metrics set like an almanac table: one shared hairline above and
 * below, thin dividers between columns, no nested boxes and no icons.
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
    <div className={`grid ${grid} border-y border-hairline ${className}`}>
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`min-w-0 px-1 py-5 sm:px-6 sm:first:pl-0 ${
            index > 0 ? "border-t border-hairline sm:border-t-0 sm:border-l" : ""
          } ${columns === 4 && index === 2 ? "sm:border-l-0 lg:border-l" : ""}`}
        >
          <p className="text-[11.5px] text-muted">{item.label}</p>
          <p className="mt-2 flex items-center gap-2 font-display text-[30px] leading-none tracking-[-0.01em] text-text sm:text-[32px]">
            {item.dotColor ? (
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.dotColor }}
                aria-hidden="true"
              />
            ) : null}
            <span className="min-w-0 break-words tabular-nums">{item.value}</span>
          </p>
          {item.hint ? <p className="mt-2 text-xs leading-snug text-text-2">{item.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}
