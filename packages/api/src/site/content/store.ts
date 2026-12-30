// The content store — the record as the Black Box handoff delivered it.
//
// content/ holds the files (docs/blackbox/README.md §Content);
// scripts/build-content.mjs compiles them into store.gen.json and refuses to
// build if any quote is not verbatim. This module is the only reader of that
// JSON. Every public surface goes through the accessors below, and the
// accessors are where "held" is enforced: a held document is stored and can
// be read by Admin, but nothing here hands it to a public caller.

import type { ProjectReport } from "../../story/research";
import type { ShownRead } from "../../write/read";
export type { ProjectReport };
import { sharedTerms } from "../links";
import { passageHref } from "../md";
import raw from "./store.gen.json";

export interface LibraryItem {
  href?: string;
  route: string;
  kind: string;
  topic: string;
  date: string;
  dateLabel?: string;
  title: string;
  /** A news piece's short headline (2026-12-05), 70 characters or fewer: what
   *  lists, search results, feeds and share cards show. The page keeps `title`. */
  headline?: string;
  dek: string;
  stat: string;
  doc?: string;
  sub?: string;
  src?: string;
  min?: number;
  quotes?: number;
  sources?: number;
  own?: number;
  coined?: number;
  shelf?: string;
  /** Open tags (2026-12-01, content/fields.json): the old topic, "Canada" for
   *  the Canadian ones, and any the piece names. `topic` is the field. */
  tags?: string[];
}

/** The two forms of short writing. "Article" is still the document type
 *  (its address is /articles/…) and is accepted wherever a kind is tested. */
/** How to say a term, where saying it is a question: a coined single word
 *  (heterocrasis, typomora). An English phrase ("the visual detour") needs no
 *  pronunciation, so none is shown, though the entry keeps it. */
export const sayOf = (t: { title: string; say?: string | undefined }): string | undefined =>
  t.say && !/\s/.test(t.title.trim()) ? t.say : undefined;

export const WRITING_KINDS = ["Essay", "Brief", "Article"] as const;
export const isWriting = (kind: string): boolean =>
  (WRITING_KINDS as readonly string[]).includes(kind);

/** A question or a key figure: a derived row that links to its passage. */
export interface DerivedRow {
  route: string;
  kind: "Question" | "Figure";
  topic: string;
  date: string;
  dateLabel?: string;
  title: string;
  dek: string;
  stat?: string;
  /** Key figures only: the figure itself. */
  v?: string;
}

export interface Idea {
  id: string;
  kick?: string;
  title: string;
  body: string;
  foot?: string;
  from?: string;
  route: string;
  artRoute?: string;
  artTitle?: string;
  artKind?: string;
  docRoute?: string;
  /** Coined terms (terms.json) carry a full entry, required by the build
   *  (docs: "The term standard" in CLAUDE.md); entries added from the
   *  workspace (record_entries) may not, and render without these parts. */
  definition?: string;
  say?: string;
  etymology?: string;
  coined?: string;
  plain?: string;
  aka?: string[];
  questions?: string[];
  examples?: string[];
  differs?: Array<{ term: string; how: string }>;
  related?: string[];
  family?: string;
  checked?: string;
  /** A coined word's mark: two letters, drawn like the logomark ("Nc"). */
  symbol?: string;
  /** A coined word's two roots, each "root|meaning" from its etymology
   *  (narco|numbness, crasis|a tempered mixture): drawn as its cover. */
  roots?: string[];
}

export interface TimelineWork {
  year: number;
  title: string;
  author: string;
  n: number;
  docs: Array<{ id: string; q: string }>;
}

export interface ResearchDoc {
  id: string;
  title: string;
  kind: string;
  topic: string;
  date: string;
  shelf: string;
  listed: boolean;
  visibility: "public" | "held";
  body: string;
}

export interface BasedOn {
  id: string;
  label: string;
}

/** The short version, read before the long one: the idea in a few words,
 *  as a formula (lines joined by " || "), in one sentence, and as about
 *  thirty seconds said aloud. Every theory, essay and paper carries one. */
export interface Glance {
  glance_words?: string;
  glance_formula?: string;
  glance_sentence?: string;
  glance_aloud?: string;
}

/** An essay's or paper's figures: a loop ("Head|detail" steps, as theories
 *  have) and a bar chart ("Label|value" per bar), each placed after the first
 *  paragraph of the section its `_after` names. */
export interface Figures {
  cycle?: string[];
  cycle_exit?: string;
  cycle_cut?: number;
  cycle_after?: string;
  chart?: string[];
  chart_title?: string;
  chart_unit?: string;
  chart_prefix?: string;
  chart_note?: string;
  chart_source?: string;
  chart_after?: string;
  /** The figure plan (2026-11-28): one figure per move of the skeleton. */
  figure_plan?: PlannedFigure[];
  /** What it is good for (2026-11-29): one row per outcome tested. */
  evidence?: EvidenceRow[];
  evidence_title?: string;
  evidence_after?: string;
  /** A sequence (2026-12-05): the story as an ordered list of sourced facts,
   *  one line each. A `timeline` dates every line; a `chain` is cause to
   *  effect, its lines numbered. Shown on the piece, on its own page
   *  (/articles/<slug>/sequence) and read as written by the video tool. */
  sequence?: SequenceStep[];
  sequence_kind?: "timeline" | "chain";
  sequence_title?: string;
  /** "top" (the default): before the first section; else a section heading. */
  sequence_after?: string;
}

/** One line of a sequence: when (a date, or empty in a chain), what happened
 *  in one sentence, and the Sources numbers it rests on. Every number and
 *  quotation in `what` is in the piece's text (the build checks). */
export interface SequenceStep {
  when: string;
  what: string;
  refs: string;
}

/** One outcome, rated twice: does it work for this, and how sure anyone can
 *  be; with what holds the research back. Enums are checked at build. */
export interface EvidenceRow {
  outcome: string;
  verdict: "helps" | "might" | "none" | "harm" | "unknown";
  certainty: "high" | "moderate" | "low" | "very low";
  finding: string;
  studies: string;
  /** What it was compared with: placebo, iron tablets, standard treatment. */
  against?: string;
  limits: string[];
  refs: string;
}

/** One move's figure. `data` by kind: chain "a|b|c"; compare
 *  "Label|value || Label|value"; steps "a || b"; loop (the piece's cycle);
 *  quote (words from the piece). `say` is the line spoken over it in a short. */
export interface PlannedFigure {
  move: number;
  kind: "chain" | "compare" | "steps" | "loop" | "quote";
  data: string;
  title?: string;
  say?: string;
  hot?: number;
}

