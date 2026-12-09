import { describe, expect, it } from "vitest";
import { cleanTakes, parseBeats, partsFor, wordCues } from "../src/clips/commentary";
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
  });
});
