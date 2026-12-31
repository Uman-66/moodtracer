import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header mb-10 flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0">
        <h1 className="font-display text-[38px] leading-[1.02] tracking-[-0.015em] text-text sm:text-[46px]">{title}</h1>
        {description ? <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-text-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
