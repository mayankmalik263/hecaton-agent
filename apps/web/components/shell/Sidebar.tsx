"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/workbench/BrandMark";
import { DotChart } from "@/components/workbench/DotChart";
import { Meter, Percent } from "@/components/workbench/Meter";
import { Working } from "@/components/workbench/Page";
import { useRuns } from "@/hooks/queries";
import { useTheme } from "@/hooks/useTheme";
import { useAccounts, useChats, useNowWorking, useProjects, useUsage } from "@/hooks/workbench";
import { RUN_TERMINAL } from "@/lib/types";
import { STATUS_TEXT, tokens, weekOf } from "@/lib/workbench";

const FLOW: [string, string] = ["var(--af-violet)", "var(--af-primary)"];

function Group({ href, title, hotkey, active, children }: { href: string; title: string; hotkey: string; active: boolean; children?: ReactNode }) {
  return (
    <section aria-label={title}>
      <Link href={href} aria-current={active ? "page" : undefined} className="flex justify-between text-fg-3 uppercase hover:text-primary aria-[current=page]:text-primary">
        {title}
        <kbd aria-hidden className="text-fg-3 lowercase">
          {hotkey}
        </kbd>
      </Link>
      <div className="px-2">{children}</div>
    </section>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className="af-act" aria-label={`Switch to the ${next} theme`} onClick={() => setTheme(next)}>
      {next}
    </button>
  );
}

const Waits = () => (
  <span role="img" aria-label="Waits for you" className="text-yellow">
    !
  </span>
);

/** Small screens: the same places as one line of links. */
const PLACES = [
  { href: "/", label: "Home" },
  { href: "/chats", label: "Chats" },
  { href: "/runs", label: "Team runs" },
  { href: "/accounts", label: "Accounts" },
  { href: "/usage", label: "Usage" },
  { href: "/projects", label: "Projects" },
  { href: "/schedules", label: "Schedules" },
  { href: "/settings", label: "Settings" },
];

export function Sidebar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const run = search.get("run");
  const home = pathname === "/" && !run;
  const chats = useChats().data ?? [];
  const runs = useRuns({ limit: 4, sort: "-created_at" }).data?.items ?? [];
  const usage = useUsage(7).data;
  const accounts = useAccounts().data?.accounts ?? [];
  const projects = useProjects().data ?? [];
  const now = useNowWorking().data;
  const waitingRuns = new Set(now?.for_you.filter((f) => f.kind === "run").map((f) => f.id));

  return (
    <>
      <nav aria-label="Main" className="flex shrink-0 gap-2 overflow-x-auto px-4 py-2 lg:hidden">
        {PLACES.map((p) => (
          <Link key={p.href} href={p.href} aria-current={(p.href === "/" ? home : pathname === p.href) ? "page" : undefined} className="af-tab shrink-0">
            {p.label}
          </Link>
        ))}
      </nav>
      <nav id="menu" aria-label="Workspace" className="af-side">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2">
          <Group href="/chats" title="Chats" hotkey="c" active={pathname === "/chats" && !search.get("chat")}>
            <Link href="/" className="af-row" aria-current={home ? "page" : undefined}>
              <span aria-hidden className="text-primary">+</span> New chat
            </Link>
            {chats.slice(0, 5).map((c) => (
              <Link key={c.id} href={`/chats?chat=${c.id}`} className="af-row" aria-current={search.get("chat") === c.id ? "page" : undefined}>
                <BrandMark engine={c.engine} />
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                {c.status === "running" ? <Working label="Answers now" /> : c.for_you ? <Waits /> : null}
              </Link>
            ))}
          </Group>
          <Group href="/runs" title="Team runs" hotkey="r" active={pathname === "/runs"}>
            {runs.map((r) => (
              <Link key={r.id} href={`/?run=${r.id}`} className="af-row" aria-current={run === r.id ? "page" : undefined}>
                <span aria-hidden className={waitingRuns.has(r.id) ? "text-yellow" : r.status === "failed" ? "text-red" : r.status === "completed" ? "text-green" : "text-fg-3"}>■</span>
                <span className="min-w-0 flex-1 truncate">{r.title}</span>
                {waitingRuns.has(r.id) ? <Waits /> : RUN_TERMINAL.includes(r.status) ? null : <Working />}
              </Link>
            ))}
            {runs.length ? null : <p className="text-fg-3">none yet</p>}
          </Group>
          <Group href="/usage" title="Usage" hotkey="s" active={pathname === "/usage"}>
            <p className="truncate text-fg-3">{usage?.total ? `${tokens(usage.total)} new tokens this week` : "nothing counted yet"}</p>
            {usage?.total ? <DotChart days={usage.days} series={usage.accounts} rows={3} label="Tokens this week" flow={FLOW} /> : null}
          </Group>
          <Group href="/accounts" title="Accounts" hotkey="a" active={pathname === "/accounts"}>
            {accounts
              .filter((a) => a.enabled)
              .map((a) => {
                const week = weekOf(a);
                return (
                  <Link key={a.id} href="/accounts" className="af-row">
                    <BrandMark engine={a.engine} />
                    <span className="min-w-0 flex-1 truncate">{a.label}</span>
                    {week && a.status !== "signed_out" ? (
                      <>
                        <Meter pct={week.used_pct} engine={a.engine} label={`${a.label}: ${week.label}`} className="w-[5ch] shrink-0" />
                        <Percent value={week.used_pct} className={`w-[4ch] text-right ${week.used_pct < 90 ? "text-fg-3" : ""}`} />
                      </>
                    ) : (
                      <span className="truncate text-fg-3">{STATUS_TEXT[a.status].toLowerCase()}</span>
                    )}
                  </Link>
                );
              })}
            {accounts.length ? null : <p className="text-fg-3">none yet</p>}
          </Group>
          <Group href="/projects" title="Projects" hotkey="f" active={pathname === "/projects" && !search.get("folder")}>
            {projects.slice(0, 4).map((p) => (
              <Link key={p.folder} href={`/projects?folder=${encodeURIComponent(p.folder)}`} title={p.folder} className="af-row" aria-current={search.get("folder") === p.folder ? "page" : undefined}>
                <span aria-hidden className="text-yellow">■</span>
                <span className="truncate">{p.name}</span>
              </Link>
            ))}
            {projects.length ? null : <p className="text-fg-3">none yet</p>}
          </Group>
        </div>
        <div className="flex justify-between px-4 pt-4">
          <Link href="/schedules" className="af-act" aria-current={pathname === "/schedules" ? "page" : undefined}>
            Schedules
          </Link>
          <Link href="/settings" className="af-act" aria-current={pathname === "/settings" ? "page" : undefined}>
            Settings
          </Link>
          <ThemeToggle />
        </div>
      </nav>
    </>
  );
}
