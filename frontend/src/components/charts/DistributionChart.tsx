"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DistributionLevel } from "@/lib/types";

interface DistTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: DistributionLevel }>;
}

function DistTooltip({ active, payload }: DistTooltipProps) {
  const level = active ? payload?.[0]?.payload : undefined;
  if (!level) return null;
  return (
    <div className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs shadow-pop">
      <p className="font-semibold">
        {level.score} · {level.label}
      </p>
      <p className="mt-0.5 text-muted">
        {level.count} {level.count === 1 ? "day" : "days"} · {level.percentage}% of recorded days
      </p>
    </div>
  );
}

export function DistributionChart({ levels, height = 250 }: { levels: DistributionLevel[]; height?: number }) {
  return (
    <div style={{ width: "100%", height }} role="img" aria-label="Bar chart of days recorded for each mood score from 1 to 10">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={levels} margin={{ top: 18, right: 8, bottom: 4, left: -22 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="score"
            tick={{ fontSize: 12, fill: "var(--muted)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<DistTooltip />} cursor={{ fill: "var(--surface-2)", opacity: 0.6 }} />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {levels.map((level) => (
              <Cell key={level.score} fill={level.color} />
            ))}
            <LabelList
              dataKey="count"
              position="top"
              formatter={(value: unknown) => (Number(value) > 0 ? String(value) : "")}
              style={{ fontSize: 11, fill: "var(--muted)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
