import { describe, expect, it } from "vitest";
import {
  EDITOR_SYSTEM,
  PLAN_TOOL,
  editorPrompt,
  parsePlan,
  scriptText,
  sessionScript,
} from "../src/clips/editor";
import type { Turn } from "../src/clips/moments";

const turn = (
  t0: number,
  speaker: string | null,
  party: string | null,
  sentences: string[],
  chair = false,
): Turn => {
  let t = t0;
  const ss = sentences.map((text) => {
    const s = { t0: t, t1: t + 8, text };
    t += 8;
    return s;
  });
  return { t0, t1: t, text: sentences.join(" "), speaker, party, chair, sentences: ss };
};

const turns: Turn[] = [
  turn(0, "The Speaker", null, ["Oral questions."], true),
  turn(10, "Pierre Poilievre (Battle River—Crowfoot)", "Conservative", [
    "Mr. Speaker, Stellantis took the money.",
    "Where are the jobs?",
  ]),
  turn(30, "Minister of Industry", null, [
    "Mr. Speaker, we are holding Stellantis to account.",
    "Every dollar is protected and",
    "we will get it back.",
  ]),
  turn(60, "Yves-François Blanchet (Beloeil—Chambly)", "Bloc Québécois", [
    "Monsieur le Président, le Québec attend.",
  ]),
  turn(70, "Pierre Poilievre (Battle River—Crowfoot)", "Conservative", [
    "The Prime Minister promised a deal on Stellantis.",
    "There is none.",
  ]),
  turn(90, "Prime Minister", null, ["We are negotiating in good faith.", "We will not back down."]),
];

const interpreted = [{ from: 60, to: 69 }];

describe("the editor's transcript", () => {
  const lines = sessionScript(turns, interpreted, null, (who) =>
    who === "Minister of Industry" ? "Mélanie Joly, Minister of Industry" : null,
  );

  it("numbers every sentence but the Chair's, names roles and marks French", () => {
    expect(lines[0]?.text).toBe("Mr. Speaker, Stellantis took the money.");
    expect(lines[0]?.n).toBe(1);
    expect(lines.find((l) => l.n === 3)?.speaker).toBe("Mélanie Joly, Minister of Industry");
    expect(lines.find((l) => l.n === 3)?.party).toBe("Liberal");
    expect(lines.find((l) => l.text.startsWith("Monsieur"))?.french).toBe(true);
    expect(lines.some((l) => l.text === "Oral questions.")).toBe(false);
  });

  it("reads as turns with numbered sentences", () => {
    const t = scriptText(lines);
    expect(t).toContain("— 00:00 Pierre Poilievre (Battle River—Crowfoot) (Conservative)");
    expect(t).toContain("6 [FR]. Monsieur le Président, le Québec attend.");
    expect(t).toContain("2. Where are the jobs?");
  });

  it("asks for the tool and gives the site's pieces by number", () => {
    const p = editorPrompt(
      "Question Period",
      "8 December",
      lines,
      ["Stellantis deadline"],
      [{ route: "/articles/stellantis", title: "What Stellantis owes" }],
    );
    expect(p).toContain("[1] What Stellantis owes");
    expect(p).toContain("plan_cuts");
    expect(EDITOR_SYSTEM).toContain("[FR]");
    expect(PLAN_TOOL.name).toBe("plan_cuts");
  });

  const pieces = [{ route: "/articles/stellantis", title: "What Stellantis owes" }];

  it("keeps cuts that fit, ends a stretch on a finished sentence, and maps related pieces", () => {
    const { items, dropped } = parsePlan(
      {
        items: [
          {
            kind: "clip",
            segments: [{ first: 1, last: 4 }],
            headline: "Poilievre asks Joly about Stellantis",
            dek: "d",
            post: "p",
            why: "w",
            risk: "none",
            related: [1, 7],
          },
        ],
      },
      lines,
      pieces,
    );
    expect(dropped).toEqual([]);
    expect(items[0]?.segments[0]?.last).toBe(5);
    expect(items[0]?.segments[0]?.lastText).toBe("we will get it back.");
    expect(items[0]?.related).toEqual(pieces);
    expect(items[0]?.seconds).toBe(44);
  });

  it("drops French, a cut made twice, overlaps and a kind out of its length", () => {
    const { items, dropped } = parsePlan(
      {
        items: [
          { kind: "exchange", segments: [{ first: 5, last: 7 }], headline: "With French" },
          {
            kind: "thread",
            segments: [
              { first: 1, last: 5 },
              { first: 7, last: 10 },
            ],
            headline: "Stellantis",
          },
          {
            kind: "thread",
            segments: [
              { first: 1, last: 5 },
              { first: 7, last: 10 },
            ],
            headline: "Again",
          },
          { kind: "clip", segments: [{ first: 9, last: 9 }], headline: "Too short" },
          {
            kind: "exchange",
            segments: [
              { first: 1, last: 3 },
              { first: 2, last: 4 },
            ],
            headline: "Overlap",
          },
          { kind: "film", segments: [{ first: 1, last: 2 }], headline: "No such kind" },
          { kind: "clip", segments: [{ first: 1, last: 99 }], headline: "Past the end" },
        ],
      },
      lines,
      pieces,
    );
    expect(items.map((i) => i.headline)).toEqual(["Stellantis"]);
    expect(items[0]?.text).toContain(" … ");
    expect(dropped.join("\n")).toMatch(/With French: it includes French/);
    expect(dropped.join("\n")).toMatch(/Again: the same cut/);
    expect(dropped.join("\n")).toMatch(/Too short: 8 s, outside 12/);
    expect(dropped.join("\n")).toMatch(/Overlap: stretches overlap/);
    expect(dropped.join("\n")).toMatch(/No such kind: no kind/);
    expect(dropped.join("\n")).toMatch(/Past the end: sentence numbers/);
  });
});
