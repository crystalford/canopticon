// The site's seven sections, in one order everywhere (2026-11-24; Methods and
// Probes 2026-11-28; Writing became Essays 2026-11-29; Proposals 2026-11-30): Theories (the idea) · Essays (the argument; papers
// are essays too) · Research (the evidence: reports, and the briefs written from
// them) · Lexicon (the words) · Methods (the tools) · Proposals (ideas
// argued) · Probes (ideas in progress),
// with open questions beside the Lexicon. Papers keep their own address, and
// the McLuhan series its page at /papers.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import {
  type Article,
  allArticles,
  allPapers,
  libraryItems,
  storyOfPiece,
} from "../src/site/content/store";
import { PLACE_LIST } from "../src/site/types";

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
  it("sit under four places: one top bar on every page, each section a tab of its place", async () => {
    for (const path of ["/", "/theories", "/library", "/articles/guess-before-you-look"]) {
      const html = await (await get(path)).text();
      const top = html.slice(
        html.indexOf('aria-label="Primary"'),
        html.indexOf("</nav>", html.indexOf('aria-label="Primary"')),
      );
      expect(
        [...top.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
        path,
      ).toEqual(["/stories", "/ideas", "/videos", "/library"]);
    }
    // Every tab answers, with its own tab lit and its place lit in the bar.
    for (const place of PLACE_LIST)
      for (const [name, href] of place.tabs) {
        const html = await (await get(href)).text();
        expect(html, href).toContain(`<a href="${href}" aria-current="page">${name}</a>`);
        expect(html, href).toContain(
          `<a href="${place.path}" aria-current="page">${place.name}</a>`,
        );
      }
    const tabs = PLACE_LIST.flatMap((p) => p.tabs.map(([, href]) => href));
    for (const s of SECTIONS) expect(tabs).toContain(s);
    // The footer carries every section too.
    const front = await (await get("/")).text();
    const foot = front.slice(front.indexOf('aria-label="Footer"'));
    for (const t of tabs) expect(foot, t).toContain(`href="${t}"`);
  });

  it("each answers on its own address, and the old ones land there", async () => {
    for (const p of [...SECTIONS, "/questions", "/papers"])
      expect((await get(p)).status, p).toBe(200);
    for (const [from, to] of [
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

const onStory = (a: Article) =>
  !!storyOfPiece(a.slug) || String(a.news) === "true" || a.series === "checked";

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

  it("a brief from the research is under Library, an essay or paper under Ideas, a piece on a story under Stories", async () => {
    const cur = (html: string) =>
      /<nav aria-label="Primary"[\s\S]*?<a href="(\/[a-z]+)" aria-current="page"/.exec(html)?.[1];
    const brief = allArticles().find((a) => a.form === "Brief" && !a.withdrawn && !onStory(a));
    const essay = allArticles().find((a) => a.form === "Essay" && !a.withdrawn && !onStory(a));
    expect(cur(await (await get(`/articles/${brief?.slug}`)).text())).toBe("/library");
    expect(cur(await (await get(`/articles/${essay?.slug}`)).text())).toBe("/ideas");
    expect(cur(await (await get("/papers/krasis")).text())).toBe("/ideas");
    expect(cur(await (await get("/articles/ottawas-battery-bet")).text())).toBe("/stories");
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
  it("every index page wears the same header: its path, one title, a rule", async () => {
    for (const [path, label] of [
      ["/stories", null],
      ["/stories/car-industry", 'href="/stories">Stories</a>'],
      ["/news", 'href="/stories">Stories</a>'],
      ["/checked", 'href="/stories">Stories</a>'],
      ["/files", 'href="/stories">Stories</a>'],
      ["/ideas", null],
      ["/theories", 'href="/ideas">Ideas</a>'],
      ["/essays", 'href="/ideas">Ideas</a>'],
      ["/papers", 'href="/ideas">Ideas</a>'],
      ["/lexicon", 'href="/ideas">Ideas</a>'],
      ["/methods", 'href="/ideas">Ideas</a>'],
      ["/proposals", 'href="/ideas">Ideas</a>'],
      ["/probes", 'href="/ideas">Ideas</a>'],
      ["/videos", null],
      ["/library", null],
      ["/research", 'href="/library">Library</a>'],
      ["/questions", 'href="/library">Library</a>'],
      ["/search", "Search"],
      ["/topics/economy-and-markets", "Subjects"],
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
      // A place's own page is the top of its path, so it shows none.
      const above = html.slice(html.indexOf('<header class="ph">'), html.indexOf('class="ph-t"'));
      if (label) expect(above, path).toContain(label);
      else expect(above, path).not.toContain('class="ph-k');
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
