"use client";

interface Option<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string | number> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
}

/**
 * Lightweight frosted-glass segmented control replacing the heavy Astryx
 * runtime/CSS dependency while keeping the exact generic public API and
 * radiogroup keyboard/ARIA semantics.
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
}: SegmentedControlProps<T>) {
  const heightClass = size === "sm" ? "h-8 text-xs px-2.5" : "h-9 text-[13px] px-3";

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--glass-border)] bg-[var(--glass-inset-fill)] p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`${heightClass} rounded-[9px] font-medium transition-[background-color,color,box-shadow] duration-150 ${
              active
                ? "bg-accent text-accent-ink shadow-[0_4px_12px_-4px_rgba(39,108,196,0.6)]"
                : "text-text-2 hover:bg-[var(--hover-surface)] hover:text-text"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
