// Terms we use (2026-11-30): standard terms the site relies on and did not
// coin — surrogate endpoint, placebo, meta-analysis — each with a page that
// gives a sourced definition, how the site uses it and every piece using it,
// listed in the Lexicon apart from the coined words, and linked from its first
// mention in a piece.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { glossary } from "../src/site/content/store";
import { spliceLinks } from "../src/site/links";

const env = { LOG_LEVEL: "error" };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

describe("terms we use", () => {
  it("each term has a sourced definition that opens with it, and at least two pieces", () => {
    expect(glossary().length).toBeGreaterThan(5);
    for (const g of glossary()) {
      expect(g.definition.toLowerCase().replace(/^(a|an|the)\s+/, "")).toMatch(
        new RegExp(`^${g.term.toLowerCase().replace(/[-]/g, "\\-")}`),
      );
      expect(g.source.url).toMatch(/^https:\/\//);
      expect(g.appears.length, g.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("gives each term a page with its definition, source and the pieces using it", async () => {
    for (const g of glossary()) {
      const res = await get(`/glossary/${g.id}`);
      expect(res.status, g.id).toBe(200);
      const html = await res.text();
      expect(html).toContain(g.source.url);
      expect(html).toContain("How this site uses it");
      for (const a of g.appears) expect(html).toContain(`href="${a.route}"`);
      expect(html).toContain('"@type":"DefinedTerm"');
      expect(html).toContain("/lexicon#used");
    }
  });

  it("lists the terms in the Lexicon, in a set apart from the coined words", async () => {
    const html = await (await get("/lexicon")).text();
    expect(html).toContain('id="used"');
    for (const g of glossary()) expect(html).toContain(`href="/glossary/${g.id}"`);
    expect(html).toContain("Terms used at Canopticon");
    const md = await (await get("/lexicon.md")).text();
    expect(md).toContain("## Terms we use");
  });

  it("links a term's first mention in a piece that uses it, once", async () => {
    const g = glossary().find((x) => x.id === "surrogate-endpoint");
    expect(g).toBeTruthy();
    const piece = g?.appears.find((a) => a.route.startsWith("/theories/"));
    expect(piece).toBeTruthy();
    const html = await (await get(piece?.route ?? "/")).text();
    expect((html.match(/href="\/glossary\/surrogate-endpoint"/g) ?? []).length).toBe(1);
  });

  it("never places a link inside a drawing or a table", () => {
    const out = spliceLinks(
      "<svg><text>placebo</text></svg><table><tr><td>placebo</td></tr></table><p>On placebo.</p>",
      [{ label: "placebo", href: "/glossary/placebo", title: "t", kind: "term" }],
    ).html;
    expect(out).toContain("<svg><text>placebo</text></svg>");
    expect(out).toContain("<td>placebo</td>");
    expect(out).toContain('<p>On <a class="xl term" href="/glossary/placebo"');
  });

  it("is in the sitemap, and /glossary goes to the Lexicon's section", async () => {
    const xml = await (await get("/sitemap.xml")).text();
    for (const g of glossary()) expect(xml).toContain(`/glossary/${g.id}<`);
    const res = await get("/glossary");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/lexicon#used");
  });
});
