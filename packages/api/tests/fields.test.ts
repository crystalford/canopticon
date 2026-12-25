// Seven fields, open tags, the Checked series, the footer and About
// (2026-12-01, content/fields.json).

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { checkedArticles, fields, libraryItems } from "../src/site/content/store";
import { allTags } from "../src/site/data";
import { SITE_LINE } from "../src/site/layout";

const env = { ANTHROPIC_API_KEY: "test", LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

describe("fields and tags", () => {
  it("files every piece under one of the seven fields", () => {
    const names = new Set(fields().map((f) => f.name));
    expect(names.size).toBe(7);
    for (const r of libraryItems())
      if (r.topic && r.topic !== "Other")
        expect(names.has(r.topic), `${r.route}: ${r.topic}`).toBe(true);
  });

  it("keeps the old topics as tags, with Canada across fields", () => {
    const tags = new Set(allTags().map((t) => t.name));
    for (const t of ["Canada", "McLuhan", "Housing", "Attribution"])
      expect(tags.has(t), t).toBe(true);
    const canada = libraryItems().filter((r) => r.tags?.includes("Canada"));
    expect(new Set(canada.map((r) => r.topic)).size).toBeGreaterThan(1);
  });

  it("sends an old topic's address to its tag or its field", async () => {
    const tag = await get("/topics/housing");
    expect(tag.status).toBe(301);
    expect(tag.headers.get("location")).toBe("/tags/housing");
    const field = await get("/topics/health-and-self-care");
    expect(field.headers.get("location")).toBe("/topics/health");
  });

  it("gives every tag a page and a feed, and lists them all", async () => {
    const page = await (await get("/tags/canada")).text();
    expect(page).toContain("Canada");
    expect(page).toContain("/tags/canada/feed.xml");
    const feed = await get("/tags/canada/feed.xml");
    expect(feed.headers.get("content-type")).toContain("rss");
    expect(await feed.text()).toContain("<item>");
    expect(await (await get("/tags")).text()).toContain('href="/tags/mcluhan"');
    expect((await get("/tags/not-a-tag")).status).toBe(404);
  });

  it("shows a piece's tags beside its field", async () => {
    const html = await (await get("/articles/four-years-of-growth-from-more-people")).text();
    expect(html).toContain('href="/tags/canada" class="ktag"');
  });
});

describe("the Checked series", () => {
  it("lists its pieces on its own page and marks each piece", async () => {
    expect(checkedArticles().length).toBeGreaterThanOrEqual(10);
    const page = await (await get("/checked")).text();
    for (const a of checkedArticles()) expect(page, a.slug).toContain(`/articles/${a.slug}`);
    const piece = await (await get("/articles/temporary-support-checked")).text();
    expect(piece).toContain('href="/checked" class="kser"');
  });
});

describe("the footer, Follow and About", () => {
  it("carries the site line, a place to subscribe and four columns", async () => {
    const html = await (await get("/research")).text();
    const foot = html.slice(html.indexOf('<footer class="ft">'));
    expect(foot).toContain(SITE_LINE);
    expect(foot).toContain('action="/follow"');
    for (const h of ["Stories", "Ideas", "Library", "The site"])
      expect(foot).toContain(`>${h}</span>`);
    expect(foot).toContain('href="/checked"');
  });

  it("leads Follow with everything, news, new methods and new theories", async () => {
    const html = await (await get("/follow")).text();
    expect(html).toContain("data-allkinds");
    for (const t of ["Everything", "News", "New methods", "New theories"])
      expect(html).toContain(`>${t}</span>`);
    expect(html).toContain("Choose subjects");
  });

  it("says what the site is for, shows one chain, and leaves out the plumbing", async () => {
    const html = await (await get("/about")).text();
    for (const id of ["how", "sections", "m-author", "use", "cite"])
      expect(html).toContain(`id="${id}"`);
    expect(html).toContain("/theories/the-buried-bottleneck");
    expect(html).toContain("canopticon.com/mcp");
    expect(html).not.toContain("For machines");
    expect(html).not.toContain("{{library_count}}");
  });
});
