import { describe, expect, it } from "vitest";
import { isHouse } from "../src/clips/data";
import {
  EDITOR_SYSTEM,
  HARVEST_BAR,
  OUTSIDE_BAR,
  PLAN_TOOL,
  editorPrompt,
  editorSystem,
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
    expect(items[0]?.lead).toBe(false);
    expect(items[0]?.shorts).toBe(false);
  });

  it("keeps at most two leads, and marks shorts only on short cuts", () => {
    const cut = (first: number, last: number, extra: Record<string, unknown>) => ({
      kind: "clip",
      segments: [{ first, last }],
      headline: `Cut ${first}`,
      dek: "d",
      post: "p",
      why: "w",
      risk: "none",
      ...extra,
    });
    const { items } = parsePlan(
      { items: [cut(1, 4, { lead: true, shorts: true }), cut(6, 6, { lead: true })] },
      lines,
      pieces,
    );
    expect(items.map((i) => i.lead)).toEqual(items.map(() => true));
    expect(items[0]?.shorts).toBe(true);
  });

  it("holds sessions outside the House to a higher bar", () => {
    const cut = (first: number, last: number, score: number) => ({
      kind: "clip",
      segments: [{ first, last }],
      headline: `Cut ${first}`,
      dek: "d",
      post: "p",
      why: "w",
      risk: "none",
      score,
    });
    const input = { items: [cut(1, 4, 8), cut(7, 10, 7)] };
    expect(parsePlan(input, lines, pieces).items).toHaveLength(2);
    const outside = parsePlan(input, lines, pieces, [], true, 8);
    expect(outside.items.map((i) => i.score)).toEqual([8]);
    expect(outside.dropped.join(" ")).toContain("scored under 8");
    // In the House too, nothing under PLAN_MIN (7 since 2026-12-19) is cut.
    // The news of the day is cut from 5, marked, past the two-cut cap.
    const news = parsePlan(
      { items: [{ ...cut(1, 4, 5), news: true }, cut(7, 10, 6)] },
      lines,
      pieces,
      [],
      true,
      7,
    );
    expect(news.items).toHaveLength(1);
    expect(news.items[0]?.news).toBe(true);
    expect(
      parsePlan({ items: [{ ...cut(1, 4, 4), news: true }] }, lines, pieces, [], true, 7).items,
    ).toHaveLength(0);
    const low = parsePlan({ items: [cut(1, 4, 8), cut(7, 10, 6)] }, lines, pieces);
    expect(low.items.map((i) => i.score)).toEqual([8]);
    expect(low.dropped.join(" ")).toContain("scored under 7");
    // Outside the House, two cuts at most, unless the session is the day's
    // top story or an event on the radar: then every cut that clears the bar.
    const three = { items: [cut(1, 2, 8), cut(4, 5, 7), cut(7, 8, 7)] };
    expect(parsePlan(three, lines, pieces, [], true, 7).items).toHaveLength(2);
    expect(parsePlan(three, lines, pieces, [], true, 7, true).items).toHaveLength(3);
    expect(editorSystem("a G20 plenary", true, true, true)).toContain(HARVEST_BAR);
    expect(editorSystem("a G20 plenary", true, true, true)).not.toContain(OUTSIDE_BAR);
    expect(editorSystem("a Senate sitting", true)).toContain(OUTSIDE_BAR);
    expect(EDITOR_SYSTEM).not.toContain(OUTSIDE_BAR);
    expect(isHouse("parlvu", "Question Period for HoC Sitting No. 180")).toBe(true);
    expect(isHouse("parlvu", "FINA Committee meeting")).toBe(false);
    expect(isHouse("senvu", "Senate sitting No. 40")).toBe(false);
    expect(isHouse("fed", "Press conference")).toBe(false);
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

import { setting } from "../src/clips/data";
import { turnsOf as captionTurns } from "../src/clips/moments";
import { chamberOf, markSenateTurns, markedFrench, senateFrenchSpans } from "../src/clips/parlvu";
import { narrowScript, planWorthy, settingOf, sourceName } from "../src/clips/watch";

describe("the Senate", () => {
  // Lines as the Senate's captions give them (Senate ParlVU, 8 December 2026).
  const raw = [
    "Hon. Tony Loffreda:",
    "Honourable senators,",
    "I rise today to bring your",
    "attention to its mission.",
    "(French follows -",
    "Interpretation).",
    "The Hon. the Speaker:  I wish",
    "to draw the attention of senators.",
    "Hon. Kim Pate:   Senator",
    "Moreau, yesterday new polling revealed",
    "Canadians want a public inquiry.",
    "(Following French - ENGLISH).",
    "Senator Moreau:  Thank you for",
    "your question.",
    "Hon. Senators:  Agreed.",
  ].map((text, i) => ({ t: i * 3, end: i * 3 + 3, text }));

  it("marks each named speaker as a new turn and finds them", () => {
    const cues = markSenateTurns(raw);
    expect(cues.filter((c) => c.text.startsWith(">>")).length).toBe(5);
    const turns = captionTurns(cues);
    const named = turns.filter((t) => !t.chair).map((t) => t.speaker);
    expect(named).toEqual(["Hon. Tony Loffreda", "Hon. Kim Pate", "Senator Moreau"]);
    expect(turns.find((t) => t.text.startsWith("The Hon. the Speaker"))?.chair).toBe(true);
    expect(turns.find((t) => t.text.startsWith("Hon. Senators"))?.chair).toBe(true);
  });

  it("reads the Senate's French marks", () => {
    expect(senateFrenchSpans(raw)).toEqual([{ from: 12, to: 33 }]);
    expect(markedFrench(raw)).toEqual([{ from: 12, to: 33 }]);
  });

  it("names the place and the source", () => {
    expect(chamberOf("senvu")).toBe("senate");
    expect(chamberOf("cpac")).toBe(null);
    expect(sourceName("senvu")).toBe("Senate of Canada");
    expect(settingOf("senvu", "Senate sitting no. 111")).toMatch(/sitting of the Senate/);
    expect(settingOf("parlvu", "INDU No. 45")).toMatch(/House of Commons committee/);
    const r = { source: "senvu", source_title: "BANC meeting no. 59", reasons: "[]" };
    expect(setting(r)).toBe("the Senate Banking, Commerce and the Economy committee");
    expect(setting({ ...r, source_title: "Senate sitting no. 111" })).toBe("the Senate");
  });
});

describe("reading long sittings", () => {
  it("keeps a long transcript to the windows around kept moments", () => {
    const lines = Array.from({ length: 2000 }, (_, i) => ({ t0: i * 5, t1: i * 5 + 4 }));
    const got = narrowScript(lines, [{ start: 1000, end: 1060 }]);
    expect(got[0]?.t0).toBe(910);
    expect(got[got.length - 1]?.t0).toBe(1150);
    expect(narrowScript(lines.slice(0, 50), [])).toHaveLength(50);
  });

  it("cuts a stretch that runs across what was not read as its runs, back to back", () => {
    const lines = [
      { n: 1, t0: 0, t1: 8, speaker: "A", party: null, text: "One point.", french: false, turn: 0 },
      {
        n: 2,
        t0: 8,
        t1: 16,
        speaker: "A",
        party: null,
        text: "Two points.",
        french: false,
        turn: 0,
      },
      { n: 3, t0: 400, t1: 408, speaker: "A", party: null, text: "Later.", french: false, turn: 0 },
    ];
    const { items, dropped } = parsePlan(
      { items: [{ kind: "clip", segments: [{ first: 1, last: 3 }], headline: "Gap" }] },
      lines,
      [],
    );
    expect(dropped).toEqual([]);
    expect(items[0]?.kind).toBe("exchange");
    expect(items[0]?.segments.map((g) => [g.first, g.last])).toEqual([
      [1, 2],
      [3, 3],
    ]);
  });

  it("asks the editor to read Question Period and Senate sittings always", async () => {
    const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ n: 0 }) }) }) } };
    expect(
      await planWorthy(env as never, "x", "Question Period for HoC Sitting No. 181", "2026-12-08"),
    ).toBe(true);
    expect(await planWorthy(env as never, "x", "Senate sitting no. 111", "2026-12-08")).toBe(true);
    expect(await planWorthy(env as never, "x", "HoC Sitting No. 181", "2026-12-08")).toBe(false);
    expect(await planWorthy(env as never, "x", "INDU No. 45", "2026-12-08")).toBe(false);
  });
});

