// Typed fetch client for the Hecaton Agent REST API.
import { apiBaseUrl, desktop } from "./config";
import type {
  AgentDetails,
  AppConfig,
  FolderCheck,
  PlanRead,
  AgentRead,
  ApprovalRead,
  ErrorBody,
  EventRead,
  MessageRead,
  Overview,
  Page,
  ProviderStatus,
  RunContinue,
  RunCreate,
  RunFile,
  RunListItem,
  RunListParams,
  RunLocation,
  RunRead,
  RunRetry,
  RunnerStatusResponse,
  RunSnapshot,
  SystemStatus,
  TaskRead,
} from "./types";

/** An error from the API, or a network failure (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** True when the API did not answer at all. */
  get isNetworkError(): boolean {
    return this.status === 0;
  }

  /** Field level messages from a 422 validation error. */
  get fieldErrors(): string[] {
    const errors = this.details.errors;
    if (!Array.isArray(errors)) return [];
    return errors
      .map((e) => {
        if (!e || typeof e !== "object") return "";
        const item = e as { loc?: unknown; msg?: unknown };
        const loc = Array.isArray(item.loc) ? item.loc.filter((p) => p !== "body").join(".") : "";
        const msg = typeof item.msg === "string" ? item.msg : "";
        return loc ? `${loc}: ${msg}` : msg;
      })
      .filter(Boolean);
  }
}

type Query = Record<string, string | number | boolean | string[] | undefined | null>;

/** Build a full API URL with query parameters. Arrays become repeated keys. */
export function buildUrl(path: string, query?: Query): string {
  const url = new URL(apiBaseUrl() + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, v));
      else url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isErrorBody(value: unknown): value is { error: ErrorBody } {
  if (!value || typeof value !== "object") return false;
  const err = (value as { error?: unknown }).error;
  return !!err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string";
}

export function keyHeader(): Record<string, string> {
  const app = desktop();
  return app ? { Authorization: `Bearer ${app.key}` } : {};
}

const ENGINE_START_MS = 20_000;

