// A theory's emblem draws only the theory's own words (2026-11-29).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allTheories } from "../src/site/content/store";
import { EMBLEM_SLUGS, emblem, emblemWords } from "../src/site/pages/emblems";

describe("emblems", () => {
  it("every emblem belongs to a theory that exists", () => {
    const slugs = new Set(allTheories().map((t) => t.slug));
    for (const slug of EMBLEM_SLUGS) expect(slugs.has(slug), slug).toBe(true);
  });

  it("every word an emblem shows is in its theory's own file", () => {
    for (const slug of EMBLEM_SLUGS) {
      const text = readFileSync(`content/theories/${slug}.md`, "utf8").toLowerCase();
      for (const w of emblemWords(slug)) expect(text, `${slug}: ${w}`).toContain(w.toLowerCase());
    }
  });

  it("draws every word it lists, and nothing with an id", () => {
    for (const slug of EMBLEM_SLUGS) {
      const svg = emblem(slug);
      expect(svg).toMatch(/^<svg class="em"/);
      expect(svg).not.toContain(" id=");
      const shown = svg.toLowerCase();
      for (const w of emblemWords(slug)) expect(shown, `${slug}: ${w}`).toContain(w.toLowerCase());
    }
  });
});