describe("graphics on a cut", () => {
  it("reads a figure's value and kind", async () => {
    const { figureValue } = await import("../src/clips/editor");
    expect(figureValue("$529 million")).toEqual({ value: 529e6, unit: "$", text: "$529M" });
    expect(figureValue("$1.2 billion")?.text).toBe("$1.2B");
    expect(figureValue("$100")).toEqual({ value: 100, unit: "$", text: "$100" });
    expect(figureValue("4,475")).toEqual({ value: 4475, unit: "n", text: "4,475" });
    expect(figureValue("about half")).toBeNull();
    expect(figureValue("122 GW")).toEqual({ value: 122, unit: "gw", text: "122 GW" });
    expect(figureValue("8.9×")).toEqual({ value: 8.9, unit: "×", text: "8.9×" });
    expect(figureValue("$12 days")).toBeNull();
  });

  it("offers the bars of a touched piece's chart, credited to the piece", async () => {
    const { editorFigures } = await import("../src/clips/watch");
    const { allArticles } = await import("../src/site/content/store");
    const charted = allArticles().find((a) => a.chart?.length && !a.withdrawn);
    if (!charted) throw new Error("no piece with a chart");
    const none = editorFigures();
    expect(none.every((f) => f.id.startsWith("F"))).toBe(true);
    const some = editorFigures([`/articles/${charted.slug}`, "/theories/x"]);
    const bars = some.filter((f) => f.id.startsWith("C"));
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every((f) => f.source === `articles/${charted.slug}`)).toBe(true);
    expect(bars.every((f) => f.label.length <= 34)).toBe(true);
  });

  it("keeps a graphic only with real words, known figures and one kind", async () => {
    const { overlayOf } = await import("../src/clips/editor");
    const lines = [
      {
        n: 1,
        t0: 0,
        t1: 4,
        speaker: "Joly",
        party: null,
        text: "If not, we'll get our money back.",
        french: false,
        turn: 1,
      },
      {
        n: 2,
        t0: 4,
        t1: 8,
        speaker: "Joly",
        party: null,
        text: "$831 million is on the table, Mr. Speaker.",
        french: false,
        turn: 1,
      },
    ];
    const segs = [
      {
        from: 0,
        to: 8,
        first: 1,
        last: 2,
        firstText: "",
        lastText: "",
        speaker: "Joly",
        party: null,
      },
    ];
    const figures = [
      {
        id: "F1",
        file: "stellantis",
        story: "Stellantis",
        figure: "$529 million",
        label: "The whole agreement",
        what: "x",
      },
      {
        id: "F2",
        file: "stellantis",
        story: "Stellantis",
        figure: "$831 million",
        label: "Federal source's figure",
        what: "x",
      },
      {
        id: "F3",
        file: "stellantis",
        story: "Stellantis",
        figure: "4,475",
        label: "Jobs it must keep",
        what: "x",
      },
    ];
    const ok = overlayOf(
      {
        stretch: 1,
        at: "$831 million is on the table",
        kind: "bars",
        figures: ["F2", "F1"],
        spoken: "F2",
        title: "Ottawa's money",
      },
      segs,
      lines,
      figures,
    );
    if (typeof ok === "string") throw new Error(ok);
    expect(ok.overlay.items.map((i) => i.text)).toEqual(["$529M", "$831M"]);
    expect(ok.overlay.items[1]?.hot).toBe(true);
    expect(ok.overlay.source).toBe("Source: canopticon.com/files/stellantis");
    expect(
      overlayOf(
        { stretch: 1, at: "a billion dollars", kind: "number", figures: ["F1"], title: "x" },
        segs,
        lines,
        figures,
      ),
    ).toMatch(/words/);
    expect(
      overlayOf(
        { stretch: 1, at: "on the table", kind: "number", figures: ["F9"], title: "x" },
        segs,
        lines,
        figures,
      ),
    ).toMatch(/record/);
    expect(
      overlayOf(
        { stretch: 1, at: "on the table", kind: "bars", figures: ["F1", "F3"], title: "x" },
        segs,
        lines,
        figures,
      ),
    ).toMatch(/one kind/);
    const mixed = [
      ...figures.map((f) => ({ ...f, group: "file:stellantis" })),
      {
        id: "C1",
        file: "a-piece",
        story: "piece: A piece",
        figure: "$222 million",
        label: "Paid",
        what: "x",
        group: "chart:a-piece",
        source: "articles/a-piece",
      },
    ];
    expect(
      overlayOf(
        { stretch: 1, at: "on the table", kind: "bars", figures: ["F1", "C1"], title: "x" },
        segs,
        lines,
        mixed,
      ),
    ).toMatch(/more than one/);
    // A figure nobody says in the stretch is never drawn: the 4,475 jobs
    // card over a Brampton clip, the $222 million from a chart.
    expect(
      overlayOf(
        { stretch: 1, at: "on the table", kind: "number", figures: ["F3"], title: "x" },
        segs,
        lines,
        figures,
      ),
    ).toMatch(/not said/);
    expect(
      overlayOf(
        { stretch: 1, at: "on the table", kind: "number", figures: ["C1"], title: "x" },
        segs,
        lines,
        mixed,
      ),
    ).toMatch(/not said/);
    // Bars must light the figure that is said.
    expect(
      overlayOf(
        {
          stretch: 1,
          at: "on the table",
          kind: "bars",
          figures: ["F2", "F1"],
          spoken: "F1",
          title: "x",
        },
        segs,
        lines,
        figures,
      ),
    ).toMatch(/not said/);
    const withChart = [
      ...mixed,
      {
        id: "C2",
        file: "a-piece",
        story: "piece: A piece",
        figure: "$831 million",
        label: "Claimed",
        what: "x",
        group: "chart:a-piece",
        source: "articles/a-piece",
      },
    ];
    const chart = overlayOf(
      { stretch: 1, at: "on the table", kind: "number", figures: ["C2"], title: "x" },
      segs,
      lines,
      withChart,
    );
    if (typeof chart === "string") throw new Error(chart);
    expect(chart.overlay.source).toBe("Source: canopticon.com/articles/a-piece");
    expect(chart.overlay.items[0]?.hot).toBe(true);
  });

  it("times a graphic to the caption line carrying its words", async () => {
    const { overlayAt } = await import("../src/clips/watch");
    const cues = [
      { t0: 10, text: "If not, we'll get our money back." },
      { t0: 13.5, text: "$831 million is on the table," },
    ];
    expect(overlayAt(cues, "$831 million is on the table")).toBe(13.5);
    expect(overlayAt(cues, "money back. $831 million")).toBe(10);
    expect(overlayAt(cues, "nothing like this")).toBeNull();
  });

  it("finds a cut's graphics again on the joined timeline for the vertical", async () => {
    const { overlaysFor } = await import("../src/clips/watch");
    const ov = { at: "on the table", kind: "number" as const, title: "x", items: [], source: "s" };
    const got = overlaysFor(
      [{ duration_s: 20 }, { duration_s: 30, overlays: [ov as never] }],
      [
        { t0: 5, t1: 8, text: "$831 million is on the table," },
        { t0: 24, t1: 27, text: "$831 million is on the table," },
      ],
    );
    expect(got).toHaveLength(1);
    expect(got[0]?.t0).toBe(24);
    expect(got[0]?.t1).toBe(31);
  });
});

