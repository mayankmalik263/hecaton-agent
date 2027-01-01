// Short calls from the command line to the parts of the frame: open the finder, the list of keys or the account list.
export type Signal = "find" | "keys" | "account";
const NAME = "agent-fleet";

export const say = (signal: Signal) => void window.dispatchEvent(new CustomEvent<Signal>(NAME, { detail: signal }));

export function onSay(act: (signal: Signal) => void): () => void {
  const hear = (e: Event) => act((e as CustomEvent<Signal>).detail);
  window.addEventListener(NAME, hear);
  return () => window.removeEventListener(NAME, hear);
}
