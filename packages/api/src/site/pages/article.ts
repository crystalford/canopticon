// /articles/<slug> — an article or a paper. docs/blackbox/README.md §Article,
// §Paper; pages/Canopticon Essay *.dc.html and Paper *.dc.html.
//
// An article is the author's argument made from the research: every <q> is a
// verbatim quote with a receipt chip to its passage, every other sentence is
// the author's own and is underlined to say so. A paper is entirely the
// author's work — no underlines — and sits in the McLuhan series.

import { clipsBlock } from "../../clips/shelf";
import { AUTHOR } from "../author";
import type { Article, ArticleExtras, Paper } from "../content/store";
import { filesOfPiece, lastChanged, storyOfPiece } from "../content/store";
import {
  article as articleBySlug,
  articleExtras,
  joinedTheories,
  paperVersions,
  researchPrompt,
  theory as theoryBySlug,
} from "../content/store";
import { correctionsFor } from "../corrections";
import {
  SERIES,
  SERIES_NAME,
  articleMinutes,
  docTitle,
  paperMinutes,
  seriesPapers,
  topicOf,
} from "../data";
import { datasetsLd, pieceTables, withTableLinks } from "../datasets";
import { embedControl } from "../embed";
import { graphicHtml } from "../graphics";
import { cardPath, esc, shell } from "../layout";
import { withGlossary } from "../links";
import { type Head, articleHtml, articleQuotes, documentHtml, inline, plain } from "../md";
import { photoFor } from "../photos";
import { longDate, topicSlug } from "../theme";
import { buildBlock } from "./build";
import { coverFor } from "./covers";
import { withFigures } from "./figure";
import { shortVersion } from "./glance";
import { byline, kindLine, pieceHead, tagsOf } from "./head";
import { readNext } from "./read-next";
import { storyLineHtml } from "./stories";

const COPY_ICON =
  '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" style="flex:none"><rect x="5.5" y="5.5" width="8" height="8" rx="1.8"></rect><path d="M10.5 5.5V3.8A1.3 1.3 0 0 0 9.2 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v5.4a1.3 1.3 0 0 0 1.3 1.3h1.7"></path></svg>';

export function toc(label: string, heads: Head[], lead?: { text: string; href: string }): string {
  if (!heads.length) return "";
  const items = [
    ...(lead
      ? [`<li><a href="${lead.href}"><span class="n"></span>${esc(lead.text)}</a></li>`]
      : []),
    ...heads.map(
      (h) => `<li><a href="${h.href}"><span class="n">${h.n}</span>${esc(h.text)}</a></li>`,
    ),
  ];
  return `<div class="rail-sticky"><div class="toc-h">${esc(label)}</div><ol class="toc" data-toc>${items.join("")}</ol></div>`;
}

/** "This thread is still open": the questions the article leaves, each with
 *  its prompt when one has been written — readable without the script (a
 *  disclosure), copyable with it. A missing prompt says so. */
function thread(t: ArticleExtras["thread"]): string {
  if (!t?.items.length) return "";
  const rows = t.items
    .map((it) => {
      const text = it.prompt ? researchPrompt(it.prompt) : null;
      const action = text
        ? `<button type="button" class="btn sm" data-copy-prompt>${COPY_ICON}<span>Copy prompt</span></button>`
        : `<span class="thread-none">Prompt not written yet</span>`;
      const show = text
        ? `<details class="thread-p"><summary>Show the prompt</summary><pre data-prompt-text>${esc(text)}</pre></details>`
        : "";
      return `<div class="thread-r"><div class="thread-b"><div class="thread-h"><span class="thread-s">Not run yet</span><span class="thread-t">${esc(it.title)}</span></div><div class="thread-d">${esc(it.desc)}</div>${show}</div>${action}</div>`;
    })
    .join("");
  return `<section class="thread" aria-label="Continue this research"><h2>This thread is still open</h2><p>${esc(t.intro)}</p>${rows}</section>`;
}

/** The panel after a piece: the reader's address goes to Follow with this
 *  piece's topic already picked, where they confirm what they want. */
