// A reading page's text starts on the first screen (2026-12-22). The short
// version, which stood between the title and the text, now follows the
// piece's own opening, and the dek is left out where the opening says the
// same thing.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { repeatsOpening, splitOpening, updatesHtml } from "../src/site/pages/article";

const env = { LOG_LEVEL: "error" } as never;
const page = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();
const long = "One two three four five six seven eight nine ten. ".repeat(6);

describe("a piece's opening", () => {
  it("is what comes before the first section heading", () => {
    const { html, rest } = splitOpening(`<p>${long}</p><h2 id="a">First</h2><p>More.</p>`);
    expect(html).toBe(`<p>${long}</p>`);
    expect(rest.startsWith('<h2 id="a">')).toBe(true);
  });

  it("is no opening when it is a line or two, or when there is no heading", () => {
    expect(splitOpening("<p>Short.</p><h2>First</h2>").html).toBe("");
    expect(splitOpening(`<p>${long}</p>`).html).toBe("");
    expect(splitOpening("<h2>First</h2><p>Text.</p>").rest).toBe("<h2>First</h2><p>Text.</p>");
  });

  it("repeats the dek when six in ten of the dek's longer words are in it", () => {
    const opening =
      "<p>Global Affairs went from 43 programs to 8 in one year, and fourteen aid programs became one line.</p>";
    expect(
      repeatsOpening(
        "Global Affairs went from 43 programs to 8; fourteen programs became one line.",
        opening,
      ),
    ).toBe(true);
    expect(
      repeatsOpening(
        "A separate sentence about something else entirely, with other words.",
        opening,
      ),
    ).toBe(false);
    expect(repeatsOpening("Anything at all.", "")).toBe(false);
  });
});

describe("an article's page", () => {
  it("puts the opening before the short version, and drops a dek the opening repeats", async () => {
    const html = await page("/articles/global-affairs-program-list");
    const col = html.slice(html.indexOf('<article class="col prose">'));
    expect(col.indexOf("<p")).toBeLessThan(col.indexOf('class="rp-short"'));
    expect(col.indexOf('class="rp-short"')).toBeLessThan(col.indexOf("<h2"));
    expect(col.slice(col.indexOf('class="rp-short"'), col.indexOf("<h2"))).toContain(
      'class="glance short"',
    );
    const head = html.slice(
      html.indexOf('<header class="rp-head'),
      html.indexOf("</header>", html.indexOf('<header class="rp-head')),
    );
    expect(head).not.toContain('class="dek"');
    // The dek is still the page's description.
    expect(html).toMatch(/<meta name="description" content="[^"]{40,}/);
  });

  it("keeps a dek that says something the opening does not", async () => {
    const html = await page("/articles/guess-before-you-look");
    const head = html.slice(
      html.indexOf('<header class="rp-head'),
      html.indexOf("</header>", html.indexOf('<header class="rp-head')),
    );
    expect(head).toContain('class="dek"');
    expect(html.indexOf('class="rp-short"')).toBeGreaterThan(
      html.indexOf('<article class="col prose">'),
    );
  });

  it("has the short version once", async () => {
    const html = await page("/articles/global-affairs-program-list");
    expect(html.match(/class="glance short"/g)?.length).toBe(1);
  });
});

describe("a theory's and a proposal's page", () => {
  it("open on the claim, then the short version, then the propositions", async () => {
    const html = await page("/theories/the-buried-bottleneck");
    expect(html.indexOf('class="claim"')).toBeLessThan(html.indexOf('class="glance short"'));
    expect(html.indexOf('class="glance short"')).toBeLessThan(html.indexOf("Propositions</h2>"));
  });

  it("open on the proposal's own text, with the demo after the short version", async () => {
    const html = await page("/proposals/your-tax-line-by-line");
    const col = html.slice(html.indexOf('<article class="col prose">'));
    expect(col.indexOf("<p")).toBeLessThan(col.indexOf('class="rp-short"'));
    expect(col.indexOf('class="glance short"')).toBeLessThan(col.indexOf('class="pr-demo"'));
    expect(col.indexOf('class="pr-demo"')).toBeLessThan(col.indexOf("<h2"));
  });
});

describe("a piece's updates", () => {
  it("show the newest whole and fold the earlier ones", () => {
    const html = updatesHtml({
      updates: [
        { date: "2026-12-09", text: "The first." },
        { date: "2026-12-12", text: "The second." },
        { date: "2026-12-13", text: "The third." },
      ],
    });
    expect(html.indexOf("The third.")).toBeLessThan(html.indexOf("<details"));
    expect(html).toContain("<summary>2 earlier updates</summary>");
    expect(html.indexOf("The second.")).toBeGreaterThan(html.indexOf("<details"));
    expect(updatesHtml({ updates: [{ date: "2026-12-09", text: "Only." }] })).not.toContain(
      "<details",
    );
  });
});

describe("the top of a piece with a photograph", () => {
  const routes = [
    "/articles/guess-before-you-look",
    "/theories/the-certainty-handoff",
    "/methods/zoom-a-piece-out",
    "/proposals/choose-where-your-tax-goes",
    "/probes/the-entropy-trap",
    "/papers/narcocrasis",
    "/papers/why-temperature",
    "/p/canada-ev-battery-bet-2020-2026",
  ];

  it.each(routes)("%s opens on the photograph with its one title over it", async (route) => {
    const html = await page(route);
    const at = html.indexOf('<header class="rp-head rp-pho">');
    expect(at, route).toBeGreaterThan(0);
    const head = html.slice(at, html.indexOf("</header>", at));
    // The photograph, then what the piece is and its title over it.
    expect(head).toMatch(
      /^<header class="rp-head rp-pho"><div class="rp-hero"><img src="\/photo\/[a-z0-9-]+\.webp"[^>]*><div class="rp-hero-b"><div class="kline"><b>[^<]+<\/b>[\s\S]*?<h1 class="h-display( long)?">/,
    );
    // What the photograph shows, who took it and its licence, under it.
    expect(head).toMatch(
      /<p class="rp-cap">[^<]+ Photo: <a href="https:\/\/[^"]+" rel="noopener">/,
    );
    // One title on the page, and the photograph once.
    expect(html.match(/<h1[\s>]/g)?.length, route).toBe(1);
    expect(html).not.toContain('<figure class="pho-fig">');
    // No drawn cover beside the short version any more.
    expect(html).not.toContain('class="sv-fig sv-cover"');
  });

  it("keeps the plain heading on a page with no photograph", async () => {
    const html = await page("/concepts/the-cosign-problem");
    expect(html).not.toContain("rp-hero");
    expect(html).toContain('class="sv-fig sv-cover"');
  });
});
