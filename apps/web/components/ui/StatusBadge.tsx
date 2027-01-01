import { TONE_COLOR, type Tone } from "@/lib/colors";
import { humanize } from "@/lib/format";

interface StatusBadgeProps {
  tone: Tone;
  status: string;
  pulse?: boolean;
  className?: string;
}

/** A status as coloured words on a quiet ground. Work that goes on also has the turning sign. */
export function StatusBadge({ tone, status, pulse, className = "" }: StatusBadgeProps) {
  return (
    <span className={`af-chip ${className}`} style={{ color: TONE_COLOR[tone] }}>
      {pulse ? <span aria-hidden className="af-glyph af-spin" /> : null}
      {humanize(status)}
    </span>
  );
}
