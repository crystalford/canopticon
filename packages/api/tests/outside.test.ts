import { describe, expect, it } from "vitest";
import { askOutside, outletOf } from "../src/clips/outside";
import { sourceName } from "../src/clips/watch";
import { ASKED_BY_LINK, isYouTube, ytFrom, ytNote } from "../src/clips/ytsrc";

function db(row: unknown = null) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  const env = {
    DB: {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({
          first: async () => row,
          run: async () => {
            calls.push({ sql, args });
            return { meta: {} };
          },
        }),
      }),
    },
  } as never;
  return { env, calls };
}
const says = (v: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(v), { status })) as unknown as typeof fetch;

describe("a YouTube video from a channel that is not watched (2026-12-27)", () => {
  it("is filed under its channel's name and asked of the home downloader", async () => {
    const { env, calls } = db();
    const r = await askOutside(
      env,
      "yt:pDVQuZnHpz4",
      { day: "2026-11-10" },
      says({ title: "Roshel CEO speaks", author_name: "CP24" }),
    );
    expect(r).toMatchObject({ ok: true, source: "web:CP24" });
    expect(calls[0]?.args).toEqual([
      "yt:pDVQuZnHpz4",
      "web:CP24",
      "Roshel CEO speaks",
      "2026-11-10",
      "https://www.youtube.com/watch?v=pDVQuZnHpz4",
      ASKED_BY_LINK,
    ]);
    expect(calls[1]?.sql).toContain("INTO fetch_jobs");
  });

  it("keeps a watched channel's own source", async () => {
    const { env } = db();
    const r = await askOutside(
      env,
      "yt:gTrDKC7uuCM",
      {},
      says({ title: "We deserve answers", author_name: "CBC News" }),
    );
    expect(r.source).toBe("cbc");
  });

  it("asks for nothing when YouTube does not know the video", async () => {
    const { env, calls } = db();
    const r = await askOutside(env, "yt:aaaaaaaaaaa", {}, says({}, 404));
    expect(r.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("does not fetch a video that has been read", async () => {
    const { env, calls } = db({ title: "Old one", cues_key: "k" });
    expect((await askOutside(env, "yt:aaaaaaaaaaa")).line).toContain("already read");
    expect(calls).toHaveLength(0);
  });

  it("names the outlet wherever a source is named", () => {
    expect(outletOf("  BNN:  Bloomberg ")).toBe("BNN Bloomberg");
    expect(sourceName("web:CP24")).toBe("CP24");
    expect(ytFrom("web:CP24")).toBe("CP24");
    expect(ytNote("web:CP24")).toContain("A short excerpt from CP24");
    expect(isYouTube("web:CP24")).toBe(true);
    expect(isYouTube("cpac")).toBe(false);
  });
});
