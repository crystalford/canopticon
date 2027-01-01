import { describe, expect, it } from "vitest";
import type { Word } from "../src/clips/align";
import { type Shot, requestsOf, soundFor } from "../src/clips/montage-make";
import { isSpoken, laidSpoken, linesAt, wordsShown } from "../src/clips/spoken";
import type { StackPlan, StackTake } from "../src/clips/stack";
import { shownBy } from "../src/clips/writer";
import { SAY_JS } from "../src/site/pages/say-js";

const words = (text: string, from = 0.4, gap = 0.3): Word[] =>
  text.split(" ").map((word, i) => ({ word, start: from + i * gap, end: from + i * gap + 0.25 }));
const turn = (id: string, from: number): Shot => ({
  id,
  kind: "said",
  src: "cpac:x",
  from,
  to: from + 6,
  day: "2026-12-30",
  who: [{ t: 0, name: "Doug Ford", role: "Premier" }],
  caps: [{ t: 0, text: "We have more than any other city." }],
  frame: { cx: 0.5 },
  heard: true,
  seen: true,
});
const SAY = "Any major city? He gives no source for that, and none was found.";
const plan = {
  title: "T",
  story: "",
  parts: [
    { id: "saaaaaaaa", kind: "turn", shot: turn("saaaaaaaa", 100) },
    { id: "line1", kind: "you", say: SAY, look: "pause" },
    { id: "sbbbbbbbb", kind: "turn", shot: turn("sbbbbbbbb", 200) },
    { id: "line2", kind: "you", say: "So where is it from?", look: "pause" },
  ],
  recs: [{ key: "k", mime: "audio/webm", at: "", heard: true }],
  spoken: true,
  mt: { ask: "", line: false, music: "dark", film: true },
} as unknown as StackPlan;
const takes: StackTake[] = [{ part: "line1", rec: 0, from: 0.4, to: 4.6 }];
const heard = words(SAY);
const lay = (waiting = false, w = heard, t = takes) =>
  laidSpoken(
    plan,
    t,
    () => w,
    (n) => `https://x/${n}.webm`,
    waiting,
  );

describe("a video read into a microphone", () => {
  it("is one film of clips and his lines, over the picture that was speaking", () => {
    const { shots } = lay().plan;
    expect(shots.map((s) => !!s.mine)).toEqual([false, true, false]);
    const his = shots[1] as Shot;
    expect(his.src).toBe("cpac:x");
    expect(his.from).toBe(106);
    // "definitely not my words and then my name": the picture dims, no more.
    expect([his.who, his.caps]).toEqual([[], []]);
    expect(soundFor(his, {}, new Map([["cpac:x", "https://cpac"]])).voice).toMatchObject({
      url: "https://x/0.webm",
      his: true,
    });
  });
  it("says when each line of his is heard", () => {
    const at = linesAt(lay(), plan.parts).get("line1");
    expect(at?.at).toBe(6);
    expect(at?.to).toBeGreaterThan(9);
  });
  it("opens on him, over the picture of whoever is about to speak", () => {
    const opens = {
      ...plan,
      parts: [{ id: "line0", kind: "you", say: "Hi.", look: "pause" }, ...plan.parts],
    };
    const { shots } = laidSpoken(
      opens as StackPlan,
      [{ part: "line0", rec: 0, from: 0.4, to: 4.6 }],
      () => heard,
      () => "https://x/0.webm",
    ).plan;
    expect(shots[0]?.mine).toBeTruthy();
    expect(shots[0]?.src).toBe("cpac:x");
    expect(shots[0]?.to).toBeLessThanOrEqual(100.01);
  });
  it("keeps a place for a line not read, and leaves it out of the film", () => {
    expect(lay(true).plan.shots.map((s) => s.mine?.url)).toEqual([
      undefined,
      "https://x/0.webm",
      undefined,
      "",
    ]);
    expect(lay().plan.shots).toHaveLength(3);
  });
  it("draws the clips the same before and after he reads, so none is drawn twice", () => {
    const all = [...takes, { part: "line2", rec: 0, from: 0.4, to: 1.6 }];
    const before = requestsOf(lay(true, heard, []).plan, "wide");
    const after = requestsOf(lay(false, heard, all).plan, "wide");
    expect(after[0]).toEqual(before[0]);
    expect(after[2]).toEqual(before[2]);
  });
  it("takes a long pause out without the picture jumping", () => {
    const w = [
      ...words("Any major city?"),
      ...words("He gives no source for that, and none was found.", 5),
    ];
    const his = lay(false, w, [{ part: "line1", rec: 0, from: 0.4, to: 8 }]).plan.shots.filter(
      (s) => s.mine,
    );
    expect(his).toHaveLength(2);
    expect(his[1]?.join).toBe(true);
    expect(his[0]?.holds).toBe(true);
    expect(his[1]?.from).toBeCloseTo(his[0]?.to ?? 0, 2);
  });
  it("shows his line as written when he read it, and as heard when he did not", () => {
    const misheard = words(SAY.replace("source", "sauce"));
    expect(
      wordsShown(SAY, misheard, 72)
        .map((c) => c.text)
        .join(" "),
    ).toBe(SAY);
    const own = words("I just do not buy that at all, sorry.");
    expect(
      wordsShown(SAY, own, 72)
        .map((c) => c.text)
        .join(" "),
    ).toContain("not buy that");
  });
  it("does not put a misheard number on the screen when he read the line", () => {
    const say =
      "Toronto is up forty-five percent from last year, and still under the 149 it had in 2024.";
    const got = words(
      "Toronto is up 45% from last year, and still under the 140 night had in 2024.",
    );
    expect(
      wordsShown(say, got, 72)
        .map((c) => c.text)
        .join(" "),
    ).toBe(say);
  });
  it("is made the other way when a cut clip or a camera is in it", () => {
    expect(isSpoken(plan)).toBe(true);
    expect(isSpoken({ ...plan, recs: [{ key: "k", mime: "video/mp4", at: "" }] })).toBe(false);
  });
});

describe("what a line puts on screen", () => {
  const src = [
    { title: "Police", url: "https://p", text: "There were 98 in 2024 and 59 in 2026." },
  ];
  const chart = (text: string, value = 98) => ({
    kind: "chart",
    title: "Peel",
    items: [
      { label: "2024", value, text },
      { label: "2026", value: 59, text: "59" },
    ],
  });
  it("keeps a chart whose figures are in a source, drawn to the figures shown", () => {
    const s = shownBy(chart("98", 9.8), src, "");
    expect(s?.kind === "chart" && s.items.map((i) => i.value)).toEqual([98, 59]);
  });
  it("drops a figure or words no source has", () => {
    expect(shownBy(chart("131", 131), src, "")).toBeNull();
    expect(
      shownBy({ kind: "quote", quote: "liable to imprisonment", who: "x" }, src, ""),
    ).toBeNull();
  });
});

it("the page's script parses", () => {
  expect(() => new Function(SAY_JS)).not.toThrow();
});
