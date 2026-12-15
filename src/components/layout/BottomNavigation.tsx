"use client";

import { BookOpen, History, Home, UserRound, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export const NAV_ITEMS: { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean }[] = [
  { href: "/", label: "Accueil", icon: Home, match: (p) => p === "/" || p.startsWith("/generer") || p === "/seance" },
  { href: "/bibliotheque", label: "Exercices", icon: BookOpen, match: (p) => p.startsWith("/bibliotheque") },
  { href: "/seances", label: "Séances", icon: History, match: (p) => p.startsWith("/seances") || p.startsWith("/partage") },
  { href: "/profil", label: "Profil", icon: UserRound, match: (p) => p.startsWith("/profil") || p.startsWith("/admin") },
];

/** Barre de navigation inférieure (mobile, < 1024 px). */
export function BottomNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/92 backdrop-blur-xl pb-safe lg:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-16 flex-col items-center justify-center gap-1 text-overline font-medium tracking-normal transition-colors",
                active ? "text-text" : "text-text-tertiary hover:text-text-secondary",
              )}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" />}
              <Icon size={22} strokeWidth={active ? 2.25 : 1.75} className={active ? "text-primary" : ""} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Navigation latérale (≥ 1024 px) : même structure, plus l'accès direct au générateur. */
export function SideNavigation() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border/50 px-4 py-6 lg:flex">
      <Link href="/" className="mb-8 px-2">
        <Logo size="sm" />
      </Link>
      <Link href="/generer" className={cn(buttonClass({ variant: "primary", size: "md", block: true }), "mb-6")}>
        <Zap size={18} fill="currentColor" />
        Générer une séance
      </Link>
      <nav className="flex flex-col gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname) && !(href === "/" && pathname.startsWith("/generer"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-md px-3 text-body font-medium transition-colors",
                active ? "bg-surface text-text" : "text-text-secondary hover:bg-surface/60 hover:text-text",
              )}
            >
              <Icon size={19} strokeWidth={active ? 2.25 : 1.75} className={active ? "text-primary" : ""} />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
