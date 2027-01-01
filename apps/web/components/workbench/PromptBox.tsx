"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { FolderField } from "@/features/runs/FolderField";
import { useRemembered } from "@/hooks/useRemembered";
import { accountFor, commandIn, nextAccount, suggest, type Preset, type Suggestion } from "@/lib/commands";
import { say } from "@/lib/signals";
import type { FolderCheck } from "@/lib/types";
import { folderName, MODES, type AccountChoice, type AccountRead, type ChatMode } from "@/lib/workbench";
import { AccountPicker } from "./AccountPicker";
import { Modal } from "../ui/Modal";

interface PromptBoxProps {
  text: string;
  onText: (text: string) => void;
  onSend: () => void;
  busy: boolean;
  accounts: AccountRead[];
  choice: AccountChoice;
  onChoice: (choice: AccountChoice) => void;
  mode: ChatMode;
  onMode: (mode: ChatMode) => void;
  /** Leave out in a chat: a chat stays in its folder. */
  folder?: string;
  onFolder?: (folder: string) => void;
  label: string;
  placeholder: string;
  sendLabel: string;
  rows?: number;
  up?: boolean;
  autoFocus?: boolean;
  extra?: ReactNode;
  /** The commands that only this page can do, by name: `/stop` or `/team`. */
  acts?: Record<string, () => void>;
  /** Earlier messages, oldest first. The up arrow brings them back. */
  earlier?: string[];
}

const NO_PRESETS: Preset[] = [];

/**
 * The message box with its folder, its account and what the agent may do. It works like a command line: Enter sends, Shift+Enter
 * makes a new line, `/` lists the commands, Tab takes the next preset, the up arrow brings back an earlier message.
 */
