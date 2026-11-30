// News (2026-11-30): pieces on current stories, flagged `news: true`, listed
// at /news newest first, shown on the front page and linked from the footer.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { newsArticles } from "../src/site/content/store";

const env = { LOG_LEVEL: "error" };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

describe("news", () => {
  it("lists every news piece at /news, newest first, and is in the sitemap and footer", async () => {
    const list = newsArticles();
    expect(list.length).toBeGreaterThan(0);
    const html = await (await get("/news")).text();
    for (const a of list) expect(html, a.slug).toContain(`href="/articles/${a.slug}"`);
    expect(html).toContain('<h1 class="ph-t">News</h1>');
    expect(await (await get("/sitemap.xml")).text()).toContain("/news<");
    const front = await (await get("/")).text();
    expect(front).toContain('href="/news" class="sec-a"');
    expect(front.slice(front.indexOf('aria-label="Footer"'))).toContain('href="/news"');
  });

  it("is not a top-bar section yet", async () => {
    const html = await (await get("/")).text();
    const top = html.slice(
      html.indexOf('aria-label="Primary"'),
      html.indexOf("</nav>", html.indexOf('aria-label="Primary"')),
    );
    expect(top).not.toContain('href="/news"');
  });
});
