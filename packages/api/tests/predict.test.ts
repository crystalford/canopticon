import { describe, expect, it } from "vitest";
import {
  build,
  fit,
  forecast,
  lenOf,
  results,
  spearman,
  topicOf,
  whoOf,
} from "../src/clips/predict";

describe("the forecast", () => {
  it("names who a cut is about", () => {
    expect(whoOf("Rt. Hon. Mark Carney", "x")).toBe("carney");
    expect(whoOf(null, "Danielle Smith on Ottawa's cyberattack advice")).toBe("smith");
    expect(whoOf(null, "Trump asked about the new group")).toBe("trump");
    expect(whoOf("The Speaker", "Joly pressed on jobs")).toBe("joly");
    expect(lenOf(30)).toBe("short");
    expect(lenOf(200)).toBe("very long");
    expect(
      topicOf("Danielle Smith on Ottawa's cyberattack advice to keep cash on hand", null),
    ).toEqual(["danielle", "smith", "ottawa", "cyberattack", "advice", "keep", "cash", "hand"]);
  });
  it("learns that one speaker draws more, shrunk by how few clips show it", () => {
    const row = (who: string, y: number, i: number) => ({
      id: `${who}${i}`,
      y,
      who,
      src: "cpac",
      len: "minute",
      kind: "clip",
      score: "7",
      topic: [],
    });
    const rows = [
      ...Array.from({ length: 12 }, (_, i) => row("trump", 0.5, i)),
      ...Array.from({ length: 12 }, (_, i) => row("nobody", -0.3, i)),
      row("once", 1, 0),
    ];
    const e = fit(rows);
    const t = forecast(e, {
      who: "trump",
      src: "cpac",
      len: "minute",
      kind: "clip",
      score: "7",
      topic: [],
    });
    const n = forecast(e, {
      who: "nobody",
      src: "cpac",
      len: "minute",
      kind: "clip",
      score: "7",
      topic: [],
    });
    expect(t).toBeGreaterThan(n);
    // One lucky clip moves its speaker only a little.
    expect(e.who?.get("once")?.e ?? 0).toBeLessThan(0.5);
  });
  it("is trusted only when it ranks clips it was not fitted on", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      id: String(i),
      y: i % 2 ? 0.4 : -0.4,
      who: i % 2 ? "trump" : "nobody",
      src: "cpac",
      len: "minute",
      kind: "clip",
      score: "7",
      topic: [i % 2 ? "tariffs" : "budget"],
    }));
    const m = build(rows);
    expect(m.trusted).toBe(true);
    expect(m.rhos["who speaks"]).toBeGreaterThan(0.5);
    const noise = rows.map((r, i) => ({ ...r, who: `p${i}`, topic: [`w${i}`] }));
    expect(build(noise).trusted).toBe(false);
    expect(spearman([1, 2, 3, 4, 5], [5, 4, 3, 2, 1])).toBeCloseTo(-1);
  });
  it("reads TikTok and both YouTube channels, leaving out uploads that never got a start", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    const old = "2026-12-14T12:00:00Z";
    const rows = [
      {
        id: "a",
        headline: "Trump on trade",
        speaker: null,
        src: "wh",
        kind: "clip",
        post_score: 8,
        secs: 50,
        net_stats: JSON.stringify({ tiktok: { views: 6000 } }),
        buffer_sent: JSON.stringify([{ service: "tiktok", at: old }]),
        yt_views: null,
      },
      {
        id: "b",
        headline: "Carney on talks",
        speaker: null,
        src: "cpac",
        kind: "clip",
        post_score: 9,
        secs: 50,
        net_stats: null,
        buffer_sent: JSON.stringify([{ service: "youtube", at: old }]),
        yt_views: 3,
      },
    ];
    const r = results(rows, now);
    expect(r.map((x) => x.id)).toEqual(["a"]);
    const main = { ...rows[1], id: "c", yt_views: 400 } as (typeof rows)[number];
    expect(results([...rows, main], now).map((x) => x.id)).toEqual(["a", "c"]);
  });
});
