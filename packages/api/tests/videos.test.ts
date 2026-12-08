// Videos (2026-12-08): the author asked for video in the top bar. The clips
// from Parliament are its first shelf; /clips, where they started, redirects.

import { describe, expect, it } from "vitest";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";

const env = { LOG_LEVEL: "error" };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);
const primary = (html: string) =>
  html.slice(
    html.indexOf('aria-label="Primary"'),
    html.indexOf("</nav>", html.indexOf('aria-label="Primary"')),
  );

describe("videos", () => {
  it("is in the top bar after News and before the Library menu, on every page", async () => {
    for (const path of ["/", "/news", "/theories"]) {
      const top = primary(await (await get(path)).text());
      expect(top.indexOf('href="/videos"'), path).toBeGreaterThan(top.indexOf('href="/news"'));
      expect(top.indexOf('href="/videos"'), path).toBeLessThan(top.indexOf('class="nav-lib"'));
    }
  });

  it("has its own page, lit in the top bar, and is in the footer", async () => {
    const res = await get("/videos");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<h1 class="ph-t">Videos</h1>');
    expect(primary(html)).toContain('href="/videos" aria-current="page"');
    expect(html.slice(html.indexOf('aria-label="Footer"'))).toContain('href="/videos"');
    expect(html).not.toContain('href="/clips"');
  });

  it("is in the Library menu", async () => {
    const html = await (await get("/theories")).text();
    const menu = html.slice(
      html.indexOf('class="nav-lib"'),
      html.indexOf("</details>", html.indexOf('class="nav-lib"')),
    );
    expect(menu).toContain('href="/videos"');
  });

  it("shows a clip on the pieces it bears on and at the head of News, and nowhere else", async () => {
    setClipCards([
      {
        id: "601753632f514b2d",
        title: "Minister of Industry",
        quote: "$831 million is on the table.",
        where: "Question Period",
        day: "2026-12-08",
        related: ["/articles/ottawas-battery-bet"],
      },
    ]);
    const on = await (await get("/articles/ottawas-battery-bet")).text();
    expect(on).toContain('<section class="clip-on" aria-label="Video">');
    expect(on).toContain('href="/clips/601753632f514b2d"');
    const off = await (await get("/articles/canadas-car-industry-1965-to-2026")).text();
    expect(off).not.toContain("clip-on");
    const news = await (await get("/news")).text();
    expect(news).toContain('class="clip-news"');
    expect(news).toContain('href="/clips/601753632f514b2d"');
    setClipCards([]);
    expect(await (await get("/news")).text()).not.toContain('class="clip-news"');
  });

  it("sends the old address to it", async () => {
    const res = await get("/clips");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/videos");
  });
});
