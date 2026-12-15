"use client";

import { useEffect, useState } from "react";

/**
 * Maintient l'écran allumé pendant la séance (Screen Wake Lock API) lorsque le navigateur le permet.
 * Le verrou est libéré automatiquement par le navigateur quand l'onglet passe en arrière-plan :
 * on le redemande au retour.
 */
export function useWakeLock(active: boolean): { supported: boolean; locked: boolean } {
  const supported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active || !supported) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (document.visibilityState !== "visible") return;
        sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void sentinel.release();
          return;
        }
        setLocked(true);
        sentinel.addEventListener("release", () => setLocked(false));
      } catch {
        setLocked(false);
      }
    };
    void request();
    const onVis = () => {
      if (document.visibilityState === "visible") void request();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      void sentinel?.release();
    };
  }, [active, supported]);

  return { supported, locked };
}
