// /news (2026-11-30): the author's pieces on current stories — briefs that
// check the figures in the coverage and essays that argue from them — newest
// first. Each piece is still an essay or a brief and keeps its own address;
// this page gathers the ones whose front matter says `news: true`.

import { newsClips } from "../../clips/shelf";
import { newsArticles } from "../content/store";
import { libraryRowForRoute } from "../data";
import { followLinks, trailTo } from "../types";
import { type Entry, entryOfItem } from "./entry";
import { type ListQuery, renderListing } from "./listing";

const DESCRIPTION =
  "News by Chris Telford: current stories in Canadian politics and the economy, with the figures in the coverage set side by side and checked against the documents behind them.";

/** A news piece as an entry: its Library row. */
export function newsEntries(): Entry[] {
  return newsArticles().flatMap((a) => {
    const row = libraryRowForRoute(`/articles/${a.slug}`);
    return row ? [entryOfItem(row)] : [];
  });
}

export function renderNews(query: ListQuery = {}, opts: { signedIn?: boolean } = {}): string {
  const list = newsEntries();
  return renderListing(
    {
      base: "/news",
      title: "News",
      dek: "Current stories in Canadian politics and the economy. Each piece sets the figures in the coverage side by side, reads the documents behind them, and gives each side's case in its own words.",
      trail: trailTo({ collection: "news" }),
      follow: followLinks("news"),
      fixed: { collection: "news" },
      headAfter: newsClips(),
      facets: ["type", "field", "tag"],
      layout: "bar",
      view: "cards",
      one: "piece",
      many: "pieces",
      shell: {
        title: "News",
        description: DESCRIPTION,
        path: "/news",
        nav: "news",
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
      },
    },
    query,
    opts,
  );
}