export interface Article extends Glance, Figures {
  slug: string;
  kind: "Article";
  /** Essay: argues one of the author's ideas. Brief: answers one question
   *  from the evidence. The Library, pills and indexes show this, not "Article". */
  form: "Essay" | "Brief";
  topic: string;
  title: string;
  /** The short headline (2026-12-05), 70 characters or fewer, shown wherever
   *  a title must be short: lists, the browser tab, search results, feeds,
   *  share cards and posts, the news sitemap. The page's heading and the
   *  citation keep `title`. Required for a news piece whose title is longer. */
  headline?: string;
  /** Dated updates to a news piece (2026-12-05): what changed after it was
   *  published, newest shown first above the text. The latest date is the
   *  piece's `dateModified` and its sitemap date. */
  updates?: PieceUpdate[];
  dek: string;
  date: string;
  /** A withdrawn draft: still at its URL, says so at the top, linked from
   *  nowhere and kept out of search engines. */
  withdrawn?: string;
  why?: string;
  thesis?: string;
  based_on?: BasedOn[];
  quotes?: number;
  words?: number;
  cite?: string;
  /** The slug of a theory this article explains. */
  theory?: string;
  /** A piece on a current news story, listed at /news (2026-11-30). */
  news?: boolean | string;
  /** A named series it belongs to (2026-12-01): "checked", listed at /checked. */
  series?: string;
  /** A date to come back to a news piece (YYYY-MM-DD) and why; Admin lists
   *  the ones due within two weeks or overdue (2026-12-01). */
  follow_up?: string;
  follow_up_note?: string;
  /** Zoom levels (2026-12-06): the piece one level out, which cites this one,
   *  and the pieces one level in, which this one cites. Build-checked both ways. */
  zoom_out?: string;
  zoom_in?: string[];
  /** How the essay is built (2026-11-27): its argument as a chain of moves,
   *  each "Role|what it says|refs", refs being Sources numbers or "record". */
  build?: { move: string }[];
  body: string;
}

/** One dated update on a piece: the day, and what changed, in a sentence or
 *  two (inline Markdown: links and [n] citations). */
export interface PieceUpdate {
  date: string;
  text: string;
}

/** The short title of a piece where one is needed. */
export const shortTitleOf = (a: { title: string; headline?: string }): string =>
  a.headline || a.title;

/** The day a piece last changed: its latest update, else its date. */
export const lastChanged = (a: { date: string; updates?: PieceUpdate[] }): string =>
  (a.updates ?? []).reduce((d, u) => (u.date > d ? u.date : d), a.date);

export interface Paper extends Glance, Figures {
  /** How the paper is built (2026-11-27), as for essays; refs may be author
   *  names from the reference list, reference numbers, or "series". */
  build?: { move: string }[];
  slug: string;
  kind: "Paper";
  topic?: string;
  title: string;
  dek?: string;
  date: string;
  series?: string;
  /** Set once a paper has been revised: its version number and the date. */
  version?: number;
  revised?: string;
  /** Why the latest version changed, in a sentence or two. */
  revision?: string;
  /** A registered DOI (e.g. from Zenodo), without the https://doi.org/ prefix. */
  doi?: string;
  /** The slug of a theory drawn from this paper. */
  theory?: string;
  /** Theories this paper joins, as a comma-separated list of slugs. A paper
   *  that joins theories stands on them rather than on the McLuhan series. */
  joins?: string;
  body: string;
}

/** The theories a paper joins, in the order it names them. */
export function joinedTheories(p: Pick<Paper, "joins">): Theory[] {
  return String(p.joins ?? "")
    .split(",")
    .map((s) => theory(s.trim()))
    .filter((t): t is Theory => t !== null);
}

/** A theory's proposition, graded by the evidence behind it. */
export interface Proposition {
  statement: string;
  grade: "Strong" | "Moderate" | "Proposed";
  basis?: string;
  /** Numbers in the theory's references list (1-based). The build requires
   *  two for Strong and one for Moderate. */
  refs: number[];
}

/** A primary reference: the study itself, linked where a copy is reachable. */
export interface Reference {
  text: string;
  url?: string;
  /** What was read for this theory: the full text, the abstract, or only a
   *  secondary account. Required at build, said on the page. */
  read: "full" | "abstract" | "secondary";
}

/** A theory (content/theories/): a named idea stated formally — claim,
 *  definition, mechanism, graded propositions, measures, protocol, scope and
 *  counter-evidence. The body is in the article dialect; every <q> is
 *  checked word for word at build, and the sections are required. */
/** A method (2026-11-28): a theory's protocol made into something to run —
 *  steps for a person, the exact instruction for a model, a worked example
 *  and where it fails. Served at /methods/<slug>, and as a skill. */
export interface Method {
  slug: string;
  kind: "Method";
  title: string;
  dek: string;
  theory: string;
  version: number;
  date: string;
  /** The procedure as a formula: its steps reduced to what goes in and what
   *  each turns it into, joined by arrows. Shown on its card and page. */
  glance_formula: string;
  use_when: string;
  input: string;
  output: string;
  steps: string[];
  /** The text inside the fenced block under "## The instruction". */
  instruction: string;
  body: string;
}

/** A story file (2026-12-09, content/files/<slug>.md): one record per running
 *  story, growing as it is covered. Statements are quoted from pieces on this
 *  site (checked word for word at build, with the piece's numbered source) or
 *  from clips; a contradiction sets two of them, or a statement and a figure,
 *  side by side, and shows publicly only once the author marks it "shown".
 *  Served at /files/<slug>. */
export interface FileStatement {
  id: string;
  who: string;
  role?: string;
  when: string;
  /** Words leading into the quotation, when it needs them to be understood. */
  about?: string;
  said: string;
  piece?: string;
  pieceTitle?: string;
  ref?: string;
  clip?: string;
  /** The full text of the piece's Sources line(s) the ref names. */
  sources: string[];
}
export interface FileFigure {
  id: string;
  figure: string;
  /** A short label for a graphic in a video, 34 characters at most. */
  label?: string;
  what: string;
  piece: string;
  pieceTitle?: string;
  ref: string;
  sources: string[];
}
export interface FileContradiction {
  id: string;
  title: string;
  a: string;
  b: string;
  status: "check" | "shown" | "dropped";
  note: string;
}
/** A story the site is following (2026-12-24, content/stories.json): its
 *  pieces, the clips filed under its names, and its story file if it has one.
 *  Served at /stories/<slug>. */
export interface Story {
  slug: string;
  title: string;
  dek: string;
  field: string;
  /** The piece whose photograph stands for the story. */
  photo: string;
  /** A story file (content/files) that belongs to it. */
  file?: string;
  /** The clips' story names filed here. */
  clips: string[];
  /** Clips cut for it from Admin, by id. */
  cut?: string[];
  /** The names its page in Admin looks for, with how each is spoken and how
   *  the payments file spells it where those differ. Only a story that has
   *  them has a page there so far. */
  follow?: Array<{ name: string; said?: string; paid?: string }>;
  /** Nothing said before this day is counted: bill numbers are used again. */
  from?: string;
  pieces: string[];
}

export interface StoryFile {
  slug: string;
  kind: "File";
  title: string;
  dek: string;
  /** The clips' story name (clip_moments.story) that files a clip here. */
  story: string;
  topic: string;
  opened: string;
  updated: string;
  next_date?: string;
  next_what?: string;
  pieces: string[];
  research: string[];
  statements: FileStatement[];
  figures: FileFigure[];
  timeline: Array<{ when: string; what: string; piece?: string }>;
  contradictions: FileContradiction[];
  open: string[];
  body: string;
}