describe("the posting score", () => {
  it("takes a whole number from 1 to 10, else none", async () => {
    const { postScore, POST_SCORE_RULES, EDITOR_SYSTEM, PLAN_TOOL } = await import(
      "../src/clips/editor"
    );
    expect(postScore(8)).toBe(8);
    expect(postScore("3")).toBe(3);
    expect(postScore(7.6)).toBe(8);
    expect(postScore(0)).toBeNull();
    expect(postScore(11)).toBeNull();
    expect(postScore("high")).toBeNull();
    expect(EDITOR_SYSTEM).toContain(POST_SCORE_RULES);
    expect(POST_SCORE_RULES).toMatch(/poems/);
    const item = PLAN_TOOL.input_schema.properties.items.items;
    expect(item.required).toContain("score");
  });

  it("marks Members' statements before Question Period", async () => {
    const { sessionScript, scriptText } = await import("../src/clips/editor");
    const turn = (t0: number, speaker: string, text: string) => ({
      t0,
      t1: t0 + 5,
      text,
      speaker,
      party: null,
      chair: false,
      sentences: [{ t0, t1: t0 + 5, text }],
    });
    const lines = sessionScript(
      [turn(10, "Darren Fisher", "Two weeks to Christmas."), turn(100, "Pierre Poilievre", "Why?")],
      [],
      null,
      () => null,
      50,
    );
    expect(lines[0]?.statement).toBe(true);
    expect(lines[1]?.statement).toBeUndefined();
    const text = scriptText(lines);
    expect(text).toContain("Darren Fisher [Members' statement]");
    expect(text).not.toContain("Pierre Poilievre [Members' statement]");
  });
});

