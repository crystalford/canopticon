import { describe, expect, it } from "vitest";
import {
  CLOSEUP,
  buildVerticalAss,
  closeupX,
  keepParts,
  multiArgs,
  parseSilences,
  remapTime,
  tightened,
  validMulti,
} from "../src/clip/cut";

describe("shortening pauses", () => {
  it("reads silencedetect's lines, an open silence running to the end", () => {
    const err = [
      "[silencedetect @ 0x1] silence_start: 1.5",
      "[silencedetect @ 0x1] silence_end: 3.01 | silence_duration: 1.51",
      "[silencedetect @ 0x1] silence_start: 8.2",
    ].join("\n");
    expect(parseSilences(err, 9)).toEqual([
      [1.5, 3.01],
      [8.2, 9],
    ]);
  });
  it("cuts a long pause to 0.3 s and leaves short ones and the ends alone", () => {
    const keep = keepParts(
      [
        [0, 0.4],
        [1.5, 3],
        [5, 5.4],
        [8.5, 9],
      ],
      9,
    );
    expect(keep).toEqual([
      [0, 1.65],
      [2.85, 9],
    ]);
  });
  it("moves captions with the cut and shortens the total", () => {
    const t = tightened({
      url: "https://x",
      segments: [
        {
          start_s: 10,
          duration_s: 9,
          keep: [
            [0, 1.65],
            [2.85, 9],
          ],
        },
      ],
      cues: [
        { t0: 0, t1: 1.5, text: "one" },
        { t0: 3, t1: 8, text: "two" },
      ],
      layout: "closeup",
    });
    expect(t.removed).toBeCloseTo(1.2);
    expect(t.total).toBeCloseTo(7.8);
    expect(t.req.cues[1]).toMatchObject({ t0: 1.8, t1: 6.8 });
    expect(remapTime(2, [[1.65, 2.85]])).toBeCloseTo(1.65);
  });
  it("selects the kept parts of picture and sound together", () => {
    const a = multiArgs(
      {
        url: "https://x",
        segments: [
          {
            start_s: 10,
            duration_s: 9,
            keep: [
              [0, 1.65],
              [2.85, 9],
            ],
          },
        ],
        cues: [],
        layout: "closeup",
        focus_x: 0.5,
      },
      "/o.mp4",
      null,
    ).join(" ");
    expect(a).toContain("select='between(t,0.000,1.650)+between(t,2.850,9.000)'");
    expect(a).toContain("aselect='between(t,0.000,1.650)+between(t,2.850,9.000)'");
  });
});

describe("the close-up", () => {
  it("keeps its window inside the frame", () => {
    expect(closeupX(0.5)).toBe(656);
    expect(closeupX(0)).toBe(0);
    expect(closeupX(1)).toBe(1312);
  });
  it("is accepted with its focus and crops 9:16 at 1080×1920", () => {
    const r = validMulti({
      url: "https://x",
      segments: [{ start_s: 0, duration_s: 20 }],
      layout: "closeup",
      focus_x: 2,
      tighten: true,
    });
    if (typeof r === "string") throw new Error(r);
    expect(r).toMatchObject({ layout: "closeup", focus_x: 1, tighten: true });
    const a = multiArgs(r, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain("scale=1920:1080");
    expect(a).toContain("crop=608:1080:1312:0,scale=1080:1920");
  });
  it("puts the captions below the face", () => {
    const ass = buildVerticalAss([{ t0: 0, t1: 2, text: "Hello there" }], "A headline", 5, "", {
      closeup: true,
    });
    expect(ass).toContain(`,${CLOSEUP.capTop},1`);
  });
});