/** A proposal (2026-11-30): an idea for how something could be done
 *  differently, explored, argued from sources and, where it helps, shown as a
 *  working demo. Served at /proposals/<slug>; the demo, when there is one, at
 *  /proposals/<slug>/demo. */
export interface Proposal {
  slug: string;
  kind: "Proposal";
  title: string;
  dek: string;
  topic: string;
  date: string;
  revised?: string;
  /** The answer to "what's that?", a few words. */
  glance_words: string;
  /** The idea in one sentence. */
  glance_sentence: string;
  /** What the demo lets a reader do, in a sentence; present when it has one. */
  demo?: string;
  body: string;
}

/** A probe (2026-11-28): one of the author's ideas in progress — a story
 *  idea, a scene, a character, a short probe, a poem, lyrics or a note on
 *  what is being built. Served at /probes/<slug>. */
export interface Probe {
  slug: string;
  kind: "Probe";
  title: string;
  dek: string;
  form:
    | "Story idea"
    | "Scene"
    | "Character"
    | "Probe"
    | "Poem"
    | "Lyrics"
    | "Build note"
    | "Concept";
  stage: "Seed" | "Draft" | "Finished";
  date: string;
  /** What set it off, in words: a passage read, a conversation, a theory. */
  sparked_by?: string;
  /** Where that source can be read, when it is online. */
  source_url?: string;
  /** A theory it grows from (must exist). */
  theory?: string;
  body: string;
}

export interface Theory extends Glance {
  slug: string;
  kind: "Theory";
  title: string;
  dek: string;
  topic: string;
  date: string;
  version?: number;
  revised?: string;
  claim: string;
  coined?: string;
  based_on?: BasedOn[];
  related?: Array<{ route: string; label: string }>;
  propositions: Proposition[];
  references: Reference[];
  /** The loop the theory describes, step by step; "Head|detail" per step. */
  cycle?: string[];
  /** Where the loop breaks, drawn beneath it. */
  cycle_exit?: string;
  /** The step (1-based) whose incoming arrow the way out cuts. */
  cycle_cut?: number;
  cite?: string;
  /** A registered DOI (e.g. from Zenodo), without the https://doi.org/ prefix. */
  doi?: string;
  body: string;
}

/** One spoken card: a passage of a paper decanted into about a minute read
 *  aloud (content/spoken/). `from` is in the paper word for word. */
export interface SpokenCard {
  title: string;
  from: string;
  caveat: string;
  paras: string[];
  words: number;
  seconds: number;
}

/** An earlier version of a paper, kept whole (content/papers/versions/). */
export interface PaperVersion {
  n: number;
  date: string;
  body: string;
}

export interface StaticPage {
  route: string;
  /** Long pages (the papers) carry the reading-progress bar. */
  progress?: boolean;
  /** An Admin-only page (the projects). Never returned by staticPage(). */
  private?: boolean;
  title: string;
  description: string;
  ld: unknown[];
  body: string;
}

export interface ArticleExtras {
  toc?: string[];
  pair?: { before: string; label: string; route: string; after: string };
  /** Named sources; may carry <em> and nothing else. */
  sources?: string[];
  readNext?: Array<{ route: string; kind: string; min: string; title: string; dek: string }>;
  /** The open problem the article leaves, linked beside its topic. */
  openProblem?: string;
  /** "This thread is still open": the next research questions, each with
   *  the name of its prompt in content/prompts/ (absent until written). */
  thread?: { intro: string; items: Array<{ title: string; desc: string; prompt?: string }> };
}

interface Store {
  library: LibraryItem[];
  questions: DerivedRow[];
  figures: DerivedRow[];
  terms: Idea[];
  /** content/glossary.json: standard terms the site uses, with the pieces
   *  that use them (found by the build). */
  glossary?: GlossaryTerm[];
  problems: Idea[];
  timeline: Record<string, TimelineWork[]>;
  research: Record<string, ResearchDoc>;
  articles: Record<string, Article>;
  papers: Record<string, Paper>;
  spoken: Record<string, SpokenCard[]>;
  versions: Record<string, PaperVersion[]>;
  theories: Record<string, Theory>;
  methods?: Record<string, Method>;
  probes?: Record<string, Probe>;
  proposals?: Record<string, Proposal>;
  /** content/stories.json: what the site is following (2026-12-24). */
  stories?: Story[];
  /** content/files/: story files (2026-12-09). */
  files?: Record<string, StoryFile>;
  brand?: BrandBook;
  /** content/covers.json: each listed piece's cover (unit, ground, ink and
   *  the unit's own words), keyed by its address without the slash. */
  covers?: Record<string, Record<string, unknown>>;
  pages: Record<string, StaticPage>;
  articleExtras: Record<string, ArticleExtras>;
  /** content/prompts/<name>.md: the research prompts an article offers. */
  prompts: Record<string, string>;
  /** docs/blackbox/ESSAY-CONTRACT.md, whole: the workspace's instructions. */
  contract: string;
  verified: { quotes: number };
  /** Pieces whose quoted or cited documents changed since they were last
   *  checked against them (2026-12-03, content/checked-sources.json). */
  stale?: StaleMark[];
  /** content/fields.json, as the build applied it. */
  fields?: FieldsConf;
}

export interface FieldsConf {
  fields: Array<{ name: string; note: string }>;
  from: Record<string, { field: string; tags: string[] }>;
  redirect: Record<string, string>;
  overrides: Record<string, string>;
}

export interface StaleMark {
  route: string;
  title: string;
  docs: Array<{ id: string; title: string }>;
}

// The Worker is given it as text (wrangler.toml, rules), which it reads far
// faster than 10 MB of program; the tests and scripts get it already parsed.
const STORE = (typeof raw === "string" ? JSON.parse(raw) : raw) as unknown as Store;

/** Pieces to re-check because a document they quote or rest on changed. */
export function staleMarks(): StaleMark[] {
  return STORE.stale ?? [];
}

// ---- fields and tags (2026-12-01) -------------------------------------------

const FIELDS_CONF: FieldsConf = STORE.fields ?? {
  fields: [],
  from: {},
  redirect: {},
  overrides: {},
};

/** The seven fields, in order, with their notes. */
export const fields = (): FieldsConf["fields"] => FIELDS_CONF.fields;

/** A field for any topic name: a field stays itself, an old topic maps to its
 *  field, anything else is returned unchanged (D1 uploads and subscribers
 *  stored before the fields were named). */
export function fieldOf(topic: string): string {
  return FIELDS_CONF.from[topic]?.field ?? topic;
}

/** The topic names used before the seven fields. */
export const oldTopics = (): string[] => Object.keys(FIELDS_CONF.from);

/** The tags an old topic name becomes ([] for a field or anything else). */
export function tagsOfTopic(topic: string): string[] {
  return FIELDS_CONF.from[topic]?.tags ?? [];
}

/** Where an old topic's page now lives: its tag, or its field. */
export function oldTopicHome(topic: string): string | null {
  if (!FIELDS_CONF.from[topic]) return null;
  return FIELDS_CONF.redirect[topic] ?? null;
}

