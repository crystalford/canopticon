// Tools for making pieces (2026-12-01): a command that starts a piece with
// every required field and files it, counts the build works out from the
// piece itself instead of typed figures, advisory notes on figures with no
// source and on the author's repeated voice corrections, and follow-up dates
// for news pieces shown in Admin.

import { describe, expect, it } from "vitest";
import {
  articleCounts,
  derivedLibrary,
  figureNotes,
  voiceNotes,
} from "../scripts/build-content.mjs";
import { countSources, parseArgs, prependEntry, prependRow } from "../scripts/new-piece.mjs";
import { allArticles } from "../src/site/content/store";
import { articleMinutes, libraryRowForRoute } from "../src/site/data";
import { followUps } from "../src/site/pages/admin";

describe("counts worked out from the piece", () => {
  it("counts minutes the way the page does, and sources from the list or the record", () => {
    const body = `${"word ".repeat(1000)}\n\n## Sources\n\n1. A.\n2. B.\n3. C.\n`;
    expect(articleCounts(body)).toMatchObject({
      min: 5,
      sources: 3,
      quotes: 0,
      stat: "3 sources · 5 min",
    });
    const rec = `Text <q doc="a" section="s">x</q> and <q doc="a" section="s">y</q>.`;
    expect(articleCounts(rec)).toMatchObject({
      quotes: 2,
      sources: 1,
      stat: "2 quotes · 1 source · 1 min",
    });
  });

  it("gives every live article row the page's own reading time", () => {
    for (const a of allArticles()) {
      const r = libraryRowForRoute(`/articles/${a.slug}`) as { min?: number | string } | undefined;
      if (r?.min) expect(Number(r.min), a.slug).toBe(articleMinutes(a));
    }
  });

  it("states a theory's propositions and strong count from its file", () => {
    const rows = derivedLibrary(
      [{ route: "/theories/x", stat: "typed by hand" }],
      {},
      { x: { propositions: [{ grade: "Strong" }, { grade: "Proposed" }] } },
    );
    expect(rows[0]?.stat).toBe("2 propositions · 1 strong");
  });
});

describe("advisory notes", () => {
  it("flags a paragraph with a figure and no source, and lets cited or own-arithmetic ones pass", () => {
    expect(figureNotes("Prices rose 12.5% last year.")).toHaveLength(1);
    expect(figureNotes("Prices rose 12.5% last year [3].")).toHaveLength(0);
    expect(figureNotes("About $4.2 billion (this brief's arithmetic).")).toHaveLength(0);
    expect(figureNotes("**Up 12.5%.**")).toHaveLength(0);
    expect(figureNotes("Body.\n\n## Sources\n\n1. Report, 2026, 45.6% of pages.")).toHaveLength(0);
  });

  it("names the author's repeated corrections without failing anything", () => {
    expect(voiceNotes("The figure is a projection, not a measurement.").join()).toMatch(/X, not Y/);
    expect(voiceNotes("We'll know if the plant opens.").join()).toMatch(/prediction/);
    expect(voiceNotes("A plain sentence about a plant.")).toHaveLength(0);
  });
});

describe("the new-piece command", () => {
  it("reads its arguments", () => {
    expect(parseArgs(["brief", "a-slug", "--title", "A title", "--news"])).toEqual({
      kind: "brief",
      slug: "a-slug",
      opts: { title: "A title", news: true },
    });
  });

  it("inserts rows as text, leaving the rest of the file as it was", () => {
    const arr = '[\n {\n  "route": "/b"\n }\n]\n';
    const next = prependRow(arr, { route: "/a" });
    expect((JSON.parse(next) as Array<{ route: string }>).map((r) => r.route)).toEqual([
      "/a",
      "/b",
    ]);
    expect(next.endsWith(arr.slice(2))).toBe(true);
    const obj = '{\n "b": {\n  "x": 1\n }\n}\n';
    expect(Object.keys(JSON.parse(prependEntry(obj, "a", { x: 0 })))).toEqual(["a", "b"]);
  });

  it("counts a report's sources", () => {
    expect(countSources("# T\n\nBody\n\n## Sources\n\n1. A\n2. B\n")).toBe(2);
    expect(countSources("# T\n\nNo list.")).toBe(0);
  });
});

describe("follow-ups", () => {
  it("lists news pieces whose follow-up date is within two weeks or past", () => {
    const due = followUps(new Date("2026-12-01T12:00:00Z"));
    expect(due.map((d) => d.slug)).toContain("bank-of-canada-mandate-and-the-december-decision");
    expect(due.every((d) => d.date <= "2026-12-15")).toBe(true);
    const later = followUps(new Date("2026-12-20T12:00:00Z"));
    const bank = later.find((d) => d.slug === "bank-of-canada-mandate-and-the-december-decision");
    expect(bank?.overdue).toBe(true);
  });
});
