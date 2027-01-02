"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyComparisonMonth } from "@/lib/types";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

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
    <div className="relative rounded-[10px] border border-border-strong bg-surface-3 px-3 py-2.5 text-xs">
      <p className="font-medium text-text">
        {row.month_name}
        {row.average === null ? ", no records" : `, average ${row.average.toFixed(2)}`}
      </p>
      <p className="mt-1.5 text-text-2">
        {row.recorded_days} of {row.total_days} days recorded
      </p>
    </div>
  );
}

export function MonthlyComparisonChart({ months, height = 250 }: { months: MonthlyComparisonMonth[]; height?: number }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const data: Row[] = months.map((month) => ({
    ...month,
    short: month.month_name.slice(0, 3),
    bar: month.average ?? 0,
    missingBar: month.average === null ? 10 : 0,
  }));
  return (
    <div
      style={{ width: "100%", height }}
      role="img"
      aria-label="Bar chart comparing monthly average mood. Months without records are gray."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.45} vertical={false} />
          <XAxis
            dataKey="short"
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tickMargin={10}
          />
          <YAxis
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip content={<MonthTooltip />} cursor={{ fill: "var(--surface-2)", opacity: 0.4 }} />
          <Bar
            dataKey="bar"
            stackId="m"
            isAnimationActive={!prefersReducedMotion}
            animationDuration={500}
            animationEasing="ease-in-out"
            maxBarSize={18}
          >
            {data.map((row) => (
              <Cell key={row.month} fill="var(--accent)" opacity={row.average === null ? 0 : 0.82} />
            ))}
          </Bar>
          <Bar
            dataKey="missingBar"
            stackId="m"
            isAnimationActive={!prefersReducedMotion}
            animationDuration={500}
            animationEasing="ease-in-out"
            maxBarSize={18}
          >
            {data.map((row) => (
              <Cell key={row.month} fill="var(--empty-cell)" opacity={0.7} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
