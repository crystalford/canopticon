// Covers follow the theme (2026-12-02, site/pages/cover-tokens.ts): every
// colour a cover is drawn with has a dark counterpart, and the stylesheet
// repaints by the colour written in the SVG.

import { describe, expect, it } from "vitest";
import { catalog } from "../src/site/catalog";
import { COVER_TOKENS, coverRules } from "../src/site/pages/cover-tokens";
import { coverFor } from "../src/site/pages/covers";
import { SITE_CSS } from "../src/site/styles";

describe("covers in dark mode", () => {
  it("draws every cover only in colours that have a dark counterpart", () => {
    const known = new Set<string>(Object.values(COVER_TOKENS).map((v) => v[0]));
    const stray = new Set<string>();
    for (const i of catalog()) {
      const svg = coverFor(i.entry.subject, "t");
      for (const m of svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g))
        if (!known.has(m[1] ?? "")) stray.add(m[1] ?? "");
    }
    // A colour added to covers.ts without a token here would stay bright on
    // a dark page.
    expect([...stray]).toEqual([]);
  });

  it("gives each token a light and a dark value in the stylesheet, and a rule", () => {
    for (const [k, [light, dark]] of Object.entries(COVER_TOKENS)) {
      expect(SITE_CSS).toContain(`--cv-${k}: ${light};`);
      expect(SITE_CSS).toContain(`--cv-${k}: ${dark};`);
      expect(SITE_CSS).toContain(`var(--cv-${k})`);
    }
    expect(SITE_CSS).toContain(coverRules());
  });

  it("marks the corner mark so its white letter is not painted as a card", () => {
    const svg = coverFor(
      catalog()[0]?.entry.subject ?? { route: "/x", kind: "Essay", title: "x" },
      "t",
    );
    expect(svg).toContain('<g class="cv-mk"');
    expect(coverRules()).toContain('.cv-svg .cv-mk [fill="#ffffff"] { fill: var(--cv-mark-fg); }');
  });
});
