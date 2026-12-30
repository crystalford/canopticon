// The Black Box site — what it must always do, and what it must never do.
//
// docs/blackbox/README.md §Rules that must survive the port, as tests:
// verbatim or nothing; held documents on no public surface; projects private;
// no JavaScript required to read; every quote links to its passage. Plus the
// shapes the machine face promises (feeds, sitemap, llms.txt) and the
// redirects that keep the live site's URLs answering.

import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFrontMatter, verbatimNormal } from "../scripts/build-content.mjs";
import app from "../src/index";
import { privatePage, staticPage } from "../src/site/content/store";
import { GTAG_INIT, GTM_ID } from "../src/site/layout";
import { articleQuotes } from "../src/site/md";
import { matchLabels } from "../src/site/pages/article";
import { searchTerms } from "../src/site/pages/search";
import { SITE_JS } from "../src/site/script";
import { SITE_CSS } from "../src/site/styles";

function makeDb(): D1Database {
  const stmt = {
    bind: () => stmt,
    first: async () => null,
    all: async () => ({ results: [] }),
    run: async () => ({ results: [], meta: { changes: 0 } }),
  };
  return {
    prepare: () => stmt,
    dump: async () => new ArrayBuffer(0),
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
  } as unknown as D1Database;
}

const env = { ANTHROPIC_API_KEY: "test", LOG_LEVEL: "error", DB: makeDb() };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);
const text = async (path: string) => (await get(path)).text();

const HELD = readdirSync("content/research-held").map((f) => f.replace(/\.md$/, ""));
const ARTICLES = readdirSync("content/articles").map((f) => f.replace(/\.md$/, ""));

describe("the content store", () => {
  it("parses the handoff's front matter, including based_on lists", () => {
    const { meta, body } = parseFrontMatter(
      '---\nslug: "a"\nquotes: 3\nlisted: true\nbased_on: \n  - id: doc-1\n    label: "One &quot;doc&quot;"\n---\nBody',
    );
    expect(meta).toEqual({
      slug: "a",
      quotes: 3,
      listed: true,
      based_on: [{ id: "doc-1", label: 'One "doc"' }],
    });
    expect(body).toBe("Body");
  });

  it("forgives only emphasis and code marks when checking a quote (ESSAY-CONTRACT §4)", () => {
    expect(verbatimNormal("a **bold** `code` claim")).toBe("a bold code claim");
    // Not whitespace, not quote style, not case, not punctuation.
    expect(verbatimNormal("a\n  claim")).not.toBe(verbatimNormal("a claim"));
    expect(verbatimNormal("“x”")).not.toBe(verbatimNormal('"x"'));
    expect(verbatimNormal("X")).not.toBe(verbatimNormal("x"));
  });
});

describe("held documents never reach a public surface", () => {
  it("there are held documents to guard", () => {
    expect(HELD.length).toBeGreaterThan(0);
  });

  it.each(HELD)("%s is not served, twinned, listed, fed or searchable", async (id) => {
    expect((await get(`/p/${id}`)).status).toBe(404);
    expect((await get(`/p/${id}.md`)).status).toBe(404);
    expect((await get(`/p/${id}.json`)).status).toBe(404);
    for (const path of ["/library", "/sitemap.xml", "/llms.txt", "/feed.json", "/investigations"]) {
      expect(await text(path), `${id} on ${path}`).not.toContain(id);
    }
  });

  it("no article quotes a held document", () => {
    for (const slug of ARTICLES) {
      const body = readFileSync(`content/articles/${slug}.md`, "utf8");
      for (const q of articleQuotes(body))
        expect(HELD, `${slug} quotes ${q.doc}`).not.toContain(q.doc);
    }
  });
});

// The old hub pages from the handoff. The author's projects that hold research
// are public since 30 December 2026: tests/projects.test.ts.
describe("the project hubs are private", () => {
  it("project hubs are not listed for a reader", async () => {
    const lib = await text("/library");
    expect(lib).not.toContain("/admin/projects/");
    expect(lib).not.toMatch(/<h[1-6][^>]*>Projects</);
    for (const hub of ["Ancaster", "Aldershot"]) expect(lib).not.toContain(`>${hub}</`);
    expect(await text("/sitemap.xml")).not.toContain("/admin");
  });

  it("a project page asks a reader to sign in, and is not a public page", async () => {
    for (const p of ["/admin/projects/aldershot", "/admin/projects/ancaster"]) {
      const res = await get(p);
      expect(res.status).toBe(401);
      expect(await res.text()).not.toContain("Ported as-is");
    }
    expect(staticPage("/admin/projects/aldershot")).toBeNull();
    expect(privatePage("/admin/projects/aldershot")?.title).toBe("Aldershot");
    expect(privatePage("/about")).toBeNull();
  });
});