function emailPanel(topic = ""): string {
  const t = topic ? `<input type="hidden" name="topic" value="${esc(topic)}" />` : "";
  return `<section class="panel email" aria-label="Get new articles by email"><h2>${topic ? `Get new pieces on ${esc(topic)}` : "Get the next one by email"}</h2><p>One email a week, only when something new is published. Unsubscribe any time.</p><form class="form-row" method="get" action="/follow">${t}<label for="article-email" class="vh">Email address</label><input id="article-email" class="field" type="email" name="email" placeholder="you@example.com" autocomplete="email" required /><button type="submit" class="btn tall">Get the weekly email</button></form><div class="form-links"><a href="/follow" class="ulink">Choose topics</a><a href="/feed.xml" class="ulink">RSS feed</a></div></section>`;
}

export function citeBlock(cite: string): string {
  return `<div><h3>Cite this</h3><div class="cite-row"><span class="cite-t" data-cite-text>${esc(cite)}</span><button type="button" class="btn sm" data-copy-cite>${COPY_ICON}<span>Copy</span></button></div></div>`;
}

export function citationMeta(title: string, date: string, url: string, doi?: string): string {
  return [
    doi ? `<meta name="citation_doi" content="${esc(doi)}" />` : "",
    `<meta name="citation_title" content="${esc(title)}" />`,
    `<meta name="citation_author" content="Telford, Chris" />`,
    date
      ? `<meta name="citation_publication_date" content="${esc(date.replace(/-/g, "/"))}" />`
      : "",
    `<meta name="citation_publisher" content="Canopticon" />`,
    `<meta name="citation_public_url" content="${esc(url)}" />`,
    `<meta name="DC.rights" content="https://creativecommons.org/licenses/by/4.0/" />`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** A registered DOI, shown in the byline as a link to its resolver. */
export function doiChip(doi?: string): string {
  return doi
    ? `<a class="chip" href="https://doi.org/${esc(doi)}" rel="noopener">DOI ${esc(doi)}</a>`
    : "";
}

export function jsonLd(o: Record<string, unknown>): string {
  return `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
}

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[’']/g, "'")
      .split(/[^a-z0-9']+/)
      .filter((w) => w.length > 2),
  );

/** Give each heading the short label that shares most words with it; a
 *  heading no label matches keeps its own text. */
const COUNT_WORDS = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

export function matchLabels(heads: Head[], labels: string[]): Head[] {
  if (!labels.length) return heads;
  // By position first: the labels are written in the headings' order. Then
  // swap any two whose words fit each other's heading better — the
  // prototype's own list swaps two on one article. Word-matching alone is
  // wrong more often than position ("Coffee's acidity" shares no word with
  // "Coffee is close to the worst possible liquid for it").
  const stem = (w: string) => w.replace(/'s?$/, "").slice(0, 5);
  const fit = (h: number, l: number) => {
    const hw = new Set([...words(heads[h]?.text ?? "")].map(stem));
    return [...words(labels[l] ?? "")].filter((w) => hw.has(stem(w))).length;
  };
  const at = heads.map((_, k) => (k < labels.length ? k : -1));
  for (let changed = true; changed; ) {
    changed = false;
    for (let x = 0; x < at.length; x++) {
      for (let y = x + 1; y < at.length; y++) {
        const lx = at[x] ?? -1;
        const ly = at[y] ?? -1;
        if (lx < 0 || ly < 0) continue;
        if (fit(x, ly) + fit(y, lx) > fit(x, lx) + fit(y, ly)) {
          at[x] = ly;
          at[y] = lx;
          changed = true;
        }
      }
    }
  }
  return heads.map((h, k) => {
    const l = at[k] ?? -1;
    return l < 0 ? h : { ...h, text: labels[l] ?? h.text };
  });
}

/** What each section answers, in its own first sentence: the essay
 *  convention puts the answer first. Kept only when it is short enough to
 *  show whole (never cut off). Keyed by the heading's text. */
export function sectionAnswers(body: string): Map<string, string> {
  const out = new Map<string, string>();
  const parts = body.split(/^## +/m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const head = plain(part.slice(0, nl < 0 ? part.length : nl)).trim();
    if (/^(sources|references)$/i.test(head)) continue;
    const para = part
      .slice(nl + 1)
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .find((b) => b && !/^(#|[-*+] |\d+[.)] |\||>|```|\*\*)/.test(b));
    if (!para) continue;
    const text = plain(
      para.replace(/<q\b[^>]*>|<\/q>/g, "").replace(/\s*\[\d+(?:,\s*\d+)*\]/g, ""),
    );
    const first = /^(.+?[.?!])(?:\s|$)/.exec(text.replace(/\s+/g, " ").trim())?.[1];
    if (first && first.length >= 20 && first.length <= 110 && !/cite/i.test(head))
      out.set(head, first);
  }
  return out;
}