/** Every old topic that maps to a field or carries a tag (timeline keys). */
export function oldTopicsFor(name: string, tag = false): string[] {
  return Object.entries(FIELDS_CONF.from)
    .filter(([, v]) => (tag ? v.tags.includes(name) : v.field === name))
    .map(([k]) => k);
}

const isPublic = (d: ResearchDoc | undefined): d is ResearchDoc => !!d && d.visibility === "public";

/** A public research document, or nothing. Held documents never come back. */
export function researchDoc(id: string): ResearchDoc | null {
  const d = STORE.research[id];
  return isPublic(d) ? d : null;
}

/** Every public research document. */
export function publicResearch(): ResearchDoc[] {
  return Object.values(STORE.research).filter(isPublic);
}

/** Held documents. Admin's read only — never call from a public route. */
export function heldResearch(): ResearchDoc[] {
  return Object.values(STORE.research).filter((d) => d.visibility === "held");
}

/** Admin's read: held documents included. Never call from a public route. */
export function anyResearchDoc(id: string): ResearchDoc | null {
  return STORE.research[id] ?? null;
}

export function article(slug: string): Article | null {
  return STORE.articles[slug] ?? PUBLISHED[slug] ?? null;
}

export function paper(slug: string): Paper | null {
  return STORE.papers[slug] ?? null;
}

export function allArticles(): Article[] {
  const own = Object.values(STORE.articles);
  return PUBLISHED_ROWS.length ? [...own, ...Object.values(PUBLISHED)] : own;
}

/** News pieces (2026-11-30): live essays and briefs on a current story
 *  (front matter `news: true`), newest first. */
/** The Checked series (2026-12-01): pieces that go back to a list, a promise,
 *  a forecast or a set of figures and check it against what happened. */
export function checkedArticles(): Article[] {
  return allArticles()
    .filter((a) => !a.withdrawn && a.series === "checked")
    .sort((x, y) => y.date.localeCompare(x.date));
}

export function newsArticles(): Article[] {
  return allArticles()
    .filter((a) => !a.withdrawn && (a.news === true || a.news === "true"))
    .sort(
      // Newest first; on the same day, the order of library.json (newest at the top).
      (x, y) => y.date.localeCompare(x.date) || libraryRank(x.slug) - libraryRank(y.slug),
    );
}

function libraryRank(slug: string): number {
  const i = STORE.library.findIndex((r) => r.route === `/articles/${slug}`);
  return i < 0 ? Number.MAX_SAFE_INTEGER : i;
}

/** The finished pieces written from a research report: the essays, briefs
 *  and theories that name it under `based_on`, newest first. A report no
 *  piece names has none; nothing is matched by title or by guess. A long
 *  title is given up to its colon, which is where it names its subject. */
const subjectOf = (title: string): string => {
  const head = title.split(": ")[0] ?? title;
  return title.length > 60 && head.length >= 12 ? head : title;
};

export function piecesFrom(reportId: string): Array<{ route: string; title: string }> {
  const named = (p: { based_on?: BasedOn[] }) => (p.based_on ?? []).some((b) => b.id === reportId);
  return [
    ...allArticles()
      .filter((a) => !a.withdrawn && named(a))
      .map((a) => ({
        route: `/articles/${a.slug}`,
        title: subjectOf(shortTitleOf(a)),
        date: a.date,
      })),
    ...allTheories()
      .filter(named)
      .map((t) => ({ route: `/theories/${t.slug}`, title: t.title, date: t.date })),
  ]
    .sort((x, y) => y.date.localeCompare(x.date))
    .map(({ route, title }) => ({ route, title }));
}

export function theory(slug: string): Theory | null {
  return STORE.theories?.[slug] ?? null;
}

export function allTheories(): Theory[] {
  return Object.values(STORE.theories ?? {});
}

export function method(slug: string): Method | null {
  return STORE.methods?.[slug] ?? null;
}

/** Every method, newest first, then by title. */
export function allMethods(): Method[] {
  return Object.values(STORE.methods ?? {}).sort(
    (x, y) => y.date.localeCompare(x.date) || x.title.localeCompare(y.title),
  );
}

export function probe(slug: string): Probe | null {
  return STORE.probes?.[slug] ?? null;
}

/** Every probe, newest first, then by title. */
export function allProbes(): Probe[] {
  return Object.values(STORE.probes ?? {}).sort(
    (x, y) => y.date.localeCompare(x.date) || x.title.localeCompare(y.title),
  );
}

export function proposal(slug: string): Proposal | null {
  return STORE.proposals?.[slug] ?? null;
}

/** Every proposal, newest first, then by title. */
export function allProposals(): Proposal[] {
  return Object.values(STORE.proposals ?? {}).sort(
    (x, y) =>
      (y.revised ?? y.date).localeCompare(x.revised ?? x.date) || x.title.localeCompare(y.title),
  );
}

export function storyFile(slug: string): StoryFile | null {
  return STORE.files?.[slug] ?? null;
}

/** Every story file, most recently updated first. */
/** The brand book (content/brand/brand.json): lines and dated entries. */
export interface BrandLine {
  date: string;
  text: string;
  where?: string;
  status: "in use" | "on banners" | "tried" | "dropped";
  note?: string;
}
export interface BrandEntry {
  date: string;
  kind: string;
  title: string;
  note?: string;
  files?: Array<{ file: string; label?: string }>;
  live?: "covers" | "clips";
}
export interface BrandBook {
  lines: BrandLine[];
  entries: BrandEntry[];
}

export function brandBook(): BrandBook {
  return STORE.brand ?? { lines: [], entries: [] };
}

/** Pieces written from a story's page in Admin and published there, by
 *  address: they join the story (site/uploads.ts). */
let writtenFor = new Map<string, string>();
export function setStoryPieces(bySlug: Map<string, string>): void {
  writtenFor = bySlug;
}

/** The stories exactly as content/stories.json lists them. */
export const fileStories = (): Story[] => STORE.stories ?? [];

/** Stories started in Admin and put on the site, and new titles for the ones
 *  above (src/story/own.ts). A private story never reaches this. */
let startedThere: Story[] = [];
let renamed = new Map<string, { title: string; dek: string }>();
let cutFor = new Map<string, string[]>();
export function setStartedStories(
  own: Story[],
  named: Map<string, { title: string; dek: string }>,
  cut: Map<string, string[]> = new Map(),
): void {
  startedThere = own;
  cutFor = cut;
  renamed = named;
}

/** The stories started in Admin that are on the site. */
export const startedStories = (): Story[] =>
  storyDefs().filter((s) => startedThere.some((x) => x.slug === s.slug));

/** The published reports filed in each project (src/story/research.ts). A
 *  report that is not published never reaches this. */
let filedReports = new Map<string, ProjectReport[]>();
export function setProjectReports(by: Map<string, ProjectReport[]>): void {
  filedReports = by;
}
export const projectReports = (slug: string): ProjectReport[] => filedReports.get(slug) ?? [];

