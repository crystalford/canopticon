import { describe, expect, it } from "vitest";
import { editorPrompt } from "../src/clips/editor";
import { clipLine, parseReview, weekOf } from "../src/clips/review";
import { worthyOn } from "../src/clips/ytsrc";

describe("the weekly review", () => {
  it("reads a clip as the review sees it", () => {
    const line = clipLine(
      {
        id: "a",
        day: "2026-12-15",
        kind: "clip",
        headline: "Trump asked about the new Canada, Brazil and Mexico group",
        post: "Trump on the new trade group.",
        post_score: 8,
        post_timing: 1,
        source_title: "President Trump Hosts a Press Conference",
        story: "Canada-U.S. trade talks",
        seconds: 70,
        yt_views: 1348,
        yt_avg_pct: 62.4,
        kept3: 0.81,
        tiktok_views: 6282,
        tiktok_avg_s: 47.6,
        x_views: null,
        opening: "Well, I think it's a very bad deal for them",
      },
      3,
    );
    expect(line).toContain("[3] 2026-12-15, clip, 1:10, scored 8 (+1 timing)");
    expect(line).toContain("YouTube: 1348 views, 62% watched on average, 81% still there at 3 s");
    expect(line).toContain("TikTok: 6282 views, 48 s watched on average");
    expect(line).toContain('First words: "Well, I think');
    expect(line).not.toContain("X:");
  });

  it("keeps only rules that name their clips, five at most, and retires only rules in effect", () => {
    const rule = (n: number) => ({
      area: "opening",
      rule: `Open on the charged line, rule number ${n}.`,
      why: "Held people.",
      evidence: `[${n}] 81% at 3 s against [9] 40%`,
    });
    const p = parseReview(
      {
        summary: "Openings decided it.",
        rules: [
          ...[1, 2, 3, 4, 5, 6].map(rule),
          { area: "nonsense", rule: "A rule with no clips named in it.", evidence: "trust me" },
        ],
        retire: ["aaaaaaaaaaaaaaaa", "not-active"],
      },
      ["aaaaaaaaaaaaaaaa"],
    );
    expect(p.rules).toHaveLength(5);
    expect(p.rules.every((r) => /\[\d+\]/.test(r.evidence))).toBe(true);
    expect(p.retire).toEqual(["aaaaaaaaaaaaaaaa"]);
    const odd = parseReview({ summary: "", rules: [{ ...rule(1), area: "vibes" }] }, []);
    expect(odd.rules[0]?.area).toBe("other");
  });

  it("marks a review by its week's Monday", () => {
    expect(weekOf("2026-12-16")).toBe("2026-12-14");
    expect(weekOf("2026-12-14")).toBe("2026-12-14");
    expect(weekOf("2026-12-20")).toBe("2026-12-14");
  });

  it("gives the editor the approved rules", () => {
    const p = editorPrompt(
      "A session",
      "16 December 2026",
      [],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
      undefined,
      ["- Open on the charged line."],
    );
    expect(p).toContain("Rules from the weekly review");
    expect(p).toContain("- Open on the charged line.");
    expect(editorPrompt("A session", "16 December 2026", [], [], [])).not.toContain(
      "Rules from the weekly review",
    );
  });
});

describe("the State Department as a source", () => {
  it("takes the Secretary speaking and leaves out ceremonies", () => {
    const state = { source: "state" };
    expect(worthyOn(state, { title: "Secretary Rubio's Remarks to the Press" })).toBe(true);
    expect(
      worthyOn(state, {
        title: "Secretary Rubio's Joint Press Availability with Foreign Minister Anand",
      }),
    ).toBe(true);
    expect(worthyOn(state, { title: "Holiday Reception at the Department" })).toBe(false);
    expect(worthyOn(state, { title: "Wreath Laying Ceremony" })).toBe(false);
  });
});
