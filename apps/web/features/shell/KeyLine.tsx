"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { BrandMark } from "@/components/workbench/BrandMark";
import { useRuns } from "@/hooks/queries";
import { useAccounts, useChats, useClock, useNowWorking, useProjects } from "@/hooks/workbench";
import { KEYS, MORE_KEYS } from "@/lib/keys";
import { onSay } from "@/lib/signals";
import { ago } from "@/lib/workbench";

const MORE_PLACES = [
  { text: "Agent network of the run", href: "/network" },
  { text: "Tasks of the run", href: "/tasks" },
  { text: "Messages of the run", href: "/messages" },
  { text: "Agents of the run", href: "/agents" },
  { text: "Providers and runner", href: "/providers" },
];

function typing(target: EventTarget | null): boolean {
  const el = target instanceof HTMLElement ? target : null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!el.closest("[role=dialog]"));
}

interface Hit {
  id: string;
  text: string;
  detail: string;
  href: string;
  engine?: string;
}

function Finder({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const chats = useChats().data;
  const runs = useRuns({ limit: 50, sort: "-created_at" }).data?.items;
  const accounts = useAccounts().data?.accounts;
  const projects = useProjects().data;
  const hits = useMemo(() => {
    const all: Hit[] = [
      ...KEYS.map((k) => ({ id: `k${k.key}`, text: k.text, detail: "Page", href: k.href })),
      ...(chats ?? []).map((c) => ({ id: c.id, text: c.title, detail: "Chat", href: `/chats?chat=${c.id}`, engine: c.engine })),
      ...(runs ?? []).map((r) => ({ id: r.id, text: r.title, detail: "Team run", href: `/?run=${r.id}` })),
      ...(projects ?? []).map((p) => ({ id: p.folder, text: p.name, detail: "Project", href: `/projects?folder=${encodeURIComponent(p.folder)}` })),
      ...(accounts ?? []).map((a) => ({ id: a.id, text: a.label, detail: "Account", href: "/accounts", engine: a.engine })),
      ...MORE_PLACES.map((p) => ({ id: p.href, text: p.text, detail: "Page", href: p.href })),
    ];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((h) => words.every((w) => `${h.text} ${h.detail}`.toLowerCase().includes(w))).slice(0, 40);
  }, [query, chats, runs, projects, accounts]);
  const chosen = Math.min(at, Math.max(0, hits.length - 1));

  const go = (hit: Hit | undefined) => {
    if (!hit) return;
    onClose();
    router.push(hit.href);
  };
  return (
    <Modal open onClose={onClose} title="Find" width={560}>
      <div className="flex gap-2">
      <span aria-hidden className="text-primary">❯</span>
      <input
        data-autofocus
        role="combobox"
        aria-expanded
        aria-controls="finder-list"
        aria-activedescendant={hits[chosen] ? `finder-${chosen}` : undefined}
        aria-label="Find a chat, a run, a project or a page"
        className="af-write"
        placeholder="A chat, a run, a project or a page"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            go(hits[chosen]);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next = Math.min(hits.length - 1, Math.max(0, chosen + (e.key === "ArrowDown" ? 1 : -1)));
            setAt(next);
            list.current?.children[next]?.scrollIntoView?.({ block: "nearest" });
          }
        }}
      />
      </div>
      <ul id="finder-list" ref={list} role="listbox" aria-label="Results" className="mt-4 h-[360px] overflow-y-auto">
        {hits.map((h, i) => (
          <li
            key={h.id}
            id={`finder-${i}`}
            role="option"
            aria-selected={i === chosen}
            className="af-row mx-0! cursor-pointer"
            onClick={() => go(h)}
            onMouseMove={() => setAt(i)}
          >
            {h.engine ? <BrandMark engine={h.engine} /> : null}
            <span className="min-w-0 flex-1 truncate">{h.text}</span>
            <span className="text-fg-3">{h.detail}</span>
          </li>
        ))}
        {hits.length === 0 ? <li className="px-2 text-fg-3">Nothing has this name.</li> : null}
      </ul>
    </Modal>
  );
}

/** The lines of a part of the screen that a person can choose. */
const linesOf = (id: string) => [...document.querySelectorAll<HTMLElement>(`#${id} .af-row:is(a, button:not(:disabled))`)].filter((el) => el.getClientRects().length > 0);

