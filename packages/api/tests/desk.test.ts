import { describe, expect, it } from "vitest";
import { type DeskClip, groupStories, hansardSearches, storyBrief } from "../src/clips/desk";
import type { HansardHit } from "../src/clips/hansard";

const clip = (o: Partial<DeskClip>): DeskClip => ({
  id: "c1",
  day: "2026-12-08",
  headline: "Joly on the $831 million",
  dek: "The minister's figure.",
  background: "Stellantis moved Jeep production.",
  speaker: "Mélanie Joly",
  party: "Liberal",
  text: "We want our money back.",
  turns: JSON.stringify([
    { speaker: "Raquel Dancho", party: "Conservative", text: "Where is the money?" },
    {
      speaker: "Mélanie Joly",
      name: "Mélanie Joly",
      party: "Liberal",
      text: "We want our money back.",
    },
  ]),
  related: "[]",
  post_score: 8,
  story: "Stellantis",
  kind: "clip",
  source: "parlvu",
  source_title: "Question Period for HoC Sitting No. 180",
  reasons: "",
  source_url: "https://parlvu.parl.gc.ca/Harmony/en/PowerBrowser/PowerBrowserV2/20261208/-1/46327",
  ...o,
});

const piece = (related: string | null) =>
  related?.includes("ottawas-battery-bet")
    ? [{ slug: "ottawas-battery-bet", title: "Ottawa's battery bet" }]
    : [];

describe("the story desk", () => {
  it("groups clips by story and puts stories with nothing written first", () => {
    const clips = [
      clip({ id: "a", story: "Bail", post_score: 9, related: '[{"route":"/articles/x"}]' }),
      clip({ id: "b", story: "Stellantis", post_score: 8 }),
      clip({
        id: "c",
        story: "stellantis ",
        post_score: 7,
        related: '[{"route":"/articles/ottawas-battery-bet"}]',
      }),
    ];
    const marks = new Map([["stellantis", { draft_id: "d1", status: "drafting" }]]);
    const s = groupStories(clips, marks, piece, () => null);
    // "Bail"'s related piece is not live (the fake knows only one), so it counts as unwritten too.
    expect(s.map((x) => x.story)).toEqual(["Bail", "Stellantis"]);
    const st = s.find((x) => x.story === "Stellantis");
    expect(st?.draftId).toBe("d1");
    expect(st?.clips.map((c) => c.id)).toEqual(["b", "c"]);
    expect(st?.unwritten.map((c) => c.id)).toEqual(["b"]);
    expect(st?.pieces[0]?.slug).toBe("ottawas-battery-bet");
  });

  it("writes a brief with the exchange, the pieces and the House's history", () => {
    const [s] = groupStories(
      [clip({})],
      new Map(),
      () => [],
      () => null,
    );
    const hit = {
      sitting: "441:38",
      day: "2022-03-01",
      clock: "14:20",
      name: "Candice Bergen",
      detail: "Portage—Lisgar",
      party: "CPC",
      subject: "The Economy",
      lang: "EN",
      kind: "q",
      person_id: "1",
      item_id: "11549805",
      text: "Stellantis was promised support.",
      snippet: "",
    } as unknown as HansardHit;
    const b = storyBrief(s as NonNullable<typeof s>, [hit], "article");
    expect(b).toContain('a piece about "Stellantis"');
    expect(b).toContain("> Raquel Dancho, Conservative: Where is the money?");
    expect(b).toContain("> Mélanie Joly, Liberal: We want our money back.");
    expect(b).toContain("https://canopticon.com/clips/c1");
    expect(b).toContain("2022-03-01, Candice Bergen, Portage—Lisgar, CPC (on The Economy)");
    expect(b).toContain("sitting-38/hansard#Int-11549805");
    expect(b).toContain("never with <q>");
    expect(b).toContain("Don't draft until I say go.");
    expect(storyBrief(s as NonNullable<typeof s>, [], "research")).toContain(
      'Research "Stellantis"',
    );
  });

  it("looks the story up in Hansard by phrase, then by its words", () => {
    expect(hansardSearches("Bail and repeat offenders")).toEqual([
      '"Bail and repeat offenders"',
      "Bail repeat offenders",
      "Bail repeat",
    ]);
    expect(hansardSearches("Stellantis")).toEqual(['"Stellantis"']);
  });
});
