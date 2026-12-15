import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/layout/BrowserOnly";
import { PageSkeleton } from "@/components/layout/PageHeader";
import { ProfileView } from "@/features/profile/ProfileView";

export const metadata: Metadata = { title: "Profil" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <ProfileView />
      </BrowserOnly>
    </Suspense>
  );
}
