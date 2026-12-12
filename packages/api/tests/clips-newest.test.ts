// The Clips list, newest cuts first (2026-12-12, the author: a clip cut hours
// earlier sat at the top while the night's new cuts of an older recording sat
// under their recording's day, so he had to scan the page to find them).

import { describe, expect, it } from "vitest";
import { cutMoment, newestGroups, renderClipsAdmin } from "../src/site/pages/clips-admin";

const base = {
  kind: "clip",
  status: "cut",
  score: 5,
  clip_key: "clips/a.mp4",
  vertical_key: null,
  clip_start: 0,
  clip_end: 60,
  public: 1,
  source_title: "Power & Politics",
};
const old = {
  ...base,
  id: "aaaaaaaaaaaaaaaa",
  day: "2026-12-11",
  score: 9,
  headline: "Poilievre on the plant",
  cut_at: "2026-12-11 20:00:00",
};
const fresh = {
  ...base,
  id: "bbbbbbbbbbbbbbbb",
  day: "2026-12-11",
  score: 3,
  headline: "Payne on the 350-job floor",
  cut_at: "2026-12-12 09:30:00",
};
const m = {
  chosen: [old, fresh],
  planned: [
    {
      ...base,
      id: "cccccccccccccccc",
      day: "2026-12-11",
      status: "planned",
      clip_key: null,
      headline: "Waiting one",
    },
  ],
  queue: [],
  candidates: [],
  sources: [],
  spentToday: [],
  spentMonth: 0,
  week: [],
} as never;
const args = { m, claude: true, apify: null, x: null, flash: {} } as Record<string, unknown>;

describe("newest cuts first", () => {
  it("reads when a row was cut, from cut_at or created_at", () => {
    expect(cutMoment({ cut_at: "2026-12-12 09:30:00" })?.toISOString()).toBe(
      "2026-12-12T09:30:00.000Z",
    );
    expect(cutMoment({ cut_at: null, created_at: "2026-12-11 01:00:00" })?.toISOString()).toBe(
      "2026-12-11T01:00:00.000Z",
    );
    expect(cutMoment({})).toBeNull();
  });

  it("puts the newest cut first, by the day it was cut, whatever day it was recorded", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    const html = newestGroups(m, { ...args, seenBefore: "2026-12-12T00:00:00.000Z" } as never, now);
    expect(html.indexOf("Payne")).toBeLessThan(html.indexOf("Poilievre"));
    expect(html).toContain("Cut today");
    expect(html).toContain("Cut yesterday");
    expect(html).toContain("1 new since you last looked");
    expect(html).toContain("recorded");
    expect(html).toContain("Waiting to be cut");
    expect(html.match(/adm-tag new/g)?.length).toBe(1);
  });

  it("keeps the old order one click away", () => {
    const newest = renderClipsAdmin(args as never);
    expect(newest).toContain("Newest cuts first");
    expect(newest).toContain('href="/admin/clips?order=day"');
    const byDay = renderClipsAdmin({ ...args, order: "day" } as never);
    expect(byDay.indexOf("Poilievre")).toBeLessThan(byDay.indexOf("Payne"));
  });
});