function focusLine(id: string) {
  const lines = linesOf(id);
  const line = lines.find((l) => l.getAttribute("aria-current") === "page") ?? lines[0];
  line?.focus();
  return !!line;
}

/** Up and down go through the lines of the menu or of the page. False when there is nothing to choose. */
function step(by: 1 | -1): boolean {
  const here = document.activeElement;
  if (here?.closest(".react-flow, [role=tablist], [role=radiogroup]")) return false;
  const lines = linesOf(here?.closest("#menu") ? "menu" : "main");
  if (!lines.length) return false;
  const at = lines.indexOf(here as HTMLElement);
  const line = at < 0 ? lines[0] : lines[Math.min(lines.length - 1, Math.max(0, at + by))];
  line.focus();
  line.scrollIntoView({ block: "nearest" });
  return true;
}

/** Open the list of accounts and models of this page, and go to its first line. */
function pickAccount(): boolean {
  const pick = document.querySelector<HTMLElement>("[data-key=account]");
  pick?.click();
  if (pick) setTimeout(() => document.getElementById(pick.getAttribute("aria-controls") ?? "")?.querySelector<HTMLElement>("button:not(:disabled)")?.focus());
  return !!pick;
}

/** The line at the bottom: what the keys do here. It also holds the keyboard shortcuts and the finder. */
export function KeyLine() {
  const router = useRouter();
  const pathname = usePathname();
  const run = useSearchParams().get("run");
  const [open, setOpen] = useState<"find" | "keys" | null>(null);
  const read = useNowWorking().dataUpdatedAt;
  const now = useClock(5_000);
  const home = pathname === "/" && !run;

  useEffect(() => onSay((what) => (what === "account" ? pickAccount() : setOpen(what))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const letter = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && letter === "k") {
        e.preventDefault();
        return setOpen("find");
      }
      if (e.ctrlKey && letter === "o") {
        if (pickAccount()) e.preventDefault();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || document.querySelector("[role=dialog]")) return;
      if (e.key === "Escape") {
        if (typing(e.target)) {
          (e.target as HTMLElement).blur();
          focusLine("main");
        } else if (!home) router.back();
        return;
      }
      if (typing(e.target)) return;
      if (e.key === "?") return setOpen("keys");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (step(e.key === "ArrowDown" ? 1 : -1)) e.preventDefault();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (!(e.target as HTMLElement | null)?.closest?.(".react-flow, [role=tablist]") && focusLine(e.key === "ArrowLeft" ? "menu" : "main")) e.preventDefault();
        return;
      }
      const place = KEYS.find((k) => k.key === e.key);
      if (place) {
        e.preventDefault(); // else the letter lands in the prompt box of the next page
        router.push(place.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, home]);

  const hints: [string, string, (() => void)?][] = home
    ? [["enter", "start"], ["/", "commands"], ["tab", "preset"], ["ctrl o", "account"], ["esc", "to the list"]]
    : [["↑↓", "choose"], ["enter", "open"], ["←", "menu"], ["t", "new chat", () => router.push("/")], ["esc", "back", () => router.back()]];
  hints.push(["ctrl k", "find", () => setOpen("find")], ["?", "keys", () => setOpen("keys")]);
  return (
    <footer className="af-foot">
      {hints.map(([key, text, act]) =>
        act ? (
          <button key={key} type="button" className="shrink-0 text-fg-3 hover:text-primary" onClick={act}>
            <span className="text-fg">{key}</span> {text}
          </button>
        ) : (
          <span key={key} className="shrink-0 text-fg-3 max-lg:hidden">
            <span className="text-fg">{key}</span> {text}
          </span>
        ),
      )}
      <span className="ml-auto shrink-0 text-fg-3">{read ? ago(new Date(read).toISOString(), now) : ""}</span>
      {open === "find" ? <Finder onClose={() => setOpen(null)} /> : null}
      <Modal open={open === "keys"} onClose={() => setOpen(null)} title="Keyboard shortcuts" description="They work when you do not type in a field." width={520}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4">
          {[...KEYS, ...MORE_KEYS].map((k) => (
            <div key={k.key} className="contents">
              <dt>
                <kbd className="af-kbd w-full">{k.key}</kbd>
              </dt>
              <dd>{k.text}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </footer>
  );
}
