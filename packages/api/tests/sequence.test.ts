// Sequences (2026-12-05): a piece's story as an ordered list of sourced facts,
// one line each, on the piece, on its own page, as Markdown and as the JSON
// the video tool reads.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { type Figures, allArticles } from "../src/site/content/store";
import { sequenceHtml, sequenceMarkdown, withFigures } from "../src/site/pages/figure";
import { sourcesOf } from "../src/site/pages/sequence";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);

const f: Figures & { slug: string } = {
  slug: "a-piece",
  sequence_title: "How it went",
  sequence: [
    { when: "2021", what: "A promise is made.", refs: "1" },
    { when: "2024", what: "The work stops.", refs: "1,2" },
    { when: "Now", what: "It stands where it began.", refs: "record" },
  ],
};

describe("a sequence", () => {
  it("draws one line per fact, with its date and its sources, the last one marked", () => {
    const html = sequenceHtml(f, { slug: f.slug });
    expect(html.match(/<li>/g)?.length).toBe(3);
    expect(html).toContain('<span class="sq-w">2024</span>');
    expect(html).toContain("[1, 2]");
    expect(html).toContain("(the record)");
    expect(html).toContain('href="/articles/a-piece/sequence"');
  });

  it("on its own page carries no link to itself and no repeated title", () => {
    const html = sequenceHtml(f, { standalone: true });
    expect(html).not.toContain("/sequence");
    expect(html).not.toContain("sq-t");
  });

  it("numbers the lines of a chain where they carry no date", () => {
    const chain = {
      ...f,
      sequence_kind: "chain" as const,
      sequence: (f.sequence ?? []).map((s) => ({ ...s, when: "" })),
    };
    expect(sequenceHtml(chain)).toContain('<span class="sq-w">2</span>');
    expect(sequenceHtml(chain)).toContain('class="seq chain"');
  });

  it("goes before the first section by default", () => {
    const body = "<p>Lede.</p><h2>One</h2><p>Text.</p>";
    const out = withFigures(body, f);
    expect(out.indexOf('class="seq')).toBeGreaterThan(out.indexOf("Lede."));
    expect(out.indexOf('class="seq')).toBeLessThan(out.indexOf("<h2>"));
  });

  it("is in the Markdown twin as a dated list", () => {
    const md = sequenceMarkdown(f);
    expect(md[0]).toBe("## How it went");
    expect(md).toContain("- **2024.** The work stops. [1, 2]");
  });

  it("reads a piece's numbered Sources", () => {
    const s = sourcesOf(
      "Text.\n\n## Sources\n\n1. First.\n2. Second.\n\n## After\n\n3. Not a source.",
    );
    expect([...s.keys()]).toEqual([1, 2]);
    expect(s.get(2)).toBe("Second.");
  });
});

describe("the pieces that carry one", () => {
  const withSeq = allArticles().filter((a) => !a.withdrawn && a.sequence?.length);

  it("at least the coal brief", () => {
    expect(withSeq.map((a) => a.slug)).toContain("coal-export-ban-and-the-vista-mine");
  });

  it("have a page, a Markdown copy and JSON, the copies pointing at the page", async () => {
    for (const a of withSeq) {
      const page = await get(`/articles/${a.slug}/sequence`);
      expect(page.status).toBe(200);
      const html = await page.text();
      expect(html).toContain(
        `<link rel="canonical" href="https://canopticon.com/articles/${a.slug}/sequence"`,
      );
      expect(html).toContain(`href="/articles/${a.slug}"`);
      const md = await get(`/articles/${a.slug}/sequence.md`);
      expect(md.headers.get("link")).toContain(`/articles/${a.slug}/sequence>`);
      expect(await md.text()).toContain(`# ${a.sequence_title}`);
      const json = (await (await get(`/articles/${a.slug}/sequence.json`)).json()) as {
        lines: Array<{ when: string; what: string; sources: string[] }>;
      };
      expect(json.lines.length).toBe(a.sequence?.length);
      for (const l of json.lines) expect(l.sources.length).toBeGreaterThan(0);
    }
  });

  it("are shown on the piece and listed in the sitemap", async () => {
    const sitemap = await (await get("/sitemap.xml")).text();
    for (const a of withSeq) {
      expect(await (await get(`/articles/${a.slug}`)).text()).toContain('class="seq');
      expect(sitemap).toContain(`/articles/${a.slug}/sequence<`);
    }
  });

  it("a piece without one has no sequence page", async () => {
    const plain = allArticles().find((a) => !a.withdrawn && !a.sequence?.length);
    expect((await get(`/articles/${plain?.slug}/sequence`)).status).toBe(404);
  });
});
