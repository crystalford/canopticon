import { describe, expect, it } from "vitest";
import {
  DRIP_NETS,
  NEWS_EXTRA,
  PACE_DEFAULTS,
  clampPace,
  fits,
  gapFor,
  netToday,
  nextFor,
  paceWords,
  sentAt,
  sentTo,
} from "../src/clips/drip";
import { laneBarSql, ottawaAt } from "../src/clips/queue";

describe("the drip (2026-12-13): each network at its own pace", () => {
  it("starts each network at the pace agreed", () => {
    // The catch-all networks take everything cut (PLAN_MIN): 7 from
    // 2026-12-16, back to 6 on 2026-12-18 with the 16 December rules.
    expect(PACE_DEFAULTS.tiktok).toEqual({ perDay: 10, min: 6 });
    expect(PACE_DEFAULTS.youtube).toEqual({ perDay: 3, min: 8 });
    expect(PACE_DEFAULTS.youtube2).toEqual({ perDay: 10, min: 6 });
    expect(PACE_DEFAULTS.threads).toEqual({ perDay: 8, min: 6 });
    expect(PACE_DEFAULTS.bluesky).toEqual({ perDay: 6, min: 7 });
    expect(PACE_DEFAULTS.x).toEqual({ perDay: 4, min: 7 });
    expect(DRIP_NETS).toContain("instagram");
    expect(NEWS_EXTRA).toBe(1);
  });

  it("spreads each network's posts over the posting hours", () => {
    expect(gapFor(10)).toBe(96);
    expect(gapFor(8)).toBe(120);
    expect(gapFor(6)).toBe(160);
    expect(gapFor(4)).toBe(240);
    expect(gapFor(40)).toBe(60);
  });

  it("keeps a saved pace inside its bounds", () => {
    expect(clampPace("tiktok", { perDay: 40, min: 2 })).toEqual({ perDay: 15, min: 5 });
    expect(clampPace("threads", { perDay: Number.NaN, min: 11 })).toEqual({ perDay: 8, min: 10 });
    expect(paceWords({ perDay: 0, min: 6 })).toBe("Off");
    expect(paceWords({ perDay: 8, min: 6 })).toBe("8 a day, scored 6 or more");
  });

  it("can hold the news channels' own clips higher (no longer by default)", () => {
    const sql = laneBarSql(6, {}, 1);
    expect(sql).toContain("WHEN 'cbc' THEN 7");
    expect(sql).toContain("WHEN 'global' THEN 7");
    expect(sql).toContain("ELSE 6 END");
    // A source's own bar never goes under the network's.
    expect(laneBarSql(7, { senate: 5, cpac: 9 }, 1)).toContain("WHEN 'senate' THEN 7");
    expect(laneBarSql(7, { senate: 5, cpac: 9 }, 1)).toContain("WHEN 'cpac' THEN 9");
  });

  it("counts a clip as sent to a network once, failures included", () => {
    const raw = JSON.stringify([
      { service: "tiktok", at: "2026-12-13T15:00:00Z" },
      { service: "failed", net: "threads", at: "2026-12-13T15:00:00Z" },
      { service: "youtube2", at: "2026-12-13T16:00:00Z" },
    ]);
    expect(sentTo(raw, "tiktok")).toBe(true);
    expect(sentTo(raw, "threads")).toBe(true);
    expect(sentTo(raw, "bluesky")).toBe(false);
    // On either YouTube channel is on YouTube.
    expect(sentTo(raw, "youtube")).toBe(true);
    expect(sentAt(raw, "tiktok")).toBe(Date.parse("2026-12-13T15:00:00Z"));
    expect(sentAt(raw, "bluesky")).toBeNull();
  });

  it("sends a network only what it takes", () => {
    const v = { vertical_key: "v", clip_key: "w", clip_start: 0, clip_end: 120 };
    expect(fits("tiktok", v)).toBe(true);
    expect(fits("threads", { ...v, clip_end: 300 })).toBe(false);
    expect(fits("tiktok", { ...v, clip_end: 500 })).toBe(true);
    expect(fits("bluesky", { ...v, vertical_key: null })).toBe(false);
    // Shorts only on autopilot (2026-12-17).
    expect(fits("youtube", { ...v, vertical_key: null })).toBe(false);
    expect(fits("youtube", { ...v, clip_end: 300 })).toBe(false);
    expect(fits("youtube", v)).toBe(true);
  });

  it("takes the best clip a network has not had, two a story a day, never two in a row", () => {
    const now = new Date("2026-12-13T20:00:00Z");
    const at = ottawaAt("2026-12-13", "09:00").getTime();
    const span = (from: number) => [{ source: "a", from, to: from + 30 }];
    const c = (id: string, story: string, from: number) => ({
      id,
      story,
      spans: span(from),
      day: "2026-12-13",
      lead: 0,
      headline: id,
      post_score: 7,
    });
    const past = [{ story: "India deal", spans: span(0), at }];
    expect(
      nextFor({ cands: [c("a", "India deal", 100), c("b", "Stellantis", 200)], past }, now)?.id,
    ).toBe("b");
    const two = [
      ...past,
      { story: "India deal", spans: span(400), at: at + 1 },
      { story: "Other", spans: span(500), at: at + 2 },
    ];
    expect(nextFor({ cands: [c("a", "India deal", 100)], past: two }, now)).toBeNull();
    expect(netToday(two, now)).toEqual({ n: 3, last: at + 2 });
  });
});
