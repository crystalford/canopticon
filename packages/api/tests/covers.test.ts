// Covers and the entry (2026-11-29, docs/blackbox/BUILD-PLAN.md sections 2,
// 3 and 9): every public piece is listed with a cover drawn from its own
// words, the chosen covers say only what their pieces say, and the covers
// keep the author's rulings — chips and charts on a soft wash in the site's
// own colours, no outlined type, the logomark in the corner, no two methods
// drawn alike.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import covers from "../content/covers.json";
import app from "../src/index";
import { allEntries } from "../src/site/data";
import { markFile } from "../src/site/mark";
import {
  type CoverSpec,
  HUES,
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

  it("stands every cover on one of the site's soft washes, with its ink", () => {
    const used = new Set<string>();
    for (const e of allEntries()) {
      const svg = coverFor(e.subject, "t");
      const hue = HUES.find((h) => svg.includes(`stop-color="${h.a}"`));
      expect(hue, e.route).toBeTruthy();
      expect(svg, e.route).not.toMatch(/<filter/);
      if (hue) used.add(hue.name);
      // The same piece always wears the same colour.
      expect(coverFor(e.subject, "u").replace(/cvw-u/g, "cvw-t").replace(/-u_/g, "-t_")).toContain(
        `stop-color="${hue?.a}"`,
      );
    }
    expect(used.size).toBe(HUES.length);
  });

  it("carries the logomark in its corner", () => {
    for (const spec of Object.values(SPECS))
      expect(drawCover(spec, "t").svg).toContain(
        '<g class="cv-mk" transform="translate(354 216) scale(0.3438)">',
      );
  });

  it("names only known units, and the build's list matches", () => {
    const build = readFileSync(join(__dirname, "..", "scripts", "build-content.mjs"), "utf8");
    const list = /COVER_UNITS = \[([\s\S]*?)\];/.exec(build)?.[1] ?? "";
    const names = [...list.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(new Set(names)).toEqual(new Set(UNIT_NAMES));
    for (const [key, spec] of Object.entries(SPECS)) expect(UNIT_NAMES, key).toContain(spec.unit);
  });

  it("names every chosen cover in a caption at its foot, on one line, clear of the mark", () => {
    for (const [key, spec] of Object.entries(SPECS)) {
      expect(spec.subj, key).toBeTruthy();
      const size = Number(
        /<text x="24\.0" y="231\.5" font-size="([\d.]+)"/.exec(drawCover(spec, "t").svg)?.[1],
      );
      expect(size, key).toBeGreaterThanOrEqual(10);
      expect(size, key).toBeLessThanOrEqual(12.5);
    }
  });

  it("draws each piece on one deep field in white, the same in either theme", () => {
    for (const [key, spec] of Object.entries(SPECS)) {
      const svg = drawCover(spec, "t", key).svg;
      const hue = HUES.find((h) => svg.includes(`stop-color="${h.a}"`));
      expect(hue, key).toBeTruthy();
      // The caption's strip, and nothing drawn in the old card's greys.
      expect(svg, key).toContain('<rect y="204" width="400" height="46" fill="#000000"');
      for (const old of ["#1d2026", "#5d6472", "#c9cfdb", "#eef0f4", "#2b50d6", "#e6ecff"])
        expect(svg, `${key}: ${old}`).not.toContain(old);
    }
  });

  it("gives the same kind of data more than one drawing", () => {
    const kinds = (unit: string) =>
      new Set(
        Object.entries(SPECS)
          .filter(([, s]) => s.unit === unit)
          .map(([key, spec]) => drawCover(spec, "t", key).kind),
      );
    expect(kinds("bars").size).toBeGreaterThanOrEqual(3);
    expect(kinds("flow").size).toBeGreaterThanOrEqual(2);
    expect(kinds("pairs").size).toBeGreaterThanOrEqual(2);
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
    expect(html).toContain('<span class="ent-c"><img src="/photo/');
    // A card is its photograph or its words: the drawn tile is in no list.
    expect(html).not.toContain('<span class="ent-c"><svg');
    expect(html).not.toContain('class="mc"');
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("wears the logomark alone in the bar, named for a screen reader, and the favicon is the same drawing", async () => {
    const html = await (await app.fetch(new Request("http://test/"), env)).text();
    expect(html).toMatch(
      /<a href="\/" class="wm"><svg class="mk"[^\n]*?<\/svg><span class="vh">Canopticon<\/span><\/a>/,
    );
    const fav = await (await app.fetch(new Request("http://test/favicon.svg"), env)).text();
    expect(fav).toBe(markFile(true));
  });
});
