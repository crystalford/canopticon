// What a line he reads puts on screen (clips/writer.ts shownBy, clips/spoken.ts):
// every word of it comes from a clip or a page that was read.
import { describe, expect, it } from "vitest";
import { FILM_STYLES } from "../src/clips/montage-make";
import { cued, laidSpoken, overIn, styleAfter } from "../src/clips/spoken";
import type { StackPlan } from "../src/clips/stack";
import { contextOf, shownBy } from "../src/clips/writer";

const LAW =
  "Breaking and entering. Every one is guilty\n\n(d) if the offence is committed in relation to a dwelling-house, of an indictable offence and liable to imprisonment for life; and (e) if it is another place, liable to ten years. It was amended in 2008.";
const SOURCES = [
  { title: "Criminal Code, section 348", url: "https://laws.example/348", text: LAW },
];
const SAID = "We need a new offence with a maximum sentence of life in prison.";

describe("what is put on screen", () => {
  it("shows a document's words with what stands around them on the page", () => {
    expect(
      shownBy(
        { kind: "quote", quote: "liable to imprisonment for life", who: "Criminal Code" },
        SOURCES,
        SAID,
      ),
    ).toMatchObject({
      before:
        "(d) if the offence is committed in relation to a dwelling-house, of an indictable offence and",
      after: "; and (e) if it is another place, liable to ten years.",
    });
    expect(shownBy({ kind: "quote", quote: "life without parole" }, SOURCES, SAID)).toBeNull();
  });
  it("leaves the page out where it is not plain writing", () => {
    expect(
      contextOf("[Home](https://x.ca) | Menu | liable for life | Search", "liable for life"),
    ).toEqual({});
    expect(contextOf("nothing", "liable for life")).toEqual({});
  });
  it("marks only words that were said", () => {
    const s = { kind: "said", quote: SAID, mark: "a new offence", who: "Doug Ford" };
    expect(shownBy(s, SOURCES, SAID)).toMatchObject({ mark: "a new offence" });
    expect(shownBy({ ...s, quote: "We need ten new offences." }, SOURCES, SAID)).toBeNull();
    expect(shownBy({ ...s, mark: "an old offence" }, SOURCES, SAID)).toMatchObject({ mark: "" });
  });
  it("puts two side by side when both are word for word", () => {
    const v = {
      kind: "versus",
      left: { who: "Doug Ford", text: "a maximum sentence of life in prison" },
      right: { who: "Criminal Code", text: "liable to imprisonment for life" },
    };
    expect(shownBy(v, SOURCES, SAID)).toMatchObject({ kind: "versus" });
    expect(shownBy({ ...v, left: { who: "x", text: "made up" } }, SOURCES, SAID)).toBeNull();
    expect(shownBy({ ...v, right: { who: "x", text: "made up" } }, SOURCES, SAID)).toBeNull();
  });
  it("takes dates only when the years are in what was read", () => {
    const t = (when: string) => ({
      kind: "timeline",
      title: "The law",
      dates: [
        { when: "2008", text: "The section was amended" },
        { when, text: "He asks for a new one" },
      ],
    });
    expect(shownBy(t("Now"), SOURCES, SAID)).toMatchObject({ items: [{}, { hot: true }] });
    expect(shownBy(t("2031"), SOURCES, SAID)).toBeNull();
  });
});

describe("a video's look", () => {
  it("is never the last one's again", () => {
    expect(styleAfter()).toBe("night");
    for (const s of FILM_STYLES) expect(styleAfter(s)).not.toBe(s);
  });
  it("counts through his line across its cuts, and stops the picture on their words", () => {
    const plan = {
      title: "x",
      story: "",
      recs: [{ key: "k", mime: "audio/webm", at: "" }],
      spoken: true,
      mt: { ask: "", line: false, music: "dark", film: true, style: "ink" },
      parts: [
        {
          id: "t1",
          kind: "turn",
          shot: {
            id: "t1",
            kind: "said",
            src: "cpac:1",
            from: 10,
            to: 16,
            day: "",
            who: [],
            caps: [],
          },
        },
        {
          id: "y1",
          kind: "you",
          say: "One. Two.",
          look: "show",
          show: { kind: "said", quote: "We need it", mark: "need", who: "A" },
        },
      ],
    } as unknown as StackPlan;
    const words = [
      { word: "One.", start: 0.2, end: 1.2 },
      { word: "Two.", start: 4.2, end: 5.4 },
    ];
    const { plan: film } = laidSpoken(
      plan,
      [{ part: "y1", rec: 0, from: 0.2, to: 5.4 }],
      () => words,
      () => "https://x/a.webm",
    );
    expect(film.style).toBe("ink");
    const his = film.shots.filter((s) => s.mine);
    expect(his.length).toBeGreaterThan(1);
    expect(new Set(his.map((s) => s.from)).size).toBe(1);
    expect(his[1]?.beat?.at).toBeCloseTo((his[0]?.to ?? 0) - (his[0]?.from ?? 0), 2);
    expect(his[0]?.board).toMatchObject({ kind: "said", mark: "need" });
  });
});

