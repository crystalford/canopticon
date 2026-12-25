// /library — everything on the site in one list, with every filter down the
// side (2026-12-01, pages/listing.ts). Essays, Research and Open questions
// are the same list with their types chosen and a bar of filters instead
// ("shelves"); the other section pages, collections, fields and tags build
// their presets beside their own renderers.

import { AUTHOR } from "../author";
import { catalog } from "../catalog";
import { fields } from "../content/store";
import { esc } from "../layout";
import { topicSlug } from "../theme";
import { followLinks, trailTo, typeDef } from "../types";
import { type ListQuery, type Preset, renderListing } from "./listing";

export type LibraryQuery = ListQuery;
export type Shelf = Preset;

export const collectionLd = (name: string, description: string): string =>
  `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    author: AUTHOR,
  }).replace(/</g, "\\u003c")}</script>`;

const LIBRARY_DEK =
  "Everything on the site: the stories, the theories and essays, the research they stand on, and the words and questions the work turned up.";

export const LIBRARY: Preset = {
  base: "/library",
  title: "Library",
  dek: LIBRARY_DEK,
  trail: trailTo({ library: true }),
  follow: followLinks(undefined),
  facets: ["type", "field", "collection", "form", "stage", "tag", "len"],
  layout: "rail",
  view: "rows",
  one: "piece",
  many: "pieces",
  searchLabel: "Filter the Library by title, summary or tag",
  shell: {
    title: "Library",
    description:
      "Everything Chris Telford has published on Canopticon, with filters by type, field, tag and collection.",
    path: "/library",
    nav: "library",
    head: collectionLd("Canopticon library", LIBRARY_DEK),
  },
};

export const ESSAYS: Preset = {
  base: "/essays",
  title: "Essays",
  dek: 'The author\u2019s own arguments, short and long. Some take a few minutes to read; the longer ones work an idea through the published research with numbered references. Seven of them are <a href="/papers" class="ulink">a series on McLuhan and the senses</a>.',
  trail: trailTo({ section: "essays" }),
  follow: followLinks("essay"),
  types: ["essay"],
  facets: ["field", "collection", "tag", "len"],
  layout: "bar",
  view: "rows",
  one: "essay",
  many: "essays",
  shell: {
    title: "Essays",
    description:
      "Essays by Chris Telford: his own arguments, short and long, on health, the economy, media and how people learn, each worked through the published research.",
    path: "/essays",
    nav: "essays",
    head: collectionLd("Canopticon essays", "The author\u2019s own arguments, short and long."),
  },
};

export const RESEARCH: Preset = {
  base: "/research",
  title: "Research",
  dek: "The evidence. <strong>Reports</strong> are the research documents, each kept whole and published as it was written. <strong>Briefs</strong> are short answers to one question, written from those reports. <strong>Investigations</strong> are working files: sourced, but open lines of inquiry rather than conclusions.",
  trail: trailTo({ section: "research" }),
  follow: followLinks("research"),
  types: ["brief", "report", "investigation"],
  facets: ["type", "field", "collection", "form", "tag", "len"],
  layout: "bar",
  view: "rows",
  one: "piece",
  many: "pieces",
  searchLabel: "Filter the research",
  shell: {
    title: "Research",
    description: "The evidence: research reports kept whole, and the briefs written from them.",
    path: "/research",
    nav: "research",
    head: collectionLd(
      "Canopticon research",
      "Research reports kept whole, and the briefs written from them.",
    ),
  },
};

export const OPEN: Preset = {
  base: "/questions",
  title: "Open questions",
  dek: "Questions the research raised and could not settle, each with what is known, what is missing and where it came from. <strong>Asked by the research</strong> lists the questions the research documents set out to answer, each linking to the passage that answers it.",
  trail: trailTo({ section: "lexicon", sub: "Open questions" }),
  types: ["question", "asked"],
  defaultType: "question",
  facets: ["type", "field"],
  layout: "bar",
  view: "rows",
  one: "question",
  many: "questions",
  searchLabel: "Filter open questions by title or field",
  shell: {
    title: "Open questions",
    description: "Questions the research raised and could not settle.",
    path: "/questions",
    nav: "open",
    head: collectionLd(
      "Canopticon open questions",
      "Questions the research raised and could not settle.",
    ),
  },
};

/** One search over everything, then the subjects and the kinds, each with how
 *  many it holds (2026-12-24, the mock the author approved). */
function libraryWays(): string {
  const items = catalog().filter((i) => typeDef(i.type).inAll);
  const row = (href: string, name: string, n: number) =>
    `<a href="${esc(href)}">${esc(name)}<span>${n}</span></a>`;
  const subjects = fields()
    .map((f) => [f.name, items.filter((i) => i.field === f.name).length] as const)
    // Lab notes, research for his own products, go last.
    .sort((a, b) => Number(a[0] === "Lab notes") - Number(b[0] === "Lab notes") || b[1] - a[1])
    .map(([name, n]) => row(`/topics/${topicSlug(name)}`, name, n))
    .join("");
  const kinds = (
    [
      ["report", "/research?type=report", "Research reports"],
      ["probe", "/probes", "Probes"],
      ["brief", "/research?type=brief", "Briefs"],
      ["essay", "/essays", "Essays"],
      ["question", "/questions", "Open questions"],
      ["theory", "/theories", "Theories"],
      ["term", "/lexicon", "Words coined here"],
      ["method", "/methods", "Methods"],
      ["proposal", "/proposals", "Proposals"],
    ] as const
  )
    .map(([type, href, name]) => row(href, name, items.filter((i) => i.type === type).length))
    .join("");
  return `<form class="lw-s" role="search" method="get" action="/search"><label for="lw-q" class="vh">Search the Library</label><input id="lw-q" type="search" name="q" placeholder="Search pieces and reports" /><button type="submit" class="btn primary">Search</button></form><p class="lw-n">To search the words spoken in the videos and in the House of Commons, use <a href="/said" class="ulink">Search what was said</a>.</p><div class="lw"><section aria-labelledby="lw-1"><h2 id="lw-1">By subject</h2>${subjects}</section><section aria-labelledby="lw-2"><h2 id="lw-2">By kind</h2>${kinds}</section></div><h2 class="lw-h">Everything, newest first</h2>`;
}

export function renderLibrary(
  query: LibraryQuery,
  opts: { signedIn?: boolean; shelf?: Shelf } = {},
): string {
  const preset = opts.shelf ?? LIBRARY;
  // The Library as a reader first meets it: the search and the ways in, then
  // the list. Once anything is chosen, the list alone.
  const first = preset === LIBRARY && !Object.values(query).some(Boolean);
  return renderListing(first ? { ...LIBRARY, headAfter: libraryWays() } : preset, query, {
    signedIn: opts.signedIn ?? false,
  });
}
