// Video that travels (2026-12-17): the video sitemap, clip embeds and oEmbed
// (site/clip-embed.ts), search what was said (clips/said.ts, pages/said.ts),
// and the links in a long YouTube video's description.

import { describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { coveringClip, excerpt, momentHref, searchedWords } from "../src/clips/said";
import {
  clipEmbedSnippet,
  clipHead,
  clipIdOf,
  clipOembed,
  renderClipEmbed,
  videoSitemap,
} from "../src/site/clip-embed";
import { readMore } from "../src/site/pages/clips-uploads";
import { marked, renderSaid } from "../src/site/pages/said";

const clip = (o: Partial<ClipRow> = {}): ClipRow =>
  ({
    id: "0123456789abcdef",
    day: "2026-12-17",
    headline: "Poilievre on Carney's Telesat fine",
    dek: "The Opposition leader asks about the ethics ruling.",
    quote: null,
    source: "parlvu",
    source_title: "Question Period for HoC Sitting No. 182",
    reasons: "",
    clip_key: "clips/0123456789abcdef.mp4",
    public: 1,
    clip_start: 100,
    clip_end: 162.4,
    start_s: 100,
    end_s: 162,
    related: "[]",
    story: null,
    page_url: "https://parlvu.parl.gc.ca/Harmony/en/PowerBrowser/PowerBrowserV2/20261217/-1/46400",
    background: null,
    ...o,
  }) as unknown as ClipRow;

describe("the video sitemap", () => {
  it("lists every clip on the site as a video with its file, player and length", () => {
    const x = videoSitemap([clip(), clip({ id: "fedcba9876543210", public: 0 })]);
    expect(x).toContain('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"');
    expect(x).toContain("<loc>https://canopticon.com/clips/0123456789abcdef</loc>");
    expect(x).toContain(
      "<video:content_loc>https://canopticon.com/clips/0123456789abcdef.mp4</video:content_loc>",
    );
    expect(x).toContain("<video:player_loc>https://canopticon.com/embed/clips/0123456789abcdef");
    expect(x).toContain("<video:duration>62</video:duration>");
    expect(x).toContain("Carney's Telesat fine");
    expect(x).not.toContain("fedcba9876543210");
  });
});

describe("embeds and oEmbed", () => {
  it("knows our clip addresses and nothing else", () => {
    expect(clipIdOf("https://canopticon.com/clips/0123456789abcdef")).toBe("0123456789abcdef");
    expect(clipIdOf("https://www.canopticon.com/embed/clips/0123456789ABCDEF?x=1")).toBe(
      "0123456789abcdef",
    );
    expect(clipIdOf("https://evil.example/clips/0123456789abcdef")).toBeNull();
    expect(clipIdOf("https://canopticon.com/articles/x")).toBeNull();
  });

  it("answers oEmbed with the player and the poster", () => {
    const o = clipOembed(clip(), 480);
    expect(o.type).toBe("video");
    expect(o.width).toBe(480);
    expect(String(o.html)).toContain('src="https://canopticon.com/embed/clips/0123456789abcdef"');
    expect(o.thumbnail_url).toBe("https://canopticon.com/clips/0123456789abcdef.jpg");
  });

  it("gives a snippet that credits the clip's page and its source", () => {
    const s = clipEmbedSnippet(clip());
    expect(s).toContain("<iframe");
    expect(s).toContain('<a href="https://canopticon.com/clips/0123456789abcdef">');
    const page = renderClipEmbed(clip());
    expect(page).toContain('<meta name="robots" content="noindex" />');
    expect(page).toContain('src="/clips/0123456789abcdef.mp4"');
    expect(clipHead(clip())).toContain('type="application/json+oembed"');
  });
});

describe("search what was said", () => {
  it("links a line to the public clip that covers it", () => {
    const clips = [{ id: "c1", headline: "H", source_id: "parlvu:1", a: 100, b: 160 }];
    expect(coveringClip(clips, "parlvu:1", 130)?.id).toBe("c1");
    expect(coveringClip(clips, "parlvu:1", 200)).toBeNull();
    expect(coveringClip(clips, "parlvu:2", 130)).toBeNull();
  });

  it("sends a YouTube recording to the moment, others to their page", () => {
    expect(momentHref("wh", "https://www.youtube.com/watch?v=abc", 75.6)).toBe(
      "https://www.youtube.com/watch?v=abc&t=75s",
    );
    expect(momentHref("parlvu", "https://parlvu.parl.gc.ca/x", 75)).toBe(
      "https://parlvu.parl.gc.ca/x",
    );
    expect(momentHref("parlvu", null, 75)).toBeNull();
  });

  it("cuts a long answer around the words and marks them", () => {
    const long = `${"word ".repeat(120)}the Telesat contract was disclosed ${"more ".repeat(120)}`;
    const words = searchedWords("Telesat");
    const e = excerpt(long, words, 200);
    expect(e.length).toBeLessThan(220);
    expect(e).toContain("Telesat");
    expect(marked("Telesat & amp", ["telesat", "amp"])).toBe(
      "<mark>Telesat</mark> &amp; <mark>amp</mark>",
    );
  });

  it("shows examples before a search, and both records after", () => {
    const empty = renderSaid(null);
    expect(empty).toContain('action="/said"');
    expect(empty).toContain("Telesat");
    const page = renderSaid({
      q: "Telesat",
      who: "",
      hansard: [
        {
          sitting: "451:182",
          day: "2026-12-16",
          clock: "14:30",
          name: "Pierre Poilievre",
          detail: "Battle River—Crowfoot",
          party: "CPC",
          subject: "Ethics",
          lang: "EN",
          kind: "question",
          person_id: "1",
          item_id: "9",
          text: "Why did the Prime Minister hide his Telesat friendship?",
          snippet: "",
          href: "https://www.ourcommons.ca/x#Int-9",
        },
      ],
      lines: [
        {
          text: "We disclosed two things about Telesat.",
          speaker: "Mark Carney",
          source: "parlvu",
          title: "Question Period",
          day: "2026-11-03",
          t: 10,
          clip: { id: "0123456789abcdef", headline: "H" },
          href: null,
        },
      ],
    });
    expect(page).toContain("Watch the clip");
    expect(page).toContain("Read it in Hansard");
    expect(page).toContain("<mark>Telesat</mark>");
    expect(page).toContain('content="noindex');
  });
});

describe("a long YouTube video's description", () => {
  it("names the pieces the clip bears on", () => {
    const r = clip({ related: JSON.stringify([{ route: "/articles/a", title: "A piece" }]) });
    expect(readMore(r)).toBe("Read more:\nA piece: https://canopticon.com/articles/a");
    expect(readMore(clip())).toBe("");
  });
});
