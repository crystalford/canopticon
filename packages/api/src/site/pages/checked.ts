// /checked (2026-12-01): the Checked series. Each piece goes back to a list,
// a promise, a forecast or a set of figures and sets it against what has
// happened since. Pieces keep their own addresses; front matter
// `series: "checked"` puts them here.

import { checkedArticles } from "../content/store";
import { libraryRowForRoute } from "../data";
import { followLinks, trailTo } from "../types";
import { type Entry, entryOfItem } from "./entry";
import { type ListQuery, renderListing } from "./listing";

const DESCRIPTION =
  "Checked, a series by Chris Telford: lists, promises, forecasts and published figures, gone back to and set against what has happened since.";

export function checkedEntries(): Entry[] {
  return checkedArticles().flatMap((a) => {
    const row = libraryRowForRoute(`/articles/${a.slug}`);
    return row ? [entryOfItem(row)] : [];
  });
}

export function renderChecked(query: ListQuery = {}, opts: { signedIn?: boolean } = {}): string {
  const list = checkedEntries();
  return renderListing(
    {
      base: "/checked",
      title: "Checked",
      dek: "Lists of open questions, temporary measures, forecasts and budget figures, each gone back to and set against what has happened since. Most were never followed up by the people who published them.",
      trail: trailTo({ collection: "checked" }),
      follow: followLinks(undefined),
      fixed: { collection: "checked" },
      facets: ["type", "field", "tag"],
      layout: "bar",
      view: "cards",
      one: "piece",
      many: "pieces",
      shell: {
        title: "Checked",
        description: DESCRIPTION,
        path: "/checked",
        nav: "checked",
        head: `<script type="application/ld+json">${JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "@id": "https://canopticon.com/checked",
          url: "https://canopticon.com/checked",
          name: "Checked",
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
