// /news (2026-11-30): the author's pieces on current stories — briefs that
// check the figures in the coverage and essays that argue from them — newest
// first. Each piece is still an essay or a brief and keeps its own address;
// this page gathers the ones whose front matter says `news: true`.

import { newsArticles } from "../content/store";
import { libraryRowForRoute } from "../data";
import { countLine, pageHead, shell } from "../layout";
import { followLinks, trailTo } from "../types";
import { type Entry, entryGrid, entryOfItem } from "./entry";

const DESCRIPTION =
  "News by Chris Telford: current stories in Canadian politics and the economy, with the figures in the coverage set side by side and checked against the documents behind them.";

/** A news piece as an entry: its Library row. */
export function newsEntries(): Entry[] {
  return newsArticles().flatMap((a) => {
    const row = libraryRowForRoute(`/articles/${a.slug}`);
    return row ? [entryOfItem(row)] : [];
  });
}

export function renderNews(opts: { signedIn?: boolean } = {}): string {
  const list = newsEntries();
  const body = `${pageHead({
    title: "News",
    trail: trailTo({ collection: "news" }),
    facts: countLine(
      list.length,
      "piece",
      "pieces",
      [...list]
        .map((x) => x.date)
        .sort()
        .pop(),
    ),
    dek: "Current stories in Canadian politics and the economy. Each piece sets the figures in the coverage side by side, reads the documents behind them, and gives each side's case in its own words.",
    follow: followLinks("news"),
  })}
${list.length ? entryGrid(list) : '<p class="muted">Nothing here yet.</p>'}`;
  return shell({
    title: "News",
    description: DESCRIPTION,
    path: "/news",
    nav: "news",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": "https://canopticon.com/news",
      url: "https://canopticon.com/news",
      name: "News",
      description: DESCRIPTION,
      hasPart: list.map((e) => ({
        "@type": "Article",
        name: e.title,
        url: `https://canopticon.com${e.route}`,
      })),
    }).replace(/</g, "\\u003c")}</script>`,
    body,
  });
}
