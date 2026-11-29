// A theory's emblem draws only the theory's own words (2026-11-29).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allTheories } from "../src/site/content/store";
import { figureSquare, figureWide } from "../src/site/og/figure";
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

  it("draws every word it lists, with ids of its own", () => {
    for (const slug of EMBLEM_SLUGS) {
      const svg = emblem(slug);
      expect(svg).toMatch(/^<svg class="em h-(blue|violet|teal|rose)"/);
      for (const m of svg.matchAll(/ id="([^"]+)"/g))
        expect(m[1]).toMatch(new RegExp(`^em-${slug}-`));
      const shown = svg.toLowerCase();
      for (const w of emblemWords(slug)) expect(shown, `${slug}: ${w}`).toContain(w.toLowerCase());
    }
  });

  it("composes a picture to share: name, few words, drawing, light colours inline", async () => {
    const t = allTheories().find((x) => x.slug === "the-certainty-handoff");
    if (!t) throw new Error("theory missing");
    for (const svg of [figureSquare(t), figureWide(t)]) {
      expect(svg).toContain("certainty");
      expect(svg).toContain("handoff");
      expect(svg).toContain('class="em h-blue"');
      expect(svg).toContain("<style>");
      expect(svg).not.toContain("var(--");
    }
    const r = await app.fetch(
      new Request("http://test/theories/the-certainty-handoff/figure.svg"),
      { LOG_LEVEL: "error" },
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("image/svg+xml");
    const page = await (
      await app.fetch(new Request("http://test/theories/the-certainty-handoff"), {
        LOG_LEVEL: "error",
      })
    ).text();
    expect(page).toContain('href="/theories/the-certainty-handoff/figure.png"');
  });
});
