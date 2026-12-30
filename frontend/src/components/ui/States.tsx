import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-40 flex-col justify-center gap-3 py-2">
      <span className="sr-only">{label}</span>
      <div className="h-3.5 w-1/3 animate-pulse rounded-[4px] bg-surface-2" />
      <div className="h-3 w-2/3 animate-pulse rounded-[4px] bg-surface-2/80" />
      <div className="h-3 w-1/2 animate-pulse rounded-[4px] bg-surface-2/60" />
      <div className="mt-3 h-24 w-full animate-pulse rounded-[10px] bg-surface-2/50" />
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-[12px] bg-surface-2/40 px-4 py-8 text-center"
    >
      <div>
        <p className="text-sm font-medium text-text">Could not load this data</p>
        <p className="mt-1 text-sm text-text-2">{message}</p>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw size={13} aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-center">
      <div className="max-w-sm">
        <p className="font-display text-[24px] leading-tight text-text">{title}</p>
        {description ? <p className="mt-1.5 text-[13px] leading-relaxed text-text-2">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
