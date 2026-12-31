import { describe, expect, it } from "vitest";
import {
  FPS,
  TAIL_FRAMES,
  cutsIn,
  inner,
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

/** Frames of 64 by 36, each a flat grey with a little noise. */
const film = (greys: number[]) => {
  const N = 64 * 36 * 3;
  const x = new Uint8Array(greys.length * N);
  greys.forEach((g, k) => {
    for (let i = 0; i < N; i++) x[k * N + i] = g + ((i * 7 + k * 13) % 3);
  });
  return x;
};
const run = (g: number, n: number) => Array.from({ length: n }, () => g);

describe("the camera's changes", () => {
  it("are found between two dark pictures, and when mixed over two frames", () => {
    expect(cutsIn(film([...run(20, 30), ...run(34, 30)]))).toEqual([1]);
    expect(cutsIn(film([...run(20, 30), 32, ...run(44, 30)]))).toEqual([1]);
  });
  it("are not a flash, or a picture that slowly brightens", () => {
    expect(cutsIn(film([...run(20, 30), 90, ...run(20, 30)]))).toEqual([]);
    expect(cutsIn(film(Array.from({ length: 60 }, (_, i) => 20 + i * 3)))).toEqual([]);
  });
  it("count as shots of their own only well inside", () => {
    expect(inner([0.2, 2.4, 2.6, 7.9, 9.8], 10)).toEqual([2.4, 7.9]);
  });
});

describe("round a turn", () => {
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

  it("takes what a line he reads puts on screen, and drops what it cannot draw", () => {
    const shot = (x: object) =>
      validShot({ url: "https://x.example/a.mp4", from: 0, to: 4, mine: true, ...x }) as Record<
        string,
        unknown
      >;
    expect(
      shot({
        look: { film: true, style: "ink" },
        beat: { at: 2, of: 9 },
        quote: { text: "for life", who: "The Code", before: "liable" },
      }),
    ).toMatchObject({
      look: { film: true, style: "ink" },
      beat: { at: 2, of: 9 },
      quote: { before: "liable" },
    });
    expect(shot({ look: { film: true, style: "amber" } }).look).toEqual({ film: true });
    expect(
      shot({ board: { kind: "said", text: "We need it", mark: "need", who: "A" } }).board,
    ).toEqual({ kind: "said", text: "We need it", mark: "need", who: "A" });
    expect(
      shot({ board: { kind: "timeline", items: [{ when: "2024", text: "one" }] } }).board,
    ).toBeUndefined();
    expect(shot({ board: { kind: "versus", left: { text: "a" } } }).board).toBeUndefined();
  });
});
