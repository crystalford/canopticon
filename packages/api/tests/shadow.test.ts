import { describe, expect, it } from "vitest";
import { type ShadowClip, duel, duelWords } from "../src/clips/shadow";

const clip = (id: string, old: number, next: number, views: number): ShadowClip => ({
  id,
  headline: id,
  quality: old,
  old,
  next,
  views,
});

describe("the new ranking beside the old (2026-12-18)", () => {
  it("counts only pairs the two orders put differently, and who called them right", () => {
    // a and b: old prefers a, new prefers b, b drew more: a win for the new.
    // c and d: both orders agree, so it is not counted.
    const d = duel("TikTok", [
      clip("a", 8, 7, 100),
      clip("b", 7, 9, 900),
      clip("c", 5, 5, 10),
      clip("d", 4, 4, 5),
    ]);
    expect(d.disagree).toBeGreaterThan(0);
    expect(d.newWins).toBeGreaterThanOrEqual(1);
    expect(d.clips).toBe(4);
  });

  it("says too few until there is enough to compare", () => {
    expect(duelWords(duel("YouTube", [clip("a", 7, 8, 10)]))).toContain("too few");
    const many = Array.from({ length: 8 }, (_, i) => clip(`c${i}`, 8 - (i % 3), 5 + i, 100 * i));
    expect(duelWords(duel("TikTok", many))).toContain("the new ranking is ahead");
  });
});