describe("a clip too long for a clip", () => {
  it("is filed as an exchange when it fits one, not dropped", () => {
    // One long answer: 21 sentences of 8 s, 168 s in all.
    const long = [
      turn(
        0,
        "Doug Ford",
        null,
        Array.from({ length: 21 }, (_, i) => `Point number ${i + 1} on taxes.`),
      ),
    ];
    const ls = sessionScript(long, [], null, () => null);
    const cut = {
      kind: "clip",
      segments: [{ first: 1, last: 21 }],
      headline: "Ford tells Toronto council to stop raising taxes",
      dek: "d",
      post: "p",
      why: "w",
      risk: "none",
      score: 7,
    };
    const { items, dropped } = parsePlan({ items: [cut] }, ls, []);
    expect(dropped).toEqual([]);
    expect(items[0]?.kind).toBe("exchange");
  });
});

describe("the raised bar (2026-12-12)", () => {
  it("tells the editor what was cut today elsewhere, and reads news only with a name", async () => {
    const { editorPrompt, POST_SCORE_RULES, OUTSIDE_RECESS_BAR, MAX_ITEMS, OUTSIDE_MAX_ITEMS } =
      await import("../src/clips/editor");
    const p = editorPrompt(
      "A show",
      "12 December 2026",
      [],
      [],
      [],
      [],
      [],
      [],
      ["Stellantis: Joly pressed on new money"],
    );
    expect(p).toContain("Already cut today");
    expect(p).toContain("Stellantis: Joly pressed on new money");
    expect(editorPrompt("A show", "12 December 2026", [], [], [])).not.toContain(
      "Already cut today",
    );
    expect(POST_SCORE_RULES).toMatch(/most cuts are a 5 or 6/);
    expect(OUTSIDE_RECESS_BAR).toMatch(/Most videos give none/);
    expect(MAX_ITEMS).toBe(8);
    expect(OUTSIDE_MAX_ITEMS).toBe(2);
    const { newsRank } = await import("../src/clips/ytsrc");
    const { NEWS_READ_MIN_RANK } = await import("../src/clips/watch");
    expect(newsRank("Stellantis plant closing in Brampton", 1)).toBeLessThan(NEWS_READ_MIN_RANK);
    expect(newsRank("Joly on the Stellantis plant", 1)).toBeGreaterThanOrEqual(NEWS_READ_MIN_RANK);
  });
});

