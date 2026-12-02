import { describe, expect, it } from "vitest";
import app from "../src/index.ts";

// Minimal D1 stub: every SELECT returns empty results, so the public
// surfaces exercise their real render paths against an empty corpus
// (the Phase 2 "renders gracefully empty before seed" requirement).
function makeEmptyDb(): D1Database {
  const stmt = {
    bind() {
      return stmt;
    },
    async first() {
      return null;
    },
    async all() {
      return { results: [] };
    },
    async run() {
      return { results: [], meta: { changes: 0 } };
    },
  };
  return {
    prepare() {
      return stmt as unknown as D1PreparedStatement;
    },
    dump: async () => new ArrayBuffer(0),
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
  } as unknown as D1Database;
}

const env = {
  SUPABASE_URL: "http://localhost:54321",
  SUPABASE_SERVICE_ROLE_KEY: "test",
  ANTHROPIC_API_KEY: "test",
  OPENPARLIAMENT_USER_AGENT: "test",
  LOG_LEVEL: "info",
  DB: makeEmptyDb(),
};

describe("public site — Phase 1 skeleton", () => {
  it("home page renders complete HTML with the design system link", async () => {
    const res = await app.fetch(new Request("http://test/"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/html/);
    const html = await res.text();
    expect(html).toMatch(/<!doctype html>/i);
    expect(html).toMatch(/<title>Canopticon<\/title>/);
    expect(html).toContain("canopticon");
    expect(html).toContain("An independent research publication by Chris Telford");
    // The Black Box stylesheet, cache-busted by its own hash.
    expect(html).toMatch(/\/site\.css\?v=/);
    // Site-level identity, so every page's publisher resolves to one
    // organisation rather than a fresh one per URL.
    expect(html).toContain('"@id":"https://canopticon.com/#org"');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).toContain('<link rel="canonical" href="https://canopticon.com/" />');
  });

  it("each primary destination renders real surfaces without JS", async () => {
    // The five sections in the top bar (2026-11-24), and the pages the
    // footer reaches. Every one is complete server-side.
    for (const path of [
      "/theories",
      "/papers",
      "/essays",
      "/research",
      "/lexicon",
      "/questions",
      "/library",
      "/about",
      "/follow",
      "/search",
    ]) {
      const res = await app.fetch(new Request(`http://test${path}`), env);
      expect(res.status, `path ${path}`).toBe(200);
      const html = await res.text();
      expect(html, `path ${path} shell`).toContain('class="wm"');
      for (const s of [">Theories<", ">Essays<", ">Research<", ">Lexicon<"])
        expect(html, `path ${path} nav`).toContain(s);
      expect(html, `path ${path} footer`).toContain(">About<");
      expect(html).not.toContain("__NEXT_DATA__");
    }
  });

  it("a missing detail slug returns the styled 404", async () => {
    for (const path of ["/p/does-not-exist", "/q/does-not-exist"]) {
      const res = await app.fetch(new Request(`http://test${path}`), env);
      expect(res.status, `path ${path}`).toBe(404);
      const html = await res.text();
      expect(html).toContain("There is no page at this address.");
    }
  });

  it("retired rooms redirect, never render", async () => {
    // Every graph-era URL shape that has a live counterpart lands on it.
    // Subject-shaped URLs have none: they answer 410 Gone with a page that
    // offers a search (2026-12-02, tests/crawl-health.test.ts). They used to
    // redirect to search results, which are noindex, and Search Console
    // counted ten thousand of those dead ends.
    const expected: Record<string, string> = {
      "/topics": "/library",
      "/investigations/some-doc": "/p/some-doc",
      "/briefs/some-doc": "/p/some-doc",
      "/activity": "/",
      "/instruments": "/",
      "/studio/anything/here": "/",
      "/bulk-expand": "/admin",
    };
    for (const [from, to] of Object.entries(expected)) {
      const res = await app.fetch(new Request(`http://test${from}`), env);
      expect(res.status, `status for ${from}`).toBe(301);
      expect(res.headers.get("location"), `target for ${from}`).toBe(to);
    }
    for (const gone of [
      "/s/mark-carney",
      "/record/mark-carney",
      "/t/mark-carney",
      "/ct/mark-carney",
      "/topics/not-a-topic",
    ]) {
      const res = await app.fetch(new Request(`http://test${gone}`), env);
      expect(res.status, `status for ${gone}`).toBe(410);
    }
  });

  it("styles.css serves the design system with immutable caching", async () => {
    const res = await app.fetch(new Request("http://test/styles.css"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/css/);
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("x-styles-hash")).toBeTruthy();
    const css = await res.text();
    // Sanity: spot-check the design system tokens are present. (--pub-* used
    // to be checked here; that warm-paper set was deleted — it had zero
    // references anywhere and only looked live.)
    expect(css).toContain("--op-paper");
    expect(css).toContain("--accent");
    // One accent, and it is red. The five per-zone hues are gone.
    expect(css).toContain("#e0433c");
    expect(css).not.toContain("--z-investigations");
    expect(css.length).toBeGreaterThan(60_000);
  });

  it("unknown public path returns the styled 404 in HTML", async () => {
    const res = await app.fetch(new Request("http://test/nope-not-real"), env);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/text\/html/);
    const html = await res.text();
    expect(html).toContain("Page not found");
    expect(html).toContain('name="q" value="nope not real"');
  });

  it("unknown /v1 path returns JSON, not HTML", async () => {
    const res = await app.fetch(new Request("http://test/v1/does-not-exist"), env);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
    const body = (await res.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe("not_found");
  });
});

// A sweep on 2026-09-23 found these still resolving as full pages, none
// linked from anywhere, each describing a part of the product that no longer
// exists — and /how-it-works rendering six stat tiles that read "undefined".
// A reachable page that describes the wrong product is worse than no page.
describe("retired rooms redirect to the surface that does their job", () => {
  for (const [from, to] of Object.entries({
    "/how-it-works": "/about",
    "/method": "/about",
    "/patterns": "/research",
    "/writing": "/essays",
    "/ideas": "/lexicon",
    "/watchlist": "/admin",
    "/videos": "/",
  })) {
    it(`${from} → ${to}`, async () => {
      const res = await app.fetch(new Request(`http://test${from}`), env);
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(to);
    });
  }

  it("the design prototype is no longer a live route", async () => {
    // It was a labelled mock with fake data at /op/design. A prototype that
    // is reachable is a page, and it was the only page in an amber palette.
    const res = await app.fetch(new Request("http://test/op/design"), env);
    expect(res.status).not.toBe(200);
  });

  it("About describes what is actually here, and nothing that is not", async () => {
    // /method folded into /about (docs/blackbox/ROUTES.md). The page it
    // replaced once described a second judge and signed analyses that were
    // never built; the guard against that kind of drift stays.
    const res = await app.fetch(new Request("http://test/about"), env);
    const html = await res.text();
    for (const stale of [
      "One file, two views",
      "The lenses",
      "signed analysis",
      "second, independent judge",
      // The site does not advertise its own plumbing (2026-11-24): the
      // author found these lines gobbledygook.
      "word for word",
      "traceable to its source",
      "links back to",
      "can be checked",
    ]) {
      expect(html, stale).not.toContain(stale);
    }
    expect(html).toContain("Who writes it");
    expect(html).not.toContain('id="m-rules"');
  });
});
