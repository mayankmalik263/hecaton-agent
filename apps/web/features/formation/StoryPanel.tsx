"use client";
import { useMemo } from "react";
import { runStory, type StoryTone } from "@/lib/formation";
import type { AgentRead, EventRead, RunRead } from "@/lib/types";

const TONE_COLOR: Record<StoryTone, string> = {
  plan: "var(--af-text-3)",
  live: "var(--af-live)",
  needs: "var(--af-orange)",
  done: "var(--af-green)",
  fail: "var(--af-red)",
};

const SIGN: Record<StoryTone, string> = { plan: "•", live: "✓", needs: "!", done: "✓", fail: "✗" };

/** Simple view: what is happening, in plain sentences. */
export function StoryPanel({ run, agents, events, waitingCount, className = "" }: { run: RunRead; agents: readonly AgentRead[]; events: readonly EventRead[]; waitingCount: number; className?: string }) {
  const lines = useMemo(() => runStory(run, agents, events, waitingCount), [run, agents, events, waitingCount]);
  return (
    <section aria-labelledby="story-title" className={`af-card ${className}`}>
      <header className="af-cap">
        <h2 id="story-title">What is happening</h2>
      </header>
      <ol aria-live="polite" className="flex flex-col pt-2">
        {lines.map((line, i) => {
          const last = i === lines.length - 1;
          return (
            <li key={line.key} className="af-step-enter flex gap-2">
              {last && line.tone === "live" ? (
                <span aria-hidden className="af-glyph af-spin" />
              ) : (
                <span aria-hidden style={{ color: line.tone === "live" ? "var(--af-green)" : TONE_COLOR[line.tone] }}>
                  {SIGN[line.tone]}
                </span>
              )}
              <span className={last ? "min-w-0" : "min-w-0 text-fg-3"}>{line.text}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
