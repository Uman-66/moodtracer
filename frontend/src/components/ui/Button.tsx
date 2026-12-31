"use client";

import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "danger-ghost";
type Size = "sm" | "md" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-ink shadow-[0_12px_28px_-14px_var(--accent)] hover:bg-accent-hover hover:shadow-[0_16px_34px_-14px_var(--accent)]",
  secondary:
    "border border-[var(--glass-border)] bg-[var(--glass-2)] text-text backdrop-blur-md hover:border-[var(--glass-border-bright)] hover:bg-[var(--glass-3)]",
  ghost: "text-text-2 hover-surface hover:text-text",
  danger: "bg-danger text-[#2a0f12] hover:brightness-95 active:brightness-90",
  "danger-ghost": "text-danger hover:bg-danger-soft",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-[8px]",
  md: "h-9 px-3.5 text-[13px] gap-2 rounded-[10px]",
  icon: "h-9 w-9 rounded-[10px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  type,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center font-medium transition-[color,background-color,border-color,transform,filter,box-shadow] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:hover:translate-y-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={size === "sm" ? 14 : 15} className="animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
