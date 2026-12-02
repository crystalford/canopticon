// Embeds (2026-12-02): every table and chart in an essay or brief can be put
// on another site. The author asked what earns links; a chart or table that
// someone writing on the same subject can drop into their page is the plain
// way a research site earns them. Two parts:
//   - the snippet a reader copies: an iframe of the figure, then a credit
//     line in the host page's own HTML with a real link to the piece (the
//     work is CC BY 4.0, which asks for that credit anyway);
//   - the page the iframe shows, at /embed/articles/<slug>/table-<n> or
//     /chart: the figure alone on the site's stylesheet, light, with a line
//     saying where it is from. It is noindex and names the piece as its
//     canonical address, so it never competes with the piece.
// Nothing is written twice: the embed page cuts the figure out of the same
// HTML the article page renders.

import type { Article } from "./content/store";
import { esc } from "./layout";
import { siteStylesHash } from "./styles";

const SITE = "https://canopticon.com";

export type EmbedWhat = `table-${number}` | "chart";

export const embedPath = (slug: string, what: EmbedWhat): string =>
  `/embed/articles/${slug}/${what}`;

/** A height that shows the figure without a scrollbar on most pages: rows
 *  times a line, with room for the heading and the credit. */
export function embedHeight(what: EmbedWhat, rows: number): number {
  const per = what === "chart" ? 46 : 68;
  return Math.min(900, Math.max(260, 170 + rows * per));
}

/** What a reader pastes into their own page. */
export function embedSnippet(a: Article, what: EmbedWhat, label: string, rows: number): string {
  const page = `${SITE}/articles/${a.slug}`;
  const title = `${label}, from ${a.title}`;
  return [
    `<iframe src="${SITE}${embedPath(a.slug, what)}" title="${esc(title)}" width="100%" height="${embedHeight(what, rows)}" style="border:0" loading="lazy"></iframe>`,
    `<p>Source: <a href="${page}">${esc(a.title)}</a>, Canopticon (CC BY 4.0)</p>`,
  ].join("\n");
}

/** The control under a figure: folded, the snippet in a box, a Copy button
 *  for readers with the script. */
export function embedControl(a: Article, what: EmbedWhat, noun: string, rows: number): string {
  const id = `emb-${what}`;
  const label = noun === "chart" ? (a.chart_title ?? "Chart") : `Table ${what.slice(6)}`;
  return `<details class="emb"><summary>Embed this ${noun}</summary><div class="emb-in"><p class="emb-n">Paste this into your page. It shows the ${noun} and credits the piece.</p><textarea class="emb-code" id="${id}" readonly rows="4" aria-label="Embed code for this ${noun}">${esc(embedSnippet(a, what, label, rows))}</textarea><button type="button" class="btn sm" data-copy-target="${id}">Copy</button></div></details>`;
}

/** The figure cut from an article's rendered body: its nth table, or its
 *  chart. null when the piece has no such figure. */
export function embedFigure(html: string, what: EmbedWhat): string | null {
  if (what === "chart") return /<figure class="chart"[\s\S]*?<\/figure>/.exec(html)?.[0] ?? null;
  const n = Number(what.slice(6));
  const m = new RegExp(`<figure class="tbl(?: wide)?" id="table-${n}">[\\s\\S]*?<\\/figure>`).exec(
    html,
  );
  return m?.[0] ?? null;
}

/** The page an embed's iframe shows. */
export function renderEmbed(a: Article, what: EmbedWhat, figure: string): string {
  const page = `${SITE}/articles/${a.slug}`;
  const anchor = what === "chart" ? page : `${page}#${what}`;
  const title = `${what === "chart" ? (a.chart_title ?? "Chart") : `Table ${what.slice(6)}`}, from ${a.title}`;
  return `<!doctype html>
<html lang="en" data-theme="light" class="embed">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)} · Canopticon</title>
<meta name="robots" content="noindex" />
<link rel="canonical" href="${esc(anchor)}" />
<base target="_blank" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300..900&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;display=swap" />
<link rel="stylesheet" href="/site.css?v=${siteStylesHash()}" />
</head>
<body class="embed">
<main class="emb-page prose">${figure
    .replace(/ class="tbl wide"/, ' class="tbl"')
    // A citation or note in the figure points into the piece.
    .replace(/href="#/g, `href="${page}#`)}
<p class="emb-credit">From <a href="${esc(anchor)}">${esc(a.title)}</a>, by Chris Telford. <a href="${SITE}/">Canopticon</a>, CC BY 4.0.</p>
</main>
</body>
</html>`;
}
