"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyComparisonMonth } from "@/lib/types";

interface Row extends MonthlyComparisonMonth {
  short: string;
  bar: number;
  missingBar: number;
}

interface MonthTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: Row }>;
}

function MonthTooltip({ active, payload }: MonthTooltipProps) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs shadow-pop">
      <p className="font-semibold">
        {row.month_name} — {row.average === null ? "No records" : `Average ${row.average.toFixed(2)}`}
      </p>
      <p className="mt-0.5 text-muted">
        {row.recorded_days} of {row.total_days} days recorded
      </p>
    </div>
  );
}

export function MonthlyComparisonChart({ months, height = 250 }: { months: MonthlyComparisonMonth[]; height?: number }) {
  const data: Row[] = months.map((month) => ({
    ...month,
    short: month.month_name.slice(0, 3),
    bar: month.average ?? 0,
    missingBar: month.average === null ? 10 : 0,
  }));
  return (
    <div style={{ width: "100%", height }} role="img" aria-label="Bar chart comparing monthly average mood. Months without records are gray.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 8, bottom: 4, left: -22 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="short" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<MonthTooltip />} cursor={{ fill: "var(--surface-2)", opacity: 0.6 }} />
          <Bar dataKey="bar" stackId="m" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {data.map((row) => (
              <Cell key={row.month} fill="var(--accent)" opacity={row.average === null ? 0 : 1} />
            ))}
          </Bar>
          <Bar dataKey="missingBar" stackId="m" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {data.map((row) => (
              <Cell key={row.month} fill="var(--empty-cell)" />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
