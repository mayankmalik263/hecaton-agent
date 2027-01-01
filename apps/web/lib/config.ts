// Runtime configuration for the dashboard.

export const DEFAULT_API_URL = "http://127.0.0.1:8420";

/** Set by the Windows app before the page loads: where its engine answers, and the key for it. */
export interface Desktop {
  api: string;
  key: string;
}
declare global {
  interface Window {
    __AGENT_FLEET__?: Desktop;
  }
}
export const desktop = (): Desktop | undefined => (typeof window === "undefined" ? undefined : window.__AGENT_FLEET__);

/** Base URL of the Hecaton Agent API, without a trailing slash. */
export function apiBaseUrl(): string {
  const app = desktop();
  if (app) return app.api;
  const value = process.env.NEXT_PUBLIC_AGENT_FLEET_API_URL;
  const url = value && value.trim() ? value.trim() : DEFAULT_API_URL;
  return url.replace(/\/+$/, "");
}

/** Command hints that the UI shows to the user. */
export const COMMANDS = {
  api: "pnpm dev:api",
  runner: "pnpm dev:runner",
  web: "pnpm dev:web",
  mcpList: "claude mcp list",
} as const;
