"use client";

import { Check } from "lucide-react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { MOODS, getMood, moodInk } from "@/lib/moods";
import type { MoodScore } from "@/lib/types";

interface MoodSelectorProps {
  value: MoodScore | null;
  onChange: (score: MoodScore) => void;
  idPrefix?: string;
}

/**
 * Ten soft, individually coloured mood tiles. The original mood-to-colour
 * mapping is preserved: unselected tiles use a quiet tint of the mood colour,
 * and the selected tile fills with the exact mood colour with a check mark.
 */
export function MoodSelector({ value, onChange, idPrefix = "mood" }: MoodSelectorProps) {
  const selected = getMood(value);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, score: MoodScore) => {
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = score === 10 ? 1 : score + 1;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = score === 1 ? 10 : score - 1;
    if (event.key === "Home") next = 1;
    if (event.key === "End") next = 10;
    if (next === null) return;
    event.preventDefault();
    onChange(next as MoodScore);
    document.getElementById(`${idPrefix}-${next}`)?.focus();
  };

  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Mood score from 1 (Terrible) to 10 (Outstanding)"
        className="grid grid-cols-5 gap-1.5 sm:gap-2"
      >
        {MOODS.map((mood) => {
          const active = value === mood.score;
          const ink = moodInk(mood.score);
          return (
            <button
              key={mood.score}
              id={`${idPrefix}-${mood.score}`}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${mood.score} ${mood.label}`}
              title={`${mood.score} ${mood.label}: ${mood.description}`}
              tabIndex={active || (value === null && mood.score === 1) ? 0 : -1}
              onClick={() => onChange(mood.score)}
              onKeyDown={(event) => handleKeyDown(event, mood.score)}
              className={`group relative flex min-h-[70px] flex-col items-center justify-center gap-1.5 rounded-[10px] border px-0.5 py-3 transition-[transform,border-color,filter] duration-150 ease-out sm:min-h-[80px] sm:px-1 ${
                active
                  ? "z-10 -translate-y-0.5 border-transparent ring-2 ring-text/85 ring-offset-2 ring-offset-surface"
                  : "border-hairline hover:-translate-y-0.5 hover:border-border-strong hover:brightness-[1.08]"
              }`}
              style={{
                backgroundColor: active ? mood.color : `color-mix(in srgb, ${mood.color} 17%, transparent)`,
                color: active ? ink : "var(--text)",
              }}
            >
              <span className="flex items-center gap-1.5">
                {active ? (
                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: mood.color }}
                  />
                )}
                <span className="text-[19px] font-semibold leading-none tabular-nums sm:text-[21px]">{mood.score}</span>
              </span>
              <span className="max-w-full text-center text-[9.5px] font-medium leading-[1.12] sm:text-[11px]">
                {mood.label}
              </span>
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="mt-4 flex min-h-[24px] flex-wrap items-center gap-x-3 gap-y-1 px-0.5">
        {selected ? (
          <>
            <span
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-xs font-semibold tabular-nums"
              style={{ backgroundColor: selected.color, color: moodInk(selected.score) }}
              aria-hidden="true"
            >
              {selected.score}
            </span>
            <span className="text-sm font-medium text-text">{selected.label}</span>
            <span className="text-[13px] text-text-2">{selected.description}</span>
          </>
        ) : (
          <p className="text-[13px] text-text-2">Pick a level from 1 (Terrible) to 10 (Outstanding).</p>
        )}
      </div>
    </div>
  );
}
