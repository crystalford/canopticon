// What a line he reads puts on screen (clips/writer.ts shownBy, clips/spoken.ts):
// every word of it comes from a clip or a page that was read.
import { describe, expect, it } from "vitest";
import { FILM_STYLES } from "../src/clips/montage-make";
import { laidSpoken, styleAfter } from "../src/clips/spoken";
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
