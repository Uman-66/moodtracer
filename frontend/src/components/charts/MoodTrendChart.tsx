"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatLong, formatShort } from "@/lib/dates";
import { getMood } from "@/lib/moods";
import type { TrendPoint } from "@/lib/types";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

interface TrendTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TrendPoint }>;
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  const mood = getMood(point.mood_score);
  return (
    <div className="relative rounded-[10px] border border-border-strong bg-surface-3 px-3 py-2.5 text-xs">
      <p className="font-medium text-text">{formatLong(point.date)}</p>
      <p className="mt-1.5 flex items-center gap-2 text-text-2">
        <span
          className="inline-block h-2.5 w-2.5 rounded-[2px]"
          style={{ backgroundColor: mood?.color }}
          aria-hidden="true"
        />
        <span className="font-medium text-text">
          {point.mood_label}, {point.mood_score} of 10
        </span>
      </p>
    </div>
  );
}

export function MoodTrendChart({ points, height = 260 }: { points: TrendPoint[]; height?: number }) {
  const data = points.map((point) => ({ ...point, short: formatShort(point.date) }));
  const prefersReducedMotion = usePrefersReducedMotion();
  return (
    <div style={{ width: "100%", height }} role="img" aria-label="Line chart of mood scores over time">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 14, right: 14, bottom: 0, left: -14 }}>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.45} vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => formatShort(value)}
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={28}
            tickMargin={10}
          />
          <YAxis
            domain={[0.5, 10.5]}
            ticks={[1, 3, 5, 7, 9, 10]}
            tick={{ fontSize: 10.5, fill: "var(--muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }} />
          <Line
            type="monotoneX"
            dataKey="mood_score"
            stroke="var(--accent)"
            strokeWidth={2}
            strokeOpacity={0.95}
            connectNulls
            isAnimationActive={!prefersReducedMotion}
            animationDuration={650}
            animationEasing="ease-in-out"
            dot={(props: { cx?: number; cy?: number; payload?: TrendPoint; index?: number }) => {
              const { cx, cy, payload, index } = props;
              if (cx === undefined || cy === undefined || !payload) return <g key={`dot-${index}`} />;
              return (
                <rect
                  key={`dot-${index ?? payload.date}`}
                  x={cx - 2.5}
                  y={cy - 2.5}
                  width={5}
                  height={5}
                  fill={payload.mood_color}
                  stroke="var(--surface)"
                  strokeWidth={1}
                />
              );
            }}
            activeDot={(props: { cx?: number; cy?: number; payload?: TrendPoint }) => {
              const { cx, cy, payload } = props;
              if (cx === undefined || cy === undefined || !payload) return <g />;
              return (
                <rect
                  x={cx - 3.5}
                  y={cy - 3.5}
                  width={7}
                  height={7}
                  fill={payload.mood_color}
                  stroke="var(--text)"
                  strokeWidth={1.5}
                />
              );
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
