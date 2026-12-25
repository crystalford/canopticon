import { describe, expect, it } from "vitest";
import { editorPrompt } from "../src/clips/editor";
import { YT_SCOPES, authorizeUrl } from "../src/clips/youtube";
import {
  ANALYTICS_SCOPE,
  RADAR_DEFAULTS,
  aboutStory,
  addChannels,
  breakoutLines,
  cleanChannel,
  commentLines,
  curveOf,
  formOf,
  googleMessage,
  isBreakout,
  isQuestion,
  isVideoId,
  isoSeconds,
  keptAt,
  retentionLines,
  usableComment,
  withBaselines,
} from "../src/clips/yt-insights";
import { TAB_GROUPS } from "../src/site/pages/clips-tabs";
import { curveSvg, renderYouTubePage } from "../src/site/pages/clips-youtube";
import { youtubeRow } from "../src/site/pages/settings";

const now = new Date("2026-12-15T20:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

describe("YouTube insights: retention", () => {
  it("says Google's own reason when Analytics refuses (2026-12-18)", () => {
    expect(
      googleMessage(
        JSON.stringify({ error: { code: 400, message: "The query is not supported." } }),
      ),
    ).toBe("The query is not supported.");
    expect(googleMessage("Bad gateway")).toBe("Bad gateway");
    // Cut at 300 characters, the answer no longer parses.
    expect(
      googleMessage(
        '{\n  "error": {\n    "code": 400,\n    "message": "Invalid value (6b1b3863530e41ba4fe24d79) given in field parameters.filters.",\n    "errors": [ {"mess',
      ),
    ).toBe("Invalid value (6b1b3863530e41ba4fe24d79) given in field parameters.filters.");
  });

  it("asks Analytics only for YouTube video ids, never Buffer's post ids", () => {
    expect(isVideoId("dQw4w9WgXcQ")).toBe(true);
    expect(isVideoId("6b1b3863530e41ba4fe24d79")).toBe(false);
    expect(isVideoId(undefined)).toBe(false);
  });

  it("asks for the report by video with a sort, which Analytics requires", async () => {
    const src = await import("node:fs").then((fs) =>
      fs.readFileSync(new URL("../src/clips/yt-insights.ts", import.meta.url), "utf8"),
    );
    const q = src.slice(
      src.indexOf('dimensions: "video"'),
      src.indexOf('dimensions: "video"') + 400,
    );
    expect(q).toContain('sort: "-views"');
  });

  it("asks Google for the Analytics permission with the upload ones", () => {
    expect(YT_SCOPES).toContain(ANALYTICS_SCOPE);
    const u = new URL(authorizeUrl({ clientId: "x", state: "s" }));
    expect(u.searchParams.get("scope")).toContain("yt-analytics.readonly");
  });

  it("turns Analytics' hundred rows into twenty points", () => {
    const rows: Array<[number, number]> = Array.from({ length: 100 }, (_, i) => [
      (i + 1) / 100,
      1 - (i + 1) / 200,
    ]);
    const c = curveOf(rows);
    expect(c).toHaveLength(20);
    expect(c[0]).toBeCloseTo(0.975, 3);
    expect(c[19]).toBeCloseTo(0.5, 3);
    expect(curveOf([])).toEqual([]);
  });

  it("reads how many were still watching at three seconds", () => {
    const curve = Array.from({ length: 20 }, (_, i) => 1 - i * 0.04);
    // 3 s of 30 s is 10%, the second point.
    expect(keptAt(curve, 3, 30)).toBeCloseTo(0.96, 5);
    // Before the first point, the first point.
    expect(keptAt(curve, 1, 90)).toBe(1);
    expect(keptAt([], 3, 30)).toBeNull();
  });

  it("tells the editor which clips held people and how they opened", () => {
    const row = (pct: number, h: string) => ({
      headline: h,
      post_score: 7,
      yt_views: 500,
      yt_avg_pct: pct,
      yt_curve: JSON.stringify(Array.from({ length: 20 }, () => 0.8)),
      clip_start: 0,
      clip_end: 45,
      opening: `Opening of ${h}`,
    });
    const lines = retentionLines([
      row(90, "A"),
      row(40, "B"),
      row(70, "C"),
      row(20, "D"),
      row(60, "E"),
      row(55, "F"),
      row(50, "G"),
      row(30, "H"),
    ]);
    expect(lines[0]).toMatch(/Held viewers best/);
    expect(lines[1]).toContain("90% watched");
    expect(lines[1]).toContain("80% still there at 3 s");
    expect(lines[1]).toContain('opens: "Opening of A"');
    expect(lines.join("\n")).toContain("Lost viewers fastest");
    expect(retentionLines([row(1, "x")])).toEqual([]);
  });

  it("draws the curve as a line, scaled above 100% for a Short watched again", () => {
    const svg = curveSvg([1.2, 1, 0.8]);
    expect(svg).toContain("<polyline");
    expect(svg).toContain("var(--cobalt)");
    expect(curveSvg([0.5])).toBe("");
  });
});

describe("YouTube insights: the breakout radar", () => {
  it("reads durations and calls three minutes or less a Short", () => {
    expect(isoSeconds("PT1M5S")).toBe(65);
    expect(isoSeconds("PT2H")).toBe(7200);
    expect(isoSeconds("P0D")).toBe(0);
    expect(isoSeconds("nonsense")).toBeNull();
    expect(formOf(180)).toBe("short");
    expect(formOf(181)).toBe("video");
  });

  it("compares a video with its channel's usual for the same form", () => {
    const v = (id: string, days: number, views: number, seconds: number) => ({
      id,
      title: id,
      publishedAt: daysAgo(days),
      seconds,
      views,
      likes: null,
      comments: null,
    });
    const vids = [
      ...[4, 5, 6, 7, 8].map((d) => v(`s${d}`, d, 1000, 40)),
      ...[4, 5, 6, 7, 8].map((d) => v(`l${d}`, d, 10000, 900)),
      v("hot", 1, 6000, 40),
      v("flat", 1, 12000, 900),
    ];
    const out = withBaselines(vids, now);
    const hot = out.find((x) => x.id === "hot");
    const flat = out.find((x) => x.id === "flat");
    expect(hot?.baseline).toBe(1000);
    expect(hot?.ratio).toBe(6);
    expect(hot && isBreakout(hot)).toBe(true);
    // A long video with more views is not a breakout against long videos.
    expect(flat?.ratio).toBe(1.2);
    expect(flat && isBreakout(flat)).toBe(false);
    // Few views never count, whatever the ratio.
    expect(isBreakout({ views: 900, ratio: 9 })).toBe(false);
  });

  it("keeps the channel list editable from pasted addresses and handles", () => {
    expect(cleanChannel("https://www.youtube.com/@CBCNews/videos")).toBe("@CBCNews");
    expect(cleanChannel("https://youtube.com/channel/UCuFFtHWoLl5fauMMD5Ww2jA")).toBe(
      "UCuFFtHWoLl5fauMMD5Ww2jA",
    );
    expect(cleanChannel("  Moose on the Loose ")).toBe("Moose on the Loose");
    const list = addChannels([{ q: "@CBCNews" }], "@cbcnews\n@CTVNews, Juno News\n\n");
    expect(list.map((c) => c.q)).toEqual(["@CBCNews", "@CTVNews", "Juno News"]);
    expect(RADAR_DEFAULTS.every((h) => h.startsWith("@"))).toBe(true);
  });

  it("tells the editor what is breaking out, biggest first as given", () => {
    const lines = breakoutLines(
      [
        {
          channel_title: "CTV News",
          title: "Carney on tariffs",
          published_at: daysAgo(2),
          form: "short",
          seconds: 50,
          views: 120000,
          ratio: 7.5,
        },
      ],
      now,
    );
    expect(lines[0]).toContain("7.5× its channel's usual");
    expect(lines[0]).toContain("120,000 views");
    expect(lines[0]).toContain("Short 0:50");
    expect(lines[0]).toContain("2 days old");
  });
});

describe("YouTube insights: comments", () => {
  it("keeps words and spots questions", () => {
    expect(usableComment("🔥🔥🔥")).toBe(false);
    expect(usableComment("see https://example.com for the real story here")).toBe(false);
    expect(usableComment("Why did nobody ask him about the tariffs at the summit?")).toBe(true);
    expect(isQuestion("Why did nobody ask him about the tariffs?")).toBe(true);
    expect(isQuestion("He is lying.")).toBe(false);
  });

  it("matches a breakout video to a desk story by its words", () => {
    expect(
      aboutStory("Stellantis leaves Brampton: what workers lose", "Stellantis and Brampton"),
    ).toBe(true);
    expect(aboutStory("Brampton city council budget", "Stellantis and Brampton")).toBe(false);
    expect(aboutStory("Carney at the G20 summit in Miami", "G20 in Miami")).toBe(true);
  });

  it("gives comments as lines that name no one", () => {
    const lines = commentLines([
      { text: "Why no tariffs?", likes: 12, question: 1, own: 1, video_title: null },
      { text: "Same old.", likes: 1, question: 0, own: 0, video_title: "Carney at G20" },
    ]);
    expect(lines[0]).toBe('- "Why no tariffs?" (12 likes, under our clip)');
    expect(lines[1]).toContain('under "Carney at G20"');
  });
});

describe("YouTube insights: where they show", () => {
  it("gives the editor watch time and breakouts", () => {
    const p = editorPrompt("QP", "15 December 2026", [], [], [], [], [], [], [], [], {
      retention: ["Held viewers best (average share of the clip watched):", "- 90% watched"],
      breakouts: ["- 5× its channel's usual: X"],
    });
    expect(p).toContain("How long people stayed");
    expect(p).toContain("never on a greeting");
    expect(p).toContain("Breaking out on other Canadian politics and news channels");
    expect(editorPrompt("QP", "d", [], [], [])).not.toContain("How long people stayed");
  });

  it("adds a YouTube tab to Published", () => {
    expect(TAB_GROUPS.published.map((t) => t.id)).toContain("youtube");
  });

  it("offers Reconnect on Settings until watch time can be read", () => {
    const off = youtubeRow("Canopticon (@canopticon)", null, null);
    expect(off).toContain("YouTube Analytics API");
    expect(off).toContain('name="reconnect" value="1"');
    expect(youtubeRow("Canopticon", null, true)).toContain("Watch time</strong> is read");
    expect(youtubeRow(null, null, null)).not.toContain("Reconnect YouTube");
  });

  it("keeps the second channel's Reconnect until that channel can read too", () => {
    const half = youtubeRow("Canopticon", "thecanopticon", true, null);
    expect(half).toContain('name="reconnect" value="2"');
    expect(half).not.toContain('name="reconnect" value="1"');
    expect(half).toContain("still needs reconnecting");
    const both = youtubeRow("Canopticon", "thecanopticon", true, true);
    expect(both).not.toContain('name="reconnect"');
    expect(both).toContain("Watch time</strong> is read");
  });

  it("draws the page with every part, or says what is missing", () => {
    const html = renderYouTubePage(
      {
        connected: true,
        analytics: null,
        retention: [],
        breakouts: [],
        channels: [
          { q: "@CBCNews", id: "UC1", title: "CBC News", handle: "@CBCNews" },
          { q: "@Nope", missing: true },
        ],
        comments: [],
        lastRead: null,
        reading: false,
        flash: {},
      },
      now,
    );
    expect(html).toContain("How your clips held viewers");
    expect(html).toContain("Reconnect YouTube");
    expect(html).toContain("Breaking out on other channels");
    expect(html).toContain("YouTube found no such channel");
    expect(html).toContain("What viewers ask and say");
    expect(html).toContain("Read now");
  });
});
