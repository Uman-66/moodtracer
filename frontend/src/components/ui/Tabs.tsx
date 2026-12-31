"use client";

import { useRef, type KeyboardEvent } from "react";

interface TabOption<T extends string | number> {
  value: T;
  label: string;
}

interface TabsProps<T extends string | number> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  idPrefix: string;
  panelId: string;
}

export function Tabs<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  idPrefix,
  panelId,
}: TabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % options.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + options.length) % options.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = options.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    onChange(options[nextIndex].value);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div role="tablist" aria-label={ariaLabel} aria-orientation="horizontal" className="flex overflow-x-auto border-b border-hairline">
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            id={`${idPrefix}-tab-${option.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`shrink-0 border-b-2 px-3 py-2 text-[11.5px] transition-colors ${
              selected
                ? "border-accent font-medium text-accent"
                : "border-transparent text-muted hover:text-text-2"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
