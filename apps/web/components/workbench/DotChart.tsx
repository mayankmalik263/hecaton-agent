"use client";
import { useId, useMemo, useRef, useState } from "react";
import { useWidth } from "@/hooks/useWidth";
import { engineFlow, tokens, type UsageSeries } from "@/lib/workbench";

const dayName = (day: string, long = false) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", long ? { weekday: "long", day: "numeric", month: "short" } : { weekday: "short" });

interface DotChartProps {
  days: string[];
  series: Pick<UsageSeries, "account_id" | "label" | "engine" | "days">[];
  /** Height in rows of text. */
  rows?: number;
  /** Show the day names and the values. */
  axis?: boolean;
  label: string;
  /** Two colours for all, for the small total chart. */
  flow?: [string, string];
}

const CELL = 9; // the width of one character: two dots
const ROW = 18; // the height of one row: four dots

/** A second account of the same tool gets its own colour, so the two can be told apart. */
export function seriesFlow(series: { engine: string }[]): [string, string][] {
  const seen = new Map<string, number>();
  return series.map((s) => {
    const n = seen.get(s.engine) ?? 0;
    seen.set(s.engine, n + 1);
    return n % 2 ? ["var(--af-second)", "var(--af-second)"] : engineFlow(s.engine);
  });
}

/** Curves of fine dots on top of each other, eight dots for each character, brightest along the edge. One path for each series, row and light. */
export function dotCurves(lists: number[][], cols: number, rows: number): { series: number; light: number; d: string }[] {
  const days = lists[0]?.length ?? 0;
  if (!days) return [];
  const sums: number[][] = [];
  for (const list of lists) sums.push(list.map((v, i) => v + (sums.at(-1)?.[i] ?? 0)));
  const top = Math.max(...(sums.at(-1) ?? []), 1);
  const height = rows * 4 - 1;
  const level = (list: number[], x: number) => {
    const p = (x / (cols * 2 - 1)) * (days - 1);
    const i = Math.floor(p);
    const t = (p - i) ** 2 * (3 - 2 * (p - i));
    return Math.round(((list[i] + ((list[i + 1] ?? list[i]) - list[i]) * t) / top) * height);
  };
  const paths = new Map<string, { series: number; light: number; d: string }>();
  for (let x = 0; x < cols * 2; x++) {
    const at = sums.map((s) => level(s, x));
    for (let h = 0; h <= (at.at(-1) ?? 0); h++) {
      const series = at.findIndex((v) => v >= h);
      const edge = h >= at[series] - 1;
      const light = edge ? 1 : 0.24 + 0.3 * (Math.ceil((h + 1) / 4) / rows);
      const key = `${series}-${light}`;
      const path = paths.get(key) ?? { series, light, d: "" };
      path.d += `M${((x + 0.5) * CELL) / 2} ${(height - h + 0.5) * (ROW / 4)}h.01`;
      paths.set(key, path);
    }
  }
  return [...paths.values()];
}

/** Tokens per day as a curve of dots, stacked by account. Point at a day to read its numbers. */
export function DotChart({ days, series, rows = 3, axis = false, label, flow }: DotChartProps) {
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);
  const width = useWidth(box, 540);
  const id = useId().replace(/\W/g, "");
  const cols = Math.max(8, Math.floor(width / CELL));
  const totals = days.map((_, i) => series.reduce((sum, s) => sum + (s.days[i] ?? 0), 0));
  const best = totals.indexOf(Math.max(...totals));
  const flows = flow ? series.map(() => flow) : seriesFlow(series);
  const paths = useMemo(() => dotCurves(series.map((s) => days.map((_, i) => s.days[i] ?? 0)), cols, rows), [series, days, cols, rows]);
  const every = Math.ceil(days.length / 7);
  const place = (i: number) => (i / Math.max(1, days.length - 1)) * 100;

  return (
    <figure ref={box} className="relative m-0" onMouseLeave={() => setAt(null)}>
      <svg
        viewBox={`0 0 ${cols * CELL} ${rows * ROW}`}
        width="100%"
        height={rows * ROW}
        preserveAspectRatio="none"
        className="block"
        role="img"
        aria-label={`${label}. Highest day: ${best >= 0 ? `${dayName(days[best] ?? "", true)}, ${tokens(totals[best] ?? 0)} tokens` : "none"}.`}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(Math.round(((e.clientX - r.left) / r.width) * (days.length - 1)));
        }}
      >
        <defs>
          {flows.map(([from, to], i) => (
            <linearGradient key={i} id={`${id}-${i}`} gradientUnits="userSpaceOnUse" x1={0} x2={cols * CELL} y1={0} y2={0}>
              <stop offset="0" style={{ stopColor: from }} />
              <stop offset="1" style={{ stopColor: to }} />
            </linearGradient>
          ))}
        </defs>
        {paths.map((p) => (
          <path key={`${p.series}-${p.light}`} d={p.d} stroke={`url(#${id}-${p.series})`} strokeWidth={2.2} strokeLinecap="round" opacity={p.light} />
        ))}
        {at !== null ? <line x1={(place(at) / 100) * cols * CELL} x2={(place(at) / 100) * cols * CELL} y1={0} y2={rows * ROW} stroke="var(--af-text-3)" strokeWidth={1} /> : null}
      </svg>
      {axis ? (
        <div aria-hidden className="relative h-8 text-fg-3">
          {days.map((day, d) => {
            const last = d === days.length - 1;
            return (days.length - 1 - d) % every === 0 ? (
              <div key={day} className={`absolute top-0 whitespace-nowrap ${last ? "text-right": d ? "text-center" : ""}`} style={{ left: `${place(d)}%`, transform: `translateX(${last ? "-100%" : d ? "-50%" : "0"})` }}>
                <div className={last ? "text-fg" : ""}>{last ? "today" : days.length <= 8 ? dayName(day) : `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`}</div>
                <div className={d === best ? "text-primary" : ""}>{tokens(totals[d])}</div>
              </div>
            ) : null;
          })}
        </div>
      ) : null}
      {at !== null && days[at] ? (
        <div
          role="status"
          className="af-card pointer-events-none absolute bottom-full z-20 whitespace-nowrap"
          style={{ position: "absolute", left: `${place(at)}%`, transform: `translateX(-${place(at)}%)` }}
        >
          <div className="text-fg-3">{dayName(days[at], true)}</div>
          <div>{tokens(totals[at])} tokens</div>
          {series.length > 1
            ? series
                .filter((s) => (s.days[at] ?? 0) > 0)
                .map((s) => (
                  <div key={s.account_id} className="flex justify-between gap-4 text-fg-3">
                    <span>{s.label}</span>
                    <span>{tokens(s.days[at])}</span>
                  </div>
                ))
            : null}
        </div>
      ) : null}
    </figure>
  );
}
