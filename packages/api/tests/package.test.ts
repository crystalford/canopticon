import { describe, expect, it } from "vitest";
import {
  type CardOffer,
  type Footage,
  bounds,
  packageParts,
  parseShots,
  sentencesOf,
  topOf,
} from "../src/clips/package";
import { paragraphsOf } from "../src/site/pages/package";

const words = (text: string, t0 = 0, gap = 0.4) =>
  text.split(" ").map((word, i) => ({ word, start: t0 + i * gap, end: t0 + i * gap + 0.3 }));

describe("the news package", () => {
  it("takes the top of a piece, without its marks", () => {
    expect(
      topOf(
        'Ottawa paid <q doc="x">first</q> [3]. See [the file](/files/x).\n\n**Two** points.\n\n## One\nMore.',
      ),
    ).toBe("Ottawa paid first. See the file.\n\nTwo points.");
    expect(paragraphsOf("One two.\n\n  Three\nfour. \n\n")).toEqual(["One two.", "Three four."]);
  });

  it("hears his words as sentences", () => {
    const ws = [...words("Ottawa paid first. It held the money."), ...words("Then it waited.", 10)];
    const s = sentencesOf(ws);
    expect(s.map((x) => x.text)).toEqual([
      "Ottawa paid first.",
      "It held the money.",
      "Then it waited.",
    ]);
    expect(s[2]?.t0).toBe(10);
    expect(bounds(s, 20)[0]).toBeCloseTo(0);
    expect(bounds(s, 20).length).toBe(4);
    // Quiet after the last word, and never past the recording.
    expect(bounds([{ n: 1, t0: 1, t1: 5, text: "x" }], 20).at(-1)).toBeCloseTo(6.2);
    expect(bounds([{ n: 1, t0: 1, t1: 5, text: "x" }], 5.5).at(-1)).toBeCloseTo(5.5);
  });

  const spoken = [
    { n: 1, t0: 0, t1: 3, text: "Tonight, Stellantis." },
    { n: 2, t0: 3.5, t1: 7, text: "The minister was asked." },
    { n: 3, t0: 7.5, t1: 10, text: "The record says otherwise." },
    { n: 4, t0: 10.5, t1: 13, text: "The deadline is Friday." },
  ];
  const footage: Footage[] = [
    {
      n: 1,
      id: "a".repeat(16),
      headline: "Joly on Stellantis",
      seconds: 60,
      cues: [
        { t: 2, end: 5, text: "We will get to a deal." },
        { t: 5, end: 9, text: "Every dollar is protected." },
      ],
      media: "https://parlvu/x.m3u8",
      start: 1000,
    },
  ];
  const cards: CardOffer[] = [{ n: 1, quote: "No funds disbursed.", who: "ISED, 2026" }];

  it("checks the plan: every sentence once, in order, his face first and last", () => {
    const plan = parseShots(
      {
        shots: [
          { first: 1, last: 1, show: "footage", clip: 1, at: 4 },
          { first: 2, last: 2, show: "footage", clip: 1, at: 10 },
          { first: 3, last: 3, show: "card", card: 1 },
          { first: 9, last: 9, show: "card", card: 7 },
        ],
        soundbites: [
          { after: 2, clip: 1, first: 1, last: 2 },
          { after: 2, clip: 1, first: 1, last: 1 },
          { after: 4, clip: 1, first: 1, last: 2 },
        ],
      },
      spoken,
      footage,
      cards,
    );
    expect(plan.shots.map((s) => s.show)).toEqual(["me", "footage", "card", "me"]);
    expect(plan.shots.map((s) => s.sentences)).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ]);
    expect(plan.soundbites).toEqual([{ after: 2, clip: 1, first: 1, last: 2 }]);
  });

  it("cuts his voice at the pauses, footage under it, a soundbite after its sentence", () => {
    const plan = parseShots(
      {
        shots: [
          { first: 1, last: 1, show: "me" },
          { first: 2, last: 2, show: "footage", clip: 1, at: 10 },
          { first: 3, last: 3, show: "card", card: 1 },
          { first: 4, last: 4, show: "me" },
        ],
        soundbites: [{ after: 2, clip: 1, first: 1, last: 2 }],
      },
      spoken,
      footage,
      cards,
    );
    const ws = words(
      "Tonight Stellantis the minister was asked the record says otherwise the deadline is Friday",
      0,
      1,
    );
    const parts = packageParts(
      spoken,
      plan,
      footage,
      cards,
      "https://x/rec.mp4",
      (id) => `https://x/clip/${id}.mp4`,
      ws,
      14,
    );
    expect(parts.map((p) => p.kind)).toEqual(["me", "over", "clip", "me", "me"]);
    const over = parts[1];
    expect(over?.url).toBe("https://parlvu/x.m3u8");
    expect(over?.from).toBe(1010);
    expect(over?.voice).toEqual({ url: "https://x/rec.mp4", from: 3.25 });
    expect(parts[2]).toMatchObject({ kind: "clip", from: 1.8, to: 9.4 });
    expect(parts[3]?.card?.quote).toBe("No funds disbursed.");
    // His recording is used once, in order, with no gaps.
    const mine = parts
      .filter((p) => p.kind !== "clip")
      .map((p) => [p.voice?.from ?? p.from, p.to - p.from + (p.voice?.from ?? p.from)]);
    for (let i = 1; i < mine.length; i++) expect(mine[i]?.[0]).toBeCloseTo(mine[i - 1]?.[1] ?? 0);
  });
});
