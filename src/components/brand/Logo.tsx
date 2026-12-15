import { cn } from "@/components/ui/cn";

/**
 * Identité TACT'HIIT — logo typographique.
 *  - Wordmark (version horizontale) : « TACT’HIIT » en Sora Bold, apostrophe menthe.
 *  - Monogramme compact « TH » : lettres claires, barre du H en menthe (la cadence, le « tact »).
 * Versions claires pour fonds sombres. Aucun pictogramme sportif.
 * Géométrie partagée avec l'icône PWA : scripts/generate-icons.mjs.
 */

/** Tracés du monogramme dans une boîte 512 × 512 (utilisés aussi pour l'icône). */
export const MONOGRAM = {
  t: [
    { x: 82, y: 156, w: 154, h: 52 },
    { x: 133, y: 156, w: 52, h: 200 },
  ],
  h: [
    { x: 276, y: 156, w: 52, h: 200 },
    { x: 378, y: 156, w: 52, h: 200 },
  ],
  bar: { x: 276, y: 230, w: 154, h: 52 },
  radius: 10,
};

export function Monogram({ size = 32, tile = false, className }: { size?: number; tile?: boolean; className?: string }) {
  const r = MONOGRAM.radius;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" className={cn("shrink-0", className)}>
      {tile && <rect width="512" height="512" rx="112" fill="var(--color-surface)" />}
      {[...MONOGRAM.t, ...MONOGRAM.h].map((p, i) => (
        <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} rx={r} fill="var(--color-text)" />
      ))}
      <rect x={MONOGRAM.bar.x} y={MONOGRAM.bar.y} width={MONOGRAM.bar.w} height={MONOGRAM.bar.h} rx={r} fill="var(--color-primary)" />
    </svg>
  );
}

export function Wordmark({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      className={cn(
        "font-display font-bold leading-none tracking-[-0.035em] text-text",
        size === "sm" && "text-[17px]",
        size === "md" && "text-[20px]",
        size === "lg" && "text-[30px]",
        className,
      )}
      aria-label="TACT'HIIT"
    >
      TACT<span className="text-primary">’</span>HIIT
    </span>
  );
}

/** Logo horizontal (monogramme + wordmark) ou compact (monogramme seul). */
export function Logo({ variant = "horizontal", size = "md" }: { variant?: "horizontal" | "compact" | "wordmark"; size?: "sm" | "md" | "lg" }) {
  const px = size === "lg" ? 40 : size === "md" ? 30 : 24;
  if (variant === "compact") return <Monogram size={px} tile />;
  if (variant === "wordmark") return <Wordmark size={size} />;
  return (
    <span className="inline-flex items-center gap-2.5">
      <Monogram size={px} tile />
      <Wordmark size={size} />
    </span>
  );
}
