import { describe, expect, it } from "vitest";
import {
  YT_CALLBACK,
  authorizeUrl,
  tagsOf,
  tokenRequest,
  youtubeError,
  youtubeForm,
  ytText,
} from "../src/clips/youtube";
import { youtubeRow } from "../src/site/pages/settings";

describe("direct YouTube uploads", () => {
  it("asks Google for an offline token that can upload, and comes back to the site", () => {
    const u = new URL(authorizeUrl({ clientId: "abc.apps.googleusercontent.com", state: "s1" }));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("redirect_uri")).toBe(YT_CALLBACK);
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("select_account consent");
    expect(u.searchParams.get("scope")).toContain("youtube.upload");
    expect(u.searchParams.get("state")).toBe("s1");
  });

  it("trades a code for tokens with the client's secret in the form", async () => {
    let sent = "";
    const f = (async (_u: string, init: RequestInit) => {
      sent = String(init.body);
      return new Response(
        JSON.stringify({ access_token: "a1", refresh_token: "r1", expires_in: 3599 }),
      );
    }) as unknown as typeof fetch;
    const t = await tokenRequest(
      { clientId: "id", clientSecret: "sec" },
      { grant_type: "authorization_code", code: "c" },
      f,
    );
    expect(t.ok && t.access).toBe("a1");
    expect(t.ok && t.refresh).toBe("r1");
    expect(sent).toContain("client_secret=sec");
    expect(sent).toContain("grant_type=authorization_code");
  });

  it("goes up as a Short only from a vertical of three minutes or less", () => {
    expect(youtubeForm({ vertical_key: "v", clip_start: 0, clip_end: 90 })).toEqual({
      key: "vertical",
      short: true,
    });
    expect(youtubeForm({ vertical_key: "v", clip_start: 0, clip_end: 240 }).short).toBe(false);
    expect(youtubeForm({ vertical_key: null, clip_start: 0, clip_end: 60 }).key).toBe("wide");
  });

  it("drops the characters YouTube refuses and keeps within its lengths", () => {
    expect(ytText("Poilievre <> Carney", 100)).toBe("Poilievre  Carney");
    const long = ytText("x".repeat(150), 100);
    expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(100);
    expect(long.endsWith("…")).toBe(true);
  });

  it("says plainly which of YouTube's two limits was hit", () => {
    const body = (reason: string) =>
      JSON.stringify({ error: { message: "m", errors: [{ reason }] } });
    expect(youtubeError(400, body("uploadLimitExceeded"))).toContain("channel");
    expect(youtubeError(403, body("quotaExceeded"))).toContain("quota");
    expect(youtubeError(401, body("authError"))).toBe("YouTube answered 401: m");
  });

  it("tags a clip with its story and speaker", () => {
    expect(tagsOf({ story: "Stellantis", speaker: "Hon. Mélanie Joly" })).toEqual([
      "Stellantis",
      "Mélanie Joly",
      "Canadian politics",
    ]);
  });

  it("Settings shows how to connect, and the channel once connected", () => {
    const off = youtubeRow(null);
    expect(off).toContain('action="/op/admin/clips/youtube/start"');
    expect(off).toContain(YT_CALLBACK);
    expect(off).toContain("Feature eligibility");
    const on = youtubeRow("Canopticon");
    expect(on).toContain("<strong>Canopticon</strong>");
    expect(on).toContain('value="youtube_oauth"');
  });
});

describe("the second channel's own lane (2026-12-12)", () => {
  it("takes the next waiting cut, two at most on one story a day", async () => {
    const { pickSecond, YT2_MIN_SCORE, YT2_AUTO_PER_DAY } = await import("../src/clips/youtube");
    expect(YT2_MIN_SCORE).toBe(6);
    expect(YT2_AUTO_PER_DAY).toBeGreaterThan(3);
    const c = (id: string, story: string | null) => ({
      id,
      day: "2026-12-12",
      story,
      headline: id,
      s: 7,
    });
    const full = new Map([["stellantis", 2]]);
    expect(pickSecond([c("a", "Stellantis"), c("b", "Bail reform")], full)?.id).toBe("b");
    expect(pickSecond([c("a", "Stellantis")], full)).toBeNull();
    expect(pickSecond([c("a", null)], full)?.id).toBe("a");
  });
});

describe("YouTube numbers read back (2026-12-12)", () => {
  it("adds a clip's uploads on both channels together", async () => {
    const { statsById, sumStats } = await import("../src/clips/youtube");
    const s = statsById([
      { id: "v1", statistics: { viewCount: "1275", likeCount: "40", commentCount: "3" } },
      { id: "v2", statistics: { viewCount: "25" } },
    ]);
    expect(sumStats(["v1", "v2"], s)).toEqual({ views: 1300, likes: 40, comments: 3 });
    expect(sumStats(["gone"], s)).toBeNull();
  });

  it("tells the editor the most and least watched", async () => {
    const { lessonLines } = await import("../src/clips/youtube");
    const { editorPrompt } = await import("../src/clips/editor");
    const row = (v: number, h: string) => ({
      headline: h,
      post_score: 7,
      yt_views: v,
      yt_likes: 2,
      clip_start: 0,
      clip_end: 91,
      title: "Question Period",
    });
    expect(lessonLines([row(5, "a")])).toEqual([]);
    const rows = Array.from({ length: 16 }, (_, i) => row(i * 100, `clip ${i}`));
    const lines = lessonLines(rows);
    expect(lines[0]).toBe("Most watched:");
    expect(lines[1]).toContain("1,500 views");
    expect(lines).toContain("Least watched:");
    expect(lines.at(-1)).toContain("0 views");
    const p = editorPrompt("QP", "12 December 2026", [], [], [], [], [], lines);
    expect(p).toContain("How recent clips did as Shorts on YouTube and on TikTok");
    expect(p).toContain("1:31");
    expect(editorPrompt("QP", "12 December 2026", [], [], [])).not.toContain("YouTube Shorts");
  });
});

describe("Short or video (2026-12-20)", () => {
  it("a clip of three minutes or less is a Short, whatever files it has", async () => {
    const { wantsShort } = await import("../src/clips/youtube");
    expect(wantsShort({ clip_start: 491.9, clip_end: 590.7, kind: "clip" })).toBe(true);
    expect(wantsShort({ clip_start: 37.4, clip_end: 240.5, kind: "exchange" })).toBe(false);
    expect(wantsShort({ clip_start: 0, clip_end: 90, kind: "week" })).toBe(false);
    expect(wantsShort({ clip_start: 0, clip_end: 300, kind: "clip" }, "short")).toBe(true);
    expect(wantsShort({ clip_start: 0, clip_end: 60, kind: "clip" }, "video")).toBe(false);
  });
  it("the upload makes a missing vertical before a Short instead of sending the wide file", async () => {
    const src = (await import("node:fs")).readFileSync("src/clips/youtube.ts", "utf8");
    expect(src).toContain("wantsShort(r, opts.form) && !r.vertical_key");
    expect(src).toContain("cutVertical(env, id, opts.f)");
  });
});