export function PromptBox(props: PromptBoxProps) {
  const { text, onText, onSend, busy, accounts, choice, onChoice, mode, onMode, folder, onFolder, label, placeholder, sendLabel, rows = 3, up, autoFocus, extra, acts, earlier = [] } = props;
  const router = useRouter();
  const [last, remember] = useRemembered();
  const presets = last.presets ?? NO_PRESETS;
  const place = up ? "chat" : "box";
  const box = useRef<HTMLTextAreaElement>(null);
  const [asking, setAsking] = useState(false);
  const [at, setAt] = useState(0);
  const [closed, setClosed] = useState("");
  const [note, setNote] = useState("");
  const [back, setBack] = useState(0); // how many messages back the up arrow went
  const listId = useId();
  useEffect(() => {
    if (autoFocus) box.current?.focus();
  }, [autoFocus]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(320, el.scrollHeight)}px`;
  }, [text]);
  const ready = text.trim() !== "" && choice.account_id !== "" && !busy;
  const account = accounts.find((a) => a.id === choice.account_id);
  const hits = text.startsWith("/") && text !== closed ? suggest(text, place, { accounts, presets, account }) : [];
  const chosen = Math.min(at, Math.max(0, hits.length - 1));
  const inUse = presets.find((p) => p.account_id === choice.account_id && p.model === choice.model && p.mode === mode);

  const write = (next: string) => {
    onText(next);
    setAt(0);
    setNote("");
    setBack(0);
  };
  const takePreset = (p: Preset) => {
    if (!accounts.some((a) => a.id === p.account_id)) return setNote(`The account of "${p.name}" is gone.`);
    onChoice({ account_id: p.account_id, model: p.model });
    onMode(p.mode);
  };
  /** Do a command. False: it is a message for the agent. */
  const run = (said: string): boolean => {
    const found = commandIn(said.trim(), place);
    if (!found) return false;
    const { command, arg } = found;
    const mine = acts?.[command.name];
    const preset = presets.find((p) => p.name === arg.toLowerCase());
    write("");
    if (command.arg === "yes" && !arg) {
      onText(`/${command.name} `);
      setNote("Type a name.");
    } else if (command.href) router.push(command.href);
    else if (mine) mine();
    else if (command.name === "help") say("keys");
    else if (command.name === "find") say("find");
    else if (command.name === "read" || command.name === "edit" || command.name === "auto") onMode(command.name);
    else if (command.name === "folder") {
      if (arg) onFolder?.(arg.replace(/^"|"$/g, ""));
      else setAsking(true);
    } else if ((command.name === "model" || command.name === "account") && !arg) say("account");
    else if (command.name === "account") {
      const next = accountFor(arg, accounts);
      if (next) onChoice({ account_id: next.id, model: "" });
      else setNote(`No account has the name "${arg}".`);
    } else if (command.name === "model") {
      const model = account?.models.find((m) => [m.id, m.label].some((n) => n.toLowerCase() === arg.toLowerCase()));
      if (model) onChoice({ ...choice, model: model.id });
      else setNote(`${account?.label ?? "This account"} has no model "${arg}".`);
    } else if (command.name === "save") {
      const name = arg.toLowerCase();
      remember({ presets: [...presets.filter((p) => p.name !== name), { name, ...choice, mode }] });
      setNote(`Saved as "${name}". Tab goes through your presets.`);
    } else if (!preset) setNote(`No preset has the name "${arg}".`);
    else if (command.name === "use") takePreset(preset);
    else {
      remember({ presets: presets.filter((p) => p !== preset) });
      setNote(`"${preset.name}" is removed.`);
    }
    return true;
  };
  const take = (hit: Suggestion) => {
    if (hit.whole) run(hit.text);
    else write(hit.text);
    box.current?.focus();
  };
  const send = () => {
    if (!run(text) && ready) onSend();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    const plain = !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey;
    const done = () => e.preventDefault();
    if (hits.length && plain) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        done();
        const next = (chosen + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
        setAt(next);
        document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: "nearest" });
        return;
      }
      if (e.key === "Tab") {
        done();
        return write(hits[chosen].text);
      }
      if (e.key === "Enter") {
        done();
        return take(hits[chosen]);
      }
      if (e.key === "Escape") {
        done();
        return setClosed(text);
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      done();
      return send();
    }
    if (e.key === "Tab" && plain && presets.length) {
      done();
      return takePreset(presets[(inUse ? presets.indexOf(inUse) + 1 : 0) % presets.length]);
    }
    if (e.ctrlKey && e.key.toLowerCase() === "s") {
      done();
      const next = nextAccount(accounts, choice.account_id);
      if (next) onChoice({ account_id: next.id, model: "" });
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "x" && acts?.stop && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
      done();
      return acts.stop();
    }
    if (plain && (e.key === "ArrowUp" || e.key === "ArrowDown") && (back > 0 || (text === "" && e.key === "ArrowUp"))) {
      const next = Math.min(earlier.length, Math.max(0, back + (e.key === "ArrowUp" ? 1 : -1)));
      if (next === back) return;
      done();
      onText(next ? earlier[earlier.length - next] : "");
      setBack(next);
    }
  };

  const list = hits.length ? (
    <ul id={listId} role="listbox" aria-label="Commands" className={`max-h-[180px] overflow-y-auto ${up ? "mb-2" : "mt-2"}`}>
      {hits.map((h, i) => (
        <li
          key={h.text}
          id={`${listId}-${i}`}
          role="option"
          aria-selected={i === chosen}
          className="af-row mx-0! cursor-pointer"
          onMouseMove={() => setAt(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => take(h)}
        >
          <span className="w-[14ch] shrink-0 truncate">{h.label}</span>
          <span className="truncate text-fg-3">{h.say}</span>
        </li>
      ))}
    </ul>
  ) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {up ? list : null}
      <div className={up ? "border-y border-line" : "af-card py-4!"} data-tone="pink">
        <div className="flex gap-2">
          <span aria-hidden className="text-primary">
            ❯
          </span>
          <textarea
            ref={box}
            rows={rows}
            maxLength={100_000}
            aria-label={label}
            placeholder={placeholder}
            className="af-write"
            value={text}
            aria-autocomplete="list"
            aria-controls={hits.length ? listId : undefined}
            aria-activedescendant={hits.length ? `${listId}-${chosen}` : undefined}
            onChange={(e) => write(e.target.value)}
            onKeyDown={onKey}
          />
        </div>
        {up ? null : list}
        {up ? null : (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            {onFolder ? (
              <button type="button" className="min-w-0 truncate hover:text-primary" title={folder || "A new, empty folder"} onClick={() => setAsking(true)}>
                <span className="text-fg-3">in</span> {folder ? folderName(folder) : "a new folder"}
              </button>
            ) : null}
            <span className="ml-auto flex min-w-0 items-center gap-4">
              <AccountPicker accounts={accounts} value={choice} onChange={onChoice} up={up} />
              <SendButton label={sendLabel} ready={ready} />
            </span>
          </div>
        )}
      </div>
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${up ? "mt-2" : "mt-2 px-2"}`}>
        <span role="group" aria-label="What the agent may do" className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button key={m.value} type="button" className="af-chip" aria-pressed={m.value === mode} title={m.text} onClick={() => onMode(m.value)}>
              {m.label.toLowerCase()}
            </button>
          ))}
        </span>
        {up ? (
          <span className="ml-auto flex min-w-0 items-center gap-4">
            <AccountPicker accounts={accounts} value={choice} onChange={onChoice} up={up} />
            <SendButton label={sendLabel} ready={ready} />
          </span>
        ) : (
          <span className="text-fg-3">{MODES.find((m) => m.value === mode)?.text}</span>
        )}
        {extra}
      </div>
      {presets.length ? (
        <div role="group" aria-label="Presets" className={`mt-2 flex flex-wrap items-center gap-2 ${up ? "" : "px-2"}`}>
          {presets.map((p) => (
            <button key={p.name} type="button" className="af-chip" aria-pressed={p === inUse} onClick={() => takePreset(p)}>
              {p.name}
            </button>
          ))}
          <span className="text-fg-3">tab picks one</span>
        </div>
      ) : null}
      <p role="status" className={`text-yellow ${note ? "mt-2" : ""} ${up ? "" : "px-2"}`}>
        {note}
      </p>
      {onFolder ? <FolderDialog open={asking} folder={folder ?? ""} onClose={() => setAsking(false)} onFolder={onFolder} /> : null}
    </form>
  );
}

