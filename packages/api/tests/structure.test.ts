// The site's seven sections, in one order everywhere (2026-11-24; Methods and
// Probes 2026-11-28; Writing became Essays 2026-11-29; Proposals 2026-11-30): Theories (the idea) · Essays (the argument; papers
// are essays too) · Research (the evidence: reports, and the briefs written from
// them) · Lexicon (the words) · Methods (the tools) · Proposals (ideas
// argued) · Probes (ideas in progress),
// with open questions beside the Lexicon. Papers keep their own address, and
// the McLuhan series its page at /papers.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allArticles, allPapers, libraryItems } from "../src/site/content/store";

const env = { LOG_LEVEL: "error" };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);
const SECTIONS = [
  "/theories",
  "/essays",
  "/research",
  "/lexicon",
  "/methods",
  "/proposals",
  "/probes",
];

describe("the sections", () => {
  it("run in one order in the Library menu, the footer and the front page", async () => {
    const html = await (await get("/")).text();
    const order = (part: string) =>
      [...part.matchAll(/href="(\/[a-z]+)"/g)]
        .map((m) => m[1])
        .filter((h) => SECTIONS.includes(h ?? ""));
    const top = html.slice(
      html.indexOf('aria-label="Primary"'),
      html.indexOf("</details></nav>", html.indexOf('aria-label="Primary"')),
    );
    // The bar carries five (2026-12-01): Theories, Essays, Research,
    // Methods and News; the Library menu after them carries every section.
    const bar = top.slice(0, top.indexOf('class="nav-lib"'));
    expect(order(bar)).toEqual(["/theories", "/essays", "/research", "/methods"]);
    const menu = top.slice(top.indexOf('class="nav-lib"'));
    expect(order(menu)).toEqual(SECTIONS);
    const strip = html.slice(
      html.indexOf('class="lad"'),
      html.indexOf("</nav>", html.indexOf('class="lad"')),
    );
    expect(order(strip)).toEqual(SECTIONS);
    // The footer (2026-12-01) groups the sections by purpose (Read, Use), so
    // it carries every one of them rather than the top bar's order.
    const foot = html.slice(html.indexOf('aria-label="Footer"'));
    expect([...new Set(order(foot))].sort()).toEqual([...SECTIONS].sort());
  });

  it("each answers on its own address, and the old ones land there", async () => {
    for (const p of [...SECTIONS, "/questions", "/papers"])
      expect((await get(p)).status, p).toBe(200);
    for (const [from, to] of [
      ["/ideas", "/lexicon"],
      ["/articles", "/essays"],
      ["/writing", "/essays"],
      ["/writing?kind=Paper&topic=housing", "/essays?topic=housing"],
      ["/investigations", "/research?kind=Investigation"],
      ["/briefs", "/research?kind=Brief"],
    ]) {
      const res = await get(from as string);
      expect(res.headers.get("location"), from).toBe(to);
    }
  });
});

describe("writing", () => {
  it("every article is an essay or a brief, and its Library row says the same", () => {
    const rows = new Map(libraryItems().map((r) => [r.route, r]));
    for (const a of allArticles()) {
      expect(["Essay", "Brief"]).toContain(a.form);
      const row = rows.get(`/articles/${a.slug}`);
      if (row && row.kind !== "Project") expect(row.kind, a.slug).toBe(a.form);
    }
  });

  it("Essays holds the essays and papers as one kind; Research holds the reports and briefs", async () => {
    const count = (k: string) => libraryItems().filter((r) => r.kind === k).length;
    const writing = await (await get("/essays")).text();
    expect(writing).toContain(`${count("Essay") + count("Paper")} essays`);
    expect(writing).not.toContain("Papers<span");
    expect(writing).not.toMatch(/class="e-kind"[^>]*>Paper</);
    expect(writing).not.toContain("Briefs<span");
    const research = await (await get("/research")).text();
    expect(research).toContain(`Briefs<span class="n">${count("Brief")}</span>`);
    expect(writing + research).not.toMatch(/class="pill[^"]*"[^>]*>Article</);
  });

  it("a brief lights up Research in the top bar, an essay or paper Essays", async () => {
    const cur = (html: string) =>
      /<nav aria-label="Primary"[\s\S]*?<a href="(\/[a-z]+)" aria-current="page"/.exec(html)?.[1];
    const brief = allArticles().find((a) => a.form === "Brief" && !a.withdrawn);
    const essay = allArticles().find((a) => a.form === "Essay" && !a.withdrawn);
    expect(cur(await (await get(`/articles/${brief?.slug}`)).text())).toBe("/research");
    expect(cur(await (await get(`/articles/${essay?.slug}`)).text())).toBe("/essays");
    expect(cur(await (await get("/papers/krasis")).text())).toBe("/essays");
  });
});

