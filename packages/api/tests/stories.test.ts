// The public site's four places (2026-12-24): Stories, Ideas, Videos and the
// Library. A story gathers its pieces and clips in one list; a news piece in
// no story is listed on its own, so nothing goes missing from the page.

import { afterEach, describe, expect, it } from "vitest";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";
import {
  checkedArticles,
  newsArticles,
  storyDef,
  storyDefs,
  storyOfPiece,
} from "../src/site/content/store";
import { allStories, singlePieces } from "../src/site/stories";

const env = { LOG_LEVEL: "error" } as never;
const get = async (path: string) => {
  const r = await app.fetch(new Request(`https://canopticon.com${path}`), env);
  return { status: r.status, text: await r.text() };
};
const clip = {
  id: "a1dc64e112d04d48",
  title: "Seeback presses Joly",
  dek: null,
  where: "Question Period",
  day: "2026-12-08",
  seconds: 60,
  related: [] as string[],
  story: "Stellantis" as string | null,
};
afterEach(() => setClipCards([]));

describe("stories", () => {
  it("hold every news and Checked piece between the stories and the single pieces", async () => {
    const page = (await get("/stories")).text;
    const alone = new Set(singlePieces().map((e) => e.route));
    for (const a of [...newsArticles(), ...checkedArticles()]) {
      const s = storyOfPiece(a.slug);
      if (s) expect(alone.has(`/articles/${a.slug}`), a.slug).toBe(false);
      else expect(page, a.slug).toContain(`href="/articles/${a.slug}"`);
    }
    for (const s of storyDefs()) expect(page).toContain(`href="/stories/${s.slug}"`);
  });

  it("come newest first, by the newest piece or clip", () => {
    const days = allStories().map((v) => v.updated);
    expect(days).toEqual([...days].sort().reverse());
    setClipCards([{ ...clip, day: "2027-01-26" }]);
    expect(allStories()[0]?.story.slug).toBe("car-industry");
  });

  it("each have a page with every piece, a Markdown twin and a place in the sitemap", async () => {
    const map = (await get("/sitemap.xml")).text;
    const llms = (await get("/llms.txt")).text;
    for (const s of storyDefs()) {
      const page = await get(`/stories/${s.slug}`);
      expect(page.status, s.slug).toBe(200);
      const md = (await get(`/stories/${s.slug}.md`)).text;
      for (const p of s.pieces) {
        expect(page.text, p).toContain(`href="/articles/${p}"`);
        expect(md, p).toContain(`/articles/${p})`);
      }
      expect(map).toContain(`https://canopticon.com/stories/${s.slug}<`);
      expect(llms).toContain(`/stories/${s.slug})`);
    }
    expect((await get("/stories/nothing-here")).status).toBe(404);
  });

  it("list a clip filed under the story or bearing on one of its pieces, once", async () => {
    setClipCards([
      { ...clip, related: ["/articles/pay-on-proof"] },
      {
        ...clip,
        id: "0000000000000002",
        title: "On a piece",
        story: null,
        related: ["/articles/ottawas-battery-bet"],
      },
      { ...clip, id: "0000000000000003", title: "Another story", story: "Bail" },
    ]);
    const html = (await get("/stories/car-industry")).text;
    expect(html.match(/href="\/clips\/a1dc64e112d04d48"/g)?.length).toBe(1);
    expect(html).toContain("On a piece");
    expect(html).not.toContain("Another story");
    const video = (await get("/stories/car-industry?show=video")).text;
    expect(
      video.slice(video.indexOf('class="entr-list"'), video.indexOf('id="sy-said"')),
    ).not.toContain('href="/articles/');
    // A page that shows a clip never carries ads.
    expect(html).not.toContain("adsbygoogle");
  });

  it("show what each side has said, one statement a person, with its source", async () => {
    const html = (await get("/stories/car-industry")).text;
    const said = html.slice(html.indexOf('id="sy-said"'));
    for (const who of ["Trevor Longley", "Mélanie Joly", "Mark Carney"])
      expect(said.split(`<b>${who}</b>`).length, who).toBe(2);
    expect(said).toContain('href="/files/stellantis"');
    expect((await get("/stories/new-federal-powers")).text).not.toContain('id="sy-said"');
  });

  it("are named on the pieces that belong to them", async () => {
    const s = storyDef("car-industry");
    const html = (await get("/articles/pay-on-proof")).text;
    expect(html).toContain(`<a href="/stories/car-industry">${s?.title.replace("'", "&#39;")}</a>`);
  });

  it("narrow by subject", async () => {
    const html = (await get("/stories?field=health")).text;
    expect(html).toContain('href="/stories/medical-questions-still-open"');
    expect(html).not.toContain('href="/stories/car-industry"');
    expect(html).toContain('content="noindex');
  });
});

describe("ideas and the Library", () => {
  it("Ideas leads to every kind of idea and leaves the stories' pieces to Stories", async () => {
    const html = (await get("/ideas")).text;
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    for (const p of [
      "/theories",
      "/essays",
      "/methods",
      "/proposals",
      "/probes",
      "/lexicon",
      "/papers",
    ])
      expect(main).toContain(`href="${p}"`);
    for (const a of newsArticles()) expect(main).not.toContain(`href="/articles/${a.slug}"`);
  });

  it("the Library opens with one search and the ways in, and drops them once filtered", async () => {
    const open = (await get("/library")).text;
    expect(open).toContain('id="lw-q"');
    expect(open).toContain("By subject");
    expect(open).toContain("By kind");
    expect((await get("/library?type=theory")).text).not.toContain('id="lw-q"');
  });
});
