import { describe, expect, it } from "vitest";
import { correctedCues } from "../src/clips/watch";

const old = [
  { t: 1, end: 3, text: "Before." },
  { t: 10, end: 12, text: "a deal under SIPA" },
  { t: 20, end: 22, text: "After." },
];

describe("captions corrected by hand", () => {
  it("replaces only the lines in the stretch", () => {
    const c = correctedCues(old, 9, 13, [{ t: 10, end: 12, text: "a deal under CEPA" }]);
    expect(c?.map((x) => x.text)).toEqual(["Before.", "a deal under CEPA", "After."]);
  });
  it("refuses empty lines, bad times and lines outside the stretch", () => {
    expect(correctedCues(old, 9, 13, [])).toBeNull();
    expect(correctedCues(old, 9, 13, [{ t: 10, end: 9, text: "x" }])).toBeNull();
    expect(correctedCues(old, 9, 13, [{ t: 15, end: 16, text: "x" }])).toBeNull();
    expect(correctedCues(old, 9, 13, [{ t: 10, end: 12, text: " " }])).toBeNull();
    expect(correctedCues(old, 9, 40, [{ t: 10, end: 38, text: "a long sentence" }])).toBeNull();
  });
});
