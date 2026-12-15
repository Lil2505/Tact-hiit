import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { HomeView } from "@/features/home/HomeView";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <HomeView />
      </BrowserOnly>
    </Suspense>
  );
}
