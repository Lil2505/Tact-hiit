"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { BottomNavigation, SideNavigation } from "./BottomNavigation";

/** Écrans immersifs, sans navigation (lecteur de séance). */
const IMMERSIVE = ["/entrainement"];

/**
 * Coquille : navigation inférieure sur mobile, latérale sur desktop.
 * La largeur du contenu est gérée par chaque écran (<Page width=…>) : on ne se contente
 * pas d'agrandir l'écran mobile sur grand écran.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (IMMERSIVE.some((p) => pathname.startsWith(p))) {
    return (
      <>
        {children}
        <Toaster />
      </>
    );
  }
  return (
    <div className="lg:flex">
      <SideNavigation />
      <main className="min-w-0 flex-1 px-4 pb-32 pt-[max(env(safe-area-inset-top),16px)] sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      <BottomNavigation />
      <Toaster />
    </div>
  );
}
