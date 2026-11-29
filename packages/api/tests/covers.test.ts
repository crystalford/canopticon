// Covers and the entry (2026-11-29, docs/blackbox/BUILD-PLAN.md sections 2,
// 3 and 9): every public piece is listed with a cover drawn from its own
// words, the chosen covers say only what their pieces say, and the covers
// keep the author's rulings — no outlined type, no amber, the logomark in
// the corner, no two methods drawn alike.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import covers from "../content/covers.json";
import app from "../src/index";
import { allEntries } from "../src/site/data";
import { markFile } from "../src/site/mark";
import {
  type CoverSpec,
  GROUND,
  UNIT_NAMES,
  coverFor,
  coverSpecFor,
  drawCover,
} from "../src/site/pages/covers";

const env = { LOG_LEVEL: "error" };
const CONTENT = join(__dirname, "..", "content");
const SPECS = covers as Record<string, CoverSpec>;

/** The text of a piece's own file, as the build reads it. */
function fileText(key: string): string {
  const slug = key.split("/")[1] ?? "";
  for (const f of [join(CONTENT, `${key}.md`), join(CONTENT, "pages", `paper-${slug}.html`)])
    if (existsSync(f)) return readFileSync(f, "utf8").toLowerCase().replace(/’/g, "'");
  return "";
}

describe("covers", () => {
  it("every public piece of every type has an entry and a cover drawn from it", () => {
    const entries = allEntries();
    const types = new Set(entries.map((e) => e.type));
    for (const t of [
      "Theory",
      "Essay",
      "Brief",
      "Report",
      "Term",
      "Open question",
      "Method",
      "Probe",
    ])
      expect(types, t).toContain(t);
    for (const e of entries) {
      // No spec may fail to draw (coverFor would quietly fall back).
      expect(() => drawCover(coverSpecFor(e.subject), "t"), e.route).not.toThrow();
      const svg = coverFor(e.subject, "t");
      expect(svg, e.route).toMatch(/^<svg class="cv-svg" viewBox="0 0 400 250"/);
      expect(svg.length, e.route).toBeGreaterThan(400);
    }
  });

  it("a chosen cover shows only words and figures in its piece's own file", () => {
    for (const [key, spec] of Object.entries(SPECS)) {
      const body = fileText(key);
      expect(body, key).not.toBe("");
      const { texts } = drawCover(spec, "t");
      for (const t of texts) {
        for (const w of t.match(/[A-Za-zÀ-ÿ'’-]{3,}/g) ?? []) {
          const word = w
            .toLowerCase()
            .replace(/’/g, "'")
            .replace(/^[-']+|[-']+$/g, "");
          expect(body.includes(word), `${key}: "${word}"`).toBe(true);
        }
        for (const n of t.match(/\d[\d.,–]*\d|\d/g) ?? [])
          expect(body.includes(n), `${key}: ${n}`).toBe(true);
      }
    }
  });

  it("never draws outlined type", () => {
    for (const e of allEntries()) {
      const svg = coverFor(e.subject, "t");
      for (const m of svg.matchAll(/<text\b[^>]*>/g)) {
        expect(m[0], e.route).not.toMatch(/fill="none"/);
        expect(m[0], e.route).not.toMatch(/\bstroke=/);
      }
    }
  });

  it("uses no amber or orange", () => {
    const hue = (hex: string) => {
      const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
      const max = Math.max(r ?? 0, g ?? 0, b ?? 0);
      const min = Math.min(r ?? 0, g ?? 0, b ?? 0);
      if (max === min) return { h: 0, s: 0 };
      const d = max - min;
      let h =
        max === r
          ? ((g ?? 0) - (b ?? 0)) / d
          : max === g
            ? 2 + ((b ?? 0) - (r ?? 0)) / d
            : 4 + ((r ?? 0) - (g ?? 0)) / d;
      h = (h * 60 + 360) % 360;
      return { h, s: d / (1 - Math.abs(max + min - 1)) };
    };
    const src = readFileSync(join(__dirname, "..", "src", "site", "pages", "covers.ts"), "utf8");
    for (const hex of src.match(/#[0-9a-f]{6}\b/gi) ?? []) {
      const { h, s } = hue(hex);
      if (s > 0.4) expect(h < 20 || h > 50, `${hex} is amber or orange`).toBe(true);
    }
  });

  it("carries the logomark in its corner", () => {
    for (const spec of Object.values(SPECS))
      expect(drawCover(spec, "t").svg).toContain(
        '<g transform="translate(364 214) scale(0.3750)">',
      );
  });

  it("names only known units and grounds, and the build's list matches", () => {
    const build = readFileSync(join(__dirname, "..", "scripts", "build-content.mjs"), "utf8");
    const list = /COVER_UNITS = \[([\s\S]*?)\];/.exec(build)?.[1] ?? "";
    const names = [...list.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
    expect(new Set(names)).toEqual(new Set(UNIT_NAMES));
    for (const [key, spec] of Object.entries(SPECS)) {
      expect(UNIT_NAMES, key).toContain(spec.unit);
      expect(Object.keys(GROUND), key).toContain(spec.ground);
    }
  });

  it("draws no two methods alike", () => {
    const units = Object.entries(SPECS)
      .filter(([k]) => k.startsWith("methods/"))
      .map(([, s]) => s.unit);
    expect(new Set(units).size).toBe(units.length);
  });
});

describe("the entry on the front page", () => {
  it("lists pieces as entries with covers, and every id on the page is its own", async () => {
    const html = await (await app.fetch(new Request("http://test/"), env)).text();
    expect(html).toContain('class="ent"');
    expect(html).toContain('<span class="ent-c"><svg class="cv-svg"');
    expect(html).not.toContain('class="mc"');
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("wears the logomark beside the wordmark, and the favicon is the same drawing", async () => {
    const html = await (await app.fetch(new Request("http://test/"), env)).text();
    expect(html).toMatch(
      /<a href="\/" class="wm"><svg class="mk"[\s\S]*?<span class="wm-w">canopticon<\/span><\/a>/,
    );
    const fav = await (await app.fetch(new Request("http://test/favicon.svg"), env)).text();
    expect(fav).toBe(markFile(true));
  });
});
