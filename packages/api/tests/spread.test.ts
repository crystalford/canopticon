import { describe, expect, it } from "vitest";
import { STORY_PER_DAY, arrange, repeats, spansOf } from "../src/clips/spread";

const span = (from: number, to: number, source = "s1") => [{ source, from, to }];
const cand = (id: string, story: string | null, from: number, to: number, source = "s1") => ({
  id,
  story,
  spans: span(from, to, source),
});
const DAY = Date.parse("2026-12-09T05:00:00Z");

describe("spreading a lane", () => {
  it("reads a row's stretches from its segments, else its own times", () => {
    expect(spansOf({ source_id: "a", start_s: 10, end_s: 20 })).toEqual([
      { source: "a", from: 10, to: 20 },
    ]);
    expect(
      spansOf({
        source_id: "a",
        start_s: 0,
        end_s: 99,
        segments: JSON.stringify([
          { from: 5, to: 9 },
          { from: 50, to: 60, source: "b" },
        ]),
      }),
    ).toEqual([
      { source: "a", from: 5, to: 9 },
      { source: "b", from: 50, to: 60 },
    ]);
  });

  it("calls two cuts one when they share half of the shorter", () => {
    expect(repeats(span(100, 180), span(90, 400))).toBe(true); // a clip inside its exchange
    expect(repeats(span(100, 180), span(170, 250))).toBe(false);
    expect(repeats(span(100, 180, "s1"), span(100, 180, "s2"))).toBe(false); // another recording
  });

  it("drops a cut that repeats one already posted, or one ahead of it", () => {
    const past = [{ story: "rate hike", spans: span(100, 180), at: DAY + 3600_000 }];
    const { order } = arrange(
      [
        cand("exchange", "rate hike", 90, 330),
        cand("other", "port strike", 500, 560),
        cand("dup", null, 505, 560),
      ],
      past,
      DAY,
      5,
    );
    expect(order.map((c) => c.id)).toEqual(["other"]);
  });

  it(`gives a story ${STORY_PER_DAY} post a day, so the day's stories set the count`, () => {
    const cands = [
      cand("crime1", "Crime", 0, 60),
      cand("crime2", "crime", 100, 160),
      cand("crime3", "Crime", 200, 260),
      cand("port", "Port strike", 300, 360),
      cand("envoy", "Oceans envoy", 400, 460),
    ];
    const { order, later } = arrange(cands, [], DAY, 5);
    expect(order.map((c) => c.id).slice(0, 3)).toEqual(["crime1", "port", "envoy"]);
    expect([...later].sort()).toEqual(["crime2", "crime3"]);
  });

  it("gives a story a second post for a better clip, or a big story's 8, never two in a row", () => {
    const sc = (id: string, story: string, score: number, from: number, wave = false) => ({
      ...cand(id, story, from, from + 60),
      score,
      wave,
    });
    // A better clip of a story already out today goes too.
    const past = [{ story: "crime", spans: span(900, 960), at: DAY + 1000, score: 7 }];
    const a = arrange(
      [
        sc("port", "Port strike", 7, 300),
        sc("crime9", "Crime", 9, 0),
        sc("crime7", "Crime", 7, 100),
      ],
      past,
      DAY,
      5,
    );
    expect(a.order.filter((c) => !a.later.has(c.id)).map((c) => c.id)).toEqual(["port", "crime9"]);
    // A big story's second clip goes at 8, not at 7; never a third.
    const b = arrange(
      [
        sc("i1", "India deal", 9, 0, true),
        sc("x", "Other", 7, 500),
        sc("i2", "India deal", 8, 100, true),
        sc("i3", "India deal", 8, 200, true),
      ],
      [],
      DAY,
      5,
    );
    expect(b.order.filter((c) => !b.later.has(c.id)).map((c) => c.id)).toEqual(["i1", "x", "i2"]);
    const c = arrange(
      [
        sc("i1", "India deal", 9, 0, true),
        sc("x", "Other", 7, 500),
        sc("i2", "India deal", 7, 100, true),
      ],
      [],
      DAY,
      5,
    );
    expect(c.later.has("i2")).toBe(true);
  });

  it("counts what went out today, and only today", () => {
    const past = [
      { story: "crime", spans: span(900, 960), at: DAY + 1000 },
      { story: "crime", spans: span(1000, 1060), at: DAY + 2000 },
      { story: "port strike", spans: span(1100, 1160), at: DAY - 86400_000 },
    ];
    const { order, later } = arrange(
      [cand("crime3", "crime", 0, 60), cand("port", "port strike", 100, 160)],
      past,
      DAY,
      2,
    );
    expect(order[0]?.id).toBe("port");
    expect(later.has("crime3")).toBe(true);
  });

  it("puts everything past today's slots after the chosen ones", () => {
    const { order, later } = arrange(
      [cand("a", null, 0, 10), cand("b", null, 20, 30), cand("c", null, 40, 50)],
      [],
      DAY,
      1,
    );
    expect(order.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect([...later]).toEqual(["b", "c"]);
  });
});
