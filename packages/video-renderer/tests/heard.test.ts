import { describe, expect, it } from "vitest";
import { validHeard } from "../src/clip/heard";
import { validJoin } from "../src/clip/montage";

describe("finding words in the sound", () => {
  it("takes words and nothing else", () => {
    const v = validHeard({
      url: "https://example.org/a.mp4",
      from: 10,
      to: 14,
      says: [["we", "will", "*", "$(rm)"], []],
    });
    expect(v).toMatchObject({ says: [["we", "will", "*"]] });
    expect(validHeard({ url: "http://example.org/a", from: 1, to: 2, says: [["a"]] })).toMatch(
      /https/,
    );
    expect(validHeard({ url: "https://example.org/a", from: 1, to: 200, says: [["a"]] })).toMatch(
      /stretch/,
    );
  });
});

describe("the sound by itself", () => {
  const voice = { url: "https://example.org/a.mp4", from: 9.8, to: 14.4, lead: 0.2, up: 0.1 };
  it("needs no drawing, and keeps each voice's own stretch", () => {
    const shots = [
      { frames: 120, voice },
      { frames: 200, card: true },
    ];
    expect(validJoin({ shots })).toMatch(/https/);
    const v = validJoin({ shots, music: "dark" }, true);
    if (typeof v === "string") throw new Error(v);
    expect(v.shots[0]?.voice).toMatchObject({ from: 9.8, to: 14.4, lead: 0.2, down: 0.05 });
    expect(v.shots[1]?.voice).toBeUndefined();
  });
});
