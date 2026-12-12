import { describe, expect, it } from "vitest";
import { type AcrossItem, acrossPrompt, parseAcross, sourcesLine } from "../src/clips/across";

const seg = (from: number, to: number, speaker = "Pierre Poilievre") => ({
  from,
  to,
  first: 1,
  last: 2,
  firstText: "Mr. Speaker, the Liberals let him out.",
  lastText: "Will they change the law?",
  speaker,
  party: "Conservative",
});

const items: AcrossItem[] = [
  {
    id: "a",
    kind: "clip",
    day: "2026-12-08",
    source: "parlvu:46332",
    setting: "Question Period, House of Commons",
    headline: "Poilievre presses on bail",
    dek: "Poilievre asks about a repeat offender.",
    related: ["/articles/a"],
    stretches: [seg(100, 160)],
  },
  {
    id: "b",
    kind: "exchange",
    day: "2026-12-08",
    source: "senvu:15870",
    setting: "Senate sitting",
    headline: "Martin presses Moreau on bail",
    dek: "Yonah Martin and Pierre Moreau.",
    related: ["/articles/b"],
    stretches: [seg(500, 560, "Yonah Martin"), seg(570, 640, "Pierre Moreau")],
  },
  {
    id: "c",
    kind: "clip",
    day: "2026-12-07",
    source: "parlvu:46327",
    setting: "Question Period, House of Commons",
    headline: "Joly on Stellantis",
    dek: "Joly answers.",
    related: [],
    stretches: [seg(10, 70, "Mélanie Joly")],
  },
];

const t = (parts: Array<[number, number]>, headline = "Bail in the House and the Senate") => ({
  parts: parts.map(([item, stretch]) => ({ item, stretch })),
  headline,
  dek: "d",
  post: "p",
  why: "w",
  risk: "none",
});

describe("joining cuts across recordings", () => {
  it("lists every item with its stretches by number", () => {
    const p = acrossPrompt(items, ["Bail reform passes"]);
    expect(p).toContain("[2] 2026-12-08, Senate sitting, exchange: Martin presses Moreau on bail");
    expect(p).toContain("stretch 2 (1:12) Pierre Moreau (Conservative)");
    expect(p).toContain("- Bail reform passes");
  });
  it("keeps a cut drawn from two recordings, each stretch with its recording", () => {
    const r = parseAcross(
      {
        threads: [
          t([
            [1, 1],
            [2, 1],
            [2, 2],
          ]),
        ],
      },
      items,
    );
    expect(r.dropped).toEqual([]);
    expect(r.threads[0]?.segments.map((g) => g.source)).toEqual([
      "parlvu:46332",
      "senvu:15870",
      "senvu:15870",
    ]);
    expect(r.threads[0]?.related).toEqual(["/articles/a", "/articles/b"]);
  });
  it("drops one recording, nothing from the newest day, unknown stretches and repeats", () => {
    const r = parseAcross(
      {
        threads: [
          t([
            [2, 1],
            [2, 2],
          ]),
          t([
            [3, 1],
            [3, 1],
          ]),
          t([
            [1, 1],
            [2, 9],
          ]),
          t([
            [1, 1],
            [2, 1],
          ]),
          t([
            [2, 1],
            [1, 1],
          ]),
        ],
      },
      items,
    );
    expect(r.threads).toHaveLength(1);
    expect(r.dropped.join(" | ")).toMatch(/one recording/);
    expect(r.dropped.join(" | ")).toMatch(/not listed/);
    expect(r.dropped.join(" | ")).toMatch(/same as another/);
  });
  it("needs a stretch from the newest day", () => {
    const old = items.map((it) => (it.id === "c" ? it : { ...it, day: "2026-12-06" }));
    const r = parseAcross(
      {
        threads: [
          t([
            [1, 1],
            [2, 1],
          ]),
        ],
      },
      old,
    );
    expect(r.dropped[0]).toMatch(/newest day/);
  });
  it("names every room in the burned source line", () => {
    expect(sourcesLine(["House of Commons", "Senate of Canada", "House of Commons"])).toBe(
      "House of Commons and Senate of Canada",
    );
    expect(sourcesLine(["Senate of Canada"])).toBe("Senate of Canada");
  });
});

describe("the same stretches twice", () => {
  it("knows two joined cuts of the same footage", async () => {
    const { sameStretches, spansOfRow } = await import("../src/clips/across");
    const a = [
      { source: "cpac:j", from: 266.8, to: 350.26 },
      { source: "cpac:p", from: 1412.26, to: 1504.36 },
      { source: "cpac:c", from: 11.16, to: 139.42 },
    ];
    expect(sameStretches(a, [...a].reverse())).toBe(true);
    // A stretch a few seconds longer is still the same footage.
    expect(
      sameStretches(
        a,
        a.map((x) => ({ ...x, to: x.to + 3 })),
      ),
    ).toBe(true);
    // Two of the three, or another moment from the same recording, is not.
    expect(sameStretches(a, a.slice(0, 2))).toBe(false);
    expect(sameStretches(a, [{ ...a[0], from: 350.32, to: 442.7 }, a[1], a[2]] as typeof a)).toBe(
      false,
    );
    expect(
      spansOfRow({ source_id: "parlvu:1", segments: JSON.stringify([{ from: 1, to: 9 }]) }),
    ).toEqual([{ source: "parlvu:1", from: 1, to: 9 }]);
  });
});
