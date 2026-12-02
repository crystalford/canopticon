// /library — everything on the site in one list, with every filter down the
// side (2026-12-01, pages/listing.ts). Essays, Research and Open questions
// are the same list with their types chosen and a bar of filters instead
// ("shelves"); the other section pages, collections, fields and tags build
// their presets beside their own renderers.

import { AUTHOR } from "../author";
import { followLinks, trailTo } from "../types";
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
  "Everything on the site: the theories, the essays that argue them, the research they stand on, the methods built from them, the proposals and probes, and the words and questions the work turned up.";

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
  searchLabel: "Filter the research by title, summary or tag",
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

export function renderLibrary(
  query: LibraryQuery,
  opts: { signedIn?: boolean; shelf?: Shelf } = {},
): string {
  return renderListing(opts.shelf ?? LIBRARY, query, { signedIn: opts.signedIn ?? false });
}
