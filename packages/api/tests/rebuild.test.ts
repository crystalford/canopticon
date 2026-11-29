import { describe, expect, it } from "vitest";
import { beforeSources, rebuildBlock } from "../src/site/pages/build";

// Rebuild it (2026-11-29): the end of a piece asks for its argument back.
const a = {
  build: [
    { move: "Puzzle|You feel it working, the research says low" },
    { move: "Reframe|Low certainty rates the research|1,2" },
    { move: "Evidence|Few treatments clear the bar|3" },
    { move: "So|Read the grade as how much was tested" },
  ],
};

describe("rebuild it", () => {
  const html = rebuildBlock(a);

  it("asks for each move by its role, in order, with a line to write on", () => {
    expect(html.match(/<input class="rb-in"/g)?.length).toBe(4);
    expect(html.indexOf("Puzzle")).toBeLessThan(html.indexOf("Reframe"));
    expect(html).toContain('aria-label="Step 2, Reframe: in your own words"');
  });

  it("keeps the piece's own version folded until asked", () => {
    const check = html.slice(html.indexOf("<details"));
    expect(check).toContain("Compare with the piece");
    expect(check).toContain("Low certainty rates the research");
    expect(html.slice(0, html.indexOf("<details"))).not.toContain("Low certainty rates");
  });

  it("is left out of a piece with fewer than three moves", () => {
    expect(rebuildBlock({ build: a.build.slice(0, 2) })).toBe("");
    expect(rebuildBlock({})).toBe("");
  });

  it("sits before the Sources heading, or at the end", () => {
    const body = '<h2 id="s-1">1 What</h2><p>x</p><h2 id="s-2">Sources</h2><ol></ol>';
    const out = beforeSources(body, "<B>");
    expect(out).toContain('</p><B><h2 id="s-2">');
    expect(beforeSources("<p>x</p>", "<B>")).toBe("<p>x</p><B>");
  });
});
