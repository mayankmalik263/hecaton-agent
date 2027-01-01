// An EventSource that can send the key of the Windows app. The browser's own EventSource cannot send headers, and a key in the
// address could land in a log. Reconnects stay with RunEventStream.
import { keyHeader } from "./api";
import type { EventSourceLike } from "./sse";

export class FetchSource implements EventSourceLike {
  onopen: ((ev: Event) => unknown) | null = null;
  onmessage: ((ev: MessageEvent) => unknown) | null = null;
  onerror: ((ev: Event) => unknown) | null = null;
  private readonly named = new Map<string, (ev: MessageEvent) => void>();
  private readonly stop = new AbortController();

  constructor(url: string) {
    void this.read(url).catch(() => undefined).then(() => {
      if (!this.stop.signal.aborted) this.onerror?.(new Event("error"));
    });
  }

  addEventListener(type: string, listener: (ev: MessageEvent) => void): void {
    this.named.set(type, listener);
  }

  close(): void {
    this.stop.abort();
  }

  private async read(url: string): Promise<void> {
    const response = await fetch(url, { headers: { Accept: "text/event-stream", ...keyHeader() }, signal: this.stop.signal });
    if (!response.ok || !response.body) return;
    this.onopen?.(new Event("open"));
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const frames = (rest + value).split(/\r?\n\r?\n/);
      rest = frames.pop() ?? "";
      for (const frame of frames) {
        const lines = frame.split(/\r?\n/);
        const data = lines.filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, ""));
        if (!data.length || this.stop.signal.aborted) continue;
        const name = lines.find((l) => l.startsWith("event:"))?.slice(6).trim();
        const event = new MessageEvent(name ?? "message", { data: data.join("\n") });
        if (name) this.named.get(name)?.(event);
        else this.onmessage?.(event);
      }
    }
  }
}
