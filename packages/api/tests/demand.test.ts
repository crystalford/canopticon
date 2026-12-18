import { describe, expect, it } from "vitest";
import {
  DEMAND_MAX_PTS,
  clipDemand,
  demandLines,
  demandOf,
  demandPoints,
  queryOf,
  watchedVideos,
} from "../src/clips/demand";

const now = Date.parse("2026-12-18T12:00:00Z");
const story = {
  title: "Stellantis leaves Brampton",
  keys: ["stellantis", "brampton", "roshel"],
  terms: ["plant", "jobs"],
};
const vid = (id: string, title: string, hoursAgo: number, views: number) => ({
  id,
  title,
  channel: "CBC News",
  publishedAt: new Date(now - hoursAgo * 3600_000).toISOString(),
  views,
});

describe("story demand (2026-12-18)", () => {
  it("searches YouTube for the story's telling words", () => {
    expect(queryOf(story)).toBe("stellantis brampton roshel plant");
  });
  it("adds up views an hour over the videos that are on the story", () => {
    const d = demandOf(
      story,
      [
        vid("a", "Stellantis to sell Brampton plant to Roshel", 10, 50_000),
        vid("b", "Brampton workers react", 5, 2_000),
        vid("c", "Christmas markets in Toronto", 2, 90_000),
      ],
      now,
    );
    expect(d.videos).toBe(2);
    expect(d.vph).toBe(5_000 + 400);
    expect(d.top[0]?.id).toBe("a");
  });
  it("gives the most watched story the most points, a point less each halving", () => {
    expect(demandPoints(8000, 8000)).toBe(DEMAND_MAX_PTS);
    expect(demandPoints(4000, 8000)).toBe(DEMAND_MAX_PTS - 1);
    expect(demandPoints(500, 8000)).toBe(0);
    expect(demandPoints(0, 8000)).toBe(0);
  });
  it("finds a clip's story by its words, and says so to the editor", () => {
    const d = { ...demandOf(story, [vid("a", "Stellantis Brampton", 2, 8000)], now) };
    const other = { ...d, title: "Senate", keys: ["senate", "c-39"], terms: [], vph: 1000 };
    const m = clipDemand("Joly on Stellantis and the Brampton plant", [d, other]);
    expect(m.story?.title).toBe("Stellantis leaves Brampton");
    expect(m.points).toBe(DEMAND_MAX_PTS);
    expect(clipDemand("A bill on fisheries", [d, other]).points).toBe(0);
    expect(demandLines([d])[0]).toContain("4,000 views an hour");
  });
});

describe("going after what people are watching (2026-12-18)", () => {
  const v = (id: string, channelId: string | undefined, vph: number) => ({
    id,
    title: `Video ${id}`,
    channel: "Someone",
    ...(channelId ? { channelId } : {}),
    publishedAt: "2026-12-18T10:00:00Z",
    views: vph * 2,
    hours: 2,
    vph,
  });
  const s = (title: string, vph: number, top: ReturnType<typeof v>[]) => ({
    title,
    keys: [],
    terms: [],
    vph,
    videos: top.length,
    views: 0,
    top,
    at: "2026-12-18T12:00:00Z",
  });
  const ours = [
    { channel: "UC_cbc", name: "CBC News" },
    { channel: "UC_ctv", name: "CTV News" },
  ];

  it("takes the fastest videos on the two most watched stories, from channels read here", () => {
    const got = watchedVideos(
      [
        s("Small story", 300, [v("a", "UC_cbc", 200)]),
        s("Major projects bill becomes law", 2856, [
          v("b", "UC_other", 1500),
          v("c", "UC_cbc", 900),
          v("d", undefined, 800),
          v("e", "UC_ctv", 40),
        ]),
        s("Alberta cyberattack", 1386, [v("f", "UC_ctv", 600), v("c", "UC_cbc", 900)]),
        s("Third story", 1000, [v("g", "UC_cbc", 700)]),
      ],
      ours,
    );
    expect(got.map((x) => x.video.id)).toEqual(["c", "f"]);
    expect(got[0]?.story.title).toBe("Major projects bill becomes law");
  });

  it("knows a channel by its name when the measurement kept no id, and dates by age", () => {
    const old = {
      id: "h",
      title: "Major projects bill",
      channel: "CBC News",
      views: 2000,
      hours: 2,
      vph: 1000,
    };
    const got = watchedVideos(
      [
        {
          ...s("Major projects bill becomes law", 2856, []),
          top: [old],
          at: "2026-12-18 13:30:23",
        },
      ],
      ours,
    );
    expect(got).toHaveLength(1);
    expect(got[0]?.channel).toBe("UC_cbc");
    expect(got[0]?.published).toBe("2026-12-18T11:30:23.000Z");
    // A different channel that happens to share no id is never matched by name.
    expect(watchedVideos([s("X", 900, [v("z", "UC_other", 800)])], ours)).toEqual([]);
  });

  it("leaves a story too few are watching", () => {
    expect(watchedVideos([s("Quiet", 200, [v("a", "UC_cbc", 150)])], ours)).toEqual([]);
  });
});
