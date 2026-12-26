// Verticals made to fit YouTube's three minutes (src/clips/short-fit.ts).

import { describe, expect, it } from "vitest";
import {
  SHORT_LIMIT_S,
  SHORT_TARGET_S,
  couldFit,
  fitShort,
  fitsShort,
  verticalSeconds,
} from "../src/clips/short-fit";

const one = (s: number) => [{ start_s: 100, duration_s: s }];

describe("fitting a Short", () => {
  it("leaves a clip that fits as it is, closing card and all", () => {
    expect(fitShort(one(120), [{ t1: 119 }])).toMatchObject({
      endCard: true,
      tighten: false,
      fitting: false,
      seconds: 121.6,
    });
  });
  it("drops the closing card first", () => {
    const f = fitShort(one(179), [{ t1: 178 }]);
    expect(f).toMatchObject({ endCard: false, tighten: false, fitting: true, seconds: 179 });
  });
  it("then the air after the last word, never the word", () => {
    // The clip he uploaded: 180.82 seconds, with 1.6 of air at its end.
    const f = fitShort(one(180.8), [{ t1: 60 }, { t1: 179.2 }]);
    expect(f.endCard).toBe(false);
    expect(f.segs[0]?.duration_s).toBeGreaterThanOrEqual(179.2 + 0.39);
    expect(f.seconds).toBeLessThan(SHORT_LIMIT_S);
    const g = fitShort(one(180.8), [{ t1: 178 }]);
    expect(g).toMatchObject({ tighten: false });
    expect(g.seconds).toBeCloseTo(SHORT_TARGET_S);
  });
  it("then its long pauses, and only the last stretch is trimmed", () => {
    const f = fitShort([...one(100), ...one(90)], [{ t1: 189.5 }]);
    expect(f.tighten).toBe(true);
    expect(f.segs[0]?.duration_s).toBe(100);
  });
  it("leaves one far over whole", () => {
    expect(fitShort(one(260), [])).toMatchObject({ endCard: true, fitting: false });
  });
});

it("reads whether a clip is a Short from the file, not the clip", () => {
  const r = { clip_start: 0, clip_end: 179.5, vertical_key: "v", vertical_s: null };
  expect(verticalSeconds(r)).toBeCloseTo(181.1);
  expect(fitsShort(r)).toBe(false);
  expect(couldFit(r)).toBe(true);
  expect(fitsShort({ ...r, vertical_s: 179.3 })).toBe(true);
  expect(fitsShort({ ...r, vertical_key: null })).toBe(true);
  // One tried already and still over is not offered again.
  expect(couldFit({ ...r, clip_end: 190, vertical_s: 191.6 })).toBe(false);
});
