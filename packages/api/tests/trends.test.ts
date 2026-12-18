import { describe, expect, it } from "vitest";
import { clipPoints } from "../src/clips/demand";
import {
  type Trend,
  bqWhy,
  clipSearch,
  rowsOf,
  termWords,
  trendLines,
  trendPoints,
  trendsGranted,
  trendsSql,
} from "../src/clips/trends";
import { searchSection } from "../src/site/pages/clips-youtube";
import { trendsRow } from "../src/site/pages/settings";
import { gaAuthorizeUrl } from "../src/site/traffic";

const t = (term: string, rank: number, kind: Trend["kind"] = "top"): Trend => ({
  kind,
  term,
  rank,
  score: 50,
  gain: kind === "rising" ? 300 : null,
  day: "2026-12-17",
});

describe("Google Trends", () => {
  it("asks Google for BigQuery read access on the same key", () => {
    const u = gaAuthorizeUrl({ clientId: "x", state: "s", callback: "https://c" });
    expect(decodeURIComponent(u)).toContain("auth/bigquery.readonly");
    expect(trendsGranted({ scope: "a https://www.googleapis.com/auth/bigquery.readonly" })).toBe(
      true,
    );
    expect(trendsGranted({ scope: "a webmasters" })).toBe(false);
    expect(trendsGranted(null)).toBe(false);
  });

  it("queries Canada's newest day and week, pruned by date", () => {
    const top = trendsSql("top");
    expect(top).toContain("google_trends.international_top_terms");
    expect(top).toContain("country_code = 'CA'");
    expect(top).toContain("refresh_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)");
    expect(top).not.toContain("percent_gain");
    const rising = trendsSql("rising");
    expect(rising).toContain("international_top_rising_terms");
    expect(rising).toContain("percent_gain");
    expect(trendsSql("rising", false)).not.toContain("percent_gain");
  });

  it("reads BigQuery's rows", () => {
    const rows = rowsOf("rising", {
      rows: [
        { f: [{ v: "lutnick" }, { v: "2" }, { v: "41.5" }, { v: "1200" }, { v: "2026-12-17" }] },
        { f: [{ v: "" }, { v: "3" }] },
      ],
    });
    expect(rows).toEqual([
      { kind: "rising", term: "lutnick", rank: 2, score: 41.5, gain: 1200, day: "2026-12-17" },
    ]);
  });

  it("matches a clip only when it carries every telling word of a search", () => {
    const trends = [t("weather toronto", 1), t("lutnick nvidia", 3), t("carney", 9), t("c-39", 20)];
    expect(termWords("weather toronto")).toEqual([]);
    expect(termWords("death")).toEqual([]);
    expect(termWords("school")).toEqual([]);
    expect(
      clipSearch("Ottawa on the security clearance backlog", [t("security clearance", 7)]).points,
    ).toBe(2);
    const m = clipSearch("Warren grills Lutnick on Nvidia chips for China", trends);
    expect(m.trend?.term).toBe("lutnick nvidia");
    expect(m.points).toBe(3);
    expect(clipSearch("Lutnick on tariffs", trends).points).toBe(0);
    expect(clipSearch("Carney on Toronto weather", trends).trend?.term).toBe("carney");
    expect(clipSearch("Senate passes C-39", trends).points).toBe(1);
    expect([trendPoints(1), trendPoints(6), trendPoints(13)]).toEqual([3, 2, 1]);
  });

  it("takes the larger of a story's YouTube points and its search, capped", () => {
    const stories = [
      {
        title: "Lutnick hearing",
        keys: ["lutnick", "nvidia"],
        terms: [],
        vph: 1000,
        videos: 5,
        views: 1,
        top: [],
        at: "",
      },
      {
        title: "C-39",
        keys: ["c-39"],
        terms: [],
        vph: 125,
        videos: 5,
        views: 1,
        top: [],
        at: "",
      },
    ];
    expect(clipPoints("C-39 becomes law", stories, [], clipSearch)).toBe(0);
    expect(clipPoints("C-39 becomes law", stories, [t("c-39", 4)], clipSearch)).toBe(3);
    expect(clipPoints("Lutnick on Nvidia", stories, [t("lutnick", 20)], clipSearch)).toBe(3);
  });

  it("tells the editor and says what Google refused in plain words", () => {
    const lines = trendLines([t("carney", 1), t("lutnick", 1, "rising")]);
    expect(lines[0]).toContain("Top searches: carney");
    expect(lines[1]).toContain("lutnick (+300%)");
    expect(bqWhy(403, '{"reason":"SERVICE_DISABLED"}')).toContain("BigQuery API is switched off");
    expect(bqWhy(400, "bytesBilledLimitExceeded")).toContain("Nothing was charged");
  });

  it("shows on Clips → YouTube and on Settings", () => {
    expect(searchSection({ trends: [], at: null, error: null, granted: false })).toContain(
      "Not connected yet",
    );
    const html = searchSection({
      trends: [t("carney", 1), t("lutnick", 2, "rising")],
      at: "Fri 9:00 a.m.",
      error: null,
      granted: true,
    });
    expect(html).toContain('id="searches"');
    expect(html).toContain("carney");
    expect(html).toContain("+300%");
    expect(trendsRow(undefined)).toContain("BigQuery API");
    expect(trendsRow(undefined)).toContain("Reconnect Google");
    expect(trendsRow({ granted: true, at: null, error: "x", terms: 0 })).toContain("Read now");
    expect(trendsRow({ granted: true, at: "Fri", error: null, terms: 50 })).toContain(
      "50 Canadian searches",
    );
  });

  it("reads a video carrying a Canadian search sooner, less than a big story", async () => {
    const { SEARCH_RANK } = await import("../src/clips/watch");
    const { BIG_RANK } = await import("../src/clips/bigtoday");
    expect(SEARCH_RANK).toBeGreaterThan(0);
    expect(SEARCH_RANK).toBeLessThan(BIG_RANK);
  });
});
