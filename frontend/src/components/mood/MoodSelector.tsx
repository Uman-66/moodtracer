"use client";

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
      <div role="radiogroup" aria-label="Mood score from 1 (Terrible) to 10 (Outstanding)" className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 sm:gap-2">
        {MOODS.map((mood) => {
          const active = value === mood.score;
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
              className={`flex h-14 flex-col items-center justify-center rounded-xl border border-black/5 px-0.5 transition-all duration-150 hover:-translate-y-0.5 sm:h-16 ${
                active ? "-translate-y-0.5 scale-[1.03]" : "opacity-90 hover:opacity-100"
              }`}
              style={{
                backgroundColor: mood.color,
                color: moodInk(mood.score),
                boxShadow: active ? `0 0 0 2px var(--surface), 0 0 0 4px ${mood.color}` : undefined,
              }}
            >
              <span className="text-lg font-bold leading-none tabular-nums">{mood.score}</span>
              <span className="mt-1 hidden max-w-full truncate px-0.5 text-[10px] font-medium leading-none sm:block">{mood.label}</span>
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="mt-3 min-h-[3.25rem] rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm">
        {selected ? (
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base font-bold tabular-nums"
              style={{ backgroundColor: selected.color, color: moodInk(selected.score) }}
              aria-hidden="true"
            >
              {selected.score}
            </span>
            <div className="min-w-0">
              <p className="font-semibold leading-tight">
                {selected.score} · {selected.label}
              </p>
              <p className="text-xs text-muted">{selected.description}</p>
            </div>
          </div>
        ) : (
          <p className="pt-1 text-muted">Pick a level from 1 (Terrible) to 10 (Outstanding).</p>
        )}
      </div>
    </div>
  );
}
