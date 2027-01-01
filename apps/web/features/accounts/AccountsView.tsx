"use client";
import { LogIn } from "@/components/ui/glyphs";
import { useId, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { AccountSelect } from "@/components/workbench/AccountPicker";
import { BrandMark } from "@/components/workbench/BrandMark";
import { DotChart } from "@/components/workbench/DotChart";
import { LimitLine } from "@/components/workbench/Meter";
import { Card, Loading, Problem, WorkPage } from "@/components/workbench/Page";
import { useAccounts, useChange, useClock, useNowWorking, useUsage } from "@/hooks/workbench";
import {
  ago,
  longFirst,
  ROLES,
  STATUS_TEXT,
  tokens,
  wb,
  type AccountRead,
  type AccountsRead,
  type EngineId,
  type FoundAccount,
  type RoleId,
  type ToolRead,
  type UsageRead,
} from "@/lib/workbench";

export function AccountsView() {
  const accounts = useAccounts();
  const usage = useUsage(7).data;
  const [adding, setAdding] = useState(false);
  const data = accounts.data;
  const connected = data?.accounts.filter((a) => a.enabled && (a.status === "ready" || a.status === "full")).length ?? 0;
  return (
    <WorkPage
      title="Accounts"
      soft="Use the plans you already have. Add more than one of each if yours allow it."
      actions={<span className="af-chip text-green">{connected} connected</span>}
    >
      <Problem error={accounts.error} />
      {accounts.isPending ? <Loading text="Asking your tools…" /> : null}
      {data ? (
        <>
          <ul className="grid gap-x-8 gap-y-4 grid-cols-1 lg:grid-cols-2" aria-label="Your accounts">
            {data.accounts.map((a, i) => (
              <AccountCard key={a.id} account={a} usage={usage} before={i > 0 ? data.accounts.map((x) => x.id) : null} />
            ))}
          </ul>
          {data.found.length ? <Found found={data.found} /> : null}
          <Card>
            <button type="button" className="af-row w-full" onClick={() => setAdding(true)}>
              <span aria-hidden className="text-primary">+</span> Add an account
              <span className="ml-auto text-fg-3 max-sm:hidden">one sign-in, then it stays</span>
            </button>
          </Card>
          <Roles data={data} />
          <MissingTools tools={data.tools} />
        </>
      ) : null}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add an account" description="One sign-in, then it stays.">
        {adding && data ? <AddAccount data={data} onClose={() => setAdding(false)} /> : null}
      </Modal>
    </WorkPage>
  );
}

function AccountCard({ account: a, usage, before }: { account: AccountRead; usage: UsageRead | undefined; before: string[] | null }) {
  const now = useClock();
  const busy = useNowWorking().data?.items.filter((i) => i.status === "working" && i.account === a.label).length ?? 0;
  const [name, setName] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const update = useChange((body: { label?: string; enabled?: boolean }) => wb.updateAccount(a.id, body), () => setName(null));
  const check = useChange(() => wb.checkAccount(a.id));
  const remove = useChange(() => wb.removeAccount(a.id));
  const first = useChange((ids: string[]) => wb.orderAccounts([a.id, ...ids.filter((i) => i !== a.id)]));
  const series = usage?.accounts.find((s) => s.account_id === a.id);
  const windows = longFirst(a.windows.filter((w) => w.main));
  const checking = a.checking || check.isPending;
  const asks = a.status === "signed_out" || a.status === "not_installed" || a.status === "problem";
  return (
    <li className="af-card flex flex-col" data-tone={asks || a.status === "full" ? "you" : busy ? "pink" : undefined} data-testid="account-card" style={{ opacity: a.enabled ? 1 : 0.6 }}>
      <div className="flex gap-2">
        <BrandMark engine={a.engine} title={a.engine_name} />
        {name === null ? (
          <h2 className="min-w-0 flex-1 truncate">{a.label}</h2>
        ) : (
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) update.mutate({ label: name.trim() });
            }}
          >
            <input autoFocus aria-label="Name of the account" className="af-input min-w-0 flex-1" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="af-btn af-btn-primary" disabled={!name.trim()}>
              Save
            </button>
            <button type="button" className="af-btn" onClick={() => setName(null)}>
              Cancel
            </button>
          </form>
        )}
        <span className={`shrink-0 ${busy ? "" : asks || a.status === "full" ? "text-yellow" : "text-fg-3"}`}>
          {!a.enabled ? "Switched off" : busy ? `${busy} busy` : a.status === "ready" ? (a.plan ?? "Ready") : STATUS_TEXT[a.status]}
        </span>
      </div>
      {asks ? (
        <SignIn account={a} />
      ) : (
        <>
          {series && series.total > 0 && usage ? (
            <>
              <DotChart days={usage.days} series={[series]} rows={3} label={`Tokens of ${a.label} in 7 days`} />
              <p className="truncate text-fg-3">
                {tokens(series.total)} new tokens in 7 days, {tokens(series.days.at(-1) ?? 0)} today
                {series.source === "Hecaton Agent" ? ", only from Hecaton Agent" : ""}
              </p>
            </>
          ) : (
            <p className="flex h-16 items-end text-fg-3">no tokens in the last 7 days</p>
          )}
          {windows.length ? (
            windows.map((w) => <LimitLine key={w.key} account={a} window={w} now={now} />)
          ) : (
            <p className="text-fg-3">{a.limits_problem ?? (a.limits_reported ? "Its limits come soon." : "This tool does not say its limits.")}</p>
          )}
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-x-4 pt-4 text-fg-3">
        {removing ? (
          <>
            <span className="w-full text-fg">Take it out of Hecaton Agent? The sign-in stays on this computer.</span>
            <button type="button" className="af-btn af-btn-stop" disabled={remove.isPending} onClick={() => remove.mutate(undefined)}>
              Remove
            </button>
            <button type="button" className="af-btn" onClick={() => setRemoving(false)}>
              Keep it
            </button>
          </>
        ) : (
          <>
            <span className="w-full truncate" title={a.checked_at ? `Checked ${ago(a.checked_at, now)}` : undefined}>
              {a.email ?? a.engine_name}
            </span>
            <span className="flex flex-wrap gap-x-4">
              <Act label={`Check ${a.label} again`} text={checking ? "checking" : "check"} disabled={checking} onClick={() => check.mutate(undefined)} />
              {before ? <Act label={`Put ${a.label} first`} text="first" onClick={() => first.mutate(before)} /> : null}
              <Act label={`Rename ${a.label}`} text="rename" onClick={() => setName(a.label)} />
              <Act label={a.enabled ? `Switch ${a.label} off` : `Switch ${a.label} on`} text={a.enabled ? "off" : "on"} onClick={() => update.mutate({ enabled: !a.enabled })} />
              <Act label={`Remove ${a.label}`} text="remove" onClick={() => setRemoving(true)} />
            </span>
          </>
        )}
      </div>
      <Problem error={update.error ?? check.error ?? remove.error ?? first.error} />
    </li>
  );
}

