import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
}

export function StatCard({ label, value, hint, icon: Icon }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
        {Icon ? <Icon size={16} className="shrink-0 text-muted" aria-hidden="true" /> : null}
      </div>
      <div className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-[1.65rem]">{value}</div>
      {hint ? <div className="mt-1 text-xs leading-relaxed text-muted">{hint}</div> : null}
    </div>
  );
}
