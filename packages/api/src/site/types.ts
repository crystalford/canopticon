// The type table (2026-12-01): every kind of piece on the site, the section
// it belongs to, and the collections that gather pieces across types. The
// nav, every list page's header, the Library's filters, the footer, the
// sitemap, llms.txt and Follow read this, so a new kind is one row here and
// a page for it. A piece has one type (which decides its address and its
// card), one field, any number of tags, and may sit in any collections.
//
// This file imports nothing from layout.ts (layout imports it).

export type SectionId =
  | "theories"
  | "essays"
  | "research"
  | "lexicon"
  | "methods"
  | "proposals"
  | "probes";

export type TypeId =
  | "theory"
  | "essay"
  | "brief"
  | "report"
  | "investigation"
  | "term"
  | "standard"
  | "question"
  | "method"
  | "proposal"
  | "probe"
  | "figure"
  | "asked";

export type CollectionId = "news" | "checked" | "mcluhan";

export interface SectionDef {
  id: SectionId;
  name: string;
  path: string;
  /** What the section is for, in a few words: the start of its description. */
  job: string;
  /** Its box on Follow (digest.ts FOLLOW_KINDS) and its feed, where it has one. */
  follow?: string;
}

export interface TypeDef {
  id: TypeId;
  one: string;
  many: string;
  section: SectionId;
  /** Counted in the Library's All. Investigations are working files, and
   *  figures and questions-asked live inside their documents. */
  inAll: boolean;
}

export interface CollectionDef {
  id: CollectionId;
  name: string;
  path: string;
  job: string;
  follow?: string;
}

/** In the order the site lists them everywhere. */
export const SECTION_LIST: readonly SectionDef[] = [
  { id: "theories", name: "Theories", path: "/theories", job: "The ideas", follow: "theory" },
  { id: "essays", name: "Essays", path: "/essays", job: "The arguments", follow: "essay" },
  { id: "research", name: "Research", path: "/research", job: "The evidence", follow: "research" },
  { id: "lexicon", name: "Lexicon", path: "/lexicon", job: "The words" },
  { id: "methods", name: "Methods", path: "/methods", job: "The tools", follow: "method" },
  {
    id: "proposals",
    name: "Proposals",
    path: "/proposals",
    job: "Ideas argued",
    follow: "proposal",
  },
  { id: "probes", name: "Probes", path: "/probes", job: "Ideas in progress" },
];

export const TYPE_LIST: readonly TypeDef[] = [
  { id: "theory", one: "Theory", many: "Theories", section: "theories", inAll: true },
  { id: "essay", one: "Essay", many: "Essays", section: "essays", inAll: true },
  { id: "brief", one: "Brief", many: "Briefs", section: "research", inAll: true },
  { id: "report", one: "Report", many: "Reports", section: "research", inAll: true },
  {
    id: "investigation",
    one: "Investigation",
    many: "Investigations",
    section: "research",
    inAll: false,
  },
  { id: "term", one: "Term", many: "Coined terms", section: "lexicon", inAll: true },
  { id: "standard", one: "Term used", many: "Terms used", section: "lexicon", inAll: true },
  { id: "question", one: "Open question", many: "Open questions", section: "lexicon", inAll: true },
  { id: "method", one: "Method", many: "Methods", section: "methods", inAll: true },
  { id: "proposal", one: "Proposal", many: "Proposals", section: "proposals", inAll: true },
  { id: "probe", one: "Probe", many: "Probes", section: "probes", inAll: true },
  { id: "figure", one: "Key figure", many: "Key figures", section: "research", inAll: false },
  {
    id: "asked",
    one: "Question asked",
    many: "Asked by the research",
    section: "lexicon",
    inAll: false,
  },
];

export const COLLECTION_LIST: readonly CollectionDef[] = [
  {
    id: "news",
    name: "News",
    path: "/news",
    job: "Current stories, worked through to what the figures show",
    follow: "news",
  },
  {
    id: "checked",
    name: "Checked",
    path: "/checked",
    job: "Lists, forecasts and promises gone back to and set against what happened",
  },
  {
    id: "mcluhan",
    name: "The McLuhan series",
    path: "/papers",
    job: "Seven long essays on McLuhan and the senses",
    follow: "essay",
  },
];

export const sectionDef = (id: SectionId): SectionDef =>
  SECTION_LIST.find((s) => s.id === id) as SectionDef;
