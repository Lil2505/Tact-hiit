import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PlayerScreen } from "@/features/player/PlayerView";

export const metadata: Metadata = { title: "Entraînement" };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <BrowserOnly>
        <PlayerScreen />
      </BrowserOnly>
    </Suspense>
  );
}
