// The corrections ledger (src/site/corrections.ts, /corrections).
import { describe, expect, it } from "vitest";
import { article, researchDoc } from "../src/site/content/store";
import { CORRECTIONS, correctionsFor } from "../src/site/corrections";
import { esc } from "../src/site/layout";
import { renderCorrections } from "../src/site/pages/corrections";

describe("corrections ledger", () => {
  it("lists entries newest first, with real dates and kinds", () => {
    expect(CORRECTIONS.length).toBeGreaterThan(0);
    for (const c of CORRECTIONS) {
      expect(c.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(["Corrected", "Replaced", "Retitled", "Withdrawn"]).toContain(c.kind);
      expect(c.what.length).toBeGreaterThan(40);
    }
    const dates = CORRECTIONS.map((c) => c.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it("points every route at a piece that exists", () => {
    for (const c of CORRECTIONS) {
      if (!c.route) {
        expect(c.kind).toBe("Withdrawn");
        continue;
      }
      const art = c.route.match(/^\/articles\/(.+)$/);
      const doc = c.route.match(/^\/p\/(.+)$/);
      if (art) {
        const a = article(art[1] as string);
        expect(a, c.route).toBeTruthy();
        expect(a?.title).toBe(c.title);
        expect(Boolean(a?.withdrawn)).toBe(c.kind === "Withdrawn");
      } else if (doc) {
        expect(researchDoc(doc[1] as string), c.route).toBeTruthy();
      } else {
        throw new Error(`unexpected route ${c.route}`);
      }
    }
  });

  it("renders every entry and is linked from the footer", () => {
    const html = renderCorrections();
    for (const c of CORRECTIONS) expect(html).toContain(esc(c.what));
    expect(correctionsFor("/articles/who-runs-on-public-money").length).toBe(2);
    expect(html).toContain('<a href="/corrections"');
  });
});
