import { describe, expect, it } from "vitest";
import { article } from "../src/site/content/store";
import { graphicFor, graphicHtml, graphicRoutes, litOf } from "../src/site/graphics";
import { renderArticle } from "../src/site/pages/article";

describe("the graphics inside pieces", () => {
  it("show no figure that the piece's own text does not have", () => {
    for (const r of graphicRoutes()) {
      const a = article(r.replace("/articles/", ""));
      expect(a, r).toBeTruthy();
      const text = String(a?.body);
      const words = graphicHtml(r).replace(/<[^>]+>/g, " ");
      for (const n of words.match(/\d[\d.,]*\d|\d+/g) ?? []) {
        // The size of one mark, and "in 100", are about the drawing.
        if (["100", "100,000"].includes(n)) continue;
        expect(text.includes(n), `${r}: ${n}`).toBe(true);
      }
    }
  });

  it("draw as many marks as they say", () => {
    for (const n of [0, 31, 62, 100]) expect(litOf(n).filter(Boolean).length).toBe(n);
    for (const r of graphicRoutes()) {
      const g = graphicFor(r);
      if (g?.kind === "part") expect(graphicHtml(r).match(/<b><\/b>/g)?.length).toBe(g.lit);
    }
  });

  it("stand above the short version, which keeps its words and drops the drawn cover", () => {
    const a = article("canadas-car-industry-1965-to-2026");
    if (!a) throw new Error("no piece");
    const html = renderArticle(a);
    const at = html.indexOf('<figure class="gfx red">');
    expect(at).toBeGreaterThan(0);
    const short = html.slice(html.indexOf('class="glance short"'));
    expect(html.indexOf('class="glance short"')).toBeGreaterThan(at);
    expect(short.slice(0, 1500)).not.toContain("sv-cover");
    expect(short.slice(0, 1500)).toContain('class="sv-f"');
  });
});
