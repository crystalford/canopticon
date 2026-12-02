// The front page, brought up to the Library, fields, collections and methods
// (2026-12-02).

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allProposals, checkedArticles, fields } from "../src/site/content/store";

const env = { LOG_LEVEL: "error" } as never;
const front = async () => (await app.fetch(new Request("http://test/"), env)).text();
const section = (html: string, id: string) => {
  const at = html.indexOf(`id="${id}"`);
  return html.slice(at, html.indexOf("</section>", at));
};

describe("the front page", () => {
  it("offers the Library as the eighth tile, after the seven sections", async () => {
    const html = await front();
    const strip = html.slice(
      html.indexOf('class="lad"'),
      html.indexOf("</nav>", html.indexOf('class="lad"')),
    );
    expect(strip.match(/class="lad-s/g)?.length).toBe(8);
    expect(strip.lastIndexOf('href="/library"')).toBeGreaterThan(
      strip.lastIndexOf('href="/probes"'),
    );
  });

  it("shows one chain from a question to a method, then theories and methods", async () => {
    const html = await front();
    const chain = section(html, "c-h");
    expect(chain).toContain("/theories/the-buried-bottleneck");
    expect(chain).toContain("/methods/descend-the-bill-of-materials");
    expect(html.indexOf('id="c-h"')).toBeLessThan(html.indexOf('id="t-h"'));
    expect(html.indexOf('id="t-h"')).toBeLessThan(html.indexOf('id="m-h"'));
    expect(section(html, "m-h")).toContain('href="/methods/');
  });

  it("never shows one piece in two rows of cards", async () => {
    const html = await front();
    const routes = ["nw-h", "n-h", "m-h"].flatMap((id) =>
      [...section(html, id).matchAll(/<a href="([^"]+)" class="ent"/g)].map((m) => m[1]),
    );
    expect(routes.length).toBeGreaterThan(5);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("lists the Checked series beside the proposals", async () => {
    const html = await front();
    const two = html.slice(html.indexOf('class="sec hp-two"'), html.indexOf('id="f-h"'));
    const newest = [...checkedArticles()].sort((a, b) => b.date.localeCompare(a.date))[0];
    expect(two).toContain(`/articles/${newest?.slug}`);
    for (const p of allProposals().slice(0, 4)) expect(two).toContain(`/proposals/${p.slug}`);
    expect(two).toContain('href="/checked"');
  });

  it("gives every field a tile, and the tags one", async () => {
    const html = await front();
    const tiles = section(html, "f-h");
    for (const f of fields()) expect(tiles).toContain(`<b>${f.name.replace(/&/g, "&amp;")}</b>`);
    expect(tiles).toContain('href="/tags" class="hp-f t"');
  });

  it("lets a reader follow part of the site from the panel", async () => {
    const html = await front();
    const panel = html.slice(
      html.indexOf('class="fl"'),
      html.indexOf("</section>", html.indexOf('class="fl"')),
    );
    for (const href of [
      "/follow?kind=theory",
      "/follow?kind=method",
      "/follow?kind=news",
      "/feed.xml",
    ])
      expect(panel).toContain(`href="${href}"`);
    // Mid-page, so it does not sit on the footer's own email box.
    expect(html.indexOf('class="fl"')).toBeLessThan(html.indexOf('id="w-h"'));
  });
});
