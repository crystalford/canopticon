import { describe, expect, it } from "vitest";
import { airAfter } from "../src/clips/align";
import { EDITOR_SYSTEM } from "../src/clips/editor";
import { FULLER_RATIO, findOriginal } from "../src/clips/original";
import { isFullInterview, isPoliticsShow } from "../src/clips/ytsrc";

describe("letting clips breathe, from the source (2026-12-18)", () => {
  it("asks for an outlet's full interview first, like a political show", () => {
    expect(isFullInterview("One-on-one with Mark Carney: PM says he was ‘not involved’")).toBe(
      true,
    );
    expect(isFullInterview("FULL: Singapore’s PM hosts ‘fireside chat’ with Carney")).toBe(true);
    expect(isFullInterview("Full interview: Poilievre on the byelections")).toBe(true);
    expect(isFullInterview("Carney admits mistake over Telesat error")).toBe(false);
    expect(isFullInterview("Is Canada close to a trade agreement with the US?")).toBe(false);
    expect(isPoliticsShow("One-on-one with Mark Carney")).toBe(true);
  });

  it("leaves a second and a half of air, never into the next words", () => {
    expect(airAfter(10, [], 0)).toBeCloseTo(11.6);
    expect(airAfter(10, [{ word: "And", start: 10.8, end: 11 }], 0)).toBeCloseTo(10.65);
  });

  it("tells the editor to give context and end before the anchor", () => {
    expect(EDITOR_SYSTEM).toContain("let it breathe");
    expect(EDITOR_SYSTEM).toContain("never let a stretch run into the anchor");
    expect(EDITOR_SYSTEM).toContain("join them into one exchange");
  });

  it("looks for a fuller recording only when it is really longer", () => {
    expect(FULLER_RATIO).toBeGreaterThanOrEqual(2);
    expect(typeof findOriginal).toBe("function");
  });
});
