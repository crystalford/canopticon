// The catalog (2026-12-01): every public piece of every type as one list of
// items, each with its type, field, tags and collections. The Library, every
// section page, the field and tag pages and News read it through the listing
// engine (pages/listing.ts), so a list cannot drift from another. Built once
// per store version; the overlays (published uploads and articles, record
// entries, shown reads) change the version.

import {
  type DerivedRow,
  type LibraryItem,
  allMethods,
  allProbes,
  allProposals,
  article,
  glossary,
  keyFigures,
  libraryItems,
  questions,
  storeVersion,
  theory,
} from "./content/store";
import { seriesPapers } from "./data";
import {
  type Entry,
  entryOfItem,
  entryOfMethod,
  entryOfProbe,
  entryOfProposal,
  entryOfTheory,
  firstSentence,
} from "./pages/entry";
import type { CollectionId, TypeId } from "./types";

export interface Item {
  route: string;
  type: TypeId;
  title: string;
  /** ISO date; "" where a piece has none (standard terms). */
  date: string;
  /** One of the seven fields; none for probes without a theory and for
   *  standard terms. */
  field?: string | undefined;
  tags: string[];
  collections: CollectionId[];
  /** A probe's form, or a report's kind of document. */
  form?: string | undefined;
  /** A probe's stage. */
  stage?: string | undefined;
  minutes?: number | undefined;
  /** Searched by the page's filter box with the title. */
  dek: string;
  entry: Entry;
  /** Key figures: the figure itself. */
  figure?: string | undefined;
  dateLabel?: string | undefined;
}

const typeOfRow = (r: LibraryItem): TypeId | null => {
  switch (r.kind) {
    case "Theory":
      return "theory";
    case "Essay":
    case "Paper":
    case "Article":
      return "essay";
    case "Brief":
      return "brief";
    case "Research":
      return r.shelf === "investigation" ? "investigation" : "report";
    case "Concept":
      return "term";
    case "Open problem":
      return "question";
    default:
      return null;
  }
};

/** A report's kind of document, in the words the Library has used. */
export const reportKind = (sub: string | undefined): string => {
  const k = sub || "Research";
  return k === "Research" ? "Other report" : /^Evidence only/.test(k) ? "Evidence only" : k;
};

function collectionsOf(route: string, mcluhan: Set<string>): CollectionId[] {
  const [, section, slug = ""] = route.split("/");
  const out: CollectionId[] = [];
  if (section === "articles") {
    const a = article(slug);
    if (a && (a.news === true || a.news === "true")) out.push("news");
    if (a?.series === "checked") out.push("checked");
  }
  if (section === "papers" && mcluhan.has(slug)) out.push("mcluhan");
  return out;
}

function fromRow(r: LibraryItem, mcluhan: Set<string>): Item | null {
  const type = typeOfRow(r);
  if (!type) return null;
  const slug = r.route.split("/")[2] ?? "";
  const t = type === "theory" ? theory(slug) : null;
  return {
    route: r.route,
    type,
    title: r.title,
    date: t ? (t.revised ?? t.date) : r.date,
    field: r.topic && r.topic !== "Other" ? r.topic : undefined,
    tags: r.tags ?? [],
    collections: collectionsOf(r.route, mcluhan),
    form: type === "report" || type === "investigation" ? reportKind(r.sub) : undefined,
    minutes: r.min || undefined,
    dek: r.dek ?? "",
    entry: t ? entryOfTheory(t) : entryOfItem(r),
  };
}

function fromDerived(d: DerivedRow): Item {
  const type: TypeId = d.kind === "Figure" ? "figure" : "asked";
  return {
    route: d.route,
    type,
    title: d.title,
    date: d.date,
    field: d.topic && d.topic !== "Other" ? d.topic : undefined,
    tags: [],
    collections: [],
    dek: d.dek ?? "",
    figure: d.v,
    dateLabel: d.dateLabel,
    entry: {
      route: d.route,
      type: type === "figure" ? "Key figure" : "Question asked",
      topic: d.topic,
      date: d.date,
      title: d.title,
      sentence: d.dek ? firstSentence(d.dek) : "",
      facts: d.topic ?? "",
      subject: { route: d.route, kind: d.kind, title: d.title, topic: d.topic },
    },
  };
}

const tagsOf = (x: unknown): string[] => {
  const t = (x as { tags?: unknown }).tags;
  return Array.isArray(t) ? t.filter((s): s is string => typeof s === "string") : [];
};

let cache: { v: number; signedIn: boolean; items: Item[] } | null = null;

/** Every public piece as an item, newest first. Investigations, key figures
 *  and the questions documents ask are here too; the listing decides when
 *  to show them (types.ts `inAll`). */
export function catalog(opts: { signedIn?: boolean } = {}): Item[] {
  const signedIn = opts.signedIn ?? false;
  const v = storeVersion();
  if (cache && cache.v === v && cache.signedIn === signedIn) return cache.items;
  const mcluhan = new Set(seriesPapers().map((s) => s.paper.slug));
  // A theory's tags, for the methods built on it.
  const rowTags = new Map(libraryItems().map((r) => [r.route, r.tags ?? []]));
  const items: Item[] = [
    ...libraryItems().flatMap((r) => fromRow(r, mcluhan) ?? []),
    ...allMethods().map((m): Item => {
      const t = theory(m.theory);
      return {
        route: `/methods/${m.slug}`,
        type: "method",
        title: m.title,
        date: m.date,
        field: t?.topic,
        tags: rowTags.get(`/theories/${m.theory}`) ?? [],
        collections: [],
        dek: m.dek,
        entry: entryOfMethod(m),
      };
    }),
    ...allProposals().map(
      (p): Item => ({
        route: `/proposals/${p.slug}`,
        type: "proposal",
        title: p.title,
        date: p.revised ?? p.date,
        field: p.topic,
        tags: tagsOf(p),
        collections: [],
        dek: p.dek,
        entry: entryOfProposal(p),
      }),
    ),
    ...allProbes().map((p): Item => {
      const t = p.theory ? theory(p.theory) : null;
      return {
        route: `/probes/${p.slug}`,
        type: "probe",
        title: p.title,
        date: p.date,
        field: t?.topic,
        tags: [],
        collections: [],
        form: p.form,
        stage: p.stage,
        dek: p.dek,
        entry: entryOfProbe(p),
      };
    }),
    ...glossary().map(
      (g): Item => ({
        route: `/glossary/${g.id}`,
        type: "standard",
        title: g.term,
        date: "",
        tags: [],
        collections: [],
        dek: g.definition,
        entry: {
          route: `/glossary/${g.id}`,
          type: "Term used",
          date: "",
          title: g.term,
          sentence: firstSentence(g.definition),
          facts: `From ${g.source.name}`,
          subject: { route: `/glossary/${g.id}`, kind: "Concept", title: g.term },
        },
      }),
    ),
    ...questions().map(fromDerived),
    ...keyFigures().map(fromDerived),
  ].sort((a, b) => b.date.localeCompare(a.date));
  cache = { v, signedIn, items };
  return items;
}