/** Every story on the site, each with what was written for it since. */
export const storyDefs = (): Story[] =>
  [
    ...fileStories().map((s) => {
      const to = renamed.get(s.slug);
      return to ? { ...s, title: to.title || s.title, dek: to.dek || s.dek } : s;
    }),
    ...startedThere,
  ].map((s) => {
    const more = [...writtenFor].filter(([p, to]) => to === s.slug && !s.pieces.includes(p));
    const cut = cutFor.get(s.slug);
    return more.length || cut
      ? { ...s, pieces: [...more.map(([p]) => p), ...s.pieces], ...(cut ? { cut } : {}) }
      : s;
  });

export const storyDef = (slug: string): Story | null =>
  storyDefs().find((s) => s.slug === slug) ?? null;

/** The story a piece belongs to, if any. */
export const storyOfPiece = (slug: string): Story | null =>
  storyDefs().find((s) => s.pieces.includes(slug)) ?? null;

export function allFiles(): StoryFile[] {
  return Object.values(STORE.files ?? {}).sort(
    (x, y) => y.updated.localeCompare(x.updated) || x.title.localeCompare(y.title),
  );
}

/** The files a piece belongs to (it is listed in their pieces). */
export function filesOfPiece(slug: string): StoryFile[] {
  return allFiles().filter((f) => f.pieces.includes(slug));
}

/** The file whose story a clip is filed under, if any. */
export function fileOfStory(story: string | null | undefined): StoryFile | null {
  if (!story) return null;
  const k = story.trim().toLowerCase();
  return allFiles().find((f) => f.story.trim().toLowerCase() === k) ?? null;
}

/** The methods built from one theory. */
export function methodsOf(theorySlug: string): Method[] {
  return allMethods().filter((m) => m.theory === theorySlug);
}

/** A paper's spoken cards, in order; none for a paper not yet decanted. */
export function spokenCards(slug: string): SpokenCard[] {
  return STORE.spoken?.[slug] ?? [];
}

/** A paper's earlier versions, oldest first; the current one is paper(). */
export function paperVersions(slug: string): PaperVersion[] {
  return STORE.versions?.[slug] ?? [];
}

export function allPapers(): Paper[] {
  return Object.values(STORE.papers);
}

/** Projects are private (README §Rules): they route to Admin and never
 *  appear in a public list. Everything else in library.json is public. */
export function libraryItems(opts: { signedIn?: boolean } = {}): LibraryItem[] {
  const own = STORE.library.filter((r) => opts.signedIn || r.kind !== "Project");
  return UPLOADED.length || PUBLISHED_ROWS.length || ENTRIES.rows.length
    ? [...PUBLISHED_ROWS, ...ENTRIES.rows, ...UPLOADED, ...own]
    : own;
}

/**
 * Documents published from Admin after the handoff live only in D1. They
 * join every list through here, so the Library, topics, feeds, llms.txt and
 * the sitemap stay one list (standing rule 3). Set by the site's middleware
 * (site/uploads.ts) from a short-lived cache; a row the store already holds
 * is never listed twice.
 */
let UPLOADED: LibraryItem[] = [];
export function setUploadedRows(rows: LibraryItem[]): void {
  const known = new Set(STORE.library.map((r) => r.route));
  const next = rows.filter((r) => !known.has(r.route) && !STORE.research[r.doc ?? ""]);
  if (JSON.stringify(next) !== JSON.stringify(UPLOADED)) VERSION++;
  UPLOADED = next;
}

/**
 * Documents that cite the same page (docs/read-it.md, "Links": a query, never
 * a judgement). Built from the URLs each public document cites — the store's
 * research and the published uploads (their URLs set with the overlay) — and
 * rebuilt when the overlays change. Two documents sharing sources may be one
 * upstream page echoing twice; saying so is the point.
 */
