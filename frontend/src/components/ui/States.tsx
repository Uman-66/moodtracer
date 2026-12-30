import { AlertTriangle, Inbox, Loader2, RefreshCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-40 flex-col items-center justify-center gap-3 text-muted">
      <Loader2 size={22} className="animate-spin" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-4 py-8 text-center">
      <AlertTriangle size={22} className="text-danger" aria-hidden="true" />
      <div>
        <p className="text-sm font-medium">Could not load this data</p>
        <p className="mt-1 text-sm text-text-2">{message}</p>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface-2 text-text-2">
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="max-w-sm">
        <p className="font-medium text-text">{title}</p>
        {description ? <p className="mt-1 text-sm leading-relaxed text-text-2">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
