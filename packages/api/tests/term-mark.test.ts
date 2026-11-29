// A coined word's mark (2026-11-29, site/term-mark.ts): two letters drawn
// like the logomark, a full stop in the word's family colour. Every coined
// word has one, the build checks its letters, and it shows where the word is
// listed: the front page's "Words coined here", the Lexicon and its own page.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { terms } from "../src/site/content/store";
import { familyColour, termMark } from "../src/site/term-mark";

const env = { LOG_LEVEL: "error" };
const get = async (p: string) => (await app.fetch(new Request(`http://test${p}`), env)).text();

describe("term marks", () => {
  it("gives every coined word its own two letters", () => {
    const syms = terms().map((t) => t.symbol);
    for (const s of syms) expect(s).toMatch(/^[A-Z][a-z]$/);
    expect(new Set(syms).size).toBe(syms.length);
  });

  it("draws the letters on the ink tile and the stop in the family colour", () => {
    const nc = terms().find((t) => t.id === "narcocrasis");
    const svg = termMark(nc ?? {}, 40);
    expect(svg).toContain('class="tm-bg"');
    expect(svg).toContain(">Nc</text>");
    expect(svg).toContain(`fill="${familyColour("krasis")}"`);
    expect(familyColour("krasis")).not.toBe(familyColour("voice"));
    expect(termMark({}, 40)).toBe("");
  });

  it("shows on the front page, the Lexicon and the word's own page", async () => {
    for (const p of ["/", "/lexicon", "/concepts/narcocrasis"])
      expect(await get(p), p).toContain('<svg class="tm');
  });
});
