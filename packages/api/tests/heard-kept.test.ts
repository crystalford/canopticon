import { describe, expect, it, vi } from "vitest";
import { heardKey, transcribeWhole } from "../src/clips/watch";

describe("a long recording is heard over more than one check", () => {
  it("reads back a part already heard instead of asking for it again", async () => {
    const media = "https://example.com/a.m3u8";
    const kept = new Map([[await heardKey(media, 0, 100), [{ word: "hello", start: 1, end: 2 }]]]);
    const env = {
      FILES: { get: async (k: string) => (kept.has(k) ? { json: async () => kept.get(k) } : null) },
    };
    const f = vi.fn();
    const ws = await transcribeWhole(env as never, media, 100, f as never);
    expect(ws).toEqual([{ word: "hello", start: 1, end: 2 }]);
    expect(f).not.toHaveBeenCalled();
  });
});
