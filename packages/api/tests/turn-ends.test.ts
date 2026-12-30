// Where a turn starts and ends (2026-12-29, from the author's notes on the Cuba
// film). The seconds are the ones that went wrong there, or close to them.

import { describe, expect, it } from "vitest";
import type { Word } from "../src/clips/align";
import {
  type MontagePlan,
  type Shot,
  checksOn,
  cleanShot,
  covers,
  editShot,
  nearEnough,
  requestsOf,
  snug,
} from "../src/clips/montage-make";
import { type Around, cutShort, endsIn, settle } from "../src/clips/turn-ends";

const say = (text: string, at: number, each = 0.33): Word[] =>
  text
    .split(" ")
    .map((word, i) => ({ word, start: at + i * each, end: at + i * each + each - 0.03 }));
const shot = (o: Partial<Shot> = {}): Shot => ({
  id: "s1234567",
  kind: "said",
  src: "un:one",
  from: 100,
  to: 105,
  day: "2026-12-29",
  who: [{ t: 0, name: "Denmark", role: "UN Web TV" }],
  caps: [{ t: 0, text: "It was not in line with international law," }],
  frame: { cx: 0.5 },
  heard: true,
  seen: true,
  ...o,
});
const around = (o: Partial<Around> = {}): Around => ({ words: [], cuts: [], pauses: [], ...o });
const film = (shots: Shot[]): MontagePlan => ({
  title: "x",
  dek: "",
  story: "",
  ask: "",
  line: false,
  music: "dark",
  film: true,
  post: "",
  background: "",
  shots,
});

