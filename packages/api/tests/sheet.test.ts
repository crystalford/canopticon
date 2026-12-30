import { describe, expect, it } from "vitest";
import { SHEET_N, spread } from "../src/clips/sheet";

describe("what a recording shows", () => {
  it("looks evenly across the stretch, never past its ends", () => {
    expect(spread(0, 60, 6)).toEqual([5, 15, 25, 35, 45, 55]);
    const all = spread(100, 400);
    expect(all).toHaveLength(SHEET_N);
    expect(all[0]).toBeGreaterThan(100);
    expect(all.at(-1)).toBeLessThan(400);
  });
  it("takes fewer pictures of a short one", () => {
    expect(spread(10, 12)).toEqual([10.25, 10.75, 11.25, 11.75]);
    expect(spread(10, 10.2)).toHaveLength(1);
  });
});