export const typeDef = (id: TypeId): TypeDef => TYPE_LIST.find((t) => t.id === id) as TypeDef;
export const collectionDef = (id: CollectionId): CollectionDef =>
  COLLECTION_LIST.find((c) => c.id === id) as CollectionDef;
export const typesOf = (s: SectionId): TypeDef[] => TYPE_LIST.filter((t) => t.section === s);

/** One step of a page's path: its words, and where it links (none for the
 *  page itself or a step with no page of its own). */
export type Crumb = readonly [string, string?];

/** The four places of the top bar (2026-12-24, the author: the navigation
 *  "was kind of the old structure"). The menu had sorted pages by what type
 *  of document they are; a place holds what a reader came for, and the older
 *  list pages are its tabs, at the addresses they always had. */
export type PlaceId = "stories" | "ideas" | "videos" | "library";
export interface PlaceDef {
  id: PlaceId;
  name: string;
  path: string;
  tabs: ReadonlyArray<readonly [string, string]>;
}
export const PLACE_LIST: readonly PlaceDef[] = [
  {
    id: "stories",
    name: "Stories",
    path: "/stories",
    tabs: [
      ["All stories", "/stories"],
      ["News", "/news"],
      ["Checked", "/checked"],
    ],
  },
  {
    id: "ideas",
    name: "Ideas",
    path: "/ideas",
    tabs: [
      ["All ideas", "/ideas"],
      ["Theories", "/theories"],
      ["Essays", "/essays"],
      ["Methods", "/methods"],
      ["Proposals", "/proposals"],
      ["Probes", "/probes"],
      ["Lexicon", "/lexicon"],
    ],
  },
  {
    id: "videos",
    name: "Videos",
    path: "/videos",
    tabs: [
      ["Clips", "/videos"],
      ["By subject", "/videos/on"],
      ["Search what was said", "/said"],
    ],
  },
  {
    id: "library",
    name: "Library",
    path: "/library",
    tabs: [
      ["Everything", "/library"],
      ["Research", "/research"],
      ["Projects", "/projects"],
      ["Federal payments", "/paid"],
      ["Open questions", "/questions"],
      ["Tags", "/tags"],
    ],
  },
];

/** The place a section, a collection or an older nav id belongs to. */
const IN_PLACE: Record<string, PlaceId> = {
  stories: "stories",
  news: "stories",
  checked: "stories",
  ideas: "ideas",
  theories: "ideas",
  essays: "ideas",
  papers: "ideas",
  mcluhan: "ideas",
  methods: "ideas",
  proposals: "ideas",
  probes: "ideas",
  lexicon: "ideas",
  videos: "videos",
  library: "library",
  research: "library",
  projects: "library",
  open: "library",
};
export const placeOf = (id: string | undefined): PlaceDef | undefined =>
  PLACE_LIST.find((p) => p.id === (id ? IN_PLACE[id] : undefined));

/** The pages of a place as a row of tabs, the one at `path` lit. A path that
 *  is no tab (a field, a tag's own page) has none. */
export function placeTabs(path: string): string {
  const place = PLACE_LIST.find((p) => p.tabs.some(([, href]) => href === path));
  if (!place) return "";
  return `<nav class="ptabs" aria-label="${place.name}">${place.tabs
    .map(
      ([name, href]) =>
        `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${name}</a>`,
    )
    .join("")}</nav>`;
}

const LIB: Crumb = ["Library", "/library"];
const crumbOf = (id: string): Crumb => {
  const p = placeOf(id) as PlaceDef;
  return [p.name, p.path];
};

/** Where a list page sits, as the path its header shows. */
export function trailTo(
  at:
    | { section: SectionId; sub?: string }
    | { collection: CollectionId }
    | { field: string }
    | { tag: string }
    | { tags: true }
    | { library: true },
): Crumb[] {
  if ("library" in at) return [];
  if ("section" in at) {
    const s = sectionDef(at.section);
    return at.sub ? [LIB, [at.sub]] : [crumbOf(at.section), [s.name]];
  }
  if ("collection" in at) return [crumbOf(at.collection), [collectionDef(at.collection).name]];
  if ("field" in at) return [LIB, ["Subjects"], [at.field]];
  if ("tags" in at) return [LIB, ["Tags"]];
  return [LIB, ["Tags", "/tags"], [at.tag]];
}

/** The Follow button and the feed for a section or collection. */
export function followLinks(kind: string | undefined): { follow: string; rss: string } {
  return kind
    ? { follow: `/follow?kind=${kind}`, rss: `/feed.xml?k=${kind}` }
    : { follow: "/follow", rss: "/feed.xml" };
}
