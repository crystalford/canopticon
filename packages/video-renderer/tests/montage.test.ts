import { describe, expect, it } from "vitest";
import {
  FPS,
  TAIL_FRAMES,
  allCuts,
  parseCuts,
  pausesIn,
  validJoin,
  validShot,
} from "../src/clip/montage";

const shot = { url: "https://example.org/a.mp4", from: 10, to: 14.5, layout: "vertical" };

describe("a montage's shot", () => {
  it("is refused without an https recording, an order or a sane length", () => {
    expect(validShot({ ...shot, url: "http://example.org/a.mp4" })).toMatch(/https/);
    expect(validShot({ ...shot, to: 9 })).toMatch(/start to its end/);
    expect(validShot({ ...shot, to: 200 })).toMatch(/at most/);
  });

  it("counts its frames, and holds the last picture of the last shot", () => {
    const v = validShot({ ...shot, last: true });
    if (typeof v === "string") throw new Error(v);
    expect(v.frames).toBe(4.5 * FPS);
    expect(v.tail).toBe(TAIL_FRAMES);
  });

  it("keeps words, names and figures inside the shot and drops empty ones", () => {
    const v = validShot({
      ...shot,
      caps: [{ t: 99, text: " So that’s a very important question. " }],
      who: [
        { t: 0, name: "" },
        { t: 1, name: "Mélanie Joly", role: "Industry Minister. CPAC" },
      ],
      track: {
        ask: "How many jobs?",
        pops: [{ t: 2, value: "2,000", label: "at least" }, { t: 3 }],
      },
      frame: { cx: 7, z: 0, y: [0, 0.8] },
    });
    if (typeof v === "string") throw new Error(v);
    expect(v.caps).toEqual([{ t: 4.5, text: "So that’s a very important question." }]);
    expect(v.who).toHaveLength(1);
    expect(v.track?.pops).toEqual([{ t: 2, value: "2,000", label: "at least" }]);
    expect(v.frame).toMatchObject({ cx: 1, z: 1, y: [0, 0.8], whole: false });
  });

  it("leaves the question off when there is none, and a colour that is not one", () => {
    const over = [
      { t: 1, s: 99, url: "https://x/b.mp4", from: 3, credit: "CTV News" },
      { t: 1, s: 2, url: "file:///etc/passwd", from: 3 },
    ];
    const film = validShot({
      ...shot,
      over,
      look: { film: true },
      card: { big: "x", black: true },
    });
    if (typeof film === "string") throw new Error(film);
    expect(film.over).toHaveLength(1);
    expect(film.over?.[0]?.s).toBeCloseTo(shot.to - shot.from - 1);
    expect(film.look).toEqual({ film: true });
    expect(film.card?.black).toBe(true);
    const v = validShot({ ...shot, track: { ask: "" }, look: { accent: [300, 0, 0] } });
    if (typeof v === "string") throw new Error(v);
    expect(v.track).toBeUndefined();
    expect(v.look).toEqual({});
  });
});

describe("the camera's changes", () => {
  it("are read from ffmpeg, leaving out ones at the ends or on top of another", () => {
    const err = ["0.2", "2.4", "2.6", "7.9", "9.8"]
      .map((t) => `[Parsed_showinfo_2 @ 0x1] n: 1 pts: 1 pts_time:${t} duration: 1`)
      .join("\n");
    expect(parseCuts(err, 10)).toEqual([2.4, 7.9]);
  });
});

describe("round a turn", () => {
  it("every change of camera counts, those by its ends too", () => {
    const err = ["0", "0.2", "0.25", "9.8"].map((t) => `pts_time:${t} x`).join("\n");
    expect(allCuts(err)).toEqual([0.2, 9.8]);
  });
  it("finds where it falls quiet, over a room that is never silent", () => {
    const rate = 1000;
    const x = new Float32Array(4 * rate).map((_, i) => {
      const t = i / rate;
      const talking = (t > 0.5 && t < 1.9) || (t > 2.3 && t < 3.4);
      return (talking ? 0.3 : 0.01) * Math.sin(i * 1.7);
    });
    const p = pausesIn(x, rate);
    expect(p).toHaveLength(3);
    expect(p[1]?.[0]).toBeCloseTo(1.9, 1);
    expect(p[1]?.[1]).toBeCloseTo(2.3, 1);
    expect(pausesIn(new Float32Array(0))).toEqual([]);
  });
});

describe("the join", () => {
  it("takes shots in order with the music asked for, or the steady one", () => {
    const j = validJoin({
      music: "thrash",
      shots: [{ url: "https://example.org/1.mp4", frames: 90, card: true, chapter: true }],
    });
    if (typeof j === "string") throw new Error(j);
    expect(j.music).toBe("steady");
    expect(j.shots[0]).toMatchObject({ frames: 90, card: true, chapter: true, tail: 0 });
    const dark = validJoin({
      music: "dark",
      shots: [{ url: "https://x/a.mp4", frames: 90, peak: true, scene: true, tick: true }],
    });
    expect(dark).toMatchObject({ music: "dark", shots: [{ peak: true, scene: true, tick: true }] });
    expect(validJoin({ shots: [] })).toMatch(/1 to/);
    expect(validJoin({ shots: [{ url: "file:///etc/passwd" }] })).toMatch(/https/);
  });
});