describe("hover cards", () => {
  it("are gone (2026-11-29): no script, no style, no data file", async () => {
    expect((await get("/hovercards.json")).status).toBe(404);
    expect(SITE_JS).not.toContain("hovercards");
    expect(SITE_CSS).not.toContain(".hcard");
  });
});

describe("a withdrawn draft", () => {
  it("says so, keeps out of search engines and is credited nowhere", async () => {
    const html = await text("/articles/the-change-you-stop-seeing");
    expect(html).toContain("Withdrawn draft.");
    expect(html).toContain('<meta name="robots" content="noindex,follow" />');
    const doc = await text(
      "/p/when-healed-is-the-treatment-working-the-stopping-mechanism-in-mainten",
    );
    expect(doc).not.toContain("/articles/the-change-you-stop-seeing");
    const problem = await text("/questions/where-does-voice-beat-typing");
    expect(problem).not.toContain("/articles/the-change-you-stop-seeing");
    expect(await text("/sitemap.xml")).not.toContain("the-change-you-stop-seeing");
  });
});

describe("what the Markdown export dropped", () => {
  it("names figures render as cards, their quotes still verified", async () => {
    const html = await text("/articles/self-extinguishing-maintenance");
    expect(html).toContain('<div class="names">');
    expect(html).toContain('<div class="name-l">The belief</div>');
    expect(html).not.toContain("The cycleSelf-extinguishing");
  });

  it("contents labels follow the headings they name", () => {
    const heads = [
      "Coffee is close to the worst",
      "The smell is the protein",
      "What is coming",
    ].map((text, i) => ({ n: String(i + 1), text, href: `#e-${i + 1}` }));
    const byPosition = matchLabels(heads, ["Coffee’s acidity", "The smell", "What is coming"]);
    expect(byPosition.map((h) => h.text)).toEqual([
      "Coffee’s acidity",
      "The smell",
      "What is coming",
    ]);
    // The prototype's own list swaps two; the words put them back.
    const swapped = matchLabels(heads, ["Coffee’s acidity", "What is coming", "The smell"]);
    expect(swapped.map((h) => h.href)).toEqual(["#e-1", "#e-2", "#e-3"]);
    expect(swapped[1]?.text).toBe("The smell");
  });

  it("the thread a Dispatch article leaves open is on the page, honest about its prompts", async () => {
    const html = await text("/articles/paying-yourself-to-do-your-own-tasks");
    expect(html).toContain("This thread is still open");
    expect(html).toContain('href="/questions/cash-micro-incentives-for-task-completion-in-adu"');
    expect(html).toMatch(/data-copy-prompt|Prompt not written yet/);
  });
});

describe("an article: verbatim or nothing", () => {
  it.each(ARTICLES)(
    "%s marks every quote and gives each a receipt to its passage",
    async (slug) => {
      const res = await get(`/articles/${slug}`);
      expect(res.status).toBe(200);
      const html = await res.text();
      const quotes = articleQuotes(readFileSync(`content/articles/${slug}.md`, "utf8"));
      const marks = html.match(/<mark class="q">/g) ?? [];
      expect(marks.length).toBe(quotes.length);
      // One receipt per quote, each to /p/<doc>#q=<passage>.
      const receipts = [
        ...html.matchAll(/<mark class="q">[\s\S]*?<\/mark><a class="rc" href="([^"]+)"/g),
      ];
      expect(receipts.length).toBe(quotes.length);
      for (const [, href] of receipts) expect(href).toMatch(/^\/p\/[a-z0-9-]+#q=[^&]+:~:text=/);
      // The author's own sentences say so, where there is a quote to tell
      // them apart from; an essay on the published literature quotes no
      // record document and carries no marks.
      if (quotes.length) expect(html).toContain('class="own"');
      else expect(html).not.toContain('class="own"');
    },
  );

  it("serves the Markdown twin with the quotes intact", async () => {
    const md = await text("/articles/canadas-short-term-rental-bans-and-rents.md");
    expect(md).toMatch(/^---\ntitle: /);
    expect(md).toContain(
      '<q doc="did-banning-airbnb-actually-fix-canadian-housing-evidence-based-audit"',
    );
  });
});

