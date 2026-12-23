// The front page, rebuilt around what is newest (2026-12-22): a short
// masthead with the signup in it, the newest news piece beside the newest
// video, a dated list of everything else that is new, then the standing work.

import { afterEach, describe, expect, it } from "vitest";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";
import { allProposals, checkedArticles, fields, newsArticles } from "../src/site/content/store";
import { adsAllowed } from "../src/site/layout";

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
  it("opens on the site line with the signup beside it, and nothing else", async () => {
    const html = await front();
    const mast = html.slice(
      html.indexOf('class="fp-mast"'),
      html.indexOf("</section>", html.indexOf('class="fp-mast"')),
    );
    expect(mast).toContain('<h1 id="mast-h" class="fp-h">');
    expect(mast).toContain('action="/follow"');
    expect(mast).toContain('type="email"');
    expect(mast).toContain('href="/follow"');
    // The first piece follows the masthead directly.
    expect(mast).not.toContain('class="btn');
    expect(mast).not.toContain('class="lad"');
    // One signup on the page besides the footer's.
    expect(html.match(/id="home-email"/g)?.length).toBe(1);
  });

  it("leads with the newest news piece, and two more as lines", async () => {
    const html = await front();
    const top = html.slice(html.indexOf('class="fp-top'), html.indexOf('id="n-h"'));
    const news = newsArticles();
    expect(top).toContain(`<a href="/articles/${news[0]?.slug}" class="fp-lead">`);
    expect(top.match(/class="fp-also"/g)?.length).toBe(2);
    expect(top).toContain('href="/news" class="sec-a"');
    expect(html.indexOf('class="fp-top')).toBeLessThan(html.indexOf('id="t-h"'));
  });

  it("shows the newest video beside it, and keeps ads off the page when it does", async () => {
    setClipCards([
      clip("aaaaaaaaaaaaaaa1", "The first clip"),
      clip("aaaaaaaaaaaaaaa2", "The second clip"),
      clip("aaaaaaaaaaaaaaa3", "The third clip"),
      clip("aaaaaaaaaaaaaaa4", "A fourth, not shown"),
    ]);
    const html = await front();
    const top = html.slice(html.indexOf('class="fp-top'), html.indexOf('id="n-h"'));
    expect(top).toContain('<a href="/clips/aaaaaaaaaaaaaaa1" class="clip-fp big">');
    expect(top.match(/class="clip-fp sm"/g)?.length).toBe(2);
    expect(top).not.toContain("A fourth, not shown");
    expect(top).toContain('href="/videos" class="sec-a"');
    expect(top).toContain("1:24");
    // No page that shows a clip carries ads (layout.ts).
    expect(adsAllowed({ path: "/", body: html, signedIn: false })).toBe(false);
    expect(html).not.toContain("adsbygoogle");
  });

  it("gives the news piece the width when there is no clip, and ads may load", async () => {
    const html = await front();
    expect(html).toContain('class="fp-top solo"');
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
    const routes = [
      ...upTo.matchAll(/<a href="([^"]+)" class="(?:fp-lead|fp-also|fp-r|ent)"/g),
    ].map((m) => m[1]);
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

  it("ends with the ways in: eight tiles, then every field and the tags", async () => {
    const html = await front();
    const dir = section(html, "k-h");
    expect(dir.match(/class="lad-s/g)?.length).toBe(8);
    expect(dir.lastIndexOf('href="/library"')).toBeGreaterThan(dir.lastIndexOf('href="/probes"'));
    for (const f of fields()) expect(dir).toContain(`>${f.name.replace(/&/g, "&amp;")}</a>`);
    expect(dir).toContain('<a href="/tags">Tags</a>');
    expect(html.indexOf('id="k-h"')).toBeGreaterThan(html.indexOf('id="m-h"'));
  });
});
