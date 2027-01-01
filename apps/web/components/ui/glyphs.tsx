/* eslint-disable @typescript-eslint/no-unused-vars -- a sign takes the props of an icon and ignores its sizes */
// Signs in place of icons: each one is a single character on the grid of the screen, like in a terminal.
import type { ComponentType, HTMLAttributes } from "react";

interface GlyphProps extends HTMLAttributes<HTMLSpanElement> {
  /** Kept for callers. A sign always has the size of the text. */
  size?: number;
  strokeWidth?: number;
  fill?: string;
}
export type GlyphIcon = ComponentType<GlyphProps>;

function glyph(sign: string): GlyphIcon {
  return function Glyph({ size: _size, strokeWidth: _width, fill: _fill, className = "", ...rest }: GlyphProps) {
    const turns = className.includes("animate-spin");
    return (
      <span {...rest} className={`af-glyph ${className.replace("animate-spin", "")}`}>
        {turns ? <span className="af-spin" /> : sign}
      </span>
    );
  };
}

export function Loader2({ size: _size, strokeWidth: _width, fill: _fill, className = "", ...rest }: GlyphProps) {
  return (
    <span {...rest} className={`af-glyph ${className.replace("animate-spin", "")}`}>
      <span className="af-spin" />
    </span>
  );
}
export const Activity = glyph("~");
export const AlertTriangle = glyph("!");
export const Archive = glyph("▪");
export const ArchiveRestore = glyph("↺");
export const ArrowRight = glyph("→");
export const ArrowUp = glyph("↑");
export const ArrowUpRight = glyph("→");
export const Bell = glyph("!");
export const Bot = glyph("■");
export const Check = glyph("✓");
export const CheckCircle2 = glyph("✓");
export const ChevronDown = glyph("▾");
export const ChevronFirst = glyph("«");
export const ChevronLast = glyph("»");
export const ChevronLeft = glyph("←");
export const ChevronRight = glyph("▸");
export const CircleDot = glyph("●");
export const CircleHelp = glyph("?");
export const ClipboardCopy = glyph("=");
export const Clock = glyph("·");
export const Code2 = glyph("›");
export const Copy = glyph("=");
export const CornerDownLeft = glyph("↵");
export const Download = glyph("↓");
export const File = glyph("≡");
export const FileCode2 = glyph("≡");
export const FileText = glyph("≡");
export const Filter = glyph("/");
export const Flag = glyph("▸");
export const FolderClosed = glyph("■");
export const FolderDown = glyph("↓");
export const FolderOpen = glyph("□");
export const Gauge = glyph("━");
export const GitBranch = glyph("├");
export const Globe = glyph("@");
export const HelpCircle = glyph("?");
export const History = glyph("≡");
export const Info = glyph("i");
export const ListTodo = glyph("≡");
export const Loader = glyph("·");
export const LogIn = glyph("→");
export const MapPin = glyph("•");
export const Maximize2 = glyph("□");
export const MessageSquare = glyph("❯");
export const MessageSquarePlus = glyph("+");
export const MessagesSquare = glyph("❯");
export const Network = glyph("┬");
export const Pause = glyph("‖");
export const Pencil = glyph("/");
export const Play = glyph("▸");
export const Plug = glyph("○");
export const Plus = glyph("+");
export const Power = glyph("○");
export const RefreshCw = glyph("↻");
export const RotateCcw = glyph("↺");
export const Save = glyph("↓");
export const Search = glyph("❯");
export const Send = glyph("↵");
export const Server = glyph("▪");
export const ShieldAlert = glyph("!");
export const Sparkles = glyph("*");
export const Square = glyph("■");
export const Terminal = glyph("›");
export const Trash2 = glyph("✗");
export const Undo2 = glyph("↺");
export const User = glyph("■");
export const UserCheck = glyph("✓");
export const UserX = glyph("✗");
export const Users = glyph("■");
export const Wrench = glyph("›");
export const X = glyph("✗");
export const XCircle = glyph("✗");
export const ZoomIn = glyph("+");
export const ZoomOut = glyph("-");
