import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { SavedView } from "@/features/saved/SavedView";

export const metadata: Metadata = { title: "Mes séances" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <SavedView />
      </BrowserOnly>
    </Suspense>
  );
}
