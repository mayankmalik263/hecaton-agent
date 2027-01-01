// Our stylesheet comes first: it declares the CSS layer order (React Flow styles sit in @layer xyflow).
import "@/styles/globals.css";
import "@xyflow/react/dist/style.css";
import type { Metadata, Viewport } from "next";
import { Cascadia_Mono } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { ApprovalsBanner } from "@/features/approvals/ApprovalsBanner";
import { KeyLine } from "@/features/shell/KeyLine";
import { TopBar } from "@/features/shell/TopBar";
import { ActiveRunBar } from "@/features/runs/ActiveRunBar";
import { THEME_SCRIPT } from "@/hooks/useTheme";
import { Providers } from "./providers";

// The font of Windows Terminal. Windows has it; other systems load this copy.
const mono = Cascadia_Mono({ subsets: ["latin"], variable: "--font-cascadia", display: "swap" });

export const metadata: Metadata = {
  title: "Hecaton Agent",
  description: "All your AI accounts in one local workspace: chats, team runs, usage.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#17171c" },
    { media: "(prefers-color-scheme: light)", color: "#fafafc" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before the first paint, so React sees a different attribute.
    <html lang="en" className={mono.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-bg text-fg">
        <Providers>
          <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
            <TopBar />
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              <Suspense fallback={<div className="af-side" />}>
                <Sidebar />
              </Suspense>
              <main id="main" className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
                <ActiveRunBar />
                <ApprovalsBanner />
                {children}
              </main>
            </div>
            <Suspense fallback={<div className="af-foot" />}>
              <KeyLine />
            </Suspense>
          </div>
        </Providers>
      </body>
    </html>
  );
}
