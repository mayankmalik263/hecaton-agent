"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { HecatonMark } from "@/components/brand/HecatonMark";
import { useAccounts, useNowWorking } from "@/hooks/workbench";
import { wb } from "@/lib/workbench";
import { appWindow, useInApp, WindowButtons } from "./WindowButtons";

/** The first line: the name, who works now and what waits for you. */
export function TopBar() {
  const now = useNowWorking();
  const seeded = useRef(false);
  const accounts = useAccounts();

  // The first time, add the sign-ins that the tools on this computer already have.
  useEffect(() => {
    if (seeded.current || !accounts.data) return;
    seeded.current = true;
    void wb.seed().then((d) => {
      if (d.accounts.length !== accounts.data.accounts.length) void accounts.refetch();
    }, () => undefined);
  }, [accounts]);

  const inApp = useInApp();
  const working = now.data?.at_work ?? 0;
  const forYou = now.data?.for_you.length ?? 0;
  return (
    <header
      className="af-top"
      onPointerDown={(e) => {
        if (inApp && e.button === 0 && e.detail < 2 && !(e.target as HTMLElement).closest("a, button")) void appWindow()?.startDragging();
      }}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest("a, button")) void appWindow()?.toggleMaximize();
      }}
    >
      <Link href="/" className="flex items-center gap-2 font-bold">
        <HecatonMark size={16} className="text-primary" />
        Hecaton Agent
      </Link>
      {now.isError ? (
        <span role="alert" className="text-red">
          {inApp ? "The engine does not answer. The file data/engine.log says why." : <>Hecaton Agent does not answer. Start it with <code>pnpm dev</code>.</>}
        </span>
      ) : null}
      <span className="ml-auto flex gap-6 max-sm:gap-4">
        <Link href="/now" className={working ? "hover:text-primary" : "text-fg-3 hover:text-primary"}>
          <span aria-hidden className={working ? "text-green" : ""}>{working ? "●" : "○"}</span> {working || "nobody"} at work
        </Link>
        <Link href="/now" className={forYou ? "text-yellow" : "text-fg-3 max-sm:hidden"}>
          <span aria-hidden>{forYou ? "●" : "○"}</span> {forYou} for you
        </Link>
        <WindowButtons />
      </span>
    </header>
  );
}