describe("the last word", () => {
  const caps = [
    { t: 0, text: "It was not in line with international law," },
    { t: 2.6, text: "and constitutes a dangerous precedent." },
  ];
  // Fourteen words, from 100.2 to 104.8; the turn was cut at 103.6.
  const words = say(
    "It was not in line with international law and constitutes a dangerous president. Under the charter",
    100.2,
  );
  it("is kept, though the turn's times stop short of it and a machine spelled it another way", () => {
    const s = settle(
      shot({ caps, to: 103.6 }),
      around({
        words,
        pauses: [
          [99.4, 100.15],
          [104.52, 104.8],
        ],
      }),
    );
    expect(s.to).toBeGreaterThan(104.52);
    expect(s.to).toBeLessThan(104.8);
    expect(s.lost).toBeUndefined();
    expect(s.tail).toEqual(["dangerous", "president"]);
  });
  it("is found by its place, and never runs on into the next sentence", () => {
    const e = endsIn(caps.map((c) => c.text).join(" "), words, 100);
    expect(words[e?.last ?? 0]?.word).toBe("president.");
  });
  it("is not followed by the first word of what comes next", () => {
    const s = settle(
      shot({ caps: caps.slice(1), from: 101.9, to: 105.4 }),
      around({
        words: say("and constitutes a dangerous precedent. Under the charter disputes", 102),
      }),
    );
    expect(s.to).toBeLessThan(103.66);
  });
  it("and the first are not somebody else's, said just before", () => {
    const heard = [
      ...say("Well, when did you learn", 98.8, 0.25),
      ...say("Well, we know, we have a lot of pictures that you'll never have.", 100.8, 0.25),
    ];
    const text = "Well, we know. We have a lot of pictures that you'll never have.";
    // As it went wrong: the first word matched the question's.
    const e = endsIn(text, heard, 100.6);
    expect(heard[e?.first ?? 0]?.start).toBeGreaterThan(100.7);
    const from = settle(
      shot({ from: 100.7, to: 104.5, caps: [{ t: 0, text }] }),
      around({ words: heard, pauses: [[100.05, 100.78]] }),
    ).from;
    expect(from).toBeGreaterThan(100.5);
  });
  it("is kept when a phrase is begun twice", () => {
    const heard = say(
      "but very powerful. They had a lot of, they had a lot of bite. Yes, ma'am.",
      100,
    );
    const text = "but very powerful. They had a lot of bite.";
    const e = endsIn(text, heard, 100);
    expect(heard[e?.last ?? 0]?.word).toBe("bite.");
    // Not heard at all: the sentence is heard out, and it is said.
    const other = endsIn(text.replace("bite", "zing"), heard, 100);
    expect(other).toMatchObject({ whole: false });
    expect(heard[other?.last ?? 0]?.word).toBe("bite.");
  });
  it("and the first, drawn out over somebody else's question, go by the time given", () => {
    const heard = [
      { word: "Well,", start: 100.8, end: 102.2 },
      ...say("we know, we have a lot of pictures that you'll never have.", 102.9, 0.25),
    ];
    const s = settle(
      shot({
        from: 102.6,
        to: 106,
        caps: [{ t: 0, text: "Well, we know. We have a lot of pictures that you'll never have." }],
      }),
      around({
        words: heard,
        pauses: [
          [100.4, 100.75],
          [102.35, 102.72],
        ],
      }),
    );
    expect(s.from).toBeGreaterThan(102.4);
  });
  it("is waited for when he pauses before it", () => {
    // As heard: "way" to 102.9, quiet to 104.08, and the word drawn out over it.
    const heard = [
      ...say("We may go all the way", 101, 0.3),
      { word: "strategically", start: 102.9, end: 104.6 },
      ...say("we didn't have to.", 104.65, 0.3),
    ];
    const s = settle(
      shot({
        from: 100.9,
        to: 104.5,
        caps: [{ t: 0, text: "We may go all the way strategically." }],
      }),
      around({ words: heard, pauses: [[102.88, 104.08]] }),
    );
    expect(s.to).toBeGreaterThan(104.95);
    expect(s.to).toBeLessThan(105.4);
  });
  it("is said to be missing where it was not heard", () => {
    expect(settle(shot({ caps }), around({ words: say("nothing like it at all", 100) })).lost).toBe(
      true,
    );
  });
  it("moves what is over the turn with its end, and leaves a joined end alone", () => {
    const long = shot({ caps, to: 103.6, over: [{ t: 1, s: 2.6, src: "yt:b", from: 9 }] });
    const a = around({ words, pauses: [[104.52, 104.8]] });
    const s = settle(long, a);
    const o = s.over?.[0];
    expect((o?.t ?? 0) + (o?.s ?? 0)).toBeCloseTo(s.to - s.from, 2);
    expect(settle(long, a, { after: true }).to).toBe(103.6);
  });
  it("stays where he put it by hand, but not in the middle of a word", () => {
    const s = editShot(shot({ caps, to: 104.8, ended: true, tail: ["x"] }), { to: "103.1" });
    expect(s).toMatchObject({ trim: true });
    expect(s.ended).toBeUndefined();
    const a = around({ words, pauses: [[103.4, 103.6]] });
    expect(settle(s, a).to).toBeLessThan(103.61);
    expect(settle(s, a).to).toBeGreaterThan(103.4);
  });
});

