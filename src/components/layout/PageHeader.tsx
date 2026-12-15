"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

/**
 * Conteneur d'écran : largeur adaptée au contenu (lecture, formulaire, grille).
 * Apparition en fondu SEUL : une animation de `transform` ferait de la page le repère des
 * éléments `fixed` (barre d'actions), qui se retrouveraient au milieu du contenu.
 */
export function Page({ width = "md", className, children }: { width?: "sm" | "md" | "lg" | "xl"; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "mx-auto w-full animate-fade",
        width === "sm" && "max-w-xl",
        width === "md" && "max-w-2xl",
        width === "lg" && "max-w-5xl",
        width === "xl" && "max-w-6xl",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: string | boolean;
  action?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="mb-6 flex items-start gap-2 pt-2 lg:mb-8 lg:pt-0">
      {back && (
        <button
          type="button"
          aria-label="Retour"
          onClick={() => (typeof back === "string" ? router.push(back) : router.back())}
          className="-ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface hover:text-text"
        >
          <ChevronLeft size={24} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-title">{title}</h1>
        {subtitle && <p className="mt-1 text-body text-text-secondary">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse space-y-4 pt-4" aria-busy="true" aria-label="Chargement">
      <div className="h-8 w-48 rounded-md bg-surface" />
      <div className="h-4 w-64 rounded-sm bg-surface" />
      <div className="h-32 rounded-lg bg-surface" />
      <div className="h-20 rounded-lg bg-surface" />
    </div>
  );
}

/**
 * Barre d'actions collée en bas sur mobile (au-dessus de la navigation), en ligne sur desktop.
 * Une cale de même hauteur réserve la place en fin de page : le dernier élément reste visible.
 */
export function ActionBar({ children, withNav = true }: { children: ReactNode; withNav?: boolean }) {
  return (
    <>
      <div aria-hidden className="h-24 lg:hidden" />
      <div
        className={cn(
          "fixed inset-x-0 z-30 border-t border-border/50 bg-background/95 px-4 py-3 backdrop-blur-xl lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none",
          withNav ? "bottom-[calc(4rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-safe",
        )}
      >
        <div className="mx-auto flex max-w-2xl gap-2 lg:max-w-none">{children}</div>
      </div>
    </>
  );
}
