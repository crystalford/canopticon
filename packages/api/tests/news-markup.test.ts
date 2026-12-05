// News pieces as news (2026-12-05): a short headline for lists, search and
// shares; NewsArticle markup with the day the piece last changed; and dated
// updates above the text.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allArticles, lastChanged, libraryItems, shortTitleOf } from "../src/site/content/store";
import { updatesHtml, updatesMarkdown } from "../src/site/pages/article";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);
const isNews = (a: { news?: boolean | string }) => a.news === true || a.news === "true";
const news = () => allArticles().filter((a) => !a.withdrawn && isNews(a));

describe("headlines", () => {
  it("every news piece has a title or headline of 70 characters or fewer", () => {
    for (const a of news()) expect(shortTitleOf(a).length, a.slug).toBeLessThanOrEqual(70);
  });

  it("no two news pieces share a headline", () => {
    const seen = news().map(shortTitleOf);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("the page keeps its full title as the heading, the tab and share card take the headline", async () => {
    const a = news().find((x) => x.headline);
    if (!a) throw new Error("no news piece with a headline");
    const html = await (await get(`/articles/${a.slug}`)).text();
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    expect(html).toMatch(/<h1 class="h-display[^"]*">/);
    const h1 = /<h1 class="h-display[^"]*">([^<]*)<\/h1>/.exec(html)?.[1] ?? "";
    expect(h1.length).toBeGreaterThan(70);
    expect(html).toContain(`<meta property="og:title" content="${esc(a.headline ?? "")}"`);
  });

  it("the Library's row carries it, so lists show the short one", () => {
    const a = news().find((x) => x.headline);
    const row = libraryItems().find((r) => r.route === `/articles/${a?.slug}`);
    expect(row?.headline).toBe(a?.headline);
  });
});

describe("news markup", () => {
  it("a news piece is a NewsArticle with its headline, dates, picture and section", async () => {
    for (const a of news().slice(0, 5)) {
      const html = await (await get(`/articles/${a.slug}`)).text();
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1] ?? "{}") as Record<string, unknown>)
        .find((x) => x["@type"] === "NewsArticle");
      expect(ld, a.slug).toBeTruthy();
      expect(ld?.headline).toBe(shortTitleOf(a));
      expect(String(ld?.headline).length).toBeLessThanOrEqual(70);
      expect(ld?.datePublished).toBe(a.date);
      expect(ld?.dateModified).toBe(lastChanged(a));
      expect(String(ld?.image)).toMatch(/^https:\/\/canopticon\.com\/card\//);
      if (a.headline) expect(ld?.alternativeHeadline).toBe(a.title);
    }
  });

  it("a piece that is not news stays an Article", async () => {
    const a = allArticles().find((x) => !x.withdrawn && !isNews(x));
    const html = await (await get(`/articles/${a?.slug}`)).text();
    expect(html).toContain('"@type":"Article"');
    expect(html).not.toContain('"@type":"NewsArticle"');
  });
});

describe("updates", () => {
  const a = {
    date: "2026-11-30",
    updates: [
      { date: "2026-12-09", text: "The Bank held its rate at 2.5% [3]." },
      { date: "2026-12-12", text: "The deadline passed with no deal." },
    ],
  };

  it("are shown newest first, each with its date", () => {
    const html = updatesHtml(a);
    expect(html.indexOf("12 December 2026")).toBeLessThan(html.indexOf("9 December 2026"));
    expect(html).toContain('<time datetime="2026-12-09">');
    expect(html).toContain("The Bank held its rate at 2.5% [3].");
  });

  it("set the day the piece last changed", () => {
    expect(lastChanged(a)).toBe("2026-12-12");
    expect(lastChanged({ date: "2026-11-30" })).toBe("2026-11-30");
  });

  it("are in the Markdown twin, and a piece without any shows nothing", () => {
    expect(updatesMarkdown(a)).toContain("- **2026-12-12.** The deadline passed with no deal.");
    expect(updatesHtml({})).toBe("");
    expect(updatesMarkdown({})).toEqual([]);
  });
});
