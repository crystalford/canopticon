import { describe, expect, it } from "vitest";
import {
  camAt,
  cleanPlays,
  cleanTakes,
  parseBeats,
  partsFor,
  styleOf,
  wordCues,
} from "../src/clips/commentary";
import { RECORD_JS, renderRecord } from "../src/site/pages/commentary";

const cues = [
  { t0: 0, t1: 3, text: "One." },
  { t0: 3, t1: 6.5, text: "Two." },
  { t0: 6.5, t1: 10, text: "Three." },
];

describe("commentary notes", () => {
  it("places each beat just after its caption line, before the clip, or after it", () => {
    const beats = parseBeats(
      {
        beats: [
          { after: "2", say: "After two." },
          { after: "0", say: "Before." },
          { after: "end", say: "After it ends." },
          { after: "9", say: "No such line." },
          { after: "2", say: "Same place again." },
        ],
      },
      cues,
      10,
    );
    expect(beats.map((b) => b.at)).toEqual([0, 6.65, 10]);
    expect(beats[1]?.say).toBe("After two.");
  });
});

describe("the recording", () => {
  it("keeps takes that are real, in order, inside the clip", () => {
    const t = cleanTakes(
      [
        { clip_at: 5, from: 20, to: 30 },
        { clip_at: 0, from: 0, to: 4 },
        { clip_at: 7, from: 40, to: 40.3 },
        { clip_at: 99, from: 50, to: 55 },
      ],
      10,
    );
    expect(t.map((x) => x.from)).toEqual([0, 20, 50]);
    expect(t[2]?.clip_at).toBe(10);
  });

  it("cuts the clip at each take and puts the takes between", () => {
    const parts = partsFor(
      [
        { clip_at: 0, from: 1, to: 5 },
        { clip_at: 6, from: 10, to: 14 },
        { clip_at: 10, from: 20, to: 22 },
      ],
      10,
      "https://c/wide.mp4",
      "https://c/rec.mp4",
      (i) => (i === 1 ? [{ t0: 0, t1: 1, text: "Hi" }] : []),
    );
    expect(parts.map((p) => `${p.kind} ${p.from}-${p.to}`)).toEqual([
      "me 1-5",
      "clip 0-6",
      "me 10-14",
      "clip 6-10",
      "me 20-22",
    ]);
    expect(parts[2]?.cues?.[0]?.text).toBe("Hi");
  });

  it("makes caption lines from his words, ending at pauses and sentences", () => {
    const w = (word: string, start: number) => ({ word, start, end: start + 0.3 });
    const c = wordCues([
      w("The", 0),
      w("accounts", 0.3),
      w("show", 0.6),
      w("this.", 0.9),
      w("Then", 2.5),
      w("more", 2.8),
    ]);
    expect(c.map((x) => x.text)).toEqual(["The accounts show this.", "Then more"]);
  });
});

describe("the recording page", () => {
  it("shows the notes to edit and the recorder, with no inline script", () => {
    const html = renderRecord(
      {
        id: "a1dc64e112d04d48",
        headline: "Joly on Stellantis",
        clip_start: 100,
        clip_end: 160,
        clip_key: "clips/a.mp4",
      } as never,
      {
        id: "0123456789abcdef",
        clip_id: "a1dc64e112d04d48",
        status: "draft",
        beats: JSON.stringify([{ at: 0, say: "It's the plant's deal." }]),
      } as never,
      {},
    );
    expect(html).toContain("What to say");
    expect(html).toContain("It&#39;s the plant&#39;s deal.");
    expect(html).toContain('<script defer src="/record.js"></script>');
    expect(RECORD_JS).toContain("MediaRecorder");
    expect(html).toContain('name="play" value="clip" checked');
    expect(html).toContain('name="talk" value="full" checked');
    expect(html).not.toContain("Make it again this way");
    // The recorder is valid script.
    expect(() => new Function(RECORD_JS)).not.toThrow();
  });

  it("dresses the pieces for a layout: the camera beside the clip, the clip frozen beside him", () => {
    expect(styleOf(null)).toEqual({ play: "clip", talk: "full" });
    expect(styleOf('{"play":"corner","talk":"split"}')).toEqual({ play: "corner", talk: "split" });
    expect(styleOf({ play: "x" })).toEqual({ play: "clip", talk: "full" });
    const plays = cleanPlays(
      [
        { clip_at: 0, from: 6 },
        { clip_at: 20, from: 40 },
        { clip_at: "x", from: 1 },
      ],
      60,
    );
    expect(plays).toEqual([
      { clip_at: 0, from: 6 },
      { clip_at: 20, from: 40 },
    ]);
    expect(camAt(plays, 0)).toBe(6);
    expect(camAt(plays, 20)).toBe(40);
    expect(camAt(plays, 30)).toBe(50);
    expect(camAt([], 3)).toBeNull();
    const takes = [
      { clip_at: 0, from: 1, to: 5 },
      { clip_at: 20, from: 26, to: 39 },
    ];
    const parts = partsFor(takes, 60, "https://c/w.mp4", "https://c/r.mp4", () => [], {
      style: { play: "corner", talk: "split" },
      plays,
      hide: [
        [0, 3.8],
        [45, 52],
      ],
      stillUrl: "https://c/w.mp4",
    });
    expect(parts.map((p) => p.kind)).toEqual(["me", "clip", "me", "clip"]);
    expect(parts[0]?.still).toEqual({ url: "https://c/w.mp4", at: 0 });
    expect(parts[1]?.cam).toEqual({ url: "https://c/r.mp4", from: 6 });
    expect(parts[1]?.hide).toEqual([[0, 3.8]]);
    expect(parts[2]?.still?.at).toBeCloseTo(19.95);
    expect(parts[3]?.cam).toEqual({ url: "https://c/r.mp4", from: 40 });
    expect(parts[3]?.hide).toEqual([[45, 52]]);
    // The default layout dresses nothing.
    const plain = partsFor(takes, 60, "w", "r", () => [], {
      style: { play: "clip", talk: "full" },
      plays,
      hide: [],
      stillUrl: "w",
    });
    expect(plain.some((p) => p.cam || p.still)).toBe(false);
  });
});
