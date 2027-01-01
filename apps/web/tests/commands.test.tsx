// The command line of the message box, and the connection of the Windows app.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeView } from "@/features/home/HomeView";
import { apiFetch } from "@/lib/api";
import { commandIn, nextAccount, suggest } from "@/lib/commands";
import { FetchSource } from "@/lib/fetchSource";
import { mockFetch, renderWithClient } from "./helpers";
import { navigation } from "./navigation";
import { chatgpt, makeAccounts, personal, work, workbenchRoutes } from "./workbench.fixtures";

const list = [personal, work, chatgpt];

beforeEach(() => {
  localStorage.clear();
  navigation.push.mockClear();
});
afterEach(() => {
  delete window.__AGENT_FLEET__;
});

describe("commands", () => {
  it("knows its own commands and leaves the rest to the agent", () => {
    expect(commandIn("/usage", "box")?.command.name).toBe("usage");
    expect(commandIn("/save quick", "box")?.arg).toBe("quick");
    expect(commandIn("/stop", "box")).toBeNull();
    expect(commandIn("/stop", "chat")?.command.name).toBe("stop");
    for (const text of ["/compact", "/usage of the disk", "/save the file", "read /usage", "/"]) expect(commandIn(text, "chat")).toBeNull();
  });

  it("suggests commands, then names", () => {
    expect(suggest("/acc", "box", { accounts: list, presets: [] }).map((s) => s.text)).toEqual(["/account", "/accounts"]);
    expect(suggest("/account c", "box", { accounts: list, presets: [] }).map((s) => s.label)).toEqual(["ChatGPT"]);
    expect(suggest("hello", "box", { accounts: list, presets: [] })).toEqual([]);
  });

  it("goes round the accounts that can work", () => {
    expect(nextAccount(list, personal.id)?.id).toBe(chatgpt.id);
    expect(nextAccount(list, chatgpt.id)?.id).toBe(personal.id);
  });

  it("changes the account, saves a preset and picks it with Tab", async () => {
    const user = userEvent.setup();
    const mock = mockFetch(workbenchRoutes(makeAccounts(list)));
    renderWithClient(<HomeView />);
    await screen.findByRole("button", { name: /Account: Personal/ });
    const box = screen.getByLabelText("Your message");
    await user.type(box, "/save mine{Enter}");
    expect(await screen.findByRole("button", { name: "mine", pressed: true })).toBeInTheDocument();
    await user.type(box, "/account chat");
    expect(screen.getByRole("option", { name: /ChatGPT/ })).toBeInTheDocument();
    await user.keyboard("{Enter}");
    await screen.findByRole("button", { name: /Account: ChatGPT/ });
    expect(box).toHaveValue("");
    await user.keyboard("{Tab}");
    await screen.findByRole("button", { name: /Account: Personal/ });
    await user.type(box, "/us{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.clear(box);
    await user.type(box, "/usage{Enter}");
    expect(navigation.push).toHaveBeenCalledWith("/usage");
    expect(mock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });
});

describe("the Windows app", () => {
  it("sends its key and waits for the engine", async () => {
    window.__AGENT_FLEET__ = { api: "http://127.0.0.1:5000", key: "k" };
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("refused")).mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    await apiFetch("/health");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1][0]).toBe("http://127.0.0.1:5000/health");
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer k");
    fetch.mockClear();
    fetch.mockRejectedValueOnce(new TypeError("refused"));
    await expect(apiFetch("/x", { method: "POST" })).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("reads the event stream, also when a message comes in two parts", async () => {
    const parts = ["retry: 2000\n\nid: 1\nda", 'ta: {"a":1}\n\n: keep-alive\n\nevent: end\ndata: {}\n\n'];
    const body = new ReadableStream({
      start(c) {
        parts.forEach((p) => c.enqueue(new TextEncoder().encode(p)));
        c.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body)));
    const got: string[] = [];
    const source = new FetchSource("http://127.0.0.1:5000/s");
    source.onmessage = (e) => got.push(e.data as string);
    source.addEventListener("end", () => got.push("end"));
    source.onerror = () => got.push("closed");
    await waitFor(() => expect(got).toEqual(['{"a":1}', "end", "closed"]));
  });
});
