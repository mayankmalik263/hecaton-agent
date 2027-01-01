"use client";
import { Info } from "@/components/ui/glyphs";
import { formatShare, PLAN_USAGE_HELP, planUsageSentence, planUsageState } from "@/lib/planUsage";
import type { RunRead } from "@/lib/types";

/** Header card: how much of the Claude plan limit the selected run used, in plain words. */
export function ClaudeUsageCard({ run }: { run: RunRead }) {
  const state = planUsageState(run);
  const main = state.kind === "measured" ? state.windows[0] : null;
  return (
    <div className="flex flex-wrap gap-x-2" title={PLAN_USAGE_HELP}>
      <div className="af-label">
        Claude usage (this run)
        {run.usage_limit_pct ? <span>(limit {run.usage_limit_pct}%)</span> : null}
      </div>
      {state.kind === "measured" && main ? (
        <>
          <div aria-label={`This run used ${planUsageSentence(state.windows)}`}>
            {formatShare(main.used)}{" "}
            <span className="text-fg-3">of your {main.label}</span>
          </div>
          {state.windows[1] ? (
            <div className="text-fg-3">
              {formatShare(state.windows[1].used)} of your {state.windows[1].label}
            </div>
          ) : null}
        </>
      ) : (
        <div className="text-fg-3">
          {state.kind === "not_recorded" ? state.reason : "Measuring… (appears after the first answer from Claude)"}
        </div>
      )}
    </div>
  );
}

/** One line for the report strip and the runs table. */
export function ClaudeUsageText({ run, short = false }: { run: RunRead; short?: boolean }) {
  const state = planUsageState(run);
  if (state.kind !== "measured") {
    return <span className="text-fg-3">{state.kind === "measuring" ? "Measuring…" : short ? "Not recorded" : state.reason}</span>;
  }
  const [first, second] = state.windows;
  return (
    <span title={PLAN_USAGE_HELP} className="inline-flex items-center gap-1">
      {short ? (
        <>
          {formatShare(first.used)} of {first.label}
        </>
      ) : (
        <>
          Claude usage: {planUsageSentence(state.windows)}
          {first.resetDuringRun || second?.resetDuringRun ? " (a limit reset during the run)" : ""}
          <Info aria-hidden size={11} />
        </>
      )}
    </span>
  );
}
