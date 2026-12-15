"use client";

import { Check, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

/** Puce sélectionnable (choix simple ou multiple). Sélection = menthe. */
export function Chip({
  selected,
  onClick,
  children,
  className,
  disabled,
  icon,
  size = "md",
}: {
  size?: "sm" | "md";
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-sm border text-small font-medium transition-colors active:scale-[0.98] disabled:opacity-35 [&_svg]:size-4",
        size === "md" ? "h-10 px-3.5" : "h-8 px-3",
        selected
          ? "border-primary bg-primary-dark text-primary"
          : "border-border/70 bg-surface text-text hover:border-border hover:bg-surface-elevated",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/** Tuile de sélection visuelle (matériel, type de séance) : icône + libellé. */
export function SelectTile({
  selected,
  onClick,
  icon,
  label,
  hint,
}: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "relative flex min-h-20 flex-col items-start justify-between gap-2 rounded-md border p-3 text-left transition-colors active:scale-[0.98]",
        selected ? "border-primary bg-primary-dark" : "border-border/70 bg-surface hover:border-border hover:bg-surface-elevated",
      )}
    >
      <span className={cn("[&_svg]:size-5", selected ? "text-primary" : "text-text-secondary")}>{icon}</span>
      <span>
        <span className={cn("block text-small font-semibold leading-tight", selected ? "text-text" : "text-text")}>{label}</span>
        {hint && <span className="mt-0.5 block text-overline normal-case tracking-normal text-text-tertiary">{hint}</span>}
      </span>
      {selected && (
        <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/** Contrôle segmenté (choix exclusif court, ex. intensité). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  size = "md",
}: {
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="radiogroup"
      className={cn("grid gap-1 rounded-md border border-border/50 bg-surface p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-sm font-semibold transition-colors",
            size === "md" ? "h-10 text-small" : "h-8 text-overline uppercase tracking-[0.08em]",
            value === o.id ? "bg-primary text-on-primary" : "text-text-secondary hover:text-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Stepper −/+ pour les valeurs numériques (temps, rounds). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  format = (v) => String(v),
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => ReactNode;
  label: string;
}) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  const btn =
    "flex h-10 w-10 items-center justify-center rounded-sm bg-surface-elevated text-text transition-colors hover:bg-border active:scale-95 disabled:opacity-30";
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label={`Diminuer ${label}`} onClick={() => set(value - step)} disabled={value <= min} className={btn}>
        <Minus size={16} />
      </button>
      <span className="min-w-12 text-center font-display text-heading font-semibold tabular" aria-live="polite">
        {format(value)}
      </span>
      <button type="button" aria-label={`Augmenter ${label}`} onClick={() => set(value + step)} disabled={value >= max} className={btn}>
        <Plus size={16} />
      </button>
    </div>
  );
}

/** Réglage numérique encadré : libellé au-dessus, stepper dessous. */
export function StepperField(props: Parameters<typeof Stepper>[0] & { title: ReactNode }) {
  const { title, ...rest } = props;
  return (
    <div className="rounded-lg border border-border/50 bg-surface p-3">
      <div className="mb-2 px-1 text-small text-text-secondary">{title}</div>
      <Stepper {...rest} />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  icon,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3">
      <span className="flex min-w-0 items-center gap-3">
        {icon && <span className="shrink-0 text-text-secondary [&_svg]:size-5">{icon}</span>}
        <span className="min-w-0">
          <span className="block text-body font-medium text-text">{label}</span>
          {hint && <span className="mt-0.5 block text-small text-text-secondary">{hint}</span>}
        </span>
      </span>
      <span className="relative shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-7 w-12 rounded-full bg-surface-elevated transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-text-secondary transition-[transform,background-color] peer-checked:translate-x-5 peer-checked:bg-on-primary" />
      </span>
    </label>
  );
}

/** Groupe de formulaire : étiquette de section + contenu, espacement 12 px. */
export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="eyebrow font-sans">{label}</h2>
        {hint && <span className="text-small text-text-tertiary">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