function SendButton({ label, ready }: { label: string; ready: boolean }) {
  return (
    <button type="submit" className="af-btn af-btn-primary shrink-0" disabled={!ready} aria-label={label} title={label}>
      enter ↵
    </button>
  );
}

export function FolderDialog({ open, folder, onClose, onFolder }: { open: boolean; folder: string; onClose: () => void; onFolder: (folder: string) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Choose a folder" description="The agent works only in this folder.">
      {open ? <FolderChoice folder={folder} onClose={onClose} onFolder={onFolder} /> : null}
    </Modal>
  );
}

function FolderChoice({ folder, onClose, onFolder }: { folder: string; onClose: () => void; onFolder: (folder: string) => void }) {
  const [path, setPath] = useState(folder);
  const [check, setCheck] = useState<FolderCheck | null>(null);
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id}>
        Full path of the folder
      </label>
      <FolderField id={id} value={path} onChange={setPath} onCheck={setCheck} showGit={false} />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="af-btn"
          onClick={() => {
            onFolder("");
            onClose();
          }}
        >
          Use no folder
        </button>
        <button
          type="button"
          className="af-btn af-btn-primary"
          disabled={!check?.ok}
          onClick={() => {
            onFolder(check?.path ?? path.trim());
            onClose();
          }}
        >
          Use this folder
        </button>
      </div>
    </div>
  );
}
