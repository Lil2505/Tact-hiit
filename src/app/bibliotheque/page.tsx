import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { LibraryView } from "@/features/library/LibraryView";

export const metadata: Metadata = { title: "Bibliothèque d'exercices" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <LibraryView />
      </BrowserOnly>
    </Suspense>
  );
}
