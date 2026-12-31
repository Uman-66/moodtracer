import type { ProductivityScore } from "./types";

export const PRODUCTIVITY_LEVELS: {
  score: ProductivityScore;
  label: string;
  color: string;
}[] = [
  { score: 1, label: "Scattered", color: "#685473" },
  { score: 2, label: "Very low", color: "#795B79" },
  { score: 3, label: "Low", color: "#925F80" },
  { score: 4, label: "Unfocused", color: "#AE6B86" },
  { score: 5, label: "Steady", color: "#C67E8B" },
  { score: 6, label: "Good flow", color: "#D49383" },
  { score: 7, label: "Focused", color: "#D6A775" },
  { score: 8, label: "Very focused", color: "#B9AD83" },
  { score: 9, label: "Exceptional", color: "#8FAE9E" },
  { score: 10, label: "In the zone", color: "#76B6B4" },
];

export function getProductivityLevel(score: number): (typeof PRODUCTIVITY_LEVELS)[number] {
  return PRODUCTIVITY_LEVELS[score - 1] ?? PRODUCTIVITY_LEVELS[0];
}

export function productivityColor(score: number | null): string {
  return score === null ? "var(--empty-cell)" : getProductivityLevel(score).color;
}

export function productivityInk(score: number): string {
  return score <= 3 ? "#F8F5F8" : "#211C22";
}
