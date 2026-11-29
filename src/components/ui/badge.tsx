import * as React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "outline" | "success" | "warning" | "destructive" | "neutral" | "plum";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = {
    default: "bg-[var(--color-plum-100)] text-[var(--color-plum-700)] border border-[var(--color-plum-200)]",
    plum: "bg-[var(--color-plum-50)] text-[var(--color-accent)] border border-[var(--color-plum-200)]",
    outline: "border border-[var(--color-border)] text-[var(--color-text-secondary)] bg-white/80 backdrop-blur-xs",
    neutral: "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border)]",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border border-amber-200",
    destructive: "bg-rose-50 text-rose-700 border border-rose-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-medium tracking-tight transition-colors shadow-2xs",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
