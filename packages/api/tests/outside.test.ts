import { describe, expect, it } from "vitest";
import { linkSource } from "../src/clips/find";
import { askOutside, captionTitle, hearPart, outletOf, tiktokDay } from "../src/clips/outside";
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

describe("a TikTok video, by its link (2026-12-27)", () => {
  const link =
    "https://www.tiktok.com/@someone.here/video/7720701650196876552?is_from_webapp=1&web_id=1";
  it("is known by its number, whatever follows it in the link", () => {
    expect(linkSource(link)).toBe("tt:7720701650196876552");
    expect(linkSource("https://www.tiktok.com/@someone.here")).toBeNull();
  });
  it("carries the day it was posted in its number, and its caption as a title", () => {
    expect(tiktokDay("7720701650196876552")).toBe("2026-12-18");
    expect(captionTitle("What they said about #cdnpoli today #news #fyp")).toBe(
      "What they said about #cdnpoli today",
    );
  });
  it("is taken from the link alone when TikTok does not answer", async () => {
    const { env } = db();
    const no = says({ code: 400 });
    const ask = (o: object) => askOutside(env, "tt:7720701650196876552", { link, ...o }, no);
    expect((await ask({})).source).toBe("web:@someone.here");
    expect(await ask({ name: "Someone Here" })).toMatchObject({
      source: "web:Someone Here",
      line: "A TikTok by Someone Here: asked for",
    });
  });
  it("is filed under the account's name with an address that opens", async () => {
    const { env, calls } = db();
    const r = await askOutside(
      env,
      "tt:7720701650196876552",
      { link },
      says({ title: "#news", author_name: "Someone Here" }),
    );
    expect(r).toMatchObject({ ok: true, source: "web:Someone Here" });
    expect(calls[0]?.args).toEqual([
      "tt:7720701650196876552",
      "web:Someone Here",
      "A TikTok by Someone Here",
      "2026-12-18",
      "https://www.tiktok.com/@someone.here/video/7720701650196876552",
      ASKED_BY_LINK,
    ]);
  });
});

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

  it("hears a long video a part at a time and goes on from there", async () => {
    let kept: string | null = null;
    const env = {
      FILES: {
        get: async () => (kept ? { text: async () => kept } : null),
        put: async (_: string, v: string) => {
          kept = v;
        },
      },
    } as never;
    const heard: number[] = [];
    const hear = async (from: number) => {
      heard.push(from);
      return [{ word: "w", start: from, end: from + 1 }];
    };
    const a = await hearPart(env, "yt:x", 700, hear, 340);
    expect(a).toMatchObject({ done: false, to: 340 });
    await hearPart(env, "yt:x", 700, hear, 340);
    const c = await hearPart(env, "yt:x", 700, hear, 340);
    expect(c.done).toBe(true);
    expect(heard).toEqual([0, 170, 340, 510, 680]);
    expect(c.words).toHaveLength(5);
  });
});
