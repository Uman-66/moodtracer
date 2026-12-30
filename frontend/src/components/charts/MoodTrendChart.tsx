"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatLong, formatShort } from "@/lib/dates";
import { getMood, moodInk } from "@/lib/moods";
import type { TrendPoint } from "@/lib/types";

interface TrendTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TrendPoint }>;
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  const mood = getMood(point.mood_score);
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="font-semibold">{formatLong(point.date)}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-muted">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm border border-black/10"
          style={{ backgroundColor: mood?.color }}
          aria-hidden="true"
        />
        <span>
          {point.mood_score} · {point.mood_label}
        </span>
      </p>
    </div>
  );
}

export function MoodTrendChart({ points, height = 260 }: { points: TrendPoint[]; height?: number }) {
  const data = points.map((point) => ({ ...point, short: formatShort(point.date) }));
  return (
    <div style={{ width: "100%", height }} role="img" aria-label="Line chart of mood scores over time">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: -18 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => formatShort(value)}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={28}
          />
          <YAxis
            domain={[0.5, 10.5]}
            ticks={[1, 3, 5, 7, 9, 10]}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--border)", strokeWidth: 1 }} />
          <Line
            type="monotone"
            dataKey="mood_score"
            stroke="var(--accent)"
            strokeWidth={2.25}
            connectNulls
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; payload?: TrendPoint; index?: number }) => {
              const { cx, cy, payload, index } = props;
              if (cx === undefined || cy === undefined || !payload) return <g key={`dot-${index}`} />;
              return (
                <circle
                  key={`dot-${index ?? payload.date}`}
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={payload.mood_color}
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                />
              );
            }}
            activeDot={(props: { cx?: number; cy?: number; payload?: TrendPoint }) => {
              const { cx, cy, payload } = props;
              if (cx === undefined || cy === undefined || !payload) return <g />;
              return (
                <circle cx={cx} cy={cy} r={6} fill={payload.mood_color} stroke={moodInk(payload.mood_score)} strokeWidth={1.5} />
              );
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
