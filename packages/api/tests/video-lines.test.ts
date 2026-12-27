import { describe, expect, it } from "vitest";
import { cutSpans, phrasesOf, shareOut } from "../src/clips/lines";

/** Words spoken from a moment, 0.3 s each, 0.05 s apart. */
const say = (text: string, t0: number) =>
  text.split(" ").map((word, i) => ({
    word,
    start: t0 + i * 0.35,
    end: t0 + i * 0.35 + 0.3,
  }));
const LINES = [
  "Tenfold is his number. The Cyber Centre put out its own report the same day, and I could not find a tenfold in it.",
  "So what are you supposed to do? The checklist says keep some small bills and print your records.",
  "This advice goes back to at least 2012. What changed is the reason they are giving it.",
];

describe("one recording for every part", () => {
  it("shares out a loose reading, his asides left out", () => {
    const words = [
      ...say("okay part one", 0),
      ...say(
        "Tenfold, that's his number. The Cyber Centre report came out the same day and I looked, there's no tenfold in it.",
        3,
      ),
      ...say("okay next", 14),
      ...say("So what do you do? Their checklist says small bills, print your records.", 17),
      ...say("They've been saying this since 2012 at least. What changed is the reason.", 26),
      ...say("and cut", 34),
    ];
    const got = shareOut(LINES, words);
    expect(got.map((s) => s && Math.round(s.from))).toEqual([3, 17, 26]);
    expect(got[0]?.to).toBeLessThan(14);
    expect(got[2]?.to).toBeLessThan(34);
  });

  it("takes the last time he said it", () => {
    const words = [
      ...say("Tenfold is his number. The Cyber", 1),
      ...say(
        "Tenfold is his number. The Cyber Centre put out its own report and I could not find a tenfold in it.",
        6,
      ),
      ...say("So what are you supposed to do? The checklist says keep some small bills.", 18),
    ];
    const got = shareOut(LINES, words);
    expect(got[0]?.from).toBeCloseTo(6);
    expect(got[1]?.from).toBeCloseTo(18);
    expect(got[2]).toBeNull();
  });

  it("finds the one part said again in a second file, whichever it is", () => {
    const got = shareOut(
      LINES,
      say("This advice goes back to 2012 and what changed is the reason they give.", 1),
    );
    expect(got.map(Boolean)).toEqual([false, false, true]);
  });

  it("gives a part with nothing written what fits no other", () => {
    const words = [
      ...say("Tenfold is his number and I could not find a tenfold in the report.", 1),
      ...say("Honestly watching him squirm there told me everything about this interview.", 9),
      ...say("This advice goes back to at least 2012. What changed is the reason.", 18),
    ];
    const got = shareOut([LINES[0] ?? "", "", LINES[2] ?? ""], words);
    expect(got.map((s) => s && Math.round(s.from))).toEqual([1, 9, 18]);
  });

  it("cuts long silences out of a part and keeps a breath at its ends", () => {
    const words = [
      ...say("One two three four.", 1),
      ...say("Five six seven.", 6),
      ...say("Next part", 9),
    ];
    const spans = cutSpans({ from: 1, to: 6 + 0.7 + 0.3 }, words);
    expect(spans).toHaveLength(2);
    expect(spans[0]?.from).toBeCloseTo(0.8);
    expect(spans[0]?.to).toBeCloseTo(2.7);
    expect(spans[1]?.from).toBeCloseTo(5.65);
    expect(spans[1]?.to).toBeCloseTo(7.4);
    expect(phrasesOf(words)).toHaveLength(3);
  });
});
