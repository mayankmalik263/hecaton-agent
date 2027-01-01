import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFallback } from "@/components/shell/PageFallback";
import { NowView } from "@/features/now/NowView";

export const metadata: Metadata = { title: "Who is doing what - Hecaton Agent" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <NowView />
    </Suspense>
  );
}