export function citedUrls(body: string): string[] {
  const out = new Set<string>();
  for (const m of body.matchAll(/https?:\/\/[^\s)\]>"'<]+/g))
    out.add(
      m[0]
        .replace(/[.,;:!?*_]+$/, "")
        .replace(/^https?:\/\/(www\.)?/i, "")
        .replace(/#.*$/, "")
        .replace(/\/$/, "")
        .toLowerCase(),
    );
  return [...out];
}
let UPLOAD_URLS = new Map<string, string[]>();
export function setUploadedSources(next: Map<string, string[]>): void {
  UPLOAD_URLS = next;
  SOURCE_INDEX = null;
}
let SOURCE_INDEX: {
  version: number;
  byUrl: Map<string, string[]>;
  byDoc: Map<string, string[]>;
} | null = null;
function sourceIndex() {
  if (SOURCE_INDEX && SOURCE_INDEX.version === VERSION) return SOURCE_INDEX;
  const byDoc = new Map<string, string[]>();
  for (const d of publicResearch()) byDoc.set(d.id, citedUrls(d.body));
  for (const r of UPLOADED)
    if (r.doc && UPLOAD_URLS.has(r.doc)) byDoc.set(r.doc, UPLOAD_URLS.get(r.doc) ?? []);
  const byUrl = new Map<string, string[]>();
  for (const [doc, urls] of byDoc)
    for (const u of urls) {
      const list = byUrl.get(u) ?? [];
      list.push(doc);
      byUrl.set(u, list);
    }
  SOURCE_INDEX = { version: VERSION, byUrl, byDoc };
  return SOURCE_INDEX;
}

/**
 * Subjects shared with other documents. The typed graph supplies the
 * vocabulary — the subjects extraction found (events, themes, works,
 * concepts, places; never a person, organisation or institution) — and two
 * documents share a subject when both texts carry the phrase, word for word
 * (case aside). The graph alone cannot say this: entity resolution keeps one
 * node per subject, attached to the first document that named it, so a label
 * is "on" one document however many discuss it (measured live 2026-10-14:
 * 6,175 subjects, 2 on more than one document). The text can.
 *
 * Limits, as graph/lib/crosslinks.ts sets them: a phrase of at least 8
 * characters, carried by at least 2 documents and at most a tenth of them
 * (a phrase in everything connects nothing), one link per phrase and per
 * destination. Built once per isolate when the documents or the vocabulary
 * change, through a word index so it stays cheap. No model anywhere.
 */
let GRAPH_LABELS: string[] = [];
export function setGraphLabels(labels: string[]): void {
  const next = [...new Set(labels.map((l) => l.trim()).filter((l) => l.length >= 8))].sort();
  if (next.length === GRAPH_LABELS.length && next.every((l, i) => l === GRAPH_LABELS[i])) return;
  GRAPH_LABELS = next;
  LINK_INDEX = null;
}
let UPLOAD_TEXT = new Map<string, string>();
export function setUploadedTexts(next: Map<string, string>): void {
  UPLOAD_TEXT = next;
  LINK_INDEX = null;
}

/** Prose as the index reads it: emphasis and link syntax gone, spaces single. */
const indexText = (md: string) =>
  md
    .replace(/\]\([^)]*\)/g, " ")
    .replace(/[*_`#>[\]|]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
// Lowercase text in, words out: ASCII letters and digits, accented and
// non-Latin letters; punctuation (U+2000–206F: dashes, curly quotes) breaks.
// A character class, not \p{L}: three times faster over the whole record.
const words = (s: string) => s.split(/[^a-z0-9\u00c0-\u1fff\u2070-\uffff]+/).filter(Boolean);
/** A letter or digit at i — a character test, not a regex, since the index
 *  asks it many thousands of times. */
const isWordAt = (text: string, i: number) => {
  if (i < 0 || i >= text.length) return false;
  const c = text.charCodeAt(i);
  if ((c >= 48 && c <= 57) || (c >= 97 && c <= 122) || (c >= 65 && c <= 90)) return true;
  return c > 127 && /[\p{L}\p{N}]/u.test(text[i] ?? "");
};
function hasPhrase(text: string, phrase: string): boolean {
  let at = text.indexOf(phrase);
  while (at >= 0) {
    const end = at + phrase.length;
    // The phrase whole, or its plain plural — as the page will link it.
    if (
      !isWordAt(text, at - 1) &&
      (!isWordAt(text, end) || (text[end] === "s" && !isWordAt(text, end + 1)))
    )
      return true;
    at = text.indexOf(phrase, at + 1);
  }
  return false;
}

interface LinkIndex {
  version: number;
  byDoc: Map<string, Array<{ label: string; slug: string; pieces: number }>>;
  docsWithLinks: number;
  labelsShared: number;
  /** How long the build took, for the live check. */
  ms: number;
}
let LINK_INDEX: LinkIndex | null = null;
function linkIndex(): LinkIndex {
  if (LINK_INDEX && LINK_INDEX.version === VERSION) return LINK_INDEX;
  const t0 = Date.now();
  // Every public document: the store's research and the published uploads.
  const texts = new Map<string, string>();
  for (const d of publicResearch()) texts.set(d.id, indexText(d.body));
  for (const r of UPLOADED)
    if (r.doc && UPLOAD_TEXT.has(r.doc)) texts.set(r.doc, indexText(UPLOAD_TEXT.get(r.doc) ?? ""));
  // The words of each label, and the adjacent pairs they make. Documents are
  // indexed by single words and by just those pairs — a document holds a
  // phrase only if it holds each of its pairs side by side, which leaves very
  // few documents to check word for word.
  const labelWords = GRAPH_LABELS.map((label) => {
    const phrase = label.toLowerCase().replace(/\s+/g, " ");
    return { label, phrase, ws: words(phrase) };
  });
  const neededPairs = new Set<string>();
  const firstOfPair = new Set<string>();
  const neededWords = new Set<string>();
  for (const { ws } of labelWords) {
    if (ws.length === 1) neededWords.add(ws[0] ?? "");
    for (let i = 0; i + 1 < ws.length; i++) {
      neededPairs.add(`${ws[i]} ${ws[i + 1]}`);
      firstOfPair.add(ws[i] ?? "");
    }
  }
  const docsOfWord = new Map<string, Set<string>>();
  const docsOfPair = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string, id: string) => {
    const set = m.get(k) ?? new Set<string>();
    set.add(id);
    m.set(k, set);
  };
  for (const [id, t] of texts) {
    const ws = words(t);
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i] ?? "";
      if (neededWords.has(w)) add(docsOfWord, w, id);
      if (i + 1 < ws.length && firstOfPair.has(w)) {
        const pair = `${w} ${ws[i + 1]}`;
        if (neededPairs.has(pair)) add(docsOfPair, pair, id);
      }
    }
  }
  // On more than a tenth of the record a phrase links too much to mean much
  // (measured against the live vocabulary: a third let "2025 election" and
  // "CBC News" wire dozens of documents together).
  const ceiling = Math.max(3, Math.floor(texts.size / 10));
  const shared: Array<{ label: string; docs: string[] }> = [];
  for (const { label, phrase, ws } of labelWords) {
    if (!ws.length) continue;
    // The smallest set among the label's pairs (or its one word).
    let candidates: Set<string> | undefined;
    if (ws.length === 1) candidates = docsOfWord.get(ws[0] ?? "");
    else
      for (let i = 0; i + 1 < ws.length; i++) {
        const set = docsOfPair.get(`${ws[i]} ${ws[i + 1]}`);
        if (!set) {
          candidates = undefined;
          break;
        }
        if (!candidates || set.size < candidates.size) candidates = set;
      }
    if (!candidates || candidates.size < 2) continue;
    const docs: string[] = [];
    for (const id of candidates) {
      if (!hasPhrase(texts.get(id) ?? "", phrase)) continue;
      docs.push(id);
      // Past the ceiling it links nothing: stop counting.
      if (docs.length > ceiling) break;
    }
    if (docs.length >= 2 && docs.length <= ceiling) shared.push({ label, docs });
  }
  // Most specific first: a phrase on two documents says more than one on ten.
  shared.sort(
    (a, b) =>
      a.docs.length - b.docs.length ||
      b.label.length - a.label.length ||
      a.label.localeCompare(b.label),
  );
  const byDoc = new Map<string, Array<{ label: string; slug: string; pieces: number }>>();
  for (const { label, docs } of shared)
    for (const from of docs)
      for (const to of docs)
        if (to !== from) {
          const list = byDoc.get(from) ?? [];
          list.push({ label, slug: to, pieces: docs.length });
          byDoc.set(from, list);
        }
  LINK_INDEX = {
    version: VERSION,
    byDoc,
    docsWithLinks: byDoc.size,
    labelsShared: shared.length,
    ms: Date.now() - t0,
  };
  return LINK_INDEX;
}

/** For the live check (/v1/admin/links): what the index holds. */
export function linkIndexStats(): {
  vocabulary: number;
  labelsShared: number;
  docsWithLinks: number;
  buildMs: number;
} {
  const ix = linkIndex();
  return {
    vocabulary: GRAPH_LABELS.length,
    labelsShared: ix.labelsShared,
    docsWithLinks: ix.docsWithLinks,
    buildMs: ix.ms,
  };
}

export interface SubjectLink {
  label: string;
  route: string;
  title: string;
}
export function subjectLinks(docId: string): SubjectLink[] {
  const out: SubjectLink[] = [];
  const usedLabels = new Set<string>();
  const usedTargets = new Set<string>();
  for (const l of linkIndex().byDoc.get(docId) ?? []) {
    // One link per phrase and per destination; more candidates than show,
    // since the page places only what its prose carries (site/links.ts).
    if (out.length >= 36 || usedLabels.has(l.label) || usedTargets.has(l.slug)) continue;
    const d = researchDoc(l.slug);
    const up = d ? null : UPLOADED.find((r) => r.doc === l.slug);
    if (!d && !up) continue;
    usedLabels.add(l.label);
    usedTargets.add(l.slug);
    out.push({
      label: l.label,
      route: `/p/${l.slug}`,
      title: (d?.title ?? up?.title ?? l.slug).replace(/^#\s*/, ""),
    });
  }
  return out;
}

/**
 * The record's concepts named in a text: each concept whose name appears as
 * a whole phrase. Used both ways — a document links the concepts it names,
 * and a concept's page lists the documents that name it.
 */
const nameRe = (name: string) =>
  new RegExp(
    `(^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`,
    "iu",
  );
export function conceptsNamedIn(text: string): Idea[] {
  return terms().filter((t) => t.title.length >= 5 && nameRe(t.title).test(text));
}
let UPLOAD_CONCEPTS = new Map<string, string[]>();
export function setUploadedConcepts(next: Map<string, string[]>): void {
  UPLOAD_CONCEPTS = next;
}
/** Every public document that names a concept, newest first. */
export function conceptUses(termId: string): Array<{ route: string; title: string; date: string }> {
  const t = terms().find((x) => x.id === termId);
  if (!t) return [];
  const re = nameRe(t.title);
  const out: Array<{ route: string; title: string; date: string }> = [];
  for (const d of publicResearch())
    if (re.test(d.body))
      out.push({ route: `/p/${d.id}`, title: d.title.replace(/^#\s*/, ""), date: d.date });
  for (const r of UPLOADED)
    if (r.doc && (UPLOAD_CONCEPTS.get(r.doc) ?? []).includes(termId))
      out.push({ route: r.route, title: r.title, date: r.date });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * A question one document leaves open that another answers, and a figure
 * one document gives that another gives for the same measure — matched by
 * the terms they share (site/links.ts sharedTerms: at least two, at least
 * 60% of the shorter), never by a model's opinion that they agree. The open
 * questions are the store's own (the questions each document raises) and
 * those kept from shown reads; the answers are documents' question headings
 * with the paragraph under them, and answers kept from shown reads; figures
 * come from shown reads only, since only a read says what a figure measures.
 */
export interface AnsweredElsewhere {
  question: string;
  answer: string;
  route: string;
  title: string;
  terms: string[];
}
export interface MeasuredElsewhere {
  figure: string;
  measures: string;
  other: string;
  otherMeasures: string;
  route: string;
  title: string;
  terms: string[];
}

let RELATED_CACHE: {
  version: number;
  shown: number;
  answers: Array<{ doc: string; q: string; a: string }>;
} | null = null;
function answerPool() {
  if (RELATED_CACHE && RELATED_CACHE.version === VERSION && RELATED_CACHE.shown === SHOWN.size)
    return RELATED_CACHE.answers;
  const answers: Array<{ doc: string; q: string; a: string }> = [];
  for (const d of publicResearch()) {
    const lines = d.body.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const h = /^#{2,4}\s+(.+\?)\s*$/.exec(lines[i] ?? "");
      if (!h) continue;
      let j = i + 1;
      while (j < lines.length && !(lines[j] ?? "").trim()) j++;
      const a = (lines[j] ?? "").trim();
      if (a && !/^(#|\||[-*+]\s|\d+[.)]\s)/.test(a))
        answers.push({ doc: d.id, q: (h[1] ?? "").replace(/[*_`]/g, ""), a });
    }
  }
  for (const { read, cards } of SHOWN.values())
    for (const c of cards)
      if (
        c.kind === "question_answered" &&
        c.status === "kept" &&
        typeof c.data.question === "string"
      )
        answers.push({
          doc: read.docId,
          q: c.data.question,
          a: typeof c.data.answer === "string" ? c.data.answer : c.span,
        });
  RELATED_CACHE = { version: VERSION, shown: SHOWN.size, answers };
  return answers;
}

