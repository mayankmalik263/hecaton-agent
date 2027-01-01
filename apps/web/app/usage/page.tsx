import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFallback } from "@/components/shell/PageFallback";
import { UsageView } from "@/features/usage/UsageView";

export const metadata: Metadata = { title: "Usage - Hecaton Agent" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <UsageView />
    </Suspense>
  );
}
