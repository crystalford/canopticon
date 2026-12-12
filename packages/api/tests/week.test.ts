import { describe, expect, it } from "vitest";
import { weekNoteText } from "../src/clips/substack";
import {
  type WeekItem,
  mondayOf,
  parseWeek,
  weekPost,
  weekSegments,
  weekSpan,
} from "../src/clips/week";

const seg = (from: number, to: number, who: string) => ({
  from,
  to,
  first: 1,
  last: 2,
  firstText: "First words.",
  lastText: "Last words.",
  speaker: who,
  party: null,
});
const item = (
  id: string,
  source: string,
  segs: ReturnType<typeof seg>[],
  related: string[] = [],
): WeekItem => ({
  id,
  kind: "exchange",
  day: "2026-12-08",
  source,
  setting: "Question Period",
  headline: id,
  dek: "",
  related,
  score: 8,
  stretches: segs,
});
const items = [
  item("a", "parlvu:1", [seg(0, 40, "Joly"), seg(50, 90, "Poilievre")], ["/articles/stellantis"]),
  item("b", "parlvu:2", [seg(0, 45, "Fraser")]),
  item("c", "parlvu:2", [seg(100, 150, "Champagne")]),
  item("d", "parlvu:3", [seg(0, 30, "Anand")]),
];

describe("This week in Parliament", () => {
  it("names the week and finds its Monday", () => {
    expect(weekSpan("2026-12-07", "2026-12-11")).toBe("7 to 11 December 2026");
    expect(weekSpan("2026-11-30", "2026-12-04")).toBe("30 November to 4 December 2026");
    expect(mondayOf("2026-12-11")).toBe("2026-12-07");
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
  });

  it("keeps stories with real stretches, none twice, and marks each story's first", () => {
    const { plan, dropped } = parseWeek(
      {
        intro: "Stellantis, bail and the budget.",
        stories: [
          {
            heading: "Stellantis and Brampton",
            summary: "s1",
            parts: [
              { item: 1, stretch: 1 },
              { item: 1, stretch: 2 },
            ],
          },
          {
            heading: "Bail reform",
            summary: "s2",
            parts: [
              { item: 2, stretch: 1 },
              { item: 1, stretch: 1 },
            ],
          },
          { heading: "The budget", summary: "s3", parts: [{ item: 3, stretch: 1 }] },
          { heading: "Nowhere", summary: "x", parts: [{ item: 9, stretch: 1 }] },
        ],
      },
      items,
    );
    expect(plan?.stories.map((s) => s.heading)).toEqual([
      "Stellantis and Brampton",
      "Bail reform",
      "The budget",
    ]);
    expect(plan?.stories[1]?.segments).toHaveLength(1);
    expect(dropped).toEqual(["Nowhere: names a stretch that is not listed"]);
    const segs = weekSegments(plan as NonNullable<typeof plan>);
    expect(segs.map((g) => (g as { chapter?: string }).chapter ?? null)).toEqual([
      "Stellantis and Brampton",
      null,
      "Bail reform",
      "The budget",
    ]);
  });

  it("is no week with fewer than three stories", () => {
    const { plan } = parseWeek(
      { intro: "x", stories: [{ heading: "One", summary: "s", parts: [{ item: 1, stretch: 1 }] }] },
      items,
    );
    expect(plan).toBeNull();
  });

  it("writes the post, and the Note from it", () => {
    const { plan } = parseWeek(
      {
        intro: "The week.",
        stories: [
          {
            heading: "Stellantis",
            summary: "S.",
            parts: [
              { item: 1, stretch: 1 },
              { item: 1, stretch: 2 },
            ],
          },
          { heading: "Bail", summary: "B.", parts: [{ item: 2, stretch: 1 }] },
          { heading: "Budget", summary: "C.", parts: [{ item: 3, stretch: 1 }] },
        ],
      },
      items,
    );
    const post = weekPost(
      plan as NonNullable<typeof plan>,
      "7 to 11 December 2026",
      "w1",
      new Map([["/articles/stellantis", "Ottawa's battery bet"]]),
    );
    expect(post).toContain("# This week in Parliament, 7 to 11 December 2026");
    expect(post).toContain("The week in one video: https://canopticon.com/clips/w1");
    expect(post).toContain(
      "## Stellantis\n\nS.\n\nWatch: https://canopticon.com/clips/a\nRead: Ottawa's battery bet, https://canopticon.com/articles/stellantis",
    );
    const note = weekNoteText(post);
    expect(note.startsWith("This week in Parliament, 7 to 11 December 2026")).toBe(true);
    expect(note).not.toContain("#");
    expect(note).not.toMatch(/https?:\/\//);
    expect(note).toContain("This week:\n– Stellantis");
  });
});
