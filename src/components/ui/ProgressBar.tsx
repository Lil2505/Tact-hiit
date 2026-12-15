import { cn } from "./cn";

/** Barre de progression : le menthe représente la progression. Transition fluide. */
export function ProgressBar({
  value,
  label,
  size = "md",
  tone = "primary",
  className,
}: {
  value: number; // 0 → 1
  label?: string;
  size?: "sm" | "md";
  tone?: "primary" | "text" | "warning";
  className?: string;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("w-full overflow-hidden rounded-full bg-surface-elevated", size === "sm" ? "h-1" : "h-1.5", className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-200 ease-linear",
          tone === "primary" && "bg-primary",
          tone === "text" && "bg-text",
          tone === "warning" && "bg-warning",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Indicateur 1 → 5 (cardio, impact, difficulté). */
export function ScoreMeter({ value, max = 5, label }: { value: number; max?: number; label?: string }) {
  return (
    <span className="inline-flex gap-1" aria-label={`${label ? `${label} : ` : ""}${Math.round(value)} sur ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cn("h-1 w-3 rounded-full", i < Math.round(value) ? "bg-text" : "bg-surface-elevated")} />
      ))}
    </span>
  );
}
