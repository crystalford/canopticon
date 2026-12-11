import { describe, expect, it } from "vitest";
import type { AcrossItem } from "../src/clips/across";
import { noneWhy, parseRoundup, personOf, roundupPrompt } from "../src/clips/roundup";

const seg = (from: number, to: number, speaker?: string) => ({
  from,
  to,
  first: 1,
  last: 2,
  firstText: "The first words",
  lastText: "the last words",
  speaker: speaker ?? null,
  party: null,
});

const items: AcrossItem[] = [
  {
    id: "a",
    kind: "clip",
    day: "2026-12-10",
    source: "cpac:11111111-1111-1111-1111-111111111111",
    setting: "a press conference carried by CPAC",
    headline: "Ford on Toronto taxes",
    dek: "",
    related: ["/articles/x"],
    stretches: [seg(10, 70)],
  },
  {
    id: "b",
    kind: "exchange",
    day: "2026-12-10",
    source: "parlvu:46340",
    setting: "Question Period",
    headline: "Taxes in Question Period",
    dek: "",
    related: ["/articles/y"],
    stretches: [seg(100, 160, "Pierre Poilievre"), seg(160, 220, "Mark Carney")],
  },
];

const part = (item: number, stretch: number, who: string) => ({ item, stretch, who });

describe("who said what today", () => {
  it("puts one stretch per person back to back, each opening on its name card", () => {
    const { roundup } = parseRoundup(
      {
        roundup: [
          {
            parts: [
              part(1, 1, "Doug Ford, Premier of Ontario"),
              part(2, 1, "Pierre Poilievre, Conservative leader"),
              part(2, 2, "Mark Carney, Prime Minister"),
            ],
            headline: "Who said what on taxes, 10 December",
            story: "Taxes",
            dek: "d",
            post: "p",
            why: "w",
            risk: "none",
          },
        ],
      },
      items,
    );
    expect(roundup?.segments.map((g) => g.chapter)).toEqual([
      "Doug Ford, Premier of Ontario",
      "Pierre Poilievre, Conservative leader",
      "Mark Carney, Prime Minister",
    ]);
    expect(roundup?.segments[0]?.source).toBe(items[0]?.source);
    expect(roundup?.related).toEqual(["/articles/x", "/articles/y"]);
  });

  it("keeps a person once, and refuses one person, one recording, or a missing name", () => {
    const one = parseRoundup(
      {
        roundup: [
          {
            parts: [part(2, 1, "Pierre Poilievre"), part(2, 2, "Pierre Poilievre, MP")],
            headline: "h",
          },
        ],
      },
      items,
    );
    expect(one.roundup).toBeNull();
    expect(one.dropped[0]).toContain("fewer than 2 people");
    const sameRoom = parseRoundup(
      {
        roundup: [
          { parts: [part(2, 1, "Pierre Poilievre"), part(2, 2, "Mark Carney")], headline: "h" },
        ],
      },
      items,
    );
    expect(sameRoom.dropped[0]).toContain("one recording");
    const noName = parseRoundup(
      { roundup: [{ parts: [part(1, 1, " "), part(2, 1, "Pierre Poilievre")], headline: "h" }] },
      items,
    );
    expect(noName.dropped[0]).toContain("no name");
    expect(parseRoundup({ roundup: [] }, items)).toEqual({ roundup: null, dropped: [] });
  });

  it("keeps the model's line on why nothing qualified", () => {
    expect(noneWhy({ roundup: [], none_why: "  Only one   person spoke. " })).toBe(
      "Only one person spoke.",
    );
    expect(noneWhy({ roundup: [] })).toBe("");
  });

  it("counts a person by the name before the role", () => {
    expect(personOf("Doug  Ford, Premier of Ontario")).toBe("doug ford");
  });

  it("shows the recording's title where the speaker is named only there", () => {
    const p = roundupPrompt(
      [{ ...(items[0] as AcrossItem), title: "Ontario Premier Doug Ford Holds News Conference" }],
      [],
    );
    expect(p).toContain("(Ontario Premier Doug Ford Holds News Conference)");
  });
});
