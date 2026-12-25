// Reading pages, one style (2026-12-02): methods, probes, terms, open
// questions and terms we use open the way essays and theories do.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allMethods, allProbes, glossary, problems, terms } from "../src/site/content/store";

const env = { LOG_LEVEL: "error" } as never;
const text = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();

const first = <T>(list: T[]): T => {
  const x = list[0];
  if (!x) throw new Error("nothing to test");
  return x;
};

describe("every reading page opens the same way", () => {
  const pages = (): Array<[string, string]> => [
    ["a method", `/methods/${first(allMethods()).slug}`],
    ["a probe", `/probes/${first(allProbes()).slug}`],
    ["a coined term", "/concepts/the-cosign-problem"],
    ["an open question", first(problems().filter((p) => p.id !== "hot-coffee-whey")).route],
    ["a term we use", `/glossary/${first(glossary()).id}`],
  ];

  it.each(pages())("%s has its kind in words, no pills and no red numbers", async (_n, path) => {
    const html = await text(path);
    expect(html).toMatch(/<header class="rp-head( rp-pho)?">/);
    expect(html).toContain('<div class="kline"><b>');
    expect(html).toContain('<div class="rpage">');
    expect(html).not.toContain('class="kicker"');
    expect(html).not.toContain('class="pill lg"');
    expect(html).not.toContain("idea-wrap");
  });

  it("shows a method in brief as a row of steps, with what it takes and gives", async () => {
    const html = await text(`/methods/${first(allMethods()).slug}`);
    expect(html).toContain('aria-label="The method in brief"');
    // The page opens on its photograph, so no drawn cover stands beside it.
    expect(html).toContain('<section class="glance short flow"');
    expect(html).toMatch(/<ol class="sv-flow" aria-label="As a formula" style="--c:\d"><li/);
    expect(html).not.toContain('class="sv-fig sv-cover"');
    for (const k of ["Use it", "Takes", "Gives"]) expect(html).toContain(`<dt>${k}</dt>`);
    expect(html).toContain("In this method");
    expect(html).not.toContain("theory-card");
  });

  it("gives a coined term its plain handle, definition and cover in one panel", async () => {
    const t = first(terms().filter((x) => x.id === "the-cosign-problem"));
    const html = await text("/concepts/the-cosign-problem");
    expect(html).toContain('aria-label="The short version"');
    expect(html).toContain('class="sv-fig sv-cover"');
    expect(html).toContain(t.definition?.slice(0, 40).replace(/'/g, "&#39;") ?? "");
    expect(html).toContain("Name check");
  });

  it("puts a probe's photograph across the top and its facts in the side column", async () => {
    const html = await text(`/probes/${first(allProbes()).slug}`);
    expect(html).toContain('<header class="rp-head rp-pho"><div class="rp-hero"><img src="/photo/');
    expect(html).toContain("<dt>Stage</dt>");
  });

  it("opens the hand-built term and question pages in words too", async () => {
    for (const path of ["/concepts/cpai", "/questions/hot-coffee-whey"]) {
      const html = await text(path);
      expect(html, path).toContain('<div class="kline"><b>');
      expect(html, path).not.toContain('<div class="pills"><a');
    }
  });
});
