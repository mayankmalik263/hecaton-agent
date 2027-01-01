import { Plus } from "@/components/ui/glyphs";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { runStatusTone } from "@/lib/colors";
import type { ViewMode } from "@/hooks/useViewMode";
import type { RunRead } from "@/lib/types";
import { RunTabs } from "./RunTabs";
import { ClaudeAccountChip } from "../usage/ClaudeAccount";
import { ClaudeUsageCard } from "../usage/ClaudeUsage";

export interface HeaderStats {
  totalAgents: number;
  runningAgents: number;
  totalTasks: number;
  totalMessages: number;
}

interface DashboardHeaderProps {
  stats: HeaderStats | null;
  run: RunRead | null;
  runSelector?: ReactNode;
  connection?: ReactNode;
  onNewRun: () => void;
  view?: ViewMode;
  onViewChange?: (view: ViewMode) => void;
}

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="text-fg-3" aria-label={`${label}: ${value ?? "not available"}`}>
      <span className="text-fg">{value ?? "—"}</span> {label.toLowerCase()}
    </span>
  );
}

/** Header of a team run: its title, its views, its numbers and the New Run button. */
export function DashboardHeader({ stats, run, runSelector, connection, onNewRun, view = "detailed", onViewChange }: DashboardHeaderProps) {
  return (
    <header className="flex flex-col gap-2 pr-6 pb-2 pl-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h1 className="min-w-0 truncate font-bold">{run?.title ?? "Team run"}</h1>
        <div className="flex gap-4">
          {onViewChange ? (
            <div role="group" aria-label="View" className="flex">
              {(["simple", "detailed"] as const).map((mode) => (
                <button key={mode} type="button" aria-pressed={view === mode} className="af-tab" onClick={() => onViewChange(mode)} title={mode === "simple" ? "Only the question and the answer" : "Agent network, timeline and tasks too"}>
                  {mode === "simple" ? "Simple" : "Detailed"}
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" className="af-btn af-btn-primary" onClick={onNewRun}>
            <Plus aria-hidden /> New Run
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {view === "detailed" ? <RunTabs /> : null}
        {runSelector}
        {run ? <StatusBadge tone={runStatusTone(run.status)} status={run.status} pulse={run.status === "running"} /> : null}
        {connection}
        {/* A run with accounts shows them on its agents. */}
        {run?.account_id ? null : <ClaudeAccountChip />}
        <div className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Run statistics" role="group">
          {run ? <ClaudeUsageCard run={run} /> : null}
          {view === "detailed" ? (
            <>
              <Stat label="Total agents" value={stats?.totalAgents ?? null} />
              <Stat label="Running agents" value={stats?.runningAgents ?? null} />
              <Stat label="Work items" value={stats?.totalTasks ?? null} />
              <Stat label="Messages" value={stats?.totalMessages ?? null} />
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
