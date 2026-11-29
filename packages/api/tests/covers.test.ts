// Covers and the entry (2026-11-29, docs/blackbox/BUILD-PLAN.md sections 2,
// 3 and 9): every public piece is listed with a cover drawn from its own
// words, the chosen covers say only what their pieces say, and the covers
// keep the author's rulings — charts on one ground, mostly black and white,
// one quiet colour fixed by topic, no outlined type, no gradients, the
// logomark in the corner, no two methods drawn alike.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import covers from "../content/covers.json";
import app from "../src/index";
import { allEntries } from "../src/site/data";
import { markFile } from "../src/site/mark";
import {
  ACCENTS,
  type CoverSpec,
  TOPIC_ACCENT,
  UNIT_NAMES,
  accentFor,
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

  it("stands every cover on one ground, with no gradients, glows or shadows", () => {
    for (const e of allEntries()) {
      const svg = coverFor(e.subject, "t");
      expect(svg, e.route).toContain('<rect width="400" height="250" fill="#f6f7f8"/>');
      expect(svg, e.route).not.toMatch(/Gradient|<filter|opacity=/);
    }
  });

  it("gives each cover one colour, its topic's, and every topic a colour of the set", () => {
    const set = new Set(Object.values(ACCENTS));
    for (const name of Object.values(TOPIC_ACCENT)) expect(Object.keys(ACCENTS)).toContain(name);
    for (const e of allEntries()) {
      const svg = coverFor(e.subject, "t").replace(
        /<g transform="translate\(364 214\)[\s\S]*$/,
        "",
      );
      const used = new Set(
        (svg.match(/#[0-9a-f]{6}\b/gi) ?? []).map((h) => h.toLowerCase()).filter((h) => set.has(h)),
      );
      expect(used.size, e.route).toBeLessThanOrEqual(1);
      if (e.subject.topic && used.size)
        expect([...used][0], e.route).toBe(accentFor(e.subject.topic));
    }
  });

  it("carries the logomark in its corner", () => {
    for (const spec of Object.values(SPECS))
      expect(drawCover(spec, "t").svg).toContain(
        '<g transform="translate(364 214) scale(0.3750)">',
      );
  });

  it("names only known units, and the build's list matches", () => {
    const build = readFileSync(join(__dirname, "..", "scripts", "build-content.mjs"), "utf8");
    const list = /COVER_UNITS = \[([\s\S]*?)\];/.exec(build)?.[1] ?? "";
    const names = [...list.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(new Set(names)).toEqual(new Set(UNIT_NAMES));
    for (const [key, spec] of Object.entries(SPECS)) expect(UNIT_NAMES, key).toContain(spec.unit);
  });

  it("keeps every chosen cover's subject on one line, clear of the corner", () => {
    for (const [key, spec] of Object.entries(SPECS)) {
      expect(spec.subj, key).toBeTruthy();
      const size = Number(
        /<text x="22\.0" y="38\.0" font-size="([\d.]+)"/.exec(drawCover(spec, "t").svg)?.[1],
      );
      expect(size, key).toBeGreaterThanOrEqual(14);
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