/** In the Windows app the window is there before its engine. Reads wait until the engine answers. */
async function reach(url: string, init: RequestInit): Promise<Response> {
  const until = desktop() && (init.method ?? "GET") === "GET" ? Date.now() + ENGINE_START_MS : 0;
  for (;;) {
    try {
      return await fetch(url, init);
    } catch (error) {
      if (Date.now() > until || init.signal?.aborted) throw error;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { query?: Query } = {},
): Promise<T> {
  const { query, headers, ...rest } = init;
  let response: Response;
  try {
    response = await reach(buildUrl(path, query), {
      ...rest,
      headers: { Accept: "application/json", ...(rest.body ? { "Content-Type": "application/json" } : {}), ...keyHeader(), ...headers },
    });
  } catch {
    throw new ApiError(0, "network_error", `Cannot reach the Hecaton Agent API at ${apiBaseUrl()}.`);
  }
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    if (isErrorBody(data)) {
      const { code, message, details } = data.error;
      throw new ApiError(response.status, code, message, details ?? {});
    }
    throw new ApiError(response.status, "http_error", `Request failed with status ${response.status}.`);
  }
  return data as T;
}

const v1 = "/api/v1";

export const api = {
  health: () => apiFetch<{ status: string }>("/health"),
  systemStatus: (refresh = false) =>
    apiFetch<SystemStatus>(`${v1}/system/status`, { query: { refresh: refresh || undefined } }),
  providers: (refresh = false) =>
    apiFetch<ProviderStatus[]>(`${v1}/system/providers`, { query: { refresh: refresh || undefined } }),
  overview: () => apiFetch<Overview>(`${v1}/overview`),
  runnerStatus: () => apiFetch<RunnerStatusResponse>(`${v1}/runner/status`),

  listRuns: (params: RunListParams = {}) =>
    apiFetch<Page<RunListItem>>(`${v1}/runs`, { query: { ...params } }),
  getRun: (id: string) => apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}`),
  createRun: (body: RunCreate) =>
    apiFetch<RunRead>(`${v1}/runs`, { method: "POST", body: JSON.stringify(body) }),
  retryRun: (id: string, body: RunRetry = {}) =>
    apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}/retry`, { method: "POST", body: JSON.stringify(body) }),
  continueRun: (id: string, body: RunContinue) =>
    apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}/continue`, { method: "POST", body: JSON.stringify(body) }),
  runThread: (id: string) => apiFetch<RunRead[]>(`${v1}/runs/${encodeURIComponent(id)}/thread`),
  cancelRun: (id: string) =>
    apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  snapshot: (id: string) => apiFetch<RunSnapshot>(`${v1}/runs/${encodeURIComponent(id)}/snapshot`),
  events: (id: string, query: { after?: number; limit?: number; offset?: number; event_type?: string[]; agent_id?: string } = {}) =>
    apiFetch<Page<EventRead>>(`${v1}/runs/${encodeURIComponent(id)}/events`, { query }),
  runAgents: (id: string) => apiFetch<AgentRead[]>(`${v1}/runs/${encodeURIComponent(id)}/agents`),
  runTasks: (id: string) => apiFetch<TaskRead[]>(`${v1}/runs/${encodeURIComponent(id)}/tasks`),
  runMessages: (id: string, query: { limit?: number; offset?: number; agent_id?: string } = {}) =>
    apiFetch<Page<MessageRead>>(`${v1}/runs/${encodeURIComponent(id)}/messages`, { query }),
  runFiles: (id: string) => apiFetch<RunFile[]>(`${v1}/runs/${encodeURIComponent(id)}/files`),
  runLocation: (id: string) => apiFetch<RunLocation>(`${v1}/runs/${encodeURIComponent(id)}/location`),
  openRunFolder: (id: string, target: "folder" | "briefs" = "folder") =>
    apiFetch<null>(`${v1}/runs/${encodeURIComponent(id)}/open-folder`, { method: "POST", body: JSON.stringify({ target }) }),
  runApprovals: (id: string) => apiFetch<ApprovalRead[]>(`${v1}/runs/${encodeURIComponent(id)}/approvals`),

  // Local coding mode.
  config: () => apiFetch<AppConfig>(`${v1}/config`),
  checkFolder: (path: string) =>
    apiFetch<FolderCheck>(`${v1}/workspace/check`, { method: "POST", body: JSON.stringify({ path }) }),
  gitInit: (path: string) =>
    apiFetch<FolderCheck>(`${v1}/workspace/git-init`, { method: "POST", body: JSON.stringify({ path }) }),
  recentFolders: () => apiFetch<string[]>(`${v1}/workspace/recent`),
  plan: (id: string) => apiFetch<PlanRead>(`${v1}/runs/${encodeURIComponent(id)}/plan`),
  approvePlan: (id: string, secondOpinionModel = "", routing: Record<string, { account_id: string; model: string }> = {}) =>
    apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}/plan/approve`, {
      method: "POST",
      body: JSON.stringify({ second_opinion_model: secondOpinionModel, ...(Object.keys(routing).length ? { routing } : {}) }),
    }),
  revisePlan: (id: string, message: string) =>
    apiFetch<RunRead>(`${v1}/runs/${encodeURIComponent(id)}/plan/revise`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  copyBriefs: (id: string) =>
    apiFetch<{ path: string }>(`${v1}/runs/${encodeURIComponent(id)}/plan/copy-briefs`, { method: "POST" }),
  saveAgent: (id: string, name: string) =>
    apiFetch<{ path: string }>(
      `${v1}/runs/${encodeURIComponent(id)}/agents/${encodeURIComponent(name)}/save`,
      { method: "POST" },
    ),
  pendingApprovals: () => apiFetch<ApprovalRead[]>(`${v1}/approvals/pending`),
  decideApproval: (id: string, approve: boolean, note?: string) =>
    apiFetch<ApprovalRead>(`${v1}/approvals/${encodeURIComponent(id)}/${approve ? "approve" : "deny"}`, {
      method: "POST",
      body: JSON.stringify({ note: note || null }),
    }),

  /** The account question of a run: this account goes on. */
  switchAccount: (id: string, account: { account_id: string; model: string }) =>
    apiFetch<ApprovalRead>(`${v1}/approvals/${encodeURIComponent(id)}/switch`, { method: "POST", body: JSON.stringify(account) }),

  agentDetails: (id: string) => apiFetch<AgentDetails>(`${v1}/agents/${encodeURIComponent(id)}`),
  getTask: (id: string) => apiFetch<TaskRead>(`${v1}/tasks/${encodeURIComponent(id)}`),
};

/** Download URL of one file of a run. */
export function runFileUrl(runId: string, path: string): string {
  return buildUrl(`${v1}/runs/${encodeURIComponent(runId)}/files/content`, { path });
}

/** Save one file of a run through the browser's own download. The Windows app must send its key, so a plain link is not enough. */
export async function saveRunFile(runId: string, path: string): Promise<void> {
  const response = await reach(runFileUrl(runId, path), { headers: keyHeader() });
  if (!response.ok) throw new ApiError(response.status, "http_error", "The file could not be read.");
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement("a"), { href: url, download: path.split("/").at(-1) ?? "file" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** URL of the SSE stream for one run, starting after the given sequence number. */
export function eventStreamUrl(runId: string, after: number): string {
  return buildUrl(`${v1}/runs/${encodeURIComponent(runId)}/events/stream`, { after: after > 0 ? after : undefined });
}

/** A short message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Unknown error";
}
