"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { firstAccount } from "@/components/workbench/AccountPicker";
import { BrandMark } from "@/components/workbench/BrandMark";
import { Card, Problem } from "@/components/workbench/Page";
import { PromptBox } from "@/components/workbench/PromptBox";
import { useRemembered } from "@/hooks/useRemembered";
import { useAccounts, useChange, useChats, useClock, useNowWorking } from "@/hooks/workbench";
import { ago, wb, type AccountChoice } from "@/lib/workbench";
import { FleetDashboard } from "../dashboard/FleetDashboard";
import { NewRunModal } from "../runs/NewRunModal";

const TRY = [
  "Explain this project to me in simple words",
  "Find the riskiest bug here, and show me before you change anything",
  "Make a small web page that greets people, and tell me how to open it",
];

/** `/` is the home page. `/?run=<id>` shows one team run, so old links keep working. */
export function Home() {
  return useSearchParams().get("run") ? <FleetDashboard /> : <HomeView />;
}

export function HomeView() {
  const router = useRouter();
  const [last, remember] = useRemembered();
  const accounts = useAccounts();
  const list = accounts.data?.accounts ?? [];
  const chats = useChats().data ?? [];
  const forYou = useNowWorking().data?.for_you ?? [];
  const now = useClock();
  const [text, setText] = useState("");
  const [team, setTeam] = useState(false);

  const known = list.find((a) => a.id === last.account_id && a.enabled);
  const choice: AccountChoice = known ? { account_id: known.id, model: last.model ?? "" } : { account_id: firstAccount(list)?.id ?? "", model: "" };
  const mode = last.mode ?? "edit";
  const start = useChange(wb.createChat, (chat) => router.push(`/chats?chat=${chat.id}`));

  return (
    <div className="af-page">
      <header>
        <h1 className="font-bold">What do you want to do?</h1>
        <p className="mt-4 text-fg-3">Say it, and one of your accounts does it</p>
      </header>
      <PromptBox
        autoFocus
        rows={1}
        text={text}
        onText={setText}
        onSend={() => start.mutate({ ...choice, message: text.trim(), folder: last.folder || null, mode })}
        busy={start.isPending}
        accounts={list}
        choice={choice}
        onChoice={(c) => remember({ account_id: c.account_id, model: c.model })}
        mode={mode}
        onMode={(m) => remember({ mode: m })}
        folder={last.folder}
        onFolder={(folder) => remember({ folder })}
        label="Your message"
        placeholder="For example: add a dark mode to my site"
        acts={{ team: () => setTeam(true) }}
        sendLabel="Start the chat"
      />
      <Problem error={start.error ?? (accounts.data ? null : accounts.error)} />
      {accounts.data && list.length === 0 ? (
        <p className="text-yellow">
          No account is connected. <Link href="/accounts" className="underline underline-offset-4">Connect one</Link> first.
        </p>
      ) : null}
      {forYou.length ? (
        <Card title="Needs you" tone="you">
          {forYou.slice(0, 4).map((f) => (
            <Link key={f.id} href={f.kind === "chat" ? `/chats?chat=${f.id}` : `/?run=${f.id}`} className="af-row">
              <span className="min-w-0 flex-1 truncate">{f.title}</span>
              <span className="text-yellow">{f.why}</span>
            </Link>
          ))}
        </Card>
      ) : null}
      <Card title="Give it to a team">
        <button type="button" className="af-row w-full" onClick={() => setTeam(true)}>
          <span aria-hidden className="text-primary">+</span>
          <span className="shrink-0">Start a team run</span>
          <span className="ml-auto truncate text-fg-3 max-md:hidden">one plans, you approve, then they build together</span>
        </button>
      </Card>
      <Card title="Try one of these">
        {TRY.map((t) => (
          <button key={t} type="button" className="af-row w-full" onClick={() => setText(t)}>
            {t}
          </button>
        ))}
      </Card>
      <Card title="Go on with">
        {chats.slice(0, 5).map((c) => (
          <Link key={c.id} href={`/chats?chat=${c.id}`} className="af-row">
            <BrandMark engine={c.engine} />
            <span className="min-w-0 flex-1 truncate">{c.title}</span>
            <span className="shrink-0 text-fg-3">
              {c.status === "running" ? (
                <>
                  <span aria-hidden className="af-spin" /> answering now
                </>
              ) : (
                ago(c.updated_at, now)
              )}
            </span>
          </Link>
        ))}
        {chats.length === 0 ? <p className="text-fg-3">Your chats come here.</p> : null}
      </Card>
      <NewRunModal
        open={team}
        initial={{ description: text, folder: last.folder ?? "" }}
        onClose={() => setTeam(false)}
        onCreated={(run) => router.push(`/?run=${run.id}`)}
      />
    </div>
  );
}
