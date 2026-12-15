import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { PrepareView } from "@/features/workout/PrepareView";

export const metadata: Metadata = { title: "Préparation de la séance" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <PrepareView />
      </BrowserOnly>
    </Suspense>
  );
}