describe("a graphic that moves", () => {
  const split = {
    kind: "split",
    thing: "car",
    title: "A $40,000 car",
    share: 0.9,
    parts: [
      { label: "American parts", text: "$10,000, no tariff" },
      { label: "The rest", text: "$30,000, charged" },
    ],
    items: [
      { label: "At 25%", value: 7500, text: "$7,500" },
      { label: "At 35%", value: 10500, text: "$10,500" },
    ],
  };
  const from = [
    {
      title: "t",
      url: "https://x.ca",
      text: "A $40,000 car with $10,000 of American parts pays on $30,000: $7,500 at 25% and $10,500 at 35%.",
    },
  ];
  it("cuts a thing where its own figures say, and only with figures that were read", () => {
    expect(shownBy(split, from, "")).toMatchObject({ share: 0.25, items: [{}, { hot: true }] });
    expect(shownBy(split, SOURCES, SAID)).toBeNull();
  });
  it("takes the two sides of a choice or a border", () => {
    const sides = [
      { label: "Today", text: "No tariff" },
      { label: "After", text: "35%" },
    ];
    expect(
      shownBy({ kind: "cross", thing: "part", from: "Canada", to: "U.S.", sides }, from, ""),
    ).toMatchObject({ thing: "part", items: [{}, { hot: true }] });
    expect(shownBy({ kind: "fork", middle: "Carmakers", sides }, from, "")).toMatchObject({
      kind: "fork",
    });
    expect(shownBy({ kind: "fork", sides }, from, "")).toBeNull();
  });
  it("brings each part in on his words, across a pause that was cut out", () => {
    const words = ["Five", "thousand", "today.", "Seven", "later."].map((word, i) => ({
      word,
      start: i < 3 ? 1 + i : 5 + i,
      end: i < 3 ? 1.8 + i : 5.8 + i,
    }));
    const say = "Five thousand today. Seven later.";
    const spans = [
      { from: 1, to: 4 },
      { from: 8, to: 10 },
    ];
    const got = cued([{ on: "five thousand" }, { on: "seven later" }], [{ say, words, spans }]);
    expect(got).toEqual([{ at: 0 }, { at: 2.8 }]);
    // One that is not in what he read: none of them is timed by his words.
    expect(cued([{ on: "five thousand" }, { on: "nine" }], [{ say, words, spans }])).toEqual([
      {},
      {},
    ]);
  });
});

it("several short lines in a row are one stretch, under one graphic", () => {
  const show = {
    kind: "chart" as const,
    title: "Tariff",
    source: "x",
    items: [
      { label: "Now", value: 5, text: "$5,000", on: "five now" },
      { label: "After", value: 7, text: "$7,000", on: "seven after" },
    ],
  };
  const you = (id: string, say: string) => ({ id, kind: "you" as const, say, look: "show", show });
  const turn = (id: string, from: number) => ({
    id,
    kind: "turn" as const,
    shot: { id, kind: "said", src: "yt:x", from, to: from + 5, day: "", who: [], caps: [] },
  });
  const plan = {
    title: "t",
    story: "",
    spoken: true,
    recs: [],
    mt: { ask: "", line: false, music: "dark", film: true, style: "deep" },
    parts: [
      turn("a", 10),
      you("l1", "It is five now."),
      you("l2", "It is seven after."),
      turn("b", 90),
    ],
  } as unknown as Parameters<typeof laidSpoken>[0];
  const heard = (s: string) =>
    s.split(" ").map((word, i) => ({ word, start: 1 + i * 0.5, end: 1.4 + i * 0.5 }));
  const takes = ["l1", "l2"].map((part, rec) => ({ part, rec, from: 1, to: 2.9 }));
  const got = laidSpoken(
    plan,
    takes as Parameters<typeof laidSpoken>[1],
    (n) => heard(n ? "It is seven after." : "It is five now."),
    (n) => `u${n}`,
  ).plan.shots;
  const [x, y] = [got[1], got[2]];
  // The picture, the graphic and the dimming carry on from one to the next.
  expect(y?.from).toBe(x?.to);
  expect([x?.join, x?.holds, y?.join, y?.holds]).toEqual([undefined, true, true, undefined]);
  expect(y?.beat?.at).toBeCloseTo((x?.to ?? 0) - (x?.from ?? 0), 2);
  expect(y?.beat?.of).toBe(x?.beat?.of);
  const at = x?.chart?.items.map((i) => i.at ?? -1) ?? [];
  expect(at[0]).toBeGreaterThan(0);
  expect(at[1]).toBeGreaterThan(y?.beat?.at ?? 99);
  expect(y?.chart).toEqual(x?.chart);
});

it("lays footage over a line that is cut in two, the last of it to the end", () => {
  const over = [
    { t: 0, s: 3, src: "yt:a", from: 10 },
    { t: 4, s: 3, src: "yt:b", from: 50 },
  ];
  expect(overIn(over, 0, 5)).toEqual([
    { t: 0, s: 4, src: "yt:a", from: 10 },
    { t: 4, s: 1, src: "yt:b", from: 50 },
  ]);
  expect(overIn(over, 5, 3)).toEqual([{ t: 0, s: 3, src: "yt:b", from: 51 }]);
});
