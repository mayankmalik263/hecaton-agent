"use client";
import { useSyncExternalStore } from "react";

interface AppWindow {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  startDragging(): Promise<void>;
}
declare global {
  interface Window {
    __TAURI__?: { window: { getCurrentWindow(): AppWindow } };
  }
}

/** The window of the Windows app, or null in a browser. */
export const appWindow = (): AppWindow | null => window.__TAURI__?.window.getCurrentWindow() ?? null;
const never = () => () => undefined;
export const useInApp = () => useSyncExternalStore(never, () => !!window.__TAURI__, () => false);

const BUTTONS = [
  { sign: "─", label: "Minimize", act: (w: AppWindow) => w.minimize() },
  { sign: "□", label: "Maximize", act: (w: AppWindow) => w.toggleMaximize() },
  { sign: "×", label: "Close the window. Agents continue", act: (w: AppWindow) => w.close() },
];

/** Minimize, maximize and close as signs of the terminal. Only in the Windows app: a browser has its own. */
export function WindowButtons() {
  if (!useInApp()) return null;
  return (
    <span className="flex gap-2">
      {BUTTONS.map((b) => (
        <button
          key={b.label}
          type="button"
          tabIndex={-1}
          aria-label={b.label}
          title={b.label}
          className="px-2 text-fg-3 hover:bg-panel-2 hover:text-fg"
          onClick={() => {
            const w = appWindow();
            if (w) void b.act(w);
          }}
        >
          {b.sign}
        </button>
      ))}
    </span>
  );
}
