// Which source the work in hand is for (2026-12-11), so every cost the
// clipper books (spend in watch.ts: Whisper, the container, Claude) is booked
// to the source it was spent on, and Admin's Sources page can say what each
// source costs a day. The watch runs each source's step inside forSource;
// planning and cutting run inside it for their recording's source.

import { AsyncLocalStorage } from "node:async_hooks";

const current = new AsyncLocalStorage<string>();

export function forSource<T>(key: string, fn: () => Promise<T>): Promise<T> {
  return current.run(key, fn);
}

export function costSource(): string | null {
  return current.getStore() ?? null;
}
