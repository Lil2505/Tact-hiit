import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { AdminView } from "@/features/admin/AdminView";

export const metadata: Metadata = { title: "Administration" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <AdminView />
      </BrowserOnly>
    </Suspense>
  );
}
