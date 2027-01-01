"use client";
import { runStatusLabel, runSteps, type RunTone } from "@/lib/formation";
import type { AgentRead, RunRead } from "@/lib/types";

const TONE: Record<RunTone, string> = {
  neutral: "var(--af-text-3)",
  live: "var(--af-live)",
  needs: "var(--af-yellow)",
  done: "var(--af-green)",
  fail: "var(--af-red)",
};

/** The run in one box: its steps on a line, where it is now, and its task. */
export function RunStrip({ run, agents, waitingCount }: { run: RunRead; agents: readonly AgentRead[]; waitingCount: number }) {
  const steps = runSteps(run, agents);
  const status = runStatusLabel(run, waitingCount);
  const tone = TONE[status.tone];
  return (
    <section aria-label="Run progress" className="af-card" data-tone={status.tone === "needs" ? "you" : undefined}>
      <header className="af-cap">
        <span className="truncate" title={run.task_description}>
          {run.task_description}
        </span>
        <span role="status" className="shrink-0">
          <span className="af-chip" style={{ color: tone }}>
            {status.label}
          </span>
        </span>
      </header>
      <ol aria-label="Steps" className="flex pt-2">
        {steps.map((step, i) => (
          <li key={step.label} className={i < steps.length - 1 ? "min-w-0 flex-1" : "shrink-0"} aria-current={step.state === "current" ? "step" : undefined}>
            <span aria-hidden className="flex gap-2 pr-2">
              {step.state === "done" ? (
                <span className="text-green">✓</span>
              ) : step.state === "current" ? (
                status.tone === "live" ? <span className="af-glyph af-spin" /> : <span style={{ color: tone }}>{status.tone === "needs" ? "!" : "●"}</span>
              ) : (
                <span className="text-fg-3">○</span>
              )}
              {i < steps.length - 1 ? <span className={`mt-2 h-px flex-1 ${step.state === "done" ? "bg-green" : "bg-line"}`} /> : null}
            </span>
            <span className={`block truncate pr-2 ${step.state === "next" ? "text-fg-3" : ""}`}>{step.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
