import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/** Carte : fond surface, bordure très subtile, rayon 16 px, sans dégradé. */
export function Card({
  className,
  padding = "md",
  interactive,
  ...rest
}: ComponentProps<"div"> & { padding?: "none" | "sm" | "md" | "lg"; interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border/50 bg-surface shadow-card",
        padding === "sm" && "p-3",
        padding === "md" && "p-4",
        padding === "lg" && "p-6",
        interactive && "transition-colors hover:border-border hover:bg-surface-elevated/60",
        className,
      )}
      {...rest}
    />
  );
}

/** En-tête de section : étiquette en petites capitales + action facultative. */
export function SectionHeader({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex min-h-6 items-center justify-between gap-3", className)}>
      <h2 className="eyebrow font-sans">{title}</h2>
      {action}
    </div>
  );
}

/** Liste groupée dans une carte (réglages, historique). */
export function CardList({ className, ...rest }: ComponentProps<"ul">) {
  return <ul className={cn("divide-y divide-border/50 rounded-lg border border-border/50 bg-surface", className)} {...rest} />;
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card padding="lg" className="flex flex-col items-center text-center">
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-surface-elevated text-text-secondary">{icon}</div>}
      <p className="font-display text-heading font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-small text-text-secondary">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </Card>
  );
}
