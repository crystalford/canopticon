// Cutting a line on its words (2026-12-30, the author on the Stellantis film:
// "it chops off some of the dialogue").

import { describe, expect, it } from "vitest";
import { type Shot, cleanShot, cutsLine, soundFor, unlearnt } from "../src/clips/montage-make";
import { settle } from "../src/clips/turn-ends";
import { type Placed, bestCut, cutOn, lineStarts, numberSaid, saysOf } from "../src/clips/word-cut";

/** Ten seconds that are loud in these stretches and quiet elsewhere. */
const levels = (loud: Array<[number, number]>) =>
  Array.from({ length: 1000 }, (_, i) =>
    loud.some(([a, b]) => i / 100 >= a && i / 100 < b) ? -18 : -52,
  );
const placed = (o: Partial<Placed> & { loud: Array<[number, number]> }): Placed => ({
  words: [
    [3, 3.3, 0.95],
    [3.4, 3.8, 0.95],
    [3.9, 4.4, 0.95],
  ],
  score: 0.95,
  before: null,
  after: null,
  levels: levels(o.loud),
  ...o,
});
const words = ["and", "then", "nothing"];

describe("how a line is said", () => {
  it("spells numbers, money and years each way they are said", () => {
    expect(numberSaid(350)).toEqual([
      "three hundred fifty",
      "three hundred and fifty",
      "three fifty",
    ]);
    expect(numberSaid(2200)[0]).toBe("twenty two hundred");
    expect(numberSaid(2023)[0]).toBe("twenty twenty three");
    expect(saysOf(["$831 million is on the table."])[0]?.flat().join(" ")).toBe(
      "eight hundred thirty one million dollars is on the table",
    );
  });
  it("keeps the lines apart, and leaves a sound that is no word open", () => {
    expect(saysOf(["He’s gone [laughter] home.", "The U.S. too."])[0]).toEqual([
      ["he's", "gone", "*", "home"],
      ["the", "us", "too"],
    ]);
  });
});

describe("the cut", () => {
  it("lets the last word ring out past where its letters end", () => {
    const c = cutOn(
      placed({
        loud: [
          [1, 2],
          [3, 4.62],
          [6, 8],
        ],
        before: 2,
        after: 6,
      }),
      words,
    );
    // The letters end at 4.4 and the voice at 4.62.
    expect(c?.d).toBeCloseTo(4.62, 1);
    expect(c?.to).toBeGreaterThan(4.8);
    // Its sound goes on under whatever is next, and stops short of the next word.
    expect(c?.z).toBeGreaterThan(5.1);
    expect(c?.z).toBeLessThan(6);
    expect(c?.from).toBeLessThan(3);
    expect(c?.tightOut).toBeUndefined();
  });
  it("goes between two words that touch, says so, and finds the next pause", () => {
    const loud = levels([[1, 7]]).map((v, i) => (i === 445 ? -30 : v));
    const c = cutOn(placed({ loud: [], levels: loud, before: 2, after: 4.5 }), words);
    expect(c?.tightOut).toBe(true);
    expect(c?.to).toBeGreaterThanOrEqual(4.4);
    expect(c?.to).toBeLessThanOrEqual(4.5);
    expect(c?.next).toBeCloseTo(7, 1);
  });
  it("is not made on words that are not there", () => {
    const bad = placed({ loud: [[1, 7]] });
    bad.words = bad.words.map((w) => (w ? [w[0], w[1], 0.13] : w));
    expect(cutOn(bad, words)).toBeNull();
    // Heard well, but not the word it ends on.
    const end = placed({ loud: [[1, 7]] });
    end.words[1] = [3.4, 3.8, 0.9];
    end.words[2] = [3.9, 4.4, 0.02];
    expect(cutOn(end, words)).toBeNull();
  });
  it("takes the way a number was said, and not one that leaves a word seconds away", () => {
    const { levels: heard, ...good } = placed({ loud: [[3, 4.5]] });
    const far = { ...good, words: [[0.2, 0.5, 0.5], good.words[1], good.words[2]] } as typeof good;
    const got = bestCut({ at: 0, ways: [far, good], levels: heard }, [words, words]);
    expect(got?.pick).toBe(1);
    expect(bestCut({ at: 0, ways: [far, null], levels: heard }, [words, words])?.cut).toBeNull();
  });
  it("takes a last word that was swallowed, and stops before the next sound", () => {
    const p = placed({
      loud: [
        [3, 4.5],
        [4.7, 5.5],
      ],
      before: 2,
      after: 6,
    });
    p.words.splice(0, 0, [2.6, 2.9, 0.95]);
    p.words[2] = [3.4, 3.8, 0.13];
    p.words[3] = [3.9, 4.4, 0.42];
    const c = cutOn(p, ["worked", ...words]);
    expect(c?.d).toBeCloseTo(4.5, 1);
    expect(c?.z).toBeLessThan(4.72);
  });
  it("does not take a word stretched over what was really said", () => {
    const p = placed({ loud: [[1, 6]] });
    p.words[1] = [3.1, 5.4, 0.14];
    p.words[2] = [5.5, 5.8, 0.9];
    expect(cutOn(p, words)).toBeNull();
  });
  it("does not take a room that never goes quiet for the voice", () => {
    const c = cutOn(placed({ loud: [[1, 9]], before: 2, after: 6 }), words);
    expect(c?.d).toBeCloseTo(4.54, 1);
  });
  it("brings each line up as it is said", () => {
    expect(lineStarts(placed({ loud: [] }), [["and", "then"], ["nothing"]])).toEqual([3, 3.9]);
  });
});

const shot = (o: Record<string, unknown> = {}) =>
  cleanShot({
    src: "yt:aaaaaaaaaaa",
    from: 104.4,
    to: 111,
    who: [{ name: "Samantha LaFave" }],
    caps: [{ t: 0, text: "And then nothing." }],
    ...o,
  }) as Shot;
const at = { a: 104.2, b: 104.5, d: 110.8, z: 111.4 };

describe("a turn placed on its words", () => {
  it("has its voice cut by itself, longer than its picture", () => {
    const v = soundFor(shot({ placed: at }), {}, new Map([["yt:aaaaaaaaaaa", "https://x.org/a"]]))
      .voice as Record<string, number>;
    expect(v).toMatchObject({ from: 104.2, to: 111.4, lead: 0.2 });
    expect(v.down).toBeGreaterThan(0.5);
  });
  it("keeps what was found until it is changed, and is not moved by the older check", () => {
    const s = shot({ placed: at });
    expect(s.placed).toEqual(at);
    const after = settle(s, { words: [], cuts: [], pauses: [[106, 107]] });
    expect([after.from, after.to, after.lost]).toEqual([104.4, 111, undefined]);
    unlearnt(s);
    expect(s.placed).toBeUndefined();
  });
  it("goes the old way when its words were not found, and is named", () => {
    const s = shot({ placed: { ...at, not: true } });
    expect(soundFor(s, {}, new Map([["yt:aaaaaaaaaaa", "https://x.org/a"]])).voice).toBeUndefined();
    expect(cutsLine([s])).toContain("Not found in the sound, so not checked: turn 1");
    expect(cutsLine([shot({ placed: { ...at, tightOut: true, next: 113 } })])).toContain(
      "They talk straight on after turn 1 (at 0:06, next pause 2.2 s later)",
    );
  });
});