describe("a document page", () => {
  const id = "did-banning-airbnb-actually-fix-canadian-housing-evidence-based-audit";

  it("is whole without JavaScript: summary lifted, sections anchored, rail present", async () => {
    const html = await text(`/p/${id}`);
    expect(html).toContain('id="doc-summary"');
    expect(html).toContain('id="s-1"');
    expect(html).toContain("In this document");
    expect(html).toContain("Cited by");
    // The cited-by list is derived from the articles' own quotes.
    expect(html).toContain('href="/articles/canadas-short-term-rental-bans-and-rents"');
  });

  it("has a Markdown twin and a JSON twin", async () => {
    expect(await text(`/p/${id}.md`)).toContain("# Did Banning Airbnb");
    const json = JSON.parse(await text(`/p/${id}.json`)) as { id: string; license: string };
    expect(json.id).toBe(id);
    expect(json.license).toBe("CC BY 4.0");
  });

  it("answers an unknown id with the new 404, not the old design", async () => {
    const res = await get("/p/no-such-document");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('class="hd-in"');
  });
});

describe("the machine face", () => {
  it("RSS carries full content and announces its WebSub hub, in the body and the headers", async () => {
    const res = await get("/feed.xml");
    expect(res.headers.get("link")).toContain('rel="hub"');
    const xml = await res.text();
    expect(xml).toContain('<atom:link rel="hub" href="https://pubsubhubbub.appspot.com/"/>');
    expect(xml).toContain("<content:encoded><![CDATA[");
    expect((xml.match(/<item>/g) ?? []).length).toBeLessThanOrEqual(30);
  });

  it("JSON Feed is valid 1.1 with content_html on every item", async () => {
    const feed = JSON.parse(await text("/feed.json")) as {
      version: string;
      hubs: unknown[];
      items: Array<{ content_html: string; url: string }>;
    };
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.hubs.length).toBe(1);
    for (const i of feed.items) {
      expect(i.content_html.length).toBeGreaterThan(0);
      // Links inside a feed are absolute: it is read somewhere else.
      expect(i.content_html).not.toMatch(/href="\/(?!\/)/);
    }
  });

  it("a topic feed and a combined ?t= feed hold only their topics", async () => {
    const one = JSON.parse(await text("/feeds/health.json")) as {
      items: Array<{ tags: string[] }>;
    };
    expect(one.items.length).toBeGreaterThan(0);
    for (const i of one.items) expect(i.tags[0]).toBe("Health");
    const two = JSON.parse(await text("/feed.json?t=health,politics-and-power")) as {
      items: Array<{ tags: string[] }>;
    };
    for (const i of two.items) expect(["Health", "Politics & power"]).toContain(i.tags[0]);
    // An old topic's feed (before the seven fields) serves its field.
    const old = JSON.parse(await text("/feeds/housing.json")) as {
      items: Array<{ tags: string[] }>;
    };
    for (const i of old.items) expect(i.tags[0]).toBe("Economy & markets");
    expect((await get("/feeds/not-a-topic.xml")).status).toBe(404);
  });

  it("llms.txt has an H1, a summary and one section per topic", async () => {
    const t = await text("/llms.txt");
    expect(t).toMatch(/^# Canopticon\n\n> /);
    expect(t).toContain("## Economy & markets");
    expect(t).toContain("https://canopticon.com/articles/canadas-short-term-rental-bans-and-rents");
  });

  it("the sitemap lists every article and document, and no filtered views", async () => {
    const xml = await text("/sitemap.xml");
    for (const slug of ARTICLES.filter((s) => s !== "the-change-you-stop-seeing")) {
      if (slug === "canadas-short-term-rental-rules") continue;
      expect(xml, slug).toContain(`/articles/${slug}<`);
    }
    expect(xml).toContain(
      "/p/did-banning-airbnb-actually-fix-canadian-housing-evidence-based-audit<",
    );
    expect(xml).not.toMatch(/<loc>[^<]*\?/);
  });
});

describe("the live site's addresses keep answering (ROUTES.md)", () => {
  it.each([
    ["/writing", "/essays"],
    ["/articles", "/essays"],
    ["/investigations", "/research?kind=Investigation"],
    ["/articles/krasis", "/papers/krasis"],
    ["/articles/krasis.md", "/papers/krasis.md"],
    ["/essays/some-essay", "/articles/some-essay"],
    ["/research/housing-cities", "/topics/housing"],
    ["/method", "/about"],
    ["/library/some-doc", "/p/some-doc"],
  ])("%s → %s", async (from, to) => {
    const res = await get(from);
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe(to);
  });
});

describe("the library", () => {
  it("filters by kind and topic with links, so every view has a URL", async () => {
    const html = await text("/library?kind=Report&topic=housing");
    // Older addresses still land: "housing" was a topic before the seven
    // fields, so the view is its field; ?kind=Report is the report type.
    expect(html).toContain("Everything on Economy &amp; markets");
    expect(html).toMatch(/\d+ reports/);
    expect(html).toContain('href="/library?type=report&amp;field=economy-and-markets&amp;sort=az"');
  });

  it("offers Marked useful only to the author, who is the only one who can mark", async () => {
    expect(await text("/library")).not.toContain("Marked useful");
    expect(await text("/library?sort=useful")).not.toContain("data-useful-sort");
  });

  it("is finite: fifty rows a page, and a pager with an end", async () => {
    const html = await text("/library?kind=Figure");
    expect((html.match(/class="lib-row"/g) ?? []).length).toBe(50);
    expect(html).toContain('aria-label="Pages"');
  });
});

describe("search", () => {
  it("keeps quoted phrases whole and splits the rest", () => {
    expect(searchTerms('"short-term rental" Hamilton')).toEqual(["short-term rental", "hamilton"]);
  });

  it("AND-matches, marks the terms, and links passages to the document", async () => {
    const html = await text("/search?q=Hamilton+rents");
    expect(html).toContain("Passages in documents");
    expect(html).toContain("<mark>");
    expect(html).toMatch(/href="\/p\/[a-z0-9-]+#q=/);
  });

  it("returns no more than three passages from any one document", async () => {
    const html = await text("/search?q=rental&tab=passages");
    const docs = [...html.matchAll(/href="\/p\/([a-z0-9-]+)#q=/g)].map((m) => m[1]);
    const counts = new Map<string, number>();
    for (const d of docs) counts.set(d ?? "", (counts.get(d ?? "") ?? 0) + 1);
    for (const n of counts.values()) expect(n).toBeLessThanOrEqual(3);
  });
});

describe("the stylesheet", () => {
  it("contains no backtick and balanced braces", () => {
    expect(SITE_CSS).not.toContain("`");
    const css = SITE_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    expect((css.match(/{/g) ?? []).length).toBe((css.match(/}/g) ?? []).length);
  });

  it("has no shadows: depth is hairlines, and nothing lifts", () => {
    expect(SITE_CSS).not.toMatch(/box-shadow\s*:(?!\s*none)/);
    expect(SITE_CSS).not.toMatch(/translateY\(-/);
  });

  it("keeps the reading column at 720px", () => {
    expect(SITE_CSS).toMatch(/--read:\s*720px/);
  });
});

describe("no JavaScript required to read", () => {
  it.each([
    "/",
    "/library",
    "/theories",
    "/papers",
    "/papers/krasis",
    "/essays",
    "/research",
    "/lexicon",
    "/questions",
    "/topics/economy-and-markets",
    "/tags/canada",
    "/about",
    "/follow",
  ])("%s is complete in the HTML", async (path) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("</footer>");
    // The one script is deferred enhancement. The inline scripts are the one
    // that applies a reader's saved light or dark choice before the first
    // paint, and Google Tag Manager's start-up line (2026-12-01); reading
    // needs none of them.
    expect(html).toMatch(/<script defer src="\/site\.js\?v=/);
    expect(html).toContain(`gtm.js?id=${GTM_ID}`);
    const inline = html
      .replace(/<script>try\{var t=localStorage\.getItem\("theme"\)[^<]*<\/script>/, "")
      .replace(`<script>${GTAG_INIT}</script>`, "");
    expect(inline).not.toMatch(/<script>(?!.*ld\+json)/);
  });
});

describe("found in the walkthrough", () => {
  it("nests a document's sub-bullets under their item", async () => {
    const { documentHtml } = await import("../src/site/md");
    const { html } = documentHtml("1. First\n   - a detail\n   - another\n2. Second");
    expect(html).toBe(
      "<ol><li>First<ul><li>a detail</li><li>another</li></ul></li><li>Second</li></ol>",
    );
  });

  it("matches a search term at the start of a word, not inside one", async () => {
    const html = await text("/search?q=rent");
    expect(html).not.toMatch(/[a-z]<mark>rent/i);
    expect(html).toMatch(/<mark>rent<\/mark>/i);
  });

  it("does not repeat a label in a document's breadcrumb", async () => {
    const html = await text(
      "/p/instant-dissolving-whey-for-hot-coffee-where-the-science-and-manufactu",
    );
    expect(html).not.toMatch(
      /Research<\/a><span aria-hidden="true" class="sep">\/<\/span><span>Research/,
    );
    expect(html).toMatch(/Published<\/dt><dd>Sep 2026/);
  });
});
