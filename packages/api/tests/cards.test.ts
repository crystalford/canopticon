// Entries (2026-11-28): cards open with a drawing of the idea (a theory's
// loop, a method's track), terms are set like a dictionary entry, and rows
// carry one complete line and a quiet line of facts. No
// labels in capitals, no box inside the card, no pill where the section
// already names the kind, no numbers on lists that are not sequences.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { firstSentence, formulaHtml, metaLine } from "../src/site/pages/entry";

const env = { LOG_LEVEL: "error" };
const page = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();

describe("entry cards", () => {
  it("draws a formula's lines with arrows a screen reader hears as words", () => {
    const html = formulaHtml("a → b || c → d");
    expect(html.match(/class="fx-l"/g)?.length).toBe(2);
    expect(html).toContain('<span class="fx-a" aria-hidden="true">→</span>');
    expect(html).toContain("leads to");
  });

  it("joins facts with commas, never middle dots", () => {
    expect(metaLine(["9 sources · 6 min", "28 Nov"])).toBe(
      '<span class="e-meta">9 sources, 6 min, 28 Nov</span>',
    );
    expect(metaLine([undefined, false])).toBe("");
  });

  it("keeps a summary's first sentence whole", () => {
    expect(firstSentence("One thing. Another.")).toBe("One thing.");
    expect(firstSentence("No full stop here")).toBe("No full stop here");
  });

  it("theory and method cards are entries: a cover, what it is, its sentence", async () => {
    for (const p of ["/theories", "/methods"]) {
      const html = await page(p);
      expect(html, p).toContain('class="ent"');
      // Every card here has its photograph, and none a drawn tile.
      const cards = html.match(/class="ent(?: lead)?"/g)?.length ?? 0;
      const pictures = html.match(/<span class="ent-c"><img src="\/photo\//g);
      expect(pictures?.length, p).toBe(cards);
      expect(html, p).not.toContain('class="cv-svg"');
      expect(html, p).not.toContain('<svg class="em h-');
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size, p).toBe(ids.length);
    }
    expect(await page("/theories")).toContain("What helps");
  });

  it("term cards are set like a dictionary entry", async () => {
    const html = await page("/lexicon");
    expect(html).toContain('class="card tw"');
    expect(html).toContain('class="tw-et"');
    expect(html).not.toContain("term-card");
  });

  it("library rows are not numbered", async () => {
    const html = await page("/essays");
    expect(html).not.toContain("lib-rank");
    expect(html).toContain('class="entr-f"');
  });
});