/** The side column carries the argument: each section, with what it answers. */
export function argToc(
  heads: Head[],
  answers: Array<string | undefined>,
  label = "The argument",
): string {
  if (!heads.length) return "";
  const items = heads.map((h, k) => {
    const ans = answers[k];
    return `<li><a href="${h.href}"><b>${esc(h.text)}</b>${ans ? `<span>${esc(ans)}</span>` : ""}</a></li>`;
  });
  return `<div class="rail-sticky"><div class="toc-h">${esc(label)}</div><ol class="toc arg" data-toc>${items.join("")}</ol></div>`;
}

export interface ArticleRenderOptions {
  signedIn?: boolean;
  /** A draft's sources include Admin uploads the content store does not hold. */
  docTitle?: (id: string) => string | null;
  /** The workspace preview marks a quote that is not word for word in red. */
  quoteOk?: (doc: string, text: string) => boolean;
  /** A draft is never indexed. */
  noindex?: boolean;
}

/** An article's body with its figures placed, its terms linked, and under
 *  each table and the chart a way to download or embed it (site/embed.ts).
 *  The embed page cuts its figure from this same HTML. */
export function articleBodyHtml(a: Article, html: string, tables = pieceTables(a.body)): string {
  const out = withTableLinks(withGlossary(withFigures(html, a)), a.slug, tables.length, (n) =>
    a.withdrawn ? "" : embedControl(a, `table-${n}`, "table", tables[n - 1]?.rows.length ?? 0),
  );
  if (a.withdrawn || !a.chart?.length) return out;
  return out.replace(
    /<figure class="chart"[\s\S]*?<\/figure>/,
    (m) =>
      `${m}<div class="fig-dl">${embedControl(a, "chart", "chart", a.chart?.length ?? 0)}</div>`,
  );
}

/** The body of a live article as its page renders it, for cutting one
 *  figure out of (the embed pages). */
export function articleFiguresHtml(a: Article): string {
  return articleBodyHtml(a, articleHtml(a.body, { docTitle }).html);
}

/** A piece's text in two parts: what comes before its first section heading
 *  (the opening) and the rest. An opening under 40 words is no opening: the
 *  whole text is the rest, and the short version leads. */
export function splitOpening(html: string): { html: string; rest: string } {
  const at = html.search(/<h2[\s>]/);
  if (at <= 0) return { html: "", rest: html };
  const head = html.slice(0, at);
  return plainWords(head).length >= 40
    ? { html: head, rest: html.slice(at) }
    : { html: "", rest: html };
}

const plainWords = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .toLowerCase()
    .match(/[a-z0-9$%.-]{4,}/g) ?? [];

/** Whether the opening already says what the dek says: six in ten of the
 *  dek's longer words are in it. The dek stays in cards, feeds and the page's
 *  description either way. */
export function repeatsOpening(dek: string, openingHtml: string): boolean {
  if (!openingHtml) return false;
  const want = [...new Set(plainWords(dek))];
  if (want.length < 4) return false;
  const have = new Set(plainWords(openingHtml));
  return want.filter((w) => have.has(w)).length / want.length >= 0.6;
}

