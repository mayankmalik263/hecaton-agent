"use client";
import { CornerDownLeft } from "@/components/ui/glyphs";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Markdown } from "@/components/ui/Markdown";
import { useRunThread } from "@/hooks/queries";
import { useContinueRun } from "@/hooks/useContinueRun";
import { errorMessage } from "@/lib/api";
import type { RunRead } from "@/lib/types";

/** The user's message, shown like the user's side of a chat. */
export function UserMessage({ text }: { text: string }) {
  return (
    <div className="flex gap-2 bg-panel-2 px-2" aria-label="Your request">
      <span aria-hidden className="text-primary">❯</span>
      <p className="line-clamp-6 min-w-0 whitespace-pre-wrap">{text}</p>
    </div>
  );
}

/** The orchestrator's reply, shown like Claude's answer in a chat. */
export function AssistantMessage({ children, label = "Answer" }: { children: ReactNode; label?: string }) {
  return (
    <div aria-label={label}>
      <div className="mb-2 text-fg-3">Orchestrator</div>
      {children}
    </div>
  );
}

/** Earlier turns of the conversation that this run continues (oldest first). */
export function EarlierTurns({ run }: { run: RunRead }) {
  const thread = useRunThread(run.id, !!run.continued_from_run_id);
  if (!run.continued_from_run_id) return null;
  const earlier = (thread.data ?? []).filter((r) => r.id !== run.id);
  if (thread.isPending) return <p className="text-fg-3">Loading the earlier conversation…</p>;
  return (
    <div className="flex flex-col gap-4" aria-label="Earlier conversation">
      {earlier.map((turn) => (
        <div key={turn.id} className="flex flex-col gap-4 opacity-90">
          <UserMessage text={turn.task_description} />
          <AssistantMessage label="Earlier answer">
            {turn.final_summary?.trim() ? (
              <Markdown text={turn.final_summary} className="text-fg" />
            ) : (
              <p className="text-fg-3">{turn.error_message ?? `This turn ended without an answer (${turn.status}).`}</p>
            )}
          </AssistantMessage>
        </div>
      ))}
      <hr className="border-line-soft" />
    </div>
  );
}

/** The box under a finished answer: send a follow-up message. It starts a new run in the same folder. */
export function FollowUpBox({ run }: { run: RunRead }) {
  const [text, setText] = useState("");
  const id = useId();
  const follow = useContinueRun(run.id);
  const send = (event?: FormEvent) => {
    event?.preventDefault();
    if (!text.trim() || follow.isPending) return;
    follow.mutate({ message: text.trim() });
  };
  return (
    <form onSubmit={send} className="af-card mt-4" data-tone="pink" aria-label="Follow-up">
      <label htmlFor={id} className="sr-only">
        Ask a follow-up question
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={20000}
        className="af-write"
        placeholder="Ask a follow-up… (for example: now write a download script for the first two datasets)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
        }}
      />
      <div className="flex items-end justify-between gap-4">
        <span className="text-fg-3">
          {follow.isError ? <span className="text-red">Could not send: {errorMessage(follow.error)}</span> : "Starts a new run that remembers this conversation. Ctrl+Enter sends."}
        </span>
        <button type="submit" className="af-btn af-btn-primary" disabled={!text.trim() || follow.isPending}>
          <CornerDownLeft aria-hidden size={13} /> {follow.isPending ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}
