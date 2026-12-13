import { describe, expect, it } from "vitest";
import {
  type IdeaDraw,
  firstSentence,
  ideaMaterial,
  parseIdeas,
  reportGist,
} from "../src/clips/essay-ideas";
import { ideasSection } from "../src/site/pages/clips-essays";

const refs = new Map<string, IdeaDraw>([
  ["P1", { ref: "P1", kind: "piece", key: "a", label: "A", href: "/articles/a" }],
  ["P2", { ref: "P2", kind: "piece", key: "b", label: "B", href: "/articles/b" }],
  ["T1", { ref: "T1", kind: "theory", key: "t", label: "T", href: "/theories/t" }],
  [
    "S1",
    {
      ref: "S1",
      kind: "story",
      key: "Stellantis",
      label: "Stellantis",
      href: null,
      clips: ["c1", "c2"],
    },
  ],
]);

describe("video essay ideas (2026-12-13)", () => {
  it("keeps ideas that draw on two or more things, drops the rest", () => {
    const base = {
      question: "Q?",
      point: "It shows X.",
      why: "W.",
      shape: "An argument",
      minutes: 5,
    };
    const { ideas, dropped } = parseIdeas(
      {
        ideas: [
          { ...base, title: "Joined", refs: ["P1", "s1", "T1"] },
          { ...base, title: "One piece", refs: ["P1", "P1"] },
          { ...base, title: "Made up refs", refs: ["P9", "R4"] },
          { ...base, title: "Odd shape", shape: "Clickbait", minutes: 40, refs: ["P1", "P2"] },
        ],
      },
      refs,
    );
    expect(ideas.map((i) => i.title)).toEqual(["Joined", "Odd shape"]);
    expect(ideas[0]?.draws.map((d) => d.ref)).toEqual(["P1", "S1", "T1"]);
    expect(ideas[1]?.shape).toBe("The bigger picture");
    expect(ideas[1]?.minutes).toBe(8);
    expect(dropped).toHaveLength(2);
  });

  it("lists the whole site with references, and what was proposed before", () => {
    const { text, refs: r } = ideaMaterial(
      [{ story: "Stellantis", n: 5, best: 8, heads: "Joly pressed / Payne on jobs", ids: "c1,c2" }],
      ["An old idea"],
    );
    expect(text).toMatch(/^T1 \| /m);
    expect(text).toMatch(/^P1 \| /m);
    expect(text).toMatch(/^S1 \| Stellantis: 5 clips, best 8/m);
    expect(text).toContain("An old idea");
    expect(r.get("S1")?.clips).toEqual(["c1", "c2"]);
    expect([...r.values()].find((d) => d.kind === "report")?.href).toMatch(/^\/p\//);
  });

  it("reads a sentence and a report's short version plainly", () => {
    expect(firstSentence("Ottawa paid **$222m** [3]. Then more.")).toBe("Ottawa paid $222m.");
    expect(reportGist("# T\n\n## TL;DR\n\nThe fund paid first. More here.\n\n## Details\n")).toBe(
      "The fund paid first.",
    );
  });

  it("shows ideas with what they draw on, and a button to find more", () => {
    const html = ideasSection(
      [
        {
          id: "0123456789abcdef",
          title: "Who pays when a plant closes",
          question: "Q?",
          point: "P.",
          why: "W.",
          shape: "Where the money went",
          minutes: 6,
          draws: [...refs.values()],
          needs: "A 2025 figure.",
          status: "new",
          commentary_id: null,
          created_at: "2026-12-13",
        },
      ],
      false,
    );
    expect(html).toContain("Who pays when a plant closes");
    expect(html).toContain("Make this one");
    expect(html).toContain('href="/theories/t"');
    expect(html).toContain("Clips</span> Stellantis (2 clips)");
    expect(html).toContain("Find more ideas");
    expect(ideasSection([], true)).toContain('data-job-for="ideas"');
  });
});
