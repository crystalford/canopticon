import { describe, expect, it } from "vitest";
import {
  DEMAND_MAX_PTS,
  clipDemand,
  demandLines,
  demandOf,
  demandPoints,
  queryOf,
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
