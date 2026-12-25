// The front page, rebuilt around what is newest (2026-12-22): a short
// hero, the newest pieces as photographs (2026-12-24), the newest video, a dated list of everything else that is new, then the standing work.

import { afterEach, describe, expect, it } from "vitest";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";
import { allProposals, checkedArticles, fields, newsArticles } from "../src/site/content/store";
import { SITE_LINE } from "../src/site/layout";
import { adsAllowed } from "../src/site/layout";
import { PLACE_LIST } from "../src/site/types";

const env = { LOG_LEVEL: "error" } as never;
const front = async () => (await app.fetch(new Request("http://test/"), env)).text();
const section = (html: string, id: string) => {
  const at = html.indexOf(`id="${id}"`);
  return html.slice(at, html.indexOf("</section>", at));
};
const clip = (id: string, title: string) => ({
  id,
  title,
  dek: "What the clip covers.",
  where: "Question Period",
  day: "2026-12-09",
  seconds: 84,
  related: [],
});

afterEach(() => setClipCards([]));

describe("the front page", () => {
  it("opens on the hero: a photograph, two sentences, its credit, no signup", async () => {
    const html = await front();
    const hero = html.slice(
      html.indexOf('class="hero"'),
      html.indexOf("</section>", html.indexOf('class="hero"')),
    );
    expect(hero).toContain('<h1 id="mast-h" class="hero-h">');
    expect(hero).toMatch(/<img src="\/hero\/[a-z]+\.webp" alt="[^"]{10,}"/);
    expect(hero).toMatch(/class="hero-c" href="https:\/\/[^"]+"[^>]*>[^<]*Librar/);
    expect(hero).not.toContain("<form");
    expect(html).not.toContain('id="home-email"');
    // What the site is stays in the page's description and the footer.
    expect(html.slice(html.indexOf("<footer"))).toContain(SITE_LINE);
  });

  it("leads with the newest news piece as a photograph, then four more pieces", async () => {
    const html = await front();
    const top = html.slice(html.indexOf('class="fp-top'), html.indexOf('id="n-h"'));
    const news = newsArticles();
    expect(top).toMatch(
      new RegExp(`<a href="/articles/${news[0]?.slug}" class="pho lead(?: bare)?">`),
    );
    expect(top.match(/class="pho(?: bare)?"/g)?.length).toBe(4);
    // Every card says what it is, its title and a sentence, over the picture.
    expect(top.match(/class="pho-s"/g)?.length).toBe(5);
    // A research report is in Latest, never a card here.
    expect(top).not.toContain(">Report,");
    expect(html.indexOf('class="fp-top')).toBeLessThan(html.indexOf('id="t-h"'));
  });

  it("shows the newest video under them, and keeps ads off the page when it does", async () => {
    setClipCards([
      clip("aaaaaaaaaaaaaaa1", "The first clip"),
      clip("aaaaaaaaaaaaaaa2", "The second clip"),
      clip("aaaaaaaaaaaaaaa3", "The third clip"),
      clip("aaaaaaaaaaaaaaa4", "The fourth clip"),
      clip("aaaaaaaaaaaaaaa5", "A fifth, not shown"),
    ]);
    const html = await front();
    const video = section(html, "fp-video");
    expect(video).toContain('<a href="/clips/aaaaaaaaaaaaaaa1" class="clip-fp big">');
    expect(video.match(/class="clip-fp sm"/g)?.length).toBe(3);
    expect(html).not.toContain("A fifth, not shown");
    expect(video).toContain('href="/videos" class="sec-a"');
    expect(video).toContain("1:24");
    // No page that shows a clip carries ads (layout.ts).
    expect(adsAllowed({ path: "/", body: html, signedIn: false })).toBe(false);
    expect(html).not.toContain("adsbygoogle");
  });

  it("has no video section when there is no clip, and ads may load", async () => {
    const html = await front();
    expect(html).not.toContain('id="fp-video"');
    expect(html).not.toContain('class="clip-');
    expect(html).toContain("adsbygoogle");
  });

  it("lists what else is new by date, newest first, with what each is", async () => {
    const html = await front();
    const list = section(html, "n-h");
    const rows = [...list.matchAll(/class="fp-r-k">([^<]+)</g)].map((m) => m[1]);
    expect(rows.length).toBe(8);
    for (const kind of rows)
      expect(["Essay", "Brief", "Theory", "Method", "Proposal", "Report"]).toContain(kind);
    expect(list).toContain('href="/library" class="sec-a"');
  });

  it("never shows one piece twice above the picked essays", async () => {
    const html = await front();
    const upTo = html.slice(0, html.indexOf('id="c-h"'));
    const routes = [...upTo.matchAll(/<a href="([^"]+)" class="(?:pho[a-z ]*|fp-r|ent)"/g)].map(
      (m) => m[1],
    );
    expect(routes.length).toBeGreaterThan(14);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("shows theories, then methods, then one chain from a question to a method", async () => {
    const html = await front();
    expect(html.indexOf('id="t-h"')).toBeLessThan(html.indexOf('id="m-h"'));
    expect(html.indexOf('id="m-h"')).toBeLessThan(html.indexOf('id="c-h"'));
    expect(section(html, "t-h").match(/class="ent"/g)?.length).toBe(3);
    expect(section(html, "m-h")).toContain('href="/methods/');
    const chain = section(html, "c-h");
    expect(chain).toContain("/theories/the-buried-bottleneck");
    expect(chain).toContain("/methods/descend-the-bill-of-materials");
  });

  it("lists the Checked series beside the proposals", async () => {
    const html = await front();
    const two = html.slice(html.indexOf('class="sec hp-two"'), html.indexOf('id="k-h"'));
    const newest = [...checkedArticles()].sort((a, b) => b.date.localeCompare(a.date))[0];
    expect(two).toContain(`/articles/${newest?.slug}`);
    for (const p of allProposals().slice(0, 4)) expect(two).toContain(`/proposals/${p.slug}`);
    expect(two).toContain('href="/checked"');
  });

  it("ends with the ways in: the four places, then every subject and the tags", async () => {
    const html = await front();
    const dir = section(html, "k-h");
    expect(dir.match(/class="lad-s/g)?.length).toBe(4);
    for (const p of PLACE_LIST) expect(dir).toContain(`href="${p.path}" class="lad-s"`);
    for (const f of fields()) expect(dir).toContain(`>${f.name.replace(/&/g, "&amp;")}</a>`);
    expect(dir).toContain('<a href="/tags">Tags</a>');
    expect(html.indexOf('id="k-h"')).toBeGreaterThan(html.indexOf('id="m-h"'));
  });
});
