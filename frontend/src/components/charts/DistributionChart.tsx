"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DistributionLevel } from "@/lib/types";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

interface DistTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: DistributionLevel }>;
}

function DistTooltip({ active, payload }: DistTooltipProps) {
  const level = active ? payload?.[0]?.payload : undefined;
  if (!level) return null;
  return (
    <div className="relative rounded-[10px] border border-border-strong bg-surface-3 px-3 py-2.5 text-xs">
      <p className="font-medium text-text">
        {level.label}, {level.score} of 10
      </p>
      <p className="mt-1.5 text-text-2">
        {level.count} {level.count === 1 ? "day" : "days"}, {level.percentage}% of recorded days
      </p>
    </div>
  );
}

export function DistributionChart({ levels, height = 250 }: { levels: DistributionLevel[]; height?: number }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  return (
    <div
      style={{ width: "100%", height }}
      role="img"
      aria-label="Bar chart of days recorded for each mood score from 1 to 10"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={levels} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.45} vertical={false} />
          <XAxis
            dataKey="score"
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tickMargin={10}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={false}
            width={36}
          />
          <Tooltip content={<DistTooltip />} cursor={{ fill: "var(--surface-2)", opacity: 0.4 }} />
          <Bar
            dataKey="count"
            isAnimationActive={!prefersReducedMotion}
            animationDuration={500}
            animationEasing="ease-in-out"
            maxBarSize={20}
          >
            {levels.map((level) => (
              <Cell key={level.score} fill={level.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