function Act({ label, text, onClick, disabled }: { label: string; text: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="af-act" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {text}
    </button>
  );
}

function SignIn({ account }: { account: Pick<AccountRead, "id" | "label" | "status" | "problem" | "note"> }) {
  const open = useChange(() => wb.signIn(account.id));
  const check = useChange(() => wb.checkAccount(account.id));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-fg-2">
        {account.status === "signed_out" ? "Nobody is signed in here. Open the tool's own sign-in, and choose the right account in the browser." : (account.problem ?? "The tool is not installed.")}
      </p>
      {account.status === "signed_out" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="af-btn af-btn-primary" disabled={open.isPending} onClick={() => open.mutate(undefined)}>
            <LogIn aria-hidden size={14} /> Sign in
          </button>
          <button type="button" className="af-btn" disabled={check.isPending} onClick={() => check.mutate(undefined)}>
            {check.isPending ? "Checking…" : "I signed in"}
          </button>
        </div>
      ) : null}
      {open.data ? (
        <p className="text-fg-3">
          {open.data.opened ? "A new window opened. If you do not see it, type this in a terminal:" : "Type this in a terminal:"}
          <code className="mt-1 block bg-in px-3 py-2 break-all text-fg-2 select-all">{open.data.command}</code>
        </p>
      ) : null}
      <Problem error={open.error ?? check.error} />
    </div>
  );
}

