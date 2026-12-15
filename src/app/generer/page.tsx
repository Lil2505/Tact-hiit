import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { GeneratorView } from "@/features/generator/GeneratorView";

export const metadata: Metadata = { title: "Générer une séance" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <GeneratorView />
      </BrowserOnly>
    </Suspense>
  );
}
