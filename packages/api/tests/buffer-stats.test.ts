import { describe, expect, it, vi } from "vitest";
import {
  bufferPosts,
  netLessonLines,
  parseMetrics,
  statsLines,
  statsQuery,
  summarize,
  viewsWords,
} from "../src/clips/buffer-stats";

// Buffer's answer for one TikTok post, as read live on 16 December 2026.
const TIKTOK = [
  { type: "reactions", value: 73 },
  { type: "comments", value: 49 },
  { type: "engagementRate", value: 2.05 },
  { type: "views", value: 6282 },
  { type: "shares", value: 7 },
  { type: "reach", value: 0 },
  { type: "totalTimeWatched", value: 6076.15 },
  { type: "averageTimeWatched", value: 47.59 },
];

describe("Buffer stats", () => {
  it("reads Buffer's metrics into views, likes, comments, shares and watch time", () => {
    const s = parseMetrics(TIKTOK, "2026-12-16T15:17:07.584Z");
    expect(s).toEqual({
      views: 6282,
      likes: 73,
      comments: 49,
      shares: 7,
      avg_s: 47.6,
      at: "2026-12-16T15:17:07.584Z",
    });
    expect(parseMetrics([])).toBeNull();
    expect(parseMetrics(null)).toBeNull();
  });

  it("takes only the posts Buffer made, one per network", () => {
    const sent = JSON.stringify([
      { service: "tiktok", name: "thecanopticon", id: "6b21cfe7cb7ccd93779f94b9" },
      { service: "threads", name: "canopticon", id: "6b21cff647f497f32760ec53" },
      { service: "bluesky", name: "direct", id: "at://did:plc:x/app.bsky.feed.post/1" },
      { service: "youtube2", name: "direct", id: "2IcVNWqp7GM" },
      { service: "failed", id: "abc123abc" },
      { service: "instagram", name: "x", id: 'bad"id' },
    ]);
    expect(bufferPosts(sent)).toEqual([
      { net: "tiktok", id: "6b21cfe7cb7ccd93779f94b9" },
      { net: "threads", id: "6b21cff647f497f32760ec53" },
    ]);
    expect(bufferPosts(null)).toEqual([]);
    expect(bufferPosts("not json")).toEqual([]);
  });

  it("asks for several posts in one query by alias", () => {
    const q = statsQuery(["aaaaaa1", "bbbbbb2"]);
    expect(q).toContain('p0: post(input: { id: "aaaaaa1" })');
    expect(q).toContain('p1: post(input: { id: "bbbbbb2" })');
    expect(q).toContain("metrics { type value }");
  });

  it("says each network's views, most first, and a line per network for a clip's page", () => {
    const stats = {
      threads: { views: 438, likes: 36, comments: 2, shares: 1 },
      tiktok: { views: 6282, likes: 73, comments: 49, shares: 7, avg_s: 47.6 },
      instagram: { views: 0, likes: 0, comments: 0, shares: 0 },
    };
    expect(viewsWords(stats)).toEqual(["6,282 views on TikTok", "438 views on Threads"]);
    expect(statsLines(stats)[0]).toBe(
      "On TikTok: 6,282 views, 73 likes, 49 comments, 7 shares, 48 seconds watched on average.",
    );
  });

  it("gives the editor TikTok's most and least watched once there are six", () => {
    const row = (views: number, score: number, h: string) => ({
      headline: h,
      post_score: score,
      clip_start: 0,
      clip_end: 70,
      title: "Question Period",
      net_stats: JSON.stringify({ tiktok: { views, likes: 1, comments: 0, shares: 0, avg_s: 30 } }),
    });
    expect(netLessonLines([row(10, 7, "a")])).toEqual([]);
    const rows = [6282, 5596, 2337, 900, 375, 0, 12, 40, 3000, 2].map((v, i) =>
      row(v, 7, `clip ${i}`),
    );
    const lines = netLessonLines(rows);
    expect(lines[0]).toBe("On TikTok, most watched:");
    expect(lines[1]).toContain("6,282 views, 30 s watched on average");
    expect(lines).toContain("On TikTok, least watched:");
  });

  it("sums the week by network, with the typical post by score", () => {
    const r = (id: string, score: number, views: number) => ({
      id,
      headline: id,
      post_score: score,
      net_stats: JSON.stringify({ tiktok: { views, likes: 0, comments: 0, shares: 0 } }),
    });
    const [t] = summarize([r("a", 8, 1635), r("b", 8, 2000), r("c", 7, 430), r("d", 6, 339)]);
    expect(t?.net).toBe("tiktok");
    expect(t?.posts).toBe(4);
    expect(t?.views).toBe(4404);
    expect(t?.best?.id).toBe("b");
    expect(t?.byScore.find((b) => b.score === "8")?.median).toBe(1818);
  });
});