const publicTitle = (id: string): string | null => {
  const d = researchDoc(id);
  if (d) return d.title.replace(/^#\s*/, "");
  const up = UPLOADED.find((r) => r.doc === id);
  return up ? up.title : null;
};

export function answeredElsewhere(docId: string): AnsweredElsewhere[] {
  const open = [
    ...STORE.questions.filter((q) => q.route === `/p/${docId}`).map((q) => q.title),
    ...[...(SHOWN.get(docId)?.cards ?? [])]
      .filter((c) => c.kind === "question_open" && c.status === "kept")
      .map((c) => (typeof c.data.question === "string" ? c.data.question : c.span)),
  ];
  const out: AnsweredElsewhere[] = [];
  const seen = new Set<string>();
  for (const q of open)
    for (const a of answerPool()) {
      if (a.doc === docId) continue;
      const terms = sharedTerms(q, a.q);
      const title = terms ? publicTitle(a.doc) : null;
      if (!terms || !title || seen.has(`${q}\u0000${a.doc}`)) continue;
      seen.add(`${q}\u0000${a.doc}`);
      out.push({
        question: q,
        answer: a.a,
        route: passageHref(a.doc, a.a.replace(/[*_`]/g, "")),
        title,
        terms,
      });
    }
  return out;
}

export function measuredElsewhere(docId: string): MeasuredElsewhere[] {
  const mine = (SHOWN.get(docId)?.cards ?? []).filter(
    (c) => c.kind === "figure" && c.status === "kept" && !c.data.rejected,
  );
  const out: MeasuredElsewhere[] = [];
  for (const f of mine)
    for (const { read, cards } of SHOWN.values()) {
      if (read.docId === docId) continue;
      const title = publicTitle(read.docId);
      if (!title) continue;
      for (const g of cards) {
        if (g.kind !== "figure" || g.status !== "kept" || g.data.rejected) continue;
        const terms = sharedTerms(String(f.data.measures ?? ""), String(g.data.measures ?? ""));
        if (!terms) continue;
        out.push({
          figure: String(f.data.figure ?? ""),
          measures: String(f.data.measures ?? ""),
          other: String(g.data.figure ?? ""),
          otherMeasures: String(g.data.measures ?? ""),
          route: passageHref(read.docId, g.span.replace(/\*\*|__/g, "")),
          title,
          terms,
        });
      }
    }
  return out;
}

export interface SharedSources {
  route: string;
  title: string;
  date: string;
  common: number;
}

/** Other public documents citing pages this one cites, newest first (a list
 *  order, never a ranking by how many). */
export function sharedSources(docId: string): SharedSources[] {
  const ix = sourceIndex();
  const counts = new Map<string, number>();
  for (const u of ix.byDoc.get(docId) ?? [])
    for (const other of ix.byUrl.get(u) ?? [])
      if (other !== docId) counts.set(other, (counts.get(other) ?? 0) + 1);
  const out: SharedSources[] = [];
  for (const [id, common] of counts) {
    const d = researchDoc(id);
    const up = d ? null : UPLOADED.find((r) => r.doc === id);
    if (!d && !up) continue;
    out.push({
      route: `/p/${id}`,
      title: (d?.title ?? up?.title ?? id).replace(/^#\s*/, ""),
      date: d?.date ?? up?.date ?? "",
      common,
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Articles published from the workspace (/admin/write) live in D1 and join
 * the store the same way: the article page, the Library, topics, feeds,
 * llms.txt and the sitemap all read them through article(), allArticles()
 * and libraryItems(). An article the store already holds is never shadowed.
 */
let PUBLISHED: Record<string, Article> = {};
let PUBLISHED_ROWS: LibraryItem[] = [];
export function setPublishedArticles(list: Array<{ article: Article; row: LibraryItem }>): void {
  const keep = list.filter((x) => !STORE.articles[x.article.slug] && !STORE.papers[x.article.slug]);
  const next = Object.fromEntries(keep.map((x) => [x.article.slug, x.article]));
  if (JSON.stringify(next) !== JSON.stringify(PUBLISHED)) VERSION++;
  PUBLISHED = next;
  PUBLISHED_ROWS = keep.map((x) => x.row);
}

/** Bumped whenever the D1 overlays change, so derived lookups rebuild. */
let VERSION = 0;
export const storeVersion = (): number => VERSION;

export const questions = (): DerivedRow[] =>
  READ_ROWS.questions.length ? [...READ_ROWS.questions, ...STORE.questions] : STORE.questions;
export const keyFigures = (): DerivedRow[] =>
  ENTRIES.figures.length || READ_ROWS.figures.length
    ? [...ENTRIES.figures, ...READ_ROWS.figures, ...STORE.figures]
    : STORE.figures;
export const terms = (): Idea[] =>
  ENTRIES.terms.length ? [...STORE.terms, ...ENTRIES.terms] : STORE.terms;
export const problems = (): Idea[] =>
  ENTRIES.problems.length ? [...STORE.problems, ...ENTRIES.problems] : STORE.problems;
/** Whether an idea's source document may be named and linked publicly: not
 *  when it is a held document (stored, never served — and never pointed at). */
export function ideaSourcePublic(it: Pick<Idea, "docRoute">): boolean {
  const id = /^\/p\/([^/#?]+)/.exec(it.docRoute ?? "")?.[1];
  return !id || STORE.research[id]?.visibility !== "held";
}
/** A standard term the site relies on and did not coin (content/glossary.json). */
export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  definition: string;
  source: { name: string; url: string };
  /** How this site uses the term. */
  use: string;
  /** The site's theories that build on it. */
  builds: Array<{ route: string; label: string }>;
  /** Every public piece whose prose uses the term or an alias. */
  appears: Array<{ route: string; title: string; kind: string }>;
}

/** Terms we use, A to Z. */
export const glossary = (): GlossaryTerm[] =>
  [...(STORE.glossary ?? [])].sort((a, b) => a.term.localeCompare(b.term));
export const glossaryTerm = (id: string): GlossaryTerm | null =>
  (STORE.glossary ?? []).find((g) => g.id === id) ?? null;
export const term = (id: string): Idea | null => terms().find((t) => t.id === id) ?? null;
export const problem = (id: string): Idea | null => problems().find((t) => t.id === id) ?? null;

/**
 * Concepts, open problems and key figures added from the workspace live in
 * D1 (record_entries) and join the store's lists here, with their Library
 * rows, the same way published articles do.
 */
export interface EntryOverlay {
  terms: Idea[];
  problems: Idea[];
  figures: DerivedRow[];
  rows: LibraryItem[];
}
let ENTRIES: EntryOverlay = { terms: [], problems: [], figures: [], rows: [] };
export function setRecordEntries(next: EntryOverlay): void {
  const known = new Set([...STORE.terms, ...STORE.problems].map((i) => i.route));
  const keep: EntryOverlay = {
    terms: next.terms.filter((i) => !known.has(i.route)),
    problems: next.problems.filter((i) => !known.has(i.route)),
    figures: next.figures,
    rows: next.rows.filter((r) => !known.has(r.route)),
  };
  if (JSON.stringify(keep) !== JSON.stringify(ENTRIES)) VERSION++;
  ENTRIES = keep;
}
/**
 * What a read found and the author put on the page (docs/read-it.md): per
 * document, the kept cards of its shown read, from D1 (reads, derivations).
 * Never for a held document: this accessor is where that is enforced.
 */
let SHOWN = new Map<string, ShownRead>();
let READ_ROWS: { figures: DerivedRow[]; questions: DerivedRow[] } = { figures: [], questions: [] };
export function setShownReads(list: ShownRead[]): void {
  SHOWN = new Map(list.map((s) => [s.read.docId, s]));
  const next = readRows();
  if (JSON.stringify(next) !== JSON.stringify(READ_ROWS)) VERSION++;
  READ_ROWS = next;
}

/** A shown read's kept figures and unanswered questions, as the Library,
 *  search and topic rows the store's own derived lists use — each linking to
 *  its passage. Only for a document that is itself public. */
function readRows(): { figures: DerivedRow[]; questions: DerivedRow[] } {
  const figures: DerivedRow[] = [];
  const questions: DerivedRow[] = [];
  const plain = (t: string) =>
    t
      .replace(/\*\*|__/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const seen = new Set(
    [...STORE.figures, ...STORE.questions].map((r) => plain(r.title).toLowerCase()),
  );
  for (const { read, cards } of SHOWN.values()) {
    const doc = researchDoc(read.docId);
    const up = doc ? null : UPLOADED.find((r) => r.doc === read.docId);
    if (!doc && !up) continue;
    const base = {
      topic: doc?.topic ?? up?.topic ?? "",
      date: doc?.date ?? up?.date ?? "",
      dek: (doc?.title ?? up?.title ?? "").replace(/^#\s*/, ""),
      stat: "",
    };
    for (const c of cards) {
      if (c.status !== "kept" || c.origin === "shape") continue;
      const title = plain(
        c.kind === "question_open" && typeof c.data.question === "string"
          ? c.data.question
          : c.span,
      );
      if (seen.has(title.toLowerCase())) continue;
      const route = passageHref(read.docId, title);
      if (c.kind === "figure" && !c.data.rejected && typeof c.data.figure === "string") {
        seen.add(title.toLowerCase());
        figures.push({ ...base, route, kind: "Figure", title, v: c.data.figure });
      } else if (c.kind === "question_open") {
        seen.add(title.toLowerCase());
        questions.push({
          ...base,
          route: passageHref(read.docId, plain(c.span)),
          kind: "Question",
          title,
        });
      }
    }
  }
  return { figures, questions };
}
export const shownRead = (docId: string): ShownRead | null =>
  anyResearchDoc(docId) && !researchDoc(docId) ? null : (SHOWN.get(docId) ?? null);

/** A piece's chosen cover, by its address without the leading slash. */
export const coverSpec = (key: string): Record<string, unknown> | null =>
  STORE.covers?.[key] ?? null;

export const timeline = (topic: string): TimelineWork[] => STORE.timeline[topic] ?? [];
export const verifiedQuoteCount = (): number => STORE.verified.quotes;

/** A hand-built page by its route ("/about", "/concepts/cpai"…). */
export const staticPage = (route: string): StaticPage | null => {
  const p = STORE.pages[route];
  return p && !p.private ? p : null;
};

/** Projects are private (README §Rules): their pages are for Admin only, and
 *  this is the one accessor that returns them. */
export const privatePage = (route: string): StaticPage | null => {
  const p = STORE.pages[route];
  return p?.private ? p : null;
};

export const articleExtras = (slug: string): ArticleExtras => STORE.articleExtras[slug] ?? {};

/** A research prompt's text — the fenced block of content/prompts/<name>.md. */
export const essayContract = (): string => STORE.contract ?? "";

export const researchPrompt = (name: string): string | null => STORE.prompts?.[name] ?? null;
