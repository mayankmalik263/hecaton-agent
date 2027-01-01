import type { Metadata } from "next";
import { ProvidersView } from "@/features/providers/ProvidersView";

export const metadata: Metadata = { title: "Providers · Hecaton Agent" };

export default function Page() {
  return <ProvidersView />;
}
