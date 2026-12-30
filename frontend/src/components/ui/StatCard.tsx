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
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-text-2">{label}</p>
        {Icon ? <Icon size={15} className="shrink-0 text-muted" aria-hidden="true" /> : null}
      </div>
      <div className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-text sm:text-[1.7rem]">{value}</div>
      {hint ? <div className="mt-1.5 text-xs leading-relaxed text-muted">{hint}</div> : null}
    </div>
  );
}
