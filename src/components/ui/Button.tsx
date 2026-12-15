import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Bouton — charte TACT'HIIT
 *  primary   : fond menthe, texte sombre (action principale de l'écran, une seule si possible)
 *  secondary : fond surface élevée, texte clair
 *  tertiary  : transparent, texte secondaire
 *  danger    : rouge, uniquement pour les actions destructives
 * Hauteur minimale 48 px (md), 56 px (lg), 64 px (xl : action principale de l'écran).
 * `cn` concatène sans fusionner : on choisit une taille/variante plutôt que de surcharger h-*, px-*, text-*.
 */
export type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

const base =
  "inline-flex select-none items-center gap-2 rounded-md font-semibold transition-[background-color,color,transform,box-shadow] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "bg-surface-elevated text-text hover:bg-border",
  tertiary: "bg-transparent text-text-secondary hover:bg-surface hover:text-text",
  danger: "bg-transparent text-danger ring-1 ring-inset ring-danger/40 hover:bg-danger/10",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-3.5 text-small",
  md: "h-12 px-4 text-body",
  lg: "h-14 px-5 text-body",
  /** Appel à l'action principal d'un écran (Générer, C'est parti) : Sora, 64 px. */
  xl: "h-16 whitespace-nowrap px-5 font-display text-heading",
};

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Alignement du contenu : centré (défaut) ou à gauche (listes d'actions). */
  align?: "center" | "start";
  icon?: ReactNode;
}

export function buttonClass({ variant = "secondary", size = "md", block, align = "center" }: Omit<Common, "icon"> = {}) {
  return cn(base, variants[variant], sizes[size], align === "start" ? "justify-start" : "justify-center", block && "w-full");
}

export function Button({ variant, size, block, align, icon, className, children, ...rest }: Common & ComponentProps<"button">) {
  return (
    <button type="button" className={cn(buttonClass({ variant, size, block, align }), className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, block, align, icon, className, children, ...rest }: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={cn(buttonClass({ variant, size, block, align }), className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

/** Bouton icône carré (44–48 px) : toujours un libellé accessible. */
export function IconButton({
  label,
  className,
  children,
  variant = "secondary",
  size = "md",
  ...rest
}: { label: string; variant?: ButtonVariant; size?: "sm" | "md" | "lg" | "xl" } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        base,
        "justify-center",
        variants[variant],
        size === "sm" ? "h-10 w-10" : size === "md" ? "h-12 w-12" : size === "lg" ? "h-14 w-14" : "h-16 w-16",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
