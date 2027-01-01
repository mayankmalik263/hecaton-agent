// What a person can type after a slash, like in a terminal. The list is OpenFactory's, with Hecaton Agent's own places added.
// A text that is not exactly one of these goes to the agent as it stands: the agents have commands of their own.
import { isUsable, type AccountRead, type ChatMode } from "./workbench";

export type Place = "box" | "chat";
export interface Preset {
  name: string;
  account_id: string;
  model: string;
  mode: ChatMode;
}
interface Command {
  name: string;
  arg: "no" | "maybe" | "yes";
  say: string;
  only?: Place;
  href?: string;
}

export const COMMANDS: Command[] = [
  { name: "model", arg: "maybe", say: "choose the model, or name it" },
  { name: "account", arg: "maybe", say: "another account answers" },
  { name: "use", arg: "yes", say: "a preset: account, model and rights by one name" },
  { name: "save", arg: "yes", say: "keep what is chosen now as a preset" },
  { name: "forget", arg: "yes", say: "remove a preset" },
  { name: "folder", arg: "maybe", say: "where it works", only: "box" },
  { name: "team", arg: "no", say: "give it to a team: one plans, you approve", only: "box" },
  { name: "read", arg: "no", say: "it only reads" },
  { name: "edit", arg: "no", say: "it changes files" },
  { name: "auto", arg: "no", say: "let it work by itself" },
  { name: "stop", arg: "no", say: "stop the answer", only: "chat" },
  { name: "new", arg: "no", say: "a new chat", only: "chat", href: "/" },
  { name: "archive", arg: "no", say: "put this chat away", only: "chat" },
  { name: "chats", arg: "no", say: "all your chats", href: "/chats" },
  { name: "runs", arg: "no", say: "all your team runs", href: "/runs" },
  { name: "who", arg: "no", say: "who is doing what", href: "/now" },
  { name: "usage", arg: "no", say: "what you used, and every limit", href: "/usage" },
  { name: "accounts", arg: "no", say: "your AI plans, and add another", href: "/accounts" },
  { name: "projects", arg: "no", say: "your projects", href: "/projects" },
  { name: "schedules", arg: "no", say: "what starts by itself", href: "/schedules" },
  { name: "settings", arg: "no", say: "how it is set up", href: "/settings" },
  { name: "find", arg: "no", say: "find a chat, a run or a project" },
  { name: "help", arg: "no", say: "the keys" },
];
const here = (place: Place) => COMMANDS.filter((c) => !c.only || c.only === place);

export interface Said {
  command: Command;
  arg: string;
}

/** The command in a text, or null when it is no command of ours. */
export function commandIn(text: string, place: Place): Said | null {
  const [, name, arg = ""] = /^\/([a-z]+)(?:[ \t]+([^\n]*?))?\s*$/.exec(text) ?? [];
  const command = here(place).find((c) => c.name === name);
  if (!command || (arg && command.arg === "no")) return null;
  // A sentence is not a name: "/save the file" goes to the agent.
  if (/^(use|save|forget)$/.test(command.name) && /\s/.test(arg)) return null;
  return { command, arg };
}

export interface Suggestion {
  /** What stands in the box when it is taken. */
  text: string;
  label: string;
  say: string;
  /** It can run at once. If not, the box waits for a name. */
  whole: boolean;
}

interface Known {
  accounts: AccountRead[];
  presets: Preset[];
  account?: AccountRead;
}

/** What fits the beginning of a command: the commands, then the names that they take. */
export function suggest(text: string, place: Place, { accounts, presets, account }: Known): Suggestion[] {
  const head = /^\/([a-z]*)$/.exec(text)?.[1];
  if (head !== undefined) {
    return here(place)
      .filter((c) => c.name.startsWith(head))
      .map((c) => ({ text: `/${c.name}${c.arg === "yes" ? " " : ""}`, label: `/${c.name}`, say: c.say, whole: c.arg !== "yes" }));
  }
  const [, name, part = ""] = /^\/(use|forget|account|model) +(|\S.*)$/.exec(text) ?? [];
  const fits = (...words: string[]) => words.some((w) => w.toLowerCase().startsWith(part.toLowerCase()));
  if (name === "use" || name === "forget") {
    return presets
      .filter((p) => fits(p.name))
      .map((p) => ({ text: `/${name} ${p.name}`, label: p.name, say: [accounts.find((a) => a.id === p.account_id)?.label ?? "account is gone", p.model].filter(Boolean).join(" · "), whole: true }));
  }
  if (name === "account") return accounts.filter((a) => isUsable(a) && fits(a.label)).map((a) => ({ text: `/account ${a.label}`, label: a.label, say: a.engine, whole: true }));
  if (name === "model") return (account?.models ?? []).filter((m) => fits(m.id, m.label)).map((m) => ({ text: `/model ${m.id}`, label: m.label, say: m.id, whole: true }));
  return [];
}

/** The account that a person means by a name. */
export function accountFor(name: string, accounts: AccountRead[]): AccountRead | undefined {
  const said = name.toLowerCase();
  return accounts.find((a) => a.label.toLowerCase() === said) ?? accounts.find((a) => a.label.toLowerCase().startsWith(said));
}

/** The next account that can work, after this one. */
export function nextAccount(accounts: AccountRead[], now: string): AccountRead | undefined {
  const able = accounts.filter(isUsable);
  return able.length ? able[(able.findIndex((a) => a.id === now) + 1) % able.length] : undefined;
}
