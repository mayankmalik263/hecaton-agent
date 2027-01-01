// The logo of Hecaton Agent: a hand with a terminal prompt. Source files and rules: docs/brand/.
// These are the cuts for small sizes. They use the current text colour.

const PIXEL_CUT =
  "M7 1h2v1h-2zM7 2h2v1h-2zM10 2h2v1h-2zM4 3h2v1h-2zM7 3h2v1h-2zM10 3h2v1h-2zM4 4h2v1h-2zM7 4h2v1h-2zM10 4h2v1h-2zM13 4h2v1h-2zM4 5h2v1h-2zM7 5h2v1h-2zM10 5h2v1h-2zM13 5h2v1h-2zM4 6h2v1h-2zM7 6h2v1h-2zM10 6h2v1h-2zM13 6h2v1h-2zM1 7h2v1h-2zM4 7h2v1h-2zM7 7h2v1h-2zM10 7h2v1h-2zM13 7h2v1h-2zM1 8h14v1h-14zM2 9h3v1h-3zM6 9h9v1h-9zM3 10h3v1h-3zM7 10h8v1h-8zM4 11h1v1h-1zM6 11h3v1h-3zM12 11h3v1h-3zM4 12h11v1h-11zM5 13h9v1h-9zM6 14h7v1h-7z";
const SMALL_CUT =
  "M60 72A20 20 0 0 1 100 72V136A4 4 0 0 0 108 136V40A20 20 0 0 1 148 40V136A4 4 0 0 0 156 136V52A20 20 0 0 1 196 52V136A4 4 0 0 0 204 136V88A20 20 0 0 1 244 88V136V192A48 48 0 0 1 196 240H128A56 56 0 0 1 88.4 223.6L18 153.1A20 20 0 0 1 46.3 124.8L60 138.5ZM96 152H130L162 184L130 216H96L128 184Z";

/** The hand. Up to 18 px it is the cut that is drawn by pixel. */
export function HecatonMark({ size = 20, className }: { size?: number; className?: string }) {
  const pixel = size <= 18;
  return (
    <svg viewBox={pixel ? "0 0 16 16" : "0 0 256 256"} width={size} height={size} aria-hidden className={className}>
      <path fill="currentColor" fillRule="evenodd" d={pixel ? PIXEL_CUT : SMALL_CUT} />
    </svg>
  );
}

/** The ">" in the palm of the hand: the icon of an agent node. */
export function PromptMark({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden>
      <path fill="currentColor" d="M3 2H8L14 8L8 14H3L9 8Z" />
    </svg>
  );
}
