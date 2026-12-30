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
              tabIndex={active || (value === null && mood.score === 1) ? 0 : -1}
              onClick={() => onChange(mood.score)}
              onKeyDown={(event) => handleKeyDown(event, mood.score)}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 transition-all duration-150 ease-out sm:h-[4.5rem] ${
                active
                  ? "z-10 -translate-y-0.5 scale-[1.04] ring-2 ring-text ring-offset-2 ring-offset-surface"
                  : "opacity-85 hover:-translate-y-0.5 hover:opacity-100"
              }`}
              style={{ backgroundColor: mood.color, color: ink }}
            >
              <span className="text-xl font-bold leading-none tabular-nums">{mood.score}</span>
              <span className="max-w-full text-center text-[10px] font-semibold leading-[1.1] sm:text-[11px]">
                {mood.label}
              </span>
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full"
                  style={{ backgroundColor: ink, color: mood.color }}
                >
                  <Check size={11} strokeWidth={3.5} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="mt-3 flex min-h-[3.5rem] items-center gap-3 rounded-xl border border-border bg-surface-2 px-3.5 py-3 text-sm">
        {selected ? (
          <>
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg font-bold tabular-nums"
              style={{ backgroundColor: selected.color, color: moodInk(selected.score) }}
              aria-hidden="true"
            >
              {selected.score}
            </span>
            <div className="min-w-0">
              <p className="font-semibold leading-tight text-text">
                {selected.score} · {selected.label}
              </p>
              <p className="text-xs text-text-2">{selected.description}</p>
            </div>
          </>
        ) : (
          <p className="text-text-2">Pick a level from 1 (Terrible) to 10 (Outstanding).</p>
        )}
      </div>
    </div>
  );
}
