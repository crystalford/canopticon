// Embeds (2026-12-02, site/embed.ts): every table and chart in an essay or
// brief can be put on another site, with a credit link to the piece.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allArticles } from "../src/site/content/store";
import { pieceTables } from "../src/site/datasets";
import { embedHeight, embedSnippet } from "../src/site/embed";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);

const withTable = () => {
  const a = allArticles().find((x) => !x.withdrawn && pieceTables(x.body).length > 0);
  if (!a) throw new Error("no article with a table");
  return a;
};
const withChart = () => {
  const a = allArticles().find((x) => !x.withdrawn && (x.chart?.length ?? 0) >= 2);
  if (!a) throw new Error("no article with a chart");
  return a;
};

describe("the embed code", () => {
  it("is an iframe of the figure, then a credit with a real link to the piece", () => {
    const a = withTable();
    const code = embedSnippet(a, "table-1", "Table 1", 5);
    expect(code).toContain(`<iframe src="https://canopticon.com/embed/articles/${a.slug}/table-1"`);
    expect(code).toContain(`<a href="https://canopticon.com/articles/${a.slug}">`);
    expect(code).toContain("CC BY 4.0");
    expect(embedHeight("table-1", 200)).toBe(900);
  });

  it("is offered under every table and the chart, folded, with the download", async () => {
    const a = withTable();
    const html = await (await get(`/articles/${a.slug}`)).text();
    const n = pieceTables(a.body).length;
    expect((html.match(/<summary>Embed this table<\/summary>/g) ?? []).length).toBe(n);
    expect(html).toContain('data-copy-target="emb-table-1"');
    const c = withChart();
    expect(await (await get(`/articles/${c.slug}`)).text()).toContain(
      "<summary>Embed this chart</summary>",
    );
  });
});

describe("the embed page", () => {
  it("shows the table alone, credits the piece, and is never indexed", async () => {
    const a = withTable();
    const res = await get(`/embed/articles/${a.slug}/table-1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("link")).toBe(
      `<https://canopticon.com/articles/${a.slug}>; rel="canonical"`,
    );
    // Any site may frame it.
    expect(res.headers.get("x-frame-options")).toBeNull();
    const html = await res.text();
    expect(html).toContain('<figure class="tbl" id="table-1">');
    expect(html).toContain(`<a href="https://canopticon.com/articles/${a.slug}#table-1">`);
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('<header class="hd-in">');
    expect(html).not.toContain("Embed this table");
  });

  it("shows the chart, and answers 404 for a figure the piece does not have", async () => {
    const c = withChart();
    const html = await (await get(`/embed/articles/${c.slug}/chart`)).text();
    expect(html).toContain('<figure class="chart"');
    expect((await get(`/embed/articles/${c.slug}/table-99`)).status).toBe(404);
    expect((await get("/embed/articles/no-such-piece/chart")).status).toBe(404);
  });

  it("stays out of the sitemap", async () => {
    expect(await (await get("/sitemap.xml")).text()).not.toContain("/embed/");
  });
});