function Found({ found }: { found: FoundAccount[] }) {
  const add = useChange(wb.addAccount);
  return (
    <Card title="Found on this computer" tone="pink">
      <ul>
        {found.map((f) => (
          <li key={`${f.engine}-${f.home ?? f.provider}`}>
            <button type="button" className="af-row w-full" disabled={add.isPending} onClick={() => add.mutate({ engine: f.engine, label: f.label, home: f.home, provider: f.provider })}>
              <BrandMark engine={f.engine} /> <span className="truncate">{f.label}</span>
              <span className="ml-auto truncate text-fg-3">{f.local ? "needs its gateway" : "enter adds it"}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-fg-3">No new sign-in. It stays where it is.</p>
      <Problem error={add.error} />
    </Card>
  );
}

/** Add one more sign-in of Claude or ChatGPT, or one more free provider of DeepSeek Harness. */
function AddAccount({ data, onClose }: { data: AccountsRead; onClose: () => void }) {
  const tools = data.tools.filter((t) => t.installed && (t.many_accounts || !data.accounts.some((a) => a.engine === t.id) || data.found.some((f) => f.engine === t.id)));
  const [engine, setEngine] = useState<EngineId>(tools[0]?.id ?? "claude");
  const [label, setLabel] = useState("");
  const [provider, setProvider] = useState("");
  const id = useId();
  const add = useChange(wb.addAccount);
  const providers = data.found.filter((f) => f.engine === "deepseek");
  const tool = data.tools.find((t) => t.id === engine);
  if (add.data) {
    return (
      <div className="flex flex-col gap-4">
        <p>
          <strong>{add.data.label}</strong> has its own place now.{add.data.engine === "deepseek" ? "" : " Next, sign in to it."}
        </p>
        {add.data.engine === "deepseek" ? null : <SignIn account={{ ...add.data, status: "signed_out" }} />}
        <button type="button" className="af-btn self-end" onClick={onClose}>
          Done
        </button>
      </div>
    );
  }
  const needsProvider = engine === "deepseek";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate({ engine, label: label.trim(), provider: needsProvider ? provider : null });
      }}
    >
      <fieldset>
        <legend className="mb-2">Which tool?</legend>
        <div className="grid grid-cols-2 gap-2">
          {tools.map((t) => (
            <label key={t.id} className="af-row mx-0! cursor-pointer" data-chosen={engine === t.id}>
              <input type="radio" name="engine" className="sr-only" checked={engine === t.id} onChange={() => setEngine(t.id)} />
              <BrandMark engine={t.id} /> {t.brand}
            </label>
          ))}
        </div>
      </fieldset>
      {needsProvider ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-p`}>
            Which free provider?
          </label>
          <select id={`${id}-p`} className="af-input" value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="">Choose one</option>
            {providers.map((p) => (
              <option key={p.provider} value={p.provider ?? ""}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-n`}>
          Its name
        </label>
        <input id={`${id}-n`} data-autofocus className="af-input" maxLength={80} placeholder={engine === "claude" ? "Claude work" : "For example: Work"} value={label} onChange={(e) => setLabel(e.target.value)} />
        {tool?.note ? <p className="text-fg-3">{tool.note}</p> : null}
      </div>
      <Problem error={add.error} />
      <button type="submit" className="af-btn af-btn-primary self-end" disabled={!label.trim() || (needsProvider && !provider) || add.isPending}>
        Add it
      </button>
    </form>
  );
}

function Roles({ data }: { data: AccountsRead }) {
  const set = useChange((roles: Partial<Record<RoleId, { account_id: string; model: string } | null>>) => wb.setRoles(roles));
  return (
    <Card title="Who does what in a team run" aside="You can change it for each agent when you check the plan.">
      <ul className="flex flex-col">
        {ROLES.map((r) => {
          const pick = data.roles[r.id];
          const accounts = r.id === "planner" ? data.accounts.filter((a) => a.can_plan) : data.accounts;
          const auto = accounts.find((a) => a.id === pick?.account_id);
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-4 last:pb-0">
              <div className="min-w-[200px] flex-1">
                <h3>{r.label}</h3>
                <p className="text-fg-3">{r.text}</p>
              </div>
              <AccountSelect
                name={r.label}
                accounts={accounts}
                noOpus={r.id !== "planner"}
                autoEngine={auto?.engine}
                auto={`Automatic${!pick?.chosen && auto ? ` (${auto.label})` : ""}`}
                value={pick?.chosen && pick.account_id ? { account_id: pick.account_id, model: pick.model } : null}
                onChange={(v) => set.mutate({ [r.id]: v })}
              />
            </li>
          );
        })}
      </ul>
      <Problem error={set.error} />
    </Card>
  );
}

function MissingTools({ tools }: { tools: ToolRead[] }) {
  const missing = tools.filter((t) => !t.installed);
  if (!missing.length) return null;
  return (
    <Card title="Not on this computer">
      <ul className="flex flex-col gap-2 text-fg-2">
        {missing.map((t) => (
          <li key={t.id} className="flex items-center gap-2">
            <BrandMark engine={t.id} /> <strong className="text-fg">{t.name}</strong> {t.install_hint}
          </li>
        ))}
      </ul>
    </Card>
  );
}
