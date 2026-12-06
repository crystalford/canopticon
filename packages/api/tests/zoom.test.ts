// Zoom levels (2026-12-06, the author's nesting method): a piece names the
// piece one level out and the pieces one level in; each page links them as
// "Zoom out" and "Zoom in", the Markdown twin lists them, and Read next puts
// them first. The build checks that the pair name each other and that the
// outer piece cites the inner one.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allArticles, article } from "../src/site/content/store";
import { zoomHtml, zoomMarkdown, zoomRoutes } from "../src/site/pages/article";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);

describe("zoom levels", () => {
  it("every pair names each other, and the outer piece cites the inner one", () => {
    for (const a of allArticles()) {
      for (const inner of a.zoom_in ?? []) {
        const b = article(inner);
        expect(b, `${a.slug} → ${inner}`).not.toBeNull();
        expect(b?.zoom_out, `${inner} names ${a.slug} as zoom_out`).toBe(a.slug);
        expect(a.body.includes(`/articles/${inner}`), `${a.slug} cites ${inner}`).toBe(true);
      }
      if (a.zoom_out) expect(article(a.zoom_out)?.zoom_in).toContain(a.slug);
    }
  });

  it("the first nest runs from the grants count to the car industry", () => {
    expect(article("who-runs-on-public-money")?.zoom_out).toBe("ottawas-battery-bet");
    expect(article("ottawas-battery-bet")?.zoom_out).toBe("canadas-car-industry-1965-to-2026");
    expect(article("canadas-car-industry-1965-to-2026")?.zoom_in).toEqual(["ottawas-battery-bet"]);
  });

  it("the middle piece links both ways on its page and in its twin", async () => {
    const mid = article("ottawas-battery-bet");
    if (!mid) throw new Error("missing");
    const html = zoomHtml(mid);
    expect(html).toContain("Zoom out");
    expect(html).toContain('href="/articles/canadas-car-industry-1965-to-2026"');
    expect(html).toContain("Zoom in");
    expect(html).toContain('href="/articles/who-runs-on-public-money"');
    const page = await (await get("/articles/ottawas-battery-bet")).text();
    expect(page).toContain('class="based zoom"');
    const md = zoomMarkdown(mid).join("\n");
    expect(md).toContain("Zoom out: [");
    expect(md).toContain("Zoom in: [");
    const twin = await (await get("/articles/ottawas-battery-bet.md")).text();
    expect(twin).toContain("Zoom out:");
  });

  it("a piece with no zoom levels shows nothing", () => {
    expect(zoomHtml({})).toBe("");
    expect(zoomMarkdown({})).toEqual([]);
    expect(zoomRoutes({})).toEqual([]);
  });

  it("Read next puts the zoom pieces first", async () => {
    const page = await (await get("/articles/canadas-car-industry-1965-to-2026")).text();
    const next = page.slice(page.indexOf('class="rnext'));
    expect(next.indexOf("/articles/ottawas-battery-bet")).toBeGreaterThan(-1);
  });
});
