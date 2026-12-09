// Videos (2026-12-08): the author asked for video in the top bar. The clips
// from Parliament are its first shelf; /clips, where they started, redirects.

import { describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";
import { renderClip, renderClips } from "../src/site/pages/clips";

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
        title: "Joly on what Stellantis owes",
        dek: "“$831 million is on the table.”",
        where: "Question Period",
        day: "2026-12-08",
        seconds: 41,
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

  it("gives a clip its own page: headline, the exchange by speaker, background, the pieces, the facts", () => {
    const html = renderClip({
      id: "601753632f514b2d",
      source_id: "parlvu:46332",
      day: "2026-12-08",
      start_s: 1500,
      end_s: 1540,
      speaker: "Minister of Industry",
      party: "Liberal",
      text: "Mr. Speaker, $831 million is on the table.",
      quote: "$831 million is on the table.",
      score: 5,
      reasons: '["Question Period"]',
      related: JSON.stringify([
        { route: "/articles/ottawas-battery-bet", title: "Ottawa's battery bet" },
      ]),
      status: "cut",
      post: null,
      why: null,
      risk: null,
      context: null,
      lag_s: 4.5,
      clip_key: "clips/601753632f514b2d.mp4",
      clip_bytes: 1,
      clip_start: 1500,
      clip_end: 1541,
      public: 1,
      x_id: null,
      x_url: null,
      x_views: null,
      x_reposts: null,
      x_replies: null,
      x_likes: null,
      error: null,
      updated_at: null,
      headline: "Joly on what Stellantis owes",
      dek: "A Conservative asked what Ottawa will recover from Stellantis.",
      background:
        "Ottawa served Stellantis a notice of default on 12 November.\n\nThe deadline is 12 December.",
      next: null,
      turns: JSON.stringify([
        {
          speaker: "Kyle Seeback (Dufferin—Caledon)",
          party: "Conservative",
          text: "Will the minister get the money back?",
        },
        {
          speaker: "Minister of Industry",
          party: "Liberal",
          text: "Mr. Speaker, $831 million is on the table.",
          name: "Mélanie Joly",
        },
      ]),
      source: "parlvu",
      source_title: "Question Period for HoC Sitting No. 181",
      page_url:
        "https://parlvu.parl.gc.ca/Harmony/en/PowerBrowser/PowerBrowserV2/20261208/-1/46332",
      media_url: "https://x/archives/2026-12-08/HoC_13-59-57_VH.mp4",
    });
    const at = html.indexOf('<header class="rp-head">');
    const head = html.slice(at, html.indexOf("</header>", at));
    expect(head).toContain('<div class="kline"><b>Video</b>');
    expect(head).toContain('<h1 class="h-display">Joly on what Stellantis owes</h1>');
    expect(head).toContain('<p class="dek">A Conservative asked');
    expect(html).toContain("<b>Kyle Seeback</b><span>Dufferin—Caledon, Conservative</span>");
    expect(html).toContain("<b>Mélanie Joly</b><span>Minister of Industry, Liberal</span>");
    expect(html).toContain("<h2>Background</h2><p>Ottawa served Stellantis");
    expect(html).toContain('href="/articles/ottawas-battery-bet" class="ent"');
    expect(html).toContain("8 December 2026, 2:24 pm");
    expect(html).toContain("<dd>0:41</dd>");
    expect(html).toContain("<title>Joly on what Stellantis owes");
  });

  it("sends the old address to it", async () => {
    const res = await get("/clips");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/videos");
  });

  it("lists videos newest first, a shelf a day, and narrows them by room", () => {
    const base = {
      start_s: 0,
      end_s: 30,
      speaker: null,
      party: null,
      text: "t",
      quote: null,
      score: 1,
      reasons: "[]",
      related: "[]",
      status: "cut",
      post: null,
      why: null,
      risk: null,
      context: null,
      lag_s: null,
      clip_key: "k",
      clip_bytes: 1,
      clip_end: 30,
      public: 1,
      x_id: null,
      x_url: null,
      x_views: null,
      x_reposts: null,
      x_replies: null,
      x_likes: null,
      error: null,
      updated_at: null,
      dek: null,
      background: null,
      next: null,
      turns: null,
      page_url: null,
    };
    const clip = (id: string, over: Partial<ClipRow>) => ({ ...base, id, ...over }) as ClipRow;
    const house = {
      source: "parlvu",
      source_id: "parlvu:1",
      source_title: "Question Period for HoC Sitting No. 181",
      media_url: "https://x/HoC_13-59-57_VH.mp4",
    };
    const senate = {
      source: "senvu",
      source_id: "senvu:2",
      source_title: "Senate sitting 111",
      media_url: "https://x/SoC_14-00-00_VH.mp4",
    };
    const rows = [
      clip("a000000000000001", {
        ...house,
        day: "2026-12-08",
        clip_start: 100,
        headline: "Early house",
      }),
      clip("a000000000000002", {
        ...senate,
        day: "2026-12-08",
        clip_start: 3000,
        headline: "Late senate",
      }),
      clip("a000000000000003", {
        ...house,
        day: "2026-12-07",
        clip_start: 5000,
        headline: "Yesterday",
      }),
      clip("a000000000000004", {
        ...house,
        day: "2026-12-08",
        clip_start: 200,
        headline: "Joined",
        segments: JSON.stringify([{ source: "parlvu:1" }, { source: "senvu:2" }]),
      }),
    ];
    const html = renderClips(rows);
    expect(html).not.toContain("From Parliament");
    const order = ["Late senate", "Joined", "Early house", "Yesterday"].map((t) => html.indexOf(t));
    expect(order.every((n, i) => n > 0 && (i === 0 || n > (order[i - 1] as number)))).toBe(true);
    expect(html).toContain("<h2>Tuesday, 8 December 2026</h2>");
    expect(html).toContain("<h2>Monday, 7 December 2026</h2>");
    expect(html).toContain('href="/videos?in=senate">Senate <span class="n">2</span>');
    const sen = renderClips(rows, { room: "senate" });
    expect(sen).toContain("Late senate");
    expect(sen).toContain("Joined");
    expect(sen).not.toContain("Yesterday");
    expect(sen).toContain('name="robots" content="noindex');
  });
});
