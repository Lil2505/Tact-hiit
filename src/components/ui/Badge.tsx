import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "neutral" | "primary" | "warning" | "danger" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-elevated text-text-secondary",
  primary: "bg-primary-dark text-primary",
  warning: "bg-warning/12 text-warning",
  danger: "bg-danger/12 text-danger",
  outline: "text-text-secondary ring-1 ring-inset ring-border",
};

/** Badge : information courte, rayon 8 px. */
export function Badge({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-sm px-2 text-overline font-semibold uppercase tracking-[0.08em] [&_svg]:size-3", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
