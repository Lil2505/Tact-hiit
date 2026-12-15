import { cn } from "@/components/ui/cn";

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  if (total < 60) return String(total);
  const m = Math.floor(total / 60);
  return `${m}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Chronomètre : élément dominant de l'écran d'entraînement.
 * Chiffres Sora tabulaires (largeur fixe, aucun « saut » d'un chiffre à l'autre),
 * anneau de progression de la phase dans la couleur de la phase.
 */
export function TimerDisplay({
  remainingMs,
  fraction,
  color,
  dimmed,
  ring = true,
  className,
}: {
  remainingMs: number;
  /** Part écoulée de la phase (0 → 1). */
  fraction: number;
  /** Couleur de phase (valeur CSS, ex. var(--color-primary)). */
  color: string;
  dimmed?: boolean;
  ring?: boolean;
  className?: string;
}) {
  const R = 47;
  const C = 2 * Math.PI * R;
  const long = remainingMs >= 60_000;
  return (
    <div className={cn("relative aspect-square", className)}>
      {ring && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--color-surface-elevated)" strokeWidth="2" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * Math.min(1, Math.max(0, fraction))}
            style={{ transition: "stroke-dashoffset 120ms linear, stroke 200ms ease-out" }}
          />
        </svg>
      )}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          role="timer"
          aria-live="off"
          className={cn("font-display font-bold leading-none tracking-[-0.04em] tabular transition-opacity", dimmed && "opacity-40")}
          style={{ fontSize: long ? "min(21vw, 7rem, 12dvh)" : "min(31vw, 10rem, 17dvh)" }}
        >
          {formatClock(remainingMs)}
        </span>
      </div>
    </div>
  );
}
