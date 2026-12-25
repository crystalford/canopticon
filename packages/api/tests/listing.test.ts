// One Library, one template (2026-12-01): the type table, the catalog and the
// listing engine every list page uses.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { catalog } from "../src/site/catalog";
import { SECTION_LIST, TYPE_LIST, typeDef } from "../src/site/types";

const env = { LOG_LEVEL: "error" } as never;
const text = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();

describe("the type table", () => {
  it("puts every type in a section, and every section has a page", async () => {
    for (const t of TYPE_LIST)
      expect(
        SECTION_LIST.some((s) => s.id === t.section),
        t.id,
      ).toBe(true);
    for (const s of SECTION_LIST)
      expect((await app.fetch(new Request(`http://test${s.path}`), env)).status, s.path).toBe(200);
  });
});

describe("the catalog", () => {
  it("holds every kind of piece, methods, proposals, probes and terms used included", () => {
    const types = new Set(catalog().map((i) => i.type));
    for (const t of TYPE_LIST) expect(types.has(t.id), t.id).toBe(true);
  });

  it("files methods, proposals and theories under a field", () => {
    for (const i of catalog().filter((x) => ["method", "proposal", "theory"].includes(x.type)))
      expect(i.field, i.route).toBeTruthy();
  });
});

describe("the Library", () => {
  it("counts in Everything what is not a working file or a part of a document", async () => {
    const all = catalog().filter((i) => typeDef(i.type).inAll).length;
    const html = await text("/library");
    expect(html).toContain(`${all} pieces`);
    expect(html).toContain("Inside the documents");
    for (const href of [
      'href="/library?type=method"',
      'href="/library?type=probe"',
      'href="/library?in=news"',
    ])
      expect(html).toContain(href);
  });

  it("shows what is chosen as chips, each with a way to drop it", async () => {
    const html = await text("/library?type=brief&field=health");
    expect(html).toContain('class="achip">Briefs');
    expect(html).toContain('class="achip">Health');
    expect(html).toContain('href="/library?type=brief"');
    expect(html).toContain('class="aclear"');
  });

  it("lands older addresses on the new filters", async () => {
    const html = await text("/library?kind=Theory");
    expect(html).toMatch(/\d+ theories/);
    expect(await text("/research?kind=Investigation")).toContain("Working files");
  });

  it("gives a row a picture only where the piece has a photograph", async () => {
    const html = await text("/research");
    const rows = [...html.matchAll(/<a href="([^"]+)" class="entr( nopic)?">([\s\S]*?)<\/a>/g)];
    expect(rows.length).toBeGreaterThan(10);
    for (const [, route, bare, inner = ""] of rows) {
      expect(inner, route).not.toContain("<svg");
      expect(inner.includes('<span class="ent-c"><img src="/photo/'), route).toBe(!bare);
    }
  });

  it("says under a report which finished pieces were written from it", async () => {
    const html = await text("/research?kind=Research&q=battery");
    const at = html.indexOf('href="/p/canada-ev-battery-bet-2020-2026" class="entr');
    expect(at).toBeGreaterThan(0);
    const after = html.slice(html.indexOf("</a>", at), html.indexOf("</a>", at) + 400);
    expect(after).toContain(
      '<div class="entr-u">Finished piece: <a href="/articles/ottawas-battery-bet">',
    );
    // No link is ever inside the row's own link.
    expect(html).not.toMatch(/class="entr(?: nopic)?">(?:(?!<\/a>)[\s\S])*<a /);
    // A report no piece names says nothing.
    const none = await text("/research?kind=Research&q=parlvu");
    expect(none).toContain('href="/p/parlvu-test-new-clip-sources"');
    expect(none).not.toContain("entr-u");
  });

  it("switches between cards and rows", async () => {
    expect(await text("/library?view=cards")).toContain('class="ent-grid"');
    expect(await text("/library")).toContain('class="entr-list"');
  });
});

describe("the shelves", () => {
  it("carry a bar of filters instead of the side", async () => {
    const html = await text("/research");
    expect(html).toContain('class="fbar"');
    expect(html).not.toContain('class="frail"');
    expect(html).toContain('<details class="fdd">');
  });

  it("start Open questions on the open questions, with the questions asked one step away", async () => {
    const html = await text("/questions");
    expect(html).toMatch(/\d+ open questions/);
    expect(html).toContain('href="/questions?type=asked"');
  });
});

describe("every list page is the same page", () => {
  it.each([
    "/theories",
    "/essays",
    "/research",
    "/methods",
    "/proposals",
    "/probes",
    "/news",
    "/checked",
    "/questions",
    "/topics/health",
    "/tags/canada",
  ])("%s has the header, the filter bar, the count and the Cards/Rows switch", async (path) => {
    const html = await text(path);
    expect(html).toContain('<header class="ph">');
    expect(html).toContain('class="ph-k ph-trail"');
    expect(html).toContain('class="fbar"');
    expect(html).toContain('class="lst-n"');
    expect(html).toContain('aria-label="View"');
  });

  it("keeps each type's card: theories and methods as cards, fields as rows", async () => {
    expect(await text("/theories")).toContain('class="ent-grid"');
    expect(await text("/methods")).toContain('class="ent-grid"');
    expect(await text("/topics/health")).toContain('class="entr-list"');
  });

  it("offers probes by form and stage, and News by type", async () => {
    const probes = await text("/probes");
    expect(probes).toContain(">Form</span>");
    expect(probes).toContain(">Stage</span>");
    expect(await text("/probes?form=Scene")).toContain('class="achip">Scene');
    expect(await text("/news")).toContain(">Type</span>");
  });

  it("a card with no photograph is its words in a panel, with no drawn tile", async () => {
    const html = await (
      await app.fetch(new Request("http://test/library?view=cards&type=lexicon"), env)
    ).text();
    const cards = [...html.matchAll(/<a href="([^"]+)" class="(ent[^"]*)">(.*?)<\/a>/gs)];
    expect(cards.length).toBeGreaterThan(30);
    let plain = 0;
    for (const [, route, cls, inner] of cards) {
      const has = String(inner).includes('<span class="ent-c"><img src="/photo/');
      expect(String(cls).includes("nopic"), route).toBe(!has);
      expect(String(inner), route).not.toContain("<svg");
      if (!has) plain++;
    }
    expect(plain).toBeGreaterThan(20);
  });
});
