import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFallback } from "@/components/shell/PageFallback";
import { ProjectsView } from "@/features/projects/ProjectsView";

export const metadata: Metadata = { title: "Projects - Hecaton Agent" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ProjectsView />
    </Suspense>
  );
}
