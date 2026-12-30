"use client";

import {
  SegmentedControl as AstryxSegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";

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
 * Shared segmented control, built on Astryx's SegmentedControl. The public API
 * stays generic so callers keep their typed values.
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
}: SegmentedControlProps<T>) {
  return (
    <AstryxSegmentedControl
      value={String(value)}
      onChange={(next: string) => {
        const match = options.find((option) => String(option.value) === next);
        if (match) onChange(match.value);
      }}
      label={ariaLabel}
      size={size === "sm" ? "sm" : "md"}
    >
      {options.map((option) => (
        <SegmentedControlItem key={String(option.value)} value={String(option.value)} label={option.label} />
      ))}
    </AstryxSegmentedControl>
  );
}
