"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  labelledBy?: string;
}

export function Modal({ title, subtitle, onClose, children, footer, wide = false, labelledBy = "modal-title" }: ModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#08121b]/70 p-0 backdrop-blur-md sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`animate-tab-pop flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[24px] border border-[var(--glass-border-bright)] bg-surface-3 shadow-pop sm:rounded-[24px] ${
          wide ? "sm:max-w-2xl" : "sm:max-w-lg"
        }`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-4 sm:px-8 sm:py-5">
          <div className="min-w-0">
            <h2 id={labelledBy} className="font-display text-[24px] leading-tight tracking-[-0.005em] text-text sm:text-[27px]">
              {title}
            </h2>
            {subtitle ? <p className="mt-1.5 truncate text-[13px] text-text-2">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1.5 rounded-[8px] p-2 text-muted transition-colors hover-surface hover:text-text"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8 sm:py-6">{children}</div>
        {footer ? (
          <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-hairline bg-surface-3 px-6 py-4 sm:px-8">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