describe("papers", () => {
  it("live at /papers/, are all on the Papers page, and the old address redirects", async () => {
    const html = await (await get("/papers")).text();
    for (const p of allPapers()) {
      expect(html).toContain(`href="/papers/${p.slug}"`);
      const old = await get(`/articles/${p.slug}`);
      expect(old.status).toBe(301);
      expect(old.headers.get("location")).toBe(`/papers/${p.slug}`);
      expect((await get(`/papers/${p.slug}`)).status).toBe(200);
    }
  });
});

describe("one page system", () => {
  it("every index page wears the same header: its path in the Library, one title, a rule", async () => {
    for (const [path, label] of [
      ["/theories", "Library</a>"],
      ["/essays", "Library</a>"],
      ["/papers", "The McLuhan series"],
      ["/research", "Library</a>"],
      ["/lexicon", "Library</a>"],
      ["/questions", 'href="/lexicon">Lexicon</a>'],
      ["/methods", "Library</a>"],
      ["/proposals", "Library</a>"],
      ["/probes", "Library</a>"],
      ["/news", "Collections"],
      ["/checked", "Collections"],
      ["/library", "Library"],
      ["/search", "Search"],
      ["/topics/economy-and-markets", "Fields"],
      ["/tags/canada", 'href="/tags">Tags</a>'],
      ["/tags", "Tags"],
      ["/about", "The site"],
      ["/follow", "The site"],
    ] as const) {
      const html = await (await get(path)).text();
      expect(html, path).toContain('<header class="ph">');
      expect(html.match(/<h1[\s>]/g)?.length, path).toBe(1);
      expect(html, path).toMatch(/<h1 class="ph-t">/);
      expect(html, path).not.toContain('class="ph-n"');
      expect(html.slice(html.indexOf('class="ph-k'), html.indexOf('class="ph-t"')), path).toContain(
        label,
      );
    }
  });

  it("detail pages keep their own header: kind and topic first, then the title", async () => {
    for (const path of [
      "/articles/why-you-cant-see-your-own-addiction",
      "/theories/ground-blindness",
      "/concepts/heterocrasis",
      "/concepts/cpai",
      "/questions/hot-coffee-whey",
    ]) {
      const html = await (await get(path)).text();
      expect(html, path).not.toContain('<header class="ph">');
      expect(html, path).toMatch(/<h1 class="h-display/);
      expect(html, path).not.toMatch(/nowrap">(Concept|Open problem)</);
    }
  });
});

describe("plain words", () => {
  it("no public page advertises its own checking or linking", async () => {
    for (const path of ["/", "/about", "/research", "/essays", "/theories", "/lexicon"]) {
      const html = (await (await get(path)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
      for (const phrase of [
        "word for word",
        "links back to",
        "traceable to its source",
        "can be checked",
        "How it is checked",
      ])
        expect(html, `${path}: ${phrase}`).not.toContain(phrase);
    }
  });
});

describe("open questions live at /questions", () => {
  it("serve there, and the old /open addresses send readers on", async () => {
    const env = { LOG_LEVEL: "error" };
    const app = (await import("../src/index")).default;
    const ok = await app.fetch(new Request("http://test/questions"), env);
    expect(ok.status).toBe(200);
    for (const [from, to] of [
      ["/open", "/questions"],
      ["/open?topic=housing", "/questions?topic=housing"],
      ["/open/hot-coffee-whey", "/questions/hot-coffee-whey"],
    ]) {
      const r = await app.fetch(new Request(`http://test${from}`), env);
      expect(r.status, from).toBe(301);
      expect(r.headers.get("location"), from).toBe(to);
    }
    // No public page may start with /op: the operator sign-in catches it.
    const home = await (await app.fetch(new Request("http://test/"), env)).text();
    expect(home).not.toMatch(/href="\/op[^/]/);
  });
});