describe("Buffer's request limit (2026-12-21)", () => {
  it("stops reading at the first 429 instead of asking post by post", async () => {
    const { readPosts } = await import("../src/clips/buffer-stats");
    const { rateLimited } = await import("../src/clips/buffer");
    let calls = 0;
    const f = (async () => {
      calls++;
      return new Response('{"errors":[{"message":"Too many requests from this client."}]}', {
        status: 429,
      });
    }) as unknown as typeof fetch;
    const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const got = await readPosts("t", ids, f);
    expect(got.limited).toBe(true);
    expect(calls).toBe(1);
    expect(rateLimited("Buffer answered 429: …")).toBe(true);
    expect(rateLimited("Buffer answered 500: …")).toBe(false);
  });
});

describe("Buffer's channel list, kept for the whole site (2026-12-21)", () => {
  it("reads the kept list and asks Buffer at most every six hours, an hour after a refusal", async () => {
    const { keptList, listFresh } = await import("../src/clips/outlets");
    const now = Date.parse("2026-12-21T10:00:00Z");
    expect(keptList(null)).toBeNull();
    expect(keptList("tiktok,youtube")).toEqual({ at: 0, services: ["tiktok", "youtube"] });
    const k = keptList(JSON.stringify({ at: now - 20 * 60_000, services: ["tiktok"] }));
    expect(listFresh(k, now)).toBe(true);
    expect(listFresh({ at: now - 400 * 60_000, services: [] }, now)).toBe(false);
    expect(listFresh({ at: 0, tried: now - 50 * 60_000, services: ["tiktok"] }, now)).toBe(true);
    expect(listFresh({ at: 0, tried: now - 70 * 60_000, services: ["tiktok"] }, now)).toBe(false);
    expect(listFresh({ at: 0, tried: now - 6 * 60_000, services: [] }, now)).toBe(false);
    expect(listFresh({ at: 0, tried: now - 6 * 60_000, until: now + 1, services: [] }, now)).toBe(
      true,
    );
  });
  it("reads until when Buffer refuses from its own answer", async () => {
    const { refusedUntil } = await import("../src/clips/outlets");
    expect(refusedUntil("Buffer answered 429: x (retry-after: 1445402; r=0)", 0)).toBe(1445402000);
    expect(refusedUntil("Buffer answered 429: x. Try again in about 5 minutes.", 0)).toBe(300_000);
    expect(refusedUntil("Buffer answered 500: retry-after: 9", 0)).toBeUndefined();
  });

  it("keeps TikTok when Buffer refused before it ever gave a list (2026-12-22)", async () => {
    vi.resetModules();
    vi.doMock("../src/write/stored-key", () => ({
      getSecret: async (_: unknown, n: string) =>
        n === "buffer_token"
          ? { value: "k", hint: "k" }
          : n === "buffer_services_last"
            ? {
                value: JSON.stringify({
                  at: 0,
                  tried: Date.now(),
                  until: Date.now() + 86400_000,
                  services: [],
                }),
                hint: "none",
              }
            : { value: null, hint: null },
      putSecret: async () => {},
      dropSecret: async () => {},
    }));
    const { bufferState, outlets } = await import("../src/clips/outlets");
    const st = await bufferState({} as never);
    expect(st.known).toBe(false);
    expect(st.services).toEqual([]);
    const DB = {
      prepare: () => ({
        bind: () => ({ all: async () => ({ results: [] }), first: async () => null }),
        all: async () => ({ results: [] }),
        first: async () => null,
      }),
    };
    const t = (await outlets({ DB } as never)).find((o) => o.id === "tiktok");
    expect(t?.via).toBe("Buffer");
    expect(t?.resting).toBeTruthy();
    vi.doUnmock("../src/write/stored-key");
  });
});
