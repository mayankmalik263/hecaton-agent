import { engineFlow, until, type AccountRead, type LimitWindow } from "@/lib/workbench";

/** The colours of a bar: those of the tool, and warm ones when little is left. */
export function heat(engine: string, pct: number): string {
  if (pct >= 90) return "linear-gradient(90deg, var(--af-yellow), var(--af-red))";
  if (pct >= 75) return "var(--af-yellow)";
  const [from, to] = engineFlow(engine);
  return `linear-gradient(90deg, ${from}, ${to})`;
}

export function Meter({ pct, engine, label, className = "" }: { pct: number; engine: string; label: string; className?: string }) {
  const value = Math.min(100, Math.max(0, pct));
  return (
    <div className={`af-meter ${className}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span style={{ width: `${value}%`, minWidth: value > 0 ? "1ch" : 0, background: heat(engine, value) }} />
    </div>
  );
}

export function Percent({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`tabular-nums ${value >= 90 ? "text-red" : ""} ${className}`}>{Math.round(value)}%</span>;
}

const WORDS: Record<string, string> = { "5 hours": "of 5 hours", Week: "of the week", Day: "of the day", Month: "of the month" };

/** "71% of the week        resets in 3 days" with its bar in the next row. */
export function LimitLine({ account, window: w, now }: { account: Pick<AccountRead, "engine" | "label">; window: LimitWindow; now: number }) {
  const reset = until(w.resets_at, now);
  return (
    <div>
      <div className="flex justify-between gap-4 text-fg-3">
        <span>
          <Percent value={w.used_pct} className={w.used_pct < 90 ? "text-fg" : ""} /> {WORDS[w.label] ?? `of ${w.label.toLowerCase()}`}
        </span>
        <span className="truncate">{reset ? `resets ${reset}` : w.stale ? "started again" : ""}</span>
      </div>
      <Meter pct={w.used_pct} engine={account.engine} label={`${account.label}: ${w.label}`} />
    </div>
  );
}
