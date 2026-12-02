// What crawlers spend their visits on (2026-12-02, site/crawl.ts): retired
// subject pages are gone, search and filtered lists are not crawled, and a
// plain-text copy names its page.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "../src/index";
import { indexNowKey } from "../src/lib/indexnow";
import { LIST_PARAMS, RETIRED_PREFIXES, canonicalOf } from "../src/site/crawl";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);

describe("retired subject pages", () => {
  it.each(RETIRED_PREFIXES.map((p) => [`/${p}/mark-carney`]))(
    "%s answers 410 with a way on, and no redirect to search",
    async (path) => {
      const res = await get(path);
      expect(res.status).toBe(410);
      expect(res.headers.get("location")).toBeNull();
      const html = await res.text();
      expect(html).toContain("This page was retired");
      expect(html).toContain('href="/search?q=mark%20carney"');
      expect(html).toContain('content="noindex');
    },
  );

  it("keeps the live pages on those shapes: fields and documents", async () => {
    expect((await get("/topics/health")).status).toBe(200);
    expect((await get("/topics/no-such-topic-ever")).status).toBe(410);
  });
});

describe("robots.txt", () => {
  it("keeps crawlers off search results and every list filter, and leaves the assets open", async () => {
    const txt = await (await get("/robots.txt")).text();
    expect(txt).toContain("Disallow: /search?");
    for (const p of LIST_PARAMS) {
      expect(txt).toContain(`Disallow: /*?${p}=`);
      expect(txt).toContain(`Disallow: /*&${p}=`);
    }
    // The stylesheet and script carry ?v=, which no rule may match.
    expect(txt).not.toMatch(/Disallow: \/\*\?v=|Disallow: \/\*\?$/m);
    expect(txt).toContain("Sitemap: https://canopticon.com/sitemap.xml");
  });

  it("names every parameter a list page reads", async () => {
    // A filter the Library offers that robots.txt does not name would be a
    // crawl trap: every combination is another address.
    const html = await (await get("/library")).text();
    const used = new Set(
      [...html.matchAll(/href="\/library\?([^"]+)"/g)].flatMap((m) =>
        (m[1] ?? "").split("&amp;").map((kv) => kv.split("=")[0] ?? ""),
      ),
    );
    for (const k of used) expect(LIST_PARAMS as readonly string[], k).toContain(k);
  });
});

describe("copies name their page", () => {
  it("knows which page a copy belongs to", () => {
    expect(canonicalOf("/theories/the-open-seam.md")).toBe("/theories/the-open-seam");
    expect(canonicalOf("/methods/find-an-open-seam/SKILL.md")).toBe("/methods/find-an-open-seam");
    expect(canonicalOf("/articles/pay-on-proof/table-1.csv")).toBe("/articles/pay-on-proof");
    expect(canonicalOf("/llms.txt")).toBeNull();
    expect(canonicalOf("/feed.xml")).toBeNull();
  });

  it.each([
    ["/theories/the-open-seam.md", "/theories/the-open-seam"],
    ["/articles/pay-on-proof.md", "/articles/pay-on-proof"],
    ["/methods/find-an-open-seam/SKILL.md", "/methods/find-an-open-seam"],
    ["/lexicon.md", "/lexicon"],
  ])("%s sends a canonical Link header", async (path, page) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers.get("link")).toBe(`<https://canopticon.com${page}>; rel="canonical"`);
  });
});

describe("pages", () => {
  it("may be kept by the browser for the back button, and by nothing shared", async () => {
    const res = await get("/theories");
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
  });

  it("marks a set of filters that matches nothing as not for indexing", async () => {
    const html = await (await get("/library?type=proposal&field=health")).text();
    if (/\b0 proposals\b|Nothing matches/.test(html)) expect(html).toContain('content="noindex');
  });

  it("gives every page in the sitemap a description a result page can show", async () => {
    const sm = await (await get("/sitemap.xml")).text();
    const paths = [...sm.matchAll(/<loc>https:\/\/canopticon\.com([^<]*)<\/loc>/g)].map(
      (m) => m[1] || "/",
    );
    const short: string[] = [];
    for (const p of paths.filter((x) => /^\/(probes|essays|methods|proposals)/.test(x))) {
      const html = await (await get(p)).text();
      const d = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "";
      if (d.length < 50) short.push(`${p} (${d.length})`);
    }
    expect(short).toEqual([]);
  });
});

describe("IndexNow", () => {
  // It had never been set, so no ping was ever sent (found 2026-12-02). The
  // key is public by design, so it lives in wrangler.toml's vars.
  const key = /^INDEXNOW_KEY = "([^"]+)"/m.exec(
    readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"),
  )?.[1];

  it("is configured with a key the protocol accepts", () => {
    expect(indexNowKey({ INDEXNOW_KEY: key })).toBe(key);
  });

  it("serves the key at /<key>.txt, and nothing at another name", async () => {
    const e = { LOG_LEVEL: "error", INDEXNOW_KEY: key } as never;
    const res = await app.fetch(new Request(`https://canopticon.com/${key}.txt`), e);
    expect(res.status).toBe(200);
    expect((await res.text()).trim()).toBe(key);
    const other = await app.fetch(new Request("https://canopticon.com/0123456789abcdef.txt"), e);
    expect(other.status).toBe(404);
  });
});
