import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { ShareView } from "@/features/share/ShareView";

export const metadata: Metadata = { title: "Séance partagée" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <ShareView />
      </BrowserOnly>
    </Suspense>
  );
}