export function renderArticle(a0: Article, opts: ArticleRenderOptions = {}): string {
  const a = { ...a0, topic: topicOf(a0) };
  const titleOf = opts.docTitle ?? docTitle;
  const ctx = { docTitle: titleOf, ...(opts.quoteOk ? { quoteOk: opts.quoteOk } : {}) };
  const raw = articleHtml(a.body, ctx);
  const tables = pieceTables(a.body);
  const body = { ...raw, html: articleBodyHtml(a, raw.html, tables) };
  const quotes = a.quotes ?? articleQuotes(a.body).length;
  // An article on the published literature has no receipts; it has a
  // numbered Sources list, and the page counts that instead.
  const cited = sourcesCount(a.body);
  const tally: [string, string] =
    quotes || !cited ? [String(quotes), "Quotes"] : [String(cited), "Sources"];
  const drawn = a.theory ? theoryBySlug(a.theory) : null;
  const minutes = articleMinutes(a);
  const url = `https://canopticon.com/articles/${a.slug}`;
  const changed = lastChanged(a);
  const isNews = a.news === true || a.news === "true";
  const cite =
    a.cite ??
    `Telford, C. (${a.date.slice(0, 4)}). ${a.title}. Canopticon. canopticon.com/articles/${a.slug}`;
  const based = (a.based_on ?? []).filter((b) => titleOf(b.id) !== null);
  const extras = articleExtras(a.slug);
  // Short contents labels from the prototype, matched to headings by
  // position and corrected where two are plainly swapped (matchLabels).
  const heads = matchLabels(body.heads, extras.toc ?? []);
  // Named sources may carry <em> and nothing else.
  const sourceHtml = (s: string) => esc(s).replace(/&lt;(\/?)em&gt;/g, "<$1em>");

  // The reading page (2026-11-29, reordered 2026-12-22): a line of facts in
  // words, the title and the byline, then the piece's own opening. The short
  // version follows the opening; the dek is left out where the opening says
  // the same thing, so nothing is read twice before the text begins.
  const opening = splitOpening(body.html);
  const said = repeatsOpening(a.dek, opening.html);
  const top = [
    extras.pair
      ? `<div class="pair-note"><strong>One of a pair.</strong> ${esc(extras.pair.before)} <a href="${esc(extras.pair.route)}">${esc(extras.pair.label)}</a>${esc(extras.pair.after)}</div>`
      : "",
    pieceHead(`/articles/${a.slug}`, {
      kline: kindLine(
        a.form,
        { href: `/topics/${topicSlug(a.topic)}`, name: a.topic },
        "",
        tagsOf(a),
        a.series === "checked" ? [{ href: "/checked", name: "Checked" }] : [],
      ),
      title: a.title,
      long: a.title.length > 70,
      ...(said ? {} : { dek: `<p class="dek">${esc(a.dek)}</p>` }),
      byline: byline([
        `<time datetime="${esc(a.date)}">${esc(longDate(a.date))}</time>`,
        ...(changed > a.date
          ? [`updated <time datetime="${esc(changed)}">${esc(longDate(changed))}</time>`]
          : []),
        `${minutes} min read`,
        `${tally[0]} ${tally[0] === "1" ? tally[1].toLowerCase().replace(/s$/, "") : tally[1].toLowerCase()}`,
      ]),
    }),
    updatesHtml(a),
  ].join("");
  // The short version and how the piece is built stand after the opening
  // (2026-12-22), with the lines that say what the piece belongs to.
  const graphic = graphicHtml(`/articles/${a.slug}`);
  const header = [
    graphic,
    shortVersion(a, {
      // Words only where a graphic stands above it, or the piece opens on
      // its photograph; the drawn cover is for a piece with neither.
      ...(graphic || photoFor(`/articles/${a.slug}`)
        ? { alone: true }
        : {
            cover: coverFor(
              { route: `/articles/${a.slug}`, kind: "Article", title: a.title, topic: a.topic },
              `sv-${a.slug}`,
            ),
          }),
      ...(a.thesis ? { thesis: a.thesis } : {}),
    }),
    buildBlock(a),
    zoomHtml(a),
    storyLineHtml(storyOfPiece(a.slug)),
    fileLinesHtml(a.slug),
    drawn
      ? `<div class="based"><span class="based-l">Theory</span><a href="/theories/${esc(drawn.slug)}">${esc(drawn.title)}</a></div>`
      : "",
    based.length > 3
      ? `<div class="based"><span class="based-l">Based on</span><span>${COUNT_WORDS[based.length] ?? based.length} documents across the record</span></div>`
      : based.length
        ? `<div class="based"><span class="based-l">Based on</span>${based
            .map((b) => `<a href="/p/${esc(b.id)}">${esc(b.label)}</a>`)
            .join("")}</div>`
        : "",
  ].join("");
  const why = a.why
    ? `<div class="aside-box"><strong>Why I asked.</strong> ${inline(a.why)}</div>`
    : "";

  const sources = `<section class="panel cols" aria-label="Sources and citation">${
    based.length
      ? `<div><h3>Based on</h3><div class="src-list">${based
          .map(
            (b) =>
              `<a class="src-pill" href="/p/${esc(b.id)}">${esc(b.label || titleOf(b.id) || "")}</a>`,
          )
          .join("")}</div></div>`
      : ""
  }${
    extras.sources?.length
      ? `<div><h3>Sources</h3><div class="pills">${extras.sources
          .map((s) => `<span class="src-name">${sourceHtml(s)}</span>`)
          .join("")}</div></div>`
      : ""
  }${citeBlock(cite)}</section>`;

  // Read next (pages/read-next.ts): the hand-picked pieces first, where an
  // article has them, then its closest relatives and the newest piece.
  const next = readNext(`/articles/${a.slug}`, [
    ...zoomRoutes(a),
    ...(extras.readNext ?? []).map((r) => r.route),
  ]);

  const withdrawn = a.withdrawn
    ? `<div class="withdrawn"><strong>Withdrawn draft.</strong> ${esc(a.withdrawn)}</div>`
    : "";
  // A corrected, replaced or retitled piece says so at the top and points to
  // the ledger (corrections.ts); a withdrawn one already has its own line.
  const corrected = a.withdrawn
    ? ""
    : correctionsFor(`/articles/${a.slug}`)
        .map(
          (c) =>
            `<div class="corrnote"><strong>${esc(c.kind)} ${esc(longDate(c.date))}.</strong> ${esc(c.what)} <a href="/corrections" class="ulink">All corrections</a></div>`,
        )
        .join("");
  const col = `<article class="col prose">${withdrawn}${corrected}${why}${opening.html}<div class="rp-short">${header}</div>${opening.rest}${clipsBlock(`/articles/${a.slug}`)}${thread(extras.thread)}${emailPanel(topicOf(a))}${sources}</article>`;
  // The byline under the dek gives the date, length and sources; the side
  // column keeps only what the byline does not.
  const facts = `${
    extras.openProblem
      ? `<dl class="pfacts"><div><dt>Leaves open</dt><dd><a href="${esc(extras.openProblem)}">An open question</a></dd></div></dl>`
      : ""
  }<div class="pfacts-a"><a class="btn sm" href="/articles/${esc(a.slug)}.md">Markdown</a></div>`;
  const answers = sectionAnswers(a.body);
  // Facts first, then the argument, which stays on screen while the piece is
  // read (a sticky list above the facts slid over them).
  const rail = `<aside class="rail">${facts}${argToc(
    heads,
    body.heads.map((h) => answers.get(h.text)),
  )}</aside>`;

  const ld = {
    "@context": "https://schema.org",
    // A news piece is a NewsArticle (2026-12-05): its short headline, the day
    // it last changed, its picture and its section, as news readers ask.
    "@type": isNews ? "NewsArticle" : "Article",
    headline: a.headline || a.title,
    ...(a.headline ? { alternativeHeadline: a.title } : {}),
    description: a.dek,
    url,
    mainEntityOfPage: url,
    datePublished: a.date,
    dateModified: changed,
    image: `https://canopticon.com${cardPath(`/articles/${a.slug}`)}`,
    articleSection: a.topic,
    inLanguage: "en",
    author: AUTHOR,
    publisher: { "@type": "Organization", name: "Canopticon", url: "https://canopticon.com" },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: based.map((b) => `https://canopticon.com/p/${b.id}`),
    wordCount: a.words,
  };
  return shell({
    title: a.headline || a.title,
    description: a.dek,
    path: `/articles/${a.slug}`,
    // A piece on a story, News or Checked is under Stories; an essay is an
    // idea; any other brief is research.
    nav:
      storyOfPiece(a.slug) || a.news === true || a.news === "true" || a.series === "checked"
        ? "stories"
        : a.form === "Brief"
          ? "research"
          : "essays",
    progress: true,
    ogType: "article",
    mainClass: "long",
    noindex: Boolean(a.withdrawn) || opts.noindex === true,
    signedIn: opts.signedIn ?? false,
    head: `${citationMeta(a.title, a.date, url)}\n<link rel="alternate" type="text/markdown" href="/articles/${esc(a.slug)}.md" />\n${jsonLd(ld)}${datasetsLd(a).map(jsonLd).join("")}`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div>${a.withdrawn ? "" : next}</div>`,
  });
}

/** A piece's dated updates (2026-12-05), newest first, above its short
 *  version: what changed after it was published. */
export function updatesHtml(a: Pick<Article, "updates">): string {
  const ups = [...(a.updates ?? [])].sort((x, y) => y.date.localeCompare(x.date));
  if (!ups.length) return "";
  const one = (u: { date: string; text: string }) =>
    `<p><strong>Update, <time datetime="${esc(u.date)}">${esc(longDate(u.date))}</time>.</strong> ${inline(u.text)}</p>`;
  const [newest, ...earlier] = ups;
  // The newest is shown whole; earlier ones fold away (2026-12-22), so the
  // piece's own text is not pushed down a screen by its history.
  const more = earlier.length
    ? `<details class="upd-more"><summary>${earlier.length === 1 ? "1 earlier update" : `${earlier.length} earlier updates`}</summary>${earlier.map(one).join("")}</details>`
    : "";
  return `<aside class="upd" aria-label="Updates">${newest ? one(newest) : ""}${more}</aside>`;
}

/** Zoom levels (2026-12-06): the piece one level out and the pieces one
 *  level in, each a live article. */
function zoomPieces(a: Pick<Article, "zoom_in" | "zoom_out">): {
  out: Article | null;
  inner: Article[];
} {
  return {
    out: a.zoom_out ? articleBySlug(a.zoom_out) : null,
    inner: (a.zoom_in ?? []).map((s) => articleBySlug(s)).filter((x): x is Article => !!x),
  };
}

export function zoomRoutes(a: Pick<Article, "zoom_in" | "zoom_out">): string[] {
  const { out, inner } = zoomPieces(a);
  return [...(out ? [out] : []), ...inner].map((p) => `/articles/${p.slug}`);
}

/** The two lines above the text: "Zoom out" to the wider piece, "Zoom in" to
 *  the narrower ones. */
/** A piece in a story file (2026-12-09) says so, above the text. */
export function fileLinesHtml(slug: string): string {
  const files = filesOfPiece(slug);
  return files.length
    ? `<div class="based zoom"><span class="based-l">In the file</span>${files
        .map((f) => `<a href="/files/${esc(f.slug)}">${esc(f.title)}</a>`)
        .join("")}</div>`
    : "";
}

export function zoomHtml(a: Pick<Article, "zoom_in" | "zoom_out">): string {
  const { out, inner } = zoomPieces(a);
  const link = (p: Article) =>
    `<a href="/articles/${esc(p.slug)}">${esc(p.headline ?? p.title)}</a>`;
  return [
    out ? `<div class="based zoom"><span class="based-l">Zoom out</span>${link(out)}</div>` : "",
    inner.length
      ? `<div class="based zoom"><span class="based-l">Zoom in</span>${inner.map(link).join("")}</div>`
      : "",
  ].join("");
}

/** The same, for the Markdown twin. */
export function zoomMarkdown(a: Pick<Article, "zoom_in" | "zoom_out">): string[] {
  const { out, inner } = zoomPieces(a);
  const line = (p: Article) =>
    `[${p.headline ?? p.title}](https://canopticon.com/articles/${p.slug})`;
  const rows = [
    ...(out ? [`- Zoom out: ${line(out)}`] : []),
    ...inner.map((p) => `- Zoom in: ${line(p)}`),
  ];
  return rows.length ? [...rows, ""] : [];
}

/** The same, for the Markdown twin. */
export function updatesMarkdown(a: Pick<Article, "updates">): string[] {
  const ups = [...(a.updates ?? [])].sort((x, y) => y.date.localeCompare(x.date));
  if (!ups.length) return [];
  return ["## Updates", "", ...ups.map((u) => `- **${u.date}.** ${u.text}`), ""];
}

// ---- papers -----------------------------------------------------------------

/** A paper's own opening: "# Title", an italic subtitle, a dateline. The
 *  subtitle is the dek; the rest is shown by the page's own header. */
function paperParts(p: Paper): { subtitle: string; abstract: string; rest: string } {
  let src = p.body.trimStart().replace(/^#\s+.*\n+/, "");
  let subtitle = "";
  const sub = /^\*([^*\n]+)\*\s*\n+/.exec(src);
  if (sub) {
    subtitle = sub[1] ?? "";
    src = src.slice(sub[0].length);
  }
  src = src.replace(/^[A-Z][a-z]{2} \d{1,2}, \d{4} ·[^\n]*\n+/, "");
  let abstract = "";
  const ab = /^##\s+(Abstract|Summary)\s*\n([\s\S]*?)(?=\n##\s)/m.exec(src);
  if (ab) {
    abstract = (ab[2] ?? "").trim();
    src = src.replace(ab[0], "");
  }
  return { subtitle, abstract, rest: src };
}

/** Items in an article's own numbered "## Sources" list. */
export function sourcesCount(body: string): number {
  const i = body.search(/^##\s+Sources\s*$/m);
  if (i < 0) return 0;
  const rest = body.slice(i).split("\n").slice(1);
  let n = 0;
  for (const l of rest) {
    if (/^##\s/.test(l)) break;
    if (/^\d+\.\s/.test(l)) n++;
  }
  return n;
}

function referenceCount(p: Paper): number {
  const i = p.body.search(/^##\s+References/m);
  if (i < 0) return 0;
  // Data rows of every table under the References heading: a table's first
  // row is its header and its second the --- separator.
  let n = 0;
  let inTable = false;
  for (const l of p.body.slice(i).split("\n")) {
    if (!/^\s*\|/.test(l)) {
      inTable = false;
      continue;
    }
    if (!inTable) {
      inTable = true;
      continue;
    }
    if (!/^\s*\|?\s*:?-{2,}/.test(l)) n++;
  }
  return n;
}

/** A hand-built paper page opened the way every piece is (2026-12-24): its
 *  two pills and its title are lifted out of the hand-built column and set
 *  over the paper's photograph, across the page's width. The dek, the byline
 *  and everything after stay where they were built. Null when the paper has
 *  no photograph or the page does not open the way the seven built ones do;
 *  the caller then shows the photograph as a figure. */
export function paperTop(html: string, p: Paper): string | null {
  const route = `/papers/${p.slug}`;
  if (!photoFor(route)) return null;
  const head =
    /<div style="[^"]*"><span style="[^"]*">Paper<\/span><span style="[^"]*">[^<]*<\/span><\/div>\s*<h1[^>]*>[\s\S]*?<\/h1>/;
  if (!head.test(html)) return null;
  const topic = topicOf(p);
  const hero = pieceHead(route, {
    kline: kindLine("Essay", { href: `/topics/${topicSlug(topic)}`, name: topic }, "", tagsOf(p)),
    title: p.title,
    byline: "",
  });
  return `<div class="rp-paper">${hero}</div>${html.replace(head, "")}`;
}

export function renderPaper(p: Paper, opts: { signedIn?: boolean } = {}): string {
  const { subtitle, abstract, rest } = paperParts(p);
  const parts = documentHtml(rest);
  const body = { ...parts, html: withGlossary(withFigures(parts.html, p)) };
  const topic = topicOf(p);
  const minutes = paperMinutes(p);
  const refs = Math.max(0, referenceCount(p));
  const url = `https://canopticon.com/papers/${p.slug}`;
  const cite = `Telford, C. (${p.date.slice(0, 4)}). ${p.title}${subtitle ? `: ${subtitle}` : ""}. Canopticon. canopticon.com/papers/${p.slug}`;
  const dek = subtitle || p.dek || "";
  // A paper outside the series builds on it rather than belonging to it.
  const inSeries = SERIES.some((s) => s.slug === p.slug);
  const drawn = p.theory ? theoryBySlug(p.theory) : null;
  // A paper that joins theories stands on them, not on the series.
  const joined = joinedTheories(p);
  const based = joined.length
    ? `<div class="based"><span class="based-l">Joins</span>${joined.map((t) => `<a href="/theories/${esc(t.slug)}">${esc(t.title)}</a>`).join("")}</div>`
    : `<div class="based"><span class="based-l">${inSeries ? "Part of" : "Builds on"}</span><a href="/papers/krasis">${esc(SERIES_NAME)}</a>${
        drawn
          ? `<span class="based-l">Theory</span><a href="/theories/${esc(drawn.slug)}">${esc(drawn.title)}</a>`
          : ""
      }</div>`;

  const route = `/papers/${p.slug}`;
  const top = [
    pieceHead(route, {
      kline: kindLine("Essay", { href: `/topics/${topicSlug(topic)}`, name: topic }, "", tagsOf(p)),
      title: p.title,
      ...(dek ? { dek: `<p class="dek">${esc(dek)}</p>` } : {}),
      byline: byline([
        `<time datetime="${esc(p.date)}">${esc(longDate(p.date))}</time>`,
        `${minutes} min read`,
        refs ? `${refs} ${refs === 1 ? "reference" : "references"}` : "",
      ]),
    }),
    shortVersion(
      p,
      photoFor(route)
        ? { alone: true }
        : {
            cover: coverFor(
              { route, kind: "Paper", title: p.title, topic: p.topic },
              `sv-${p.slug}`,
            ),
          },
    ),
    buildBlock(p),
  ].join("");
  const header = [
    based,
    p.doi ? `<div class="based">${doiChip(p.doi)}</div>` : "",
    abstract
      ? `<section class="inshort" id="s-0"><div class="inshort-h">In short</div>${documentHtml(abstract).html}</section>`
      : "",
  ].join("");

  const series = seriesPapers();
  const seriesRail = joined.length
    ? `<div class="series"><div class="series-h"><span>The theories it joins</span><span class="series-n">${joined.length} theories</span></div><ol>${joined
        .map(
          (t) =>
            `<li><a href="/theories/${esc(t.slug)}"><span class="t">${esc(t.title)}</span><span class="s">${t.propositions?.length ?? 0} propositions</span></a></li>`,
        )
        .join("")}</ol></div>`
    : `<div class="series"><div class="series-h"><span>${inSeries ? "In this series" : "The series it builds on"}</span><span class="series-n">${series.length} essays</span></div><ol>${series
        .map(({ item, paper }) =>
          paper.slug === p.slug
            ? `<li class="on" aria-current="page"><span class="t">${esc(paper.title)}</span><span class="s">${esc(item.short)}</span></li>`
            : `<li><a href="/papers/${esc(paper.slug)}"><span class="t">${esc(paper.title)}</span><span class="s">${esc(item.short)}</span></a></li>`,
        )
        .join("")}</ol></div>`;

  const others = series.filter((s) => s.paper.slug !== p.slug);
  const idx = SERIES.findIndex((s) => s.slug === p.slug);
  const next = joined.length
    ? []
    : [...others.slice(Math.max(0, idx)), ...others.slice(0, Math.max(0, idx))]
        .slice(0, 2)
        .map((s) => `/papers/${s.paper.slug}`);

  const sources = `<section class="panel cols" aria-label="Sources and citation">${citeBlock(cite)}</section>`;
  // Every version is kept whole; the newest says why it changed.
  const earlier = paperVersions(p.slug);
  const versions = earlier.length
    ? `<section class="panel versions" id="versions" aria-labelledby="versions-h"><h2 id="versions-h">Versions</h2><ul><li><strong>Version ${p.version ?? earlier.length + 1}</strong>, ${esc(longDate(p.revised ?? p.date))}${p.revision ? `: ${inline(p.revision)}` : ""} · <a class="ulink" href="/papers/${esc(p.slug)}/changes">What changed</a></li>${[
        ...earlier,
      ]
        .reverse()
        .map(
          (v) =>
            `<li>Version ${v.n}, ${esc(longDate(v.date))} · <a class="ulink" href="/papers/${esc(p.slug)}/v${v.n}">Read it</a></li>`,
        )
        .join("")}</ul></section>`
    : "";
  const col = `<article class="col prose paper">${header}<div class="pbody">${body.html}</div>${versions}${emailPanel(topicOf(p))}${sources}</article>`;
  const answers = sectionAnswers(rest);
  const pfacts = `<div class="pfacts-a"><a class="btn sm" href="/papers/${esc(p.slug)}.md">Markdown</a></div>`;
  const rail = `<aside class="rail">${pfacts}${seriesRail}${argToc(
    abstract ? [{ n: "", text: "In short", href: "#s-0" }, ...body.heads] : body.heads,
    [...(abstract ? [undefined] : []), ...body.heads.map((h) => answers.get(h.text))],
  )}</aside>`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: p.title,
    alternativeHeadline: subtitle || undefined,
    description: plain(abstract).slice(0, 300) || dek,
    url,
    datePublished: p.date,
    author: AUTHOR,
    publisher: { "@type": "Organization", name: "Canopticon", url: "https://canopticon.com" },
    ...(inSeries
      ? { isPartOf: { "@type": "CreativeWorkSeries", name: SERIES_NAME } }
      : joined.length
        ? { isBasedOn: joined.map((t) => `https://canopticon.com/theories/${t.slug}`) }
        : { isBasedOn: "https://canopticon.com/papers/krasis" }),
    ...(p.doi
      ? {
          identifier: { "@type": "PropertyValue", propertyID: "DOI", value: p.doi },
          sameAs: `https://doi.org/${p.doi}`,
        }
      : {}),
    license: "https://creativecommons.org/licenses/by/4.0/",
  };
  return shell({
    title: p.title,
    description: dek || plain(abstract).slice(0, 200),
    path: `/papers/${p.slug}`,
    nav: "essays",
    progress: true,
    ogType: "article",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `${citationMeta(p.title, p.date, url, p.doi)}\n<link rel="alternate" type="text/markdown" href="/papers/${esc(p.slug)}.md" />\n${jsonLd(ld)}`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div>${readNext(`/papers/${p.slug}`, next)}</div>`,
  });
}
