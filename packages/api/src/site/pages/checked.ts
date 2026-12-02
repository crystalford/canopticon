// /checked (2026-12-01): the Checked series. Each piece goes back to a list,
// a promise, a forecast or a set of figures and sets it against what has
// happened since. Pieces keep their own addresses; front matter
// `series: "checked"` puts them here.

import { checkedArticles } from "../content/store";
import { libraryRowForRoute } from "../data";
import { countLine, pageHead, shell } from "../layout";
import { followLinks, trailTo } from "../types";
import { type Entry, entryGrid, entryOfItem } from "./entry";

const DESCRIPTION =
  "Checked, a series by Chris Telford: lists, promises, forecasts and published figures, gone back to and set against what has happened since.";

export function checkedEntries(): Entry[] {
  return checkedArticles().flatMap((a) => {
    const row = libraryRowForRoute(`/articles/${a.slug}`);
    return row ? [entryOfItem(row)] : [];
  });
}

export function renderChecked(opts: { signedIn?: boolean } = {}): string {
  const list = checkedEntries();
  const body = `${pageHead({
    title: "Checked",
    trail: trailTo({ collection: "checked" }),
    facts: countLine(
      list.length,
      "piece",
      "pieces",
      [...list]
        .map((x) => x.date)
        .sort()
        .pop(),
    ),
    dek: "Lists of open questions, temporary measures, forecasts and budget figures, each gone back to and set against what has happened since. Most were never followed up by the people who published them.",
    follow: followLinks(undefined),
  })}
${list.length ? entryGrid(list) : '<p class="muted">Nothing here yet.</p>'}`;
  return shell({
    title: "Checked",
    description: DESCRIPTION,
    path: "/checked",
    signedIn: opts.signedIn ?? false,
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
    body,
  });
}