describe("a change of camera by a turn's end", () => {
  const said = { caps: [{ t: 0, text: "It was a direct threat to our homeland." }] };
  const words = say("It was a direct threat to our homeland. The attack marks", 100.1, 0.4);
  it("is where the turn ends, once they have finished", () => {
    // They are done at 103.27; the anchor is up at 103.9.
    const s = settle(
      shot({ ...said, to: 104.5 }),
      around({ words: words.slice(0, 8), cuts: [103.9], pauses: [[103.27, 104.6]] }),
    );
    expect(s.to).toBeCloseTo(103.83, 2);
    expect(s.cutOut).toBeUndefined();
    expect(s.after).toBeCloseTo(0.07, 2);
  });
  it("is covered when they are still talking: by the next picture, or the last one held", () => {
    const a = settle(shot({ ...said, to: 103.4 }), around({ words, cuts: [102.6] }));
    expect(a.cutOut).toBeCloseTo(2.6, 2);
    const next = shot({ id: "s2222222", src: "un:two", from: 50, to: 55, before: 2 });
    const c = covers(film([a, next]), 0, new Set([0]));
    expect(c.foot).toMatchObject({ src: "un:two" });
    // Its picture is up already, so it is not led in to again.
    const r = requestsOf(film([a, next]), "wide");
    expect(r[0]?.over?.at(-1)?.src).toBe("un:two");
    expect(r[1]?.over).toBeUndefined();
    // One that opens on other footage has no picture of its own to lend.
    const other = { ...next, over: [{ t: 0, s: 3, src: "yt:b", from: 1 }] };
    expect(covers(film([a, other]), 0, new Set([0])).foot).toMatchObject({ hold: true });
    const held = film([a, { ...next, before: 0.1 }]);
    expect(covers(held, 0, new Set([0])).foot).toMatchObject({ src: "un:one", hold: true });
    expect(checksOn(held).some((x) => /just before they finish/.test(x.line))).toBe(true);
  });
  it("at the start is covered by the picture before it, or its own next one", () => {
    const b = settle(
      shot({ ...said, id: "s2222222", from: 100, to: 103.5 }),
      around({ words, cuts: [100.9], pauses: [[99.5, 100.08]] }),
    );
    expect(b.cutIn).toBeCloseTo(0.9, 2);
    const a = shot({ src: "un:zoom", after: 2 });
    expect(requestsOf(film([a, b]), "wide")[1]?.over?.[0]).toMatchObject({
      t: 0,
      src: "un:zoom",
      s: b.cutIn,
    });
    // Nothing steady to borrow: its own picture from after the change.
    expect(requestsOf(film([{ ...a, after: 0.3 }, b]), "wide")[1]?.over?.[0]).toMatchObject({
      src: "un:one",
      from: 100.9,
    });
  });
  it("before they start is left out", () => {
    const s = settle(
      shot({ ...said, from: 99.2, to: 103.6 }),
      around({ words, cuts: [99.8], pauses: [[98, 100.08]] }),
    );
    expect(s.from).toBeCloseTo(99.82, 2);
    expect(s.cutIn).toBeUndefined();
  });
});

describe("what is over a voice", () => {
  const o = (t: number, s: number) => ({ t, s, src: "yt:b", from: 20 });
  it("leaves no scrap of the voice's own picture", () => {
    expect(snug([o(0.4, 2), o(2.6, 1)], 4)).toMatchObject([
      { t: 0, s: 2.6, from: 19.6 },
      { t: 2.6, s: 1.4 },
    ]);
    // A real return to them is left.
    expect(snug([o(1, 1)], 4)).toMatchObject([{ t: 1, s: 1 }]);
  });
  it("is asked for when whoever is talking is not in the picture", () => {
    const wide = shot({ away: [[0.8, 5]], ended: true });
    const line = /not in the picture for 4 seconds/;
    expect(checksOn(film([wide])).some((c) => line.test(c.line))).toBe(true);
    const over = [{ t: 0.8, s: 4.2, src: "yt:b", from: 1 }];
    expect(checksOn(film([{ ...wide, over }])).some((c) => line.test(c.line))).toBe(false);
    const box = (ymin: number, ymax: number) => ({
      label: "person",
      score: 0.9,
      box: { xmin: 0, xmax: 50, ymin, ymax },
    });
    expect(nearEnough([box(200, 300)], 540)).toBe(false);
    expect(nearEnough([box(100, 500)], 540)).toBe(true);
  });
});

it("a card that asks a question is pointed out", () => {
  const card = shot({ kind: "card", card: { big: "Was the US right?", small: "" }, caps: [] });
  expect(checksOn(film([card])).some((c) => /question on a card/.test(c.line))).toBe(true);
});

it("what was learnt is kept with the turn, and only that", () => {
  const s = shot({
    ended: true,
    after: 1.2,
    cutIn: 0.8,
    tail: ["our", "homeland"],
    away: [[1, 2]],
  });
  expect(cleanShot({ ...s })).toMatchObject({
    ended: true,
    after: 1.2,
    cutIn: 0.8,
    tail: ["our", "homeland"],
    away: [[1, 2]],
  });
  expect(cleanShot({ ...s, ended: "yes" })).not.toHaveProperty("tail");
});

it("the finished film is heard, and a turn without its last word is named", () => {
  const heard = [...say("in line with international law", 0), ...say("we may go strategically", 5)];
  const t = [
    { id: "a", tail: ["dangerous", "precedent"], at: 0, end: 2 },
    { id: "b", tail: ["way", "strategically"], at: 5, end: 6.4 },
    { id: "c", tail: [], at: 6.4, end: 8 },
  ];
  expect(cutShort(t, heard)).toEqual(["a"]);
});