describe("the India trade deal, missed (2026-12-12)", () => {
  it("ranks a video naming the Prime Minister only in its description as a top story", async () => {
    const { topRank, TOP_STORY_RANK } = await import("../src/clips/watch");
    const v = {
      title: "Canada and India conclude free trade negotiations",
      note: "Prime Minister Mark Carney says Canada and India have concluded negotiations on a comprehensive free trade agreement.",
    };
    expect(topRank(v, 4)).toBe(TOP_STORY_RANK);
    expect(topRank({ title: "Carney on the deal", note: "Carney says" }, 4)).toBe(4);
  });
});

describe("openings (2026-12-16)", () => {
  it("knows a run-up from a line with something in it", async () => {
    const { isRunUp } = await import("../src/clips/editor");
    for (const t of [
      "Thank you very much.",
      "Next question.",
      "Good morning, Kat Tunney from CBC.",
      ">> Mr. Speaker,",
      "I'm Sarah Ritchie from The Canadian Press.",
      "Okay.",
    ])
      expect(isRunUp(t)).toBe(true);
    for (const t of [
      "This Prime Minister has no shame.",
      "Merry Christmas, everyone but the Prime Minister delivered another lump of coal.",
      "Thank you for nothing, Prime Minister, your plan has failed.",
      "Good morning, and today we are cutting taxes for nine million Canadians.",
    ])
      expect(isRunUp(t)).toBe(false);
  });
});

