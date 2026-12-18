import { describe, expect, it } from "vitest";
import type { PlannedSegment } from "../src/clips/editor";
import {
  type ThenCandidate,
  endsOf,
  pairSegments,
  parseThen,
  personName,
  rolesOf,
  speakersOf,
  subjectSearches,
} from "../src/clips/then-now";

const cand = (n: number, over: Partial<ThenCandidate> = {}): ThenCandidate =>
  ({
    n,
    sitting: "441:38",
    day: "2022-03-01",
    clock: "14:20",
    name: "Pierre Poilievre",
    detail: "Carleton",
    party: "CPC",
    subject: "Interest rates",
    lang: "EN",
    kind: "q",
    person_id: "1",
    item_id: `9${n}`,
    text: "Mr. Speaker, inflation is a tax. The Bank of Canada must raise rates now.",
    snippet: "",
    ...over,
  }) as ThenCandidate;

describe("said then, said now", () => {
  it("knows a person from a role or the chair", () => {
    expect(personName("Hon. Mark Carney")).toBe("Mark Carney");
    expect(personName("Rt. Hon. Mark Carney:")).toBe("Mark Carney");
    expect(personName("Pierre Poilievre")).toBe("Pierre Poilievre");
    expect(personName("The Speaker")).toBeNull();
    expect(personName("Minister of Finance")).toBeNull();
    expect(personName("Voice of Interpreter")).toBeNull();
    expect(personName("Poilievre")).toBeNull();
    expect(personName(null)).toBeNull();
  });

  it("looks up the clip's own speaker first, then the other side, two at most", () => {
    const turns = JSON.stringify([
      { speaker: "Pierre Poilievre", text: "Q" },
      { speaker: "Prime Minister", name: "Mark Carney", text: "A" },
      { speaker: "The Speaker", text: "Order" },
      { speaker: "Raquel Dancho", text: "Q2" },
    ]);
    expect(speakersOf({ turns, text: "", speaker: "Mark Carney", party: null })).toEqual([
      "Mark Carney",
      "Pierre Poilievre",
    ]);
  });

  it("searches by the story, then the headline's longest words", () => {
    expect(
      subjectSearches(
        "Interest rates and inflation",
        "Carney on the Bank of Canada's mortgage hike",
        ["Mark Carney"],
      ),
    ).toEqual(['"Interest rates and inflation"', "Interest rates inflation", "mortgage"]);
    expect(subjectSearches(null, "Joly on Stellantis")).toEqual(["Stellantis"]);
  });

  it("keeps only a real choice from the list, without verdict words", () => {
    const list = [cand(1), cand(2)];
    expect(
      parseThen({ choice: 0, relation: "none", why: "Only the topic is shared." }, list).choice,
    ).toBeNull();
    expect(
      parseThen({ choice: 7, relation: "changed", why: "x", headline: "h", dek: "d" }, list).choice,
    ).toBeNull();
    expect(
      parseThen(
        { choice: 1, relation: "changed", why: "x", headline: "Flip-flop on rates", dek: "d" },
        list,
      ).choice,
    ).toBeNull();
    const ok = parseThen(
      {
        choice: 2,
        relation: "changed",
        why: "In 2022 he asked for higher rates; today he blames the hike.",
        headline: "Pierre Poilievre on interest rates",
        dek: "On 1 March 2022 he called for higher rates. On 9 December 2026 he blamed the government for the hike.",
        post: "Pierre Poilievre on interest rates, 2022 and 2026.",
        risk: "Inflation was higher in 2022.",
        score: 8,
      },
      list,
    ).choice;
    expect(ok?.item.item_id).toBe("92");
    expect(ok?.score).toBe(8);
  });

  it("puts the earlier answer first under its date, then today's under its own", () => {
    const now: Array<PlannedSegment & { start_s?: number; duration_s?: number }> = [
      {
        from: 100,
        to: 160,
        first: 3,
        last: 9,
        firstText: "a",
        lastText: "b",
        speaker: "Pierre Poilievre",
        party: "Conservative",
        start_s: 95,
        duration_s: 70,
      },
    ];
    const segs = pairSegments(
      {
        source: "parlvu:40000",
        from: 10,
        to: 45,
        text: "Mr. Speaker, inflation is a tax. The Bank of Canada must raise rates now.",
        name: "Pierre Poilievre",
        party: "CPC",
      },
      "2022-03-01",
      now,
      "parlvu:46336",
      "2026-12-09",
    );
    expect(segs.map((s) => [s.source, s.chapter])).toEqual([
      ["parlvu:40000", "Then: 1 March 2022"],
      ["parlvu:46336", "Now: 9 December 2026"],
    ]);
    expect(segs[1]).not.toHaveProperty("start_s");
    expect(segs[0]?.firstText).toBe("Mr. Speaker, inflation is a tax.");
  });

  it("finds a text's first and last sentences", () => {
    expect(endsOf("One two three. Four five six! Seven eight nine?")).toEqual({
      firstText: "One two three.",
      lastText: "Seven eight nine?",
    });
  });

  it("keeps the roles the captions name without a person", () => {
    const turns = JSON.stringify([
      { speaker: "Leader of the Opposition", text: "Q" },
      { speaker: "Prime Minister", name: "Mark Carney", text: "A" },
      { speaker: "The Speaker", text: "Order" },
    ]);
    expect(rolesOf({ turns, text: "", speaker: null, party: null })).toEqual([
      "Leader of the Opposition",
    ]);
  });
});

describe("said then when a story breaks (2026-12-17)", () => {
  it("adds the big name a clip's headline is about", async () => {
    const { peopleOf } = await import("../src/clips/then-now");
    const c = {
      turns: null,
      text: "",
      speaker: null,
      party: null,
      headline: "Poilievre on Carney's $100 ethics fine over Telesat",
    };
    expect(peopleOf(c, ["Trump", "Carney", "Poilievre"])).toEqual(["Carney", "Poilievre"]);
    expect(peopleOf({ ...c, headline: "MacKinnon on C-39" }, ["Carney"])).toEqual([]);
  });

  it("finds earlier words in our own recordings by a recording titled with the name", async () => {
    const { footageCandidates } = await import("../src/clips/then-now");
    const hit = {
      text: "We disclosed two things. One, yes.",
      speaker: null,
      party: null,
      source_id: "cpac:cc16",
      t: 724.7,
      t_end: 730.8,
      turn_t0: 0,
      turn_t1: 1080,
      title: "PM Carney Discusses Commonwealth Summit",
      day: "2026-11-03",
      source: "cpac",
      page_url: null,
    };
    const later = { ...hit, source_id: "cpac:new", day: "2026-12-16" };
    const other = { ...hit, source_id: "cpac:x", title: "Ford Speaks with Reporters" };
    const env = {
      DB: {
        prepare: () => ({
          bind: () => ({ all: async () => ({ results: [{ text: hit.text }] }) }),
        }),
      },
    } as never;
    const out = await footageCandidates(env, ["Carney"], ["Telesat"], "2026-12-03", 5, {
      search: async () => [hit, later, other] as never,
    });
    expect(out.map((c) => [c.day, c.footage?.source, c.n])).toEqual([
      ["2026-11-03", "cpac:cc16", 5],
    ]);
    expect(out[0]?.footage?.from).toBeCloseTo(719.7);
  });
});
