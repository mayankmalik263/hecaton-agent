import { engineColor } from "@/lib/workbench";

// One sign for each tool, the same as on OpenFactory's screen. Each tool has its own shape, so colour is never the only sign.
const SIGNS: Record<string, string> = { claude: "✻", codex: "⬡", antigravity: "✦", deepseek: "◇" };

/** The sign and colour of a tool: Claude, ChatGPT, Antigravity or DeepSeek. */
export function BrandMark({ engine, title }: { engine: string; title?: string }) {
  return (
    <span className="af-glyph" style={{ color: engineColor(engine) }} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {SIGNS[engine] ?? "•"}
    </span>
  );
}