describe("a cut's opening is trimmed of run-ups", () => {
  it("skips a greeting before the question", async () => {
    const { parsePlan } = await import("../src/clips/editor");
    const mk = (n: number, text: string, turn: number) => ({
      n,
      t0: n * 5,
      t1: n * 5 + 5,
      speaker: turn ? "Reporter" : "Mark Carney",
      party: null,
      text,
      french: false,
      turn,
    });
    const lines = [
      mk(1, "Next question.", 0),
      mk(2, "Good morning, Kat Tunney from CBC.", 1),
      mk(3, "Who oversees the new foreign spy service?", 1),
      mk(4, "Parliament will, through a committee of members.", 2),
      mk(5, "And the Federal Court will review warrants.", 2),
      mk(6, "That is stronger oversight than any ally has.", 2),
      mk(7, "Nobody will be above the law in this country.", 2),
    ];
    const { items } = parsePlan(
      {
        items: [
          {
            kind: "clip",
            headline: "Carney on oversight",
            score: 8,
            segments: [{ first: 1, last: 7 }],
          },
        ],
      },
      lines,
      [],
    );
    expect(items[0]?.segments[0]?.first).toBe(3);
  });
});

describe("a cut keeps a point the speaker announced (2026-12-17)", () => {
  it("knows the next point of a list", async () => {
    const { isNextPoint } = await import("../src/clips/editor");
    for (const t of [
      "Secondly, anyone who's committed an offense should be arrested.",
      "And second, the deficit.",
      ">> Pierre Poilievre: Thirdly, the carbon tax.",
      "The other thing is the border.",
    ])
      expect(isNextPoint(t)).toBe(true);
    for (const t of [
      "Second reading passed last week.",
      "Finally we have a deal.",
      "Kick them out.",
    ])
      expect(isNextPoint(t)).toBe(false);
  });

  it("carries a clip on past Secondly in the same turn", async () => {
    const { parsePlan } = await import("../src/clips/editor");
    const mk = (n: number, text: string, turn: number) => ({
      n,
      t0: n * 5,
      t1: n * 5 + 5,
      speaker: "Pierre Poilievre",
      party: null,
      text,
      french: false,
      turn,
    });
    const lines = [
      mk(1, "Mark Carney has to explain how he let these terrorists into our country.", 0),
      mk(2, "Identify every visiting member of the IRGC and kick them out of Canada.", 0),
      mk(3, "Kick them out.", 0),
      mk(4, "Secondly, anyone who's committed an offense should immediately be arrested.", 0),
      mk(5, "By the way, we need to pass the one law for all act.", 0),
    ];
    const { items } = parsePlan(
      {
        items: [
          {
            kind: "clip",
            headline: "Poilievre on the IRGC",
            score: 8,
            segments: [{ first: 1, last: 3 }],
          },
        ],
      },
      lines,
      [],
    );
    expect(items[0]?.segments[0]?.last).toBe(4);
  });
});

describe("a cut ends before the next words (2026-12-17)", () => {
  it("keeps a second of air only up to the next word", async () => {
    const { airAfter } = await import("../src/clips/align");
    const words = [
      { word: "Kick", start: 0, end: 0.3 },
      { word: "them", start: 0.3, end: 0.5 },
      { word: "out.", start: 0.5, end: 1 },
      { word: "Secondly,", start: 1.4, end: 2 },
    ];
    expect(airAfter(101, words, 100)).toBeCloseTo(101.25);
    // A second and a half of air since 2026-12-18 (a second before).
    expect(airAfter(101, words.slice(0, 3), 100)).toBeCloseTo(102.6);
    expect(
      airAfter(101, [...words.slice(0, 3), { word: "So", start: 3, end: 3.2 }], 100),
    ).toBeCloseTo(102.6);
  });
});
