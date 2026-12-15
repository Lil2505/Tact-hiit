"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

/**
 * Rend ses enfants uniquement dans le navigateur.
 * Les données (séances, préférences) vivent dans le stockage local : les rendre côté serveur
 * produirait un HTML différent du premier rendu client. À placer dans un <Suspense>.
 */
export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("Les données TACT'HIIT sont stockées localement dans le navigateur."));
  return <>{children}</>;
}
