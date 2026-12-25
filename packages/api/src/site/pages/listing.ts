// The listing engine (2026-12-01): one page for every list on the site. The
// Library is the catalog with every filter down the side; a section page
// (Theories, Research, Probes …), a collection (News, Checked), a field and
// a tag are the same list with something already chosen, and a compact bar
// of filters instead of the side. Every filter, sort and view is a link or a
// plain GET form, so each view has an address and the page is whole without
// JavaScript. Lists are finite: fifty rows or forty-eight cards a page.

import { type Item, catalog } from "../catalog";
import { fieldOf, fields, oldTopics } from "../content/store";
import { type ShellArgs, countLine, esc, pageHead, shell } from "../layout";
import { topicSlug } from "../theme";
import {
  COLLECTION_LIST,
  type CollectionId,
  type Crumb,
  SECTION_LIST,
  type SectionId,
  TYPE_LIST,
  type TypeId,
  placeTabs,
  sectionDef,
  typeDef,
  typesOf,
} from "../types";
import { entryCard, entryDate, entryRow } from "./entry";

export type Facet = "type" | "field" | "tag" | "collection" | "form" | "stage" | "len";

export interface ListQuery {
  type?: string | undefined;
  field?: string | undefined;
  tag?: string | undefined;
  in?: string | undefined;
  form?: string | undefined;
  stage?: string | undefined;
  len?: string | undefined;
  sort?: string | undefined;
  view?: string | undefined;
  q?: string | undefined;
  page?: string | undefined;
  /** Older addresses: ?kind= (a group or member), ?topic= (a field or an
   *  old topic), ?sub= (a report's kind of document). */
  kind?: string | undefined;
  topic?: string | undefined;
  sub?: string | undefined;
  /** "all": show every tag in the side filters. */
  tags?: string | undefined;
}

export interface Preset {
  /** The address the filters link back to. */
  base: string;
  title: string;
  dek: string;
  trail: Crumb[];
  follow?: { follow?: string; rss?: string; label?: string };
  /** The types this page lists; omitted, every type. */
  types?: TypeId[];
  /** Chosen when the address names no type. */
  defaultType?: TypeId;
  fixed?: { field?: string; tag?: string; collection?: CollectionId };
  facets: Facet[];
  layout: "rail" | "bar";
  view: "cards" | "rows";
  /** Words for the count: "theory", "theories". */
  one: string;
  many: string;
  /** Under the header (a field's tags, the lexicon's contents). */
  headAfter?: string;
  /** After the list (the theories' grading key). */
  after?: string;
  searchLabel?: string;
  shell: Pick<ShellArgs, "title" | "description" | "path" | "nav" | "head">;
}

/** Older ?kind= values (from before the type table) and section ids. */
const KIND_PARAM: Record<string, string> = {
  Theory: "theory",
  Paper: "essay",
  Writing: "essays",
  Article: "essay",
  Essay: "essay",
  Essays: "essays",
  Brief: "brief",
  Research: "research",
  Report: "report",
  Investigation: "investigation",
  Terms: "term",
  Concept: "term",
  Ideas: "term",
  Open: "question",
  "Open problem": "question",
  Question: "asked",
  Figure: "figure",
};

const INSIDE: TypeId[] = ["figure", "asked"];
const isType = (s: string): s is TypeId => TYPE_LIST.some((t) => t.id === s);
const isSection = (s: string): s is SectionId => SECTION_LIST.some((t) => t.id === s);

const SORTS = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "az", label: "A–Z" },
  { id: "short", label: "Shortest read" },
  // The author's marks live in his browser (site.js lifts the marked rows to
  // the top), so this sends the whole list newest first on one page.
  { id: "useful", label: "Marked useful", author: true },
] as const satisfies ReadonlyArray<{ id: string; label: string; author?: boolean }>;

const LENGTHS: Array<[string, string]> = [
  ["short", "Under 10 min"],
  ["long", "10 min or more"],
];

interface State {
  type: string; // "" | TypeId | SectionId
  field: string;
  tag: string;
  collection: string;
  form: string;
  stage: string;
  len: string;
  sort: string;
  view: "cards" | "rows";
  q: string;
  page: number;
  tagsAll: boolean;
}

/** Field names by slug, old topics landing on their field. */
function fieldBySlug(): Map<string, string> {
  const m = new Map(fields().map((f) => [topicSlug(f.name), f.name]));
  for (const old of oldTopics()) if (!m.has(topicSlug(old))) m.set(topicSlug(old), fieldOf(old));
  return m;
}

function readState(p: Preset, q: ListQuery, items: Item[], signedIn: boolean): State {
  const asked = q.type || (q.kind ? (KIND_PARAM[q.kind] ?? "") : "");
  const allowed = (t: string) =>
    (isType(t) && (!p.types || p.types.includes(t))) ||
    (isSection(t) && (!p.types || typesOf(t).some((x) => p.types?.includes(x.id))));
  let type = asked && allowed(asked) ? asked : (p.defaultType ?? "");
  // A section page's own section is the same as choosing nothing.
  if (p.types && isSection(type) && typesOf(type).every((x) => p.types?.includes(x.id))) type = "";
  const fieldName =
    q.field || q.topic ? fieldBySlug().get(topicSlug(q.field || q.topic || "")) : "";
  const tagNames = new Map(items.flatMap((i) => i.tags).map((t) => [topicSlug(t), t]));
  const tag = q.tag ? (tagNames.get(topicSlug(q.tag)) ?? "") : "";
  const collection = COLLECTION_LIST.some((c) => c.id === q.in) ? (q.in as string) : "";
  const sort = SORTS.some((s) => s.id === q.sort && (!("author" in s) || signedIn))
    ? (q.sort as string)
    : "newest";
  const view = q.view === "cards" || q.view === "rows" ? q.view : p.view;
  return {
    type,
    field: fieldName ?? "",
    tag,
    collection,
    form: (q.form || (type === "report" ? q.sub : "") || "").slice(0, 80),
    stage: (q.stage ?? "").slice(0, 40),
    len: q.len === "short" || q.len === "long" ? q.len : "",
    sort,
    view,
    q: (q.q ?? "").trim().slice(0, 200),
    page: Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1),
    tagsAll: q.tags === "all",
  };
}

/** Whether an item passes the type choice. Nothing chosen shows a section
 *  page's own types, or, elsewhere, what the Library counts in All. */
function typeOk(it: Item, type: string, p: Preset): boolean {
  if (isType(type)) return it.type === type;
  if (isSection(type)) return typeDef(it.type).section === type && !INSIDE.includes(it.type);
  if (p.types) return !INSIDE.includes(it.type);
  return typeDef(it.type).inAll;
}

function passes(it: Item, s: State, p: Preset, except?: Facet): boolean {
  if (except !== "type" && !typeOk(it, s.type, p)) return false;
  if (except !== "field" && s.field && it.field !== s.field) return false;
  if (except !== "tag" && s.tag && !it.tags.includes(s.tag)) return false;
  if (except !== "collection" && s.collection && !it.collections.includes(s.collection as never))
    return false;
  if (except !== "form" && s.form && it.form !== s.form) return false;
  if (except !== "stage" && s.stage && it.stage !== s.stage) return false;
  if (except !== "len" && s.len) {
    if (!it.minutes) return false;
    if (s.len === "short" ? it.minutes >= 10 : it.minutes < 10) return false;
  }
  if (
    s.q &&
    !`${it.title} ${it.dek} ${it.field ?? ""} ${it.tags.join(" ")}`
      .toLowerCase()
      .includes(s.q.toLowerCase())
  )
    return false;
  return true;
}

const SORT_CMP: Record<string, (a: Item, b: Item) => number> = {
  newest: (a, b) => b.date.localeCompare(a.date),
  oldest: (a, b) => (a.date || "9").localeCompare(b.date || "9"),
  az: (a, b) => a.title.localeCompare(b.title),
  short: (a, b) => (a.minutes || 999) - (b.minutes || 999),
  useful: (a, b) => b.date.localeCompare(a.date),
};

function countBy<K>(list: Item[], key: (i: Item) => K | K[] | undefined): Map<K, number> {
  const m = new Map<K, number>();
  for (const i of list) {
    const k = key(i);
    for (const v of Array.isArray(k) ? k : k === undefined ? [] : [k])
      m.set(v, (m.get(v) ?? 0) + 1);
  }
  return m;
}

export function renderListing(
  p: Preset,
  query: ListQuery,
  opts: { signedIn?: boolean } = {},
): string {
  const signedIn = opts.signedIn ?? false;
  const scope = catalog({ signedIn }).filter(
    (it) =>
      (!p.types || p.types.includes(it.type)) &&
      (!p.fixed?.field || it.field === p.fixed.field) &&
      (!p.fixed?.tag || it.tags.includes(p.fixed.tag)) &&
      (!p.fixed?.collection || it.collections.includes(p.fixed.collection)),
  );
  const s = readState(p, query, scope, signedIn);

  const href = (o: Partial<State> = {}, keepPage = false): string => {
    const n = { ...s, ...o };
    const sp = new URLSearchParams();
    if (n.type && n.type !== (p.defaultType ?? "")) sp.set("type", n.type);
    if (!n.type && p.defaultType) sp.set("type", "all");
    if (n.field) sp.set("field", topicSlug(n.field));
    if (n.tag) sp.set("tag", topicSlug(n.tag));
    if (n.collection) sp.set("in", n.collection);
    if (n.form) sp.set("form", n.form);
    if (n.stage) sp.set("stage", n.stage);
    if (n.len) sp.set("len", n.len);
    if (n.sort !== "newest") sp.set("sort", n.sort);
    if (n.view !== p.view) sp.set("view", n.view);
    if (n.q) sp.set("q", n.q);
    if (n.tagsAll) sp.set("tags", "all");
    if (keepPage && n.page > 1) sp.set("page", String(n.page));
    const str = sp.toString();
    return `${p.base}${str ? `?${str}` : ""}`;
  };
  // "type=all" on a page with a default type means All.
  if (query.type === "all") s.type = "";

  const list = scope.filter((it) => passes(it, s, p)).sort(SORT_CMP[s.sort] ?? SORT_CMP.newest);
  const per = s.sort === "useful" ? Math.max(1, list.length) : s.view === "cards" ? 48 : 50;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const page = Math.min(pages, s.page);
  const slice = list.slice((page - 1) * per, page * per);

  // ---- the filters -------------------------------------------------------
  const without = (f: Facet) => scope.filter((it) => passes(it, s, p, f));
  const link = (label: string, count: number, on: boolean, to: string, cls = "") =>
    `<a href="${esc(to)}" class="fopt${cls}" aria-current="${on}"><span>${esc(label)}</span><span class="n">${count}</span></a>`;

  // Type: sections with their types (rail), or the page's own types (bar).
  const tPool = without("type");
  const tCount = countBy(tPool, (i) => i.type);
  const secCount = (id: SectionId) =>
    tPool.filter((i) => typeDef(i.type).section === id && !INSIDE.includes(i.type)).length;
  const allCount = tPool.filter((i) => typeOk(i, "", p)).length;
  const pageTypes = (p.types ?? TYPE_LIST.map((t) => t.id)).filter((t) => tCount.get(t));

  const typeRail = (): string => {
    const rows = SECTION_LIST.flatMap((sec) => {
      const own = typesOf(sec.id).filter((t) => !INSIDE.includes(t.id) && tCount.get(t.id));
      if (!own.length) return [];
      const head =
        own.length > 1
          ? link(
              sec.name,
              secCount(sec.id),
              s.type === sec.id,
              href({ type: s.type === sec.id ? "" : sec.id, form: "", stage: "", page: 1 }),
            )
          : link(
              sec.name,
              tCount.get(own[0]?.id as TypeId) ?? 0,
              s.type === own[0]?.id,
              href({
                type: s.type === own[0]?.id ? "" : (own[0]?.id as string),
                form: "",
                stage: "",
                page: 1,
              }),
            );
      const subs =
        own.length > 1 && (s.type === sec.id || own.some((t) => t.id === s.type))
          ? own
              .map((t) =>
                link(
                  t.many,
                  tCount.get(t.id) ?? 0,
                  s.type === t.id,
                  href({ type: s.type === t.id ? sec.id : t.id, form: "", page: 1 }),
                  " sub",
                ),
              )
              .join("")
          : "";
      return [head + subs];
    });
    const inside = INSIDE.filter((t) => tCount.get(t))
      .map((t) =>
        link(
          typeDef(t).many,
          tCount.get(t) ?? 0,
          s.type === t,
          href({ type: s.type === t ? "" : t, page: 1 }),
        ),
      )
      .join("");
    return `<div class="fgrp"><h2 class="fh">Type</h2>${link("Everything", allCount, !s.type, href({ type: "", form: "", stage: "", page: 1 }))}${rows.join("")}</div>${inside ? `<div class="fgrp"><h2 class="fh">Inside the documents</h2>${inside}</div>` : ""}`;
  };

  const typeSeg = (): string => {
    if (!show("type") || !p.types || pageTypes.length < 2) return "";
    const opts2 = [
      `<a href="${esc(href({ type: "", form: "", page: 1 }))}" aria-current="${!s.type}">All<span class="n">${allCount}</span></a>`,
      ...pageTypes.map(
        (t) =>
          `<a href="${esc(href({ type: t, form: "", page: 1 }))}" aria-current="${s.type === t}">${esc(typeDef(t).many)}<span class="n">${tCount.get(t) ?? 0}</span></a>`,
      ),
    ];
    return `<div role="tablist" aria-label="Type" class="seg">${opts2.join("")}</div>`;
  };

  // A facet's values with counts, given how to read them off an item.
  const facetValues = (f: Facet, key: (i: Item) => string | string[] | undefined) =>
    [...countBy(without(f), key)].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const fieldOrder = fields().map((f) => f.name);
  const fieldVals = facetValues("field", (i) => i.field).sort(
    (a, b) => fieldOrder.indexOf(a[0]) - fieldOrder.indexOf(b[0]),
  );
  const tagVals = facetValues("tag", (i) => i.tags);
  const colVals = facetValues("collection", (i) => i.collections);
  const formVals = facetValues("form", (i) => i.form);
  const stageVals = facetValues("stage", (i) => i.stage).sort(
    (a, b) =>
      ["Seed", "Draft", "Finished"].indexOf(a[0]) - ["Seed", "Draft", "Finished"].indexOf(b[0]),
  );
  const lenPool = without("len");
  const lenVals = LENGTHS.map(
    ([id, label]) =>
      [
        id,
        label,
        lenPool.filter((i) => i.minutes && (id === "short" ? i.minutes < 10 : i.minutes >= 10))
          .length,
      ] as const,
  ).filter(([, , n]) => n);

  const show = (f: Facet) => p.facets.includes(f);
  const formName =
    s.type === "report" || s.type === "investigation" || s.type === "research"
      ? "Kind of report"
      : "Form";
  const probes = p.types?.includes("probe") || s.type === "probe" || s.type === "probes";
  const offerForm =
    show("form") && formVals.length > 1 && (probes || ["report", "investigation"].includes(s.type));

  type Group = {
    key: Facet;
    title: string;
    current: string;
    values: Array<[string, string, number]>;
    set: (v: string) => Partial<State>;
  };
  // Off a section page (a field, a tag, a collection), the type is a menu.
  const typeMenu = show("type") && !p.types && p.layout === "bar";
  const groups: Group[] = [
    ...(typeMenu && pageTypes.length > 1
      ? [
          {
            key: "type" as Facet,
            title: "Type",
            current: isType(s.type) ? s.type : "",
            values: pageTypes.map(
              (t) => [t, typeDef(t).many, tCount.get(t) ?? 0] as [string, string, number],
            ),
            set: (v: string) => ({ type: v }),
          },
        ]
      : []),
    ...(show("field") && fieldVals.length > (p.layout === "bar" ? 1 : 0)
      ? [
          {
            key: "field" as Facet,
            title: "Subject",
            current: s.field,
            values: fieldVals.map(([v, n]) => [v, v, n] as [string, string, number]),
            set: (v: string) => ({ field: v }),
          },
        ]
      : []),
    ...(show("collection") && colVals.length
      ? [
          {
            key: "collection" as Facet,
            title: "Collection",
            current: s.collection,
            values: colVals.map(
              ([v, n]) =>
                [v, COLLECTION_LIST.find((c) => c.id === v)?.name ?? v, n] as [
                  string,
                  string,
                  number,
                ],
            ),
            set: (v: string) => ({ collection: v }),
          },
        ]
      : []),
    ...(offerForm
      ? [
          {
            key: "form" as Facet,
            title: formName,
            current: s.form,
            values: formVals.map(([v, n]) => [v, v, n] as [string, string, number]),
            set: (v: string) => ({ form: v }),
          },
        ]
      : []),
    ...(show("stage") && probes && stageVals.length > 1
      ? [
          {
            key: "stage" as Facet,
            title: "Stage",
            current: s.stage,
            values: stageVals.map(([v, n]) => [v, v, n] as [string, string, number]),
            set: (v: string) => ({ stage: v }),
          },
        ]
      : []),
    ...(show("tag") && tagVals.length
      ? [
          {
            key: "tag" as Facet,
            title: "Tag",
            current: s.tag,
            values: tagVals.map(([v, n]) => [v, v, n] as [string, string, number]),
            set: (v: string) => ({ tag: v }),
          },
        ]
      : []),
    ...(show("len") && lenVals.length > 1
      ? [
          {
            key: "len" as Facet,
            title: "Length",
            current: s.len,
            values: lenVals.map(([id, l, n]) => [id, l, n] as [string, string, number]),
            set: (v: string) => ({ len: v }),
          },
        ]
      : []),
  ];

  const TAGS_SHOWN = 10;
  const railGroup = (g: Group) => {
    let vals = g.values;
    let more = "";
    if (g.key === "tag" && !s.tagsAll && vals.length > TAGS_SHOWN) {
      const shown = vals.slice(0, TAGS_SHOWN);
      if (s.tag && !shown.some(([v]) => v === s.tag))
        shown.push(...vals.filter(([v]) => v === s.tag));
      more = `<a href="${esc(href({ tagsAll: true }))}" class="fmore">${vals.length - TAGS_SHOWN} more tags</a>`;
      vals = shown;
    }
    return `<div class="fgrp"><h2 class="fh">${esc(g.title)}</h2>${vals
      .map(([v, label, n]) =>
        link(label, n, g.current === v, href({ ...g.set(g.current === v ? "" : v), page: 1 })),
      )
      .join("")}${more}</div>`;
  };

  const barGroup = (g: Group) =>
    `<details class="fdd"><summary><span class="fdd-l">${esc(g.title)}</span><span class="fdd-v">${esc(
      g.current ? (g.values.find(([v]) => v === g.current)?.[1] ?? g.current) : "All",
    )}</span></summary><div class="fdd-p">${link("All", g.key === "type" ? allCount : without(g.key).length, !g.current, href({ ...g.set(""), page: 1 }))}${g.values
      .map(([v, label, n]) => link(label, n, g.current === v, href({ ...g.set(v), page: 1 })))
      .join("")}</div></details>`;

  // What is chosen, each with a way to drop it.
  const chosen: Array<[string, Partial<State>]> = [
    ...(s.type && !p.defaultType && !(p.layout === "bar" && p.types && pageTypes.length > 1)
      ? [
          [
            isType(s.type)
              ? typeDef(s.type).many
              : isSection(s.type)
                ? sectionDef(s.type).name
                : s.type,
            { type: "" },
          ] as [string, Partial<State>],
        ]
      : []),
    ...(s.field ? [[s.field, { field: "" }] as [string, Partial<State>]] : []),
    ...(s.collection
      ? [
          [
            COLLECTION_LIST.find((c) => c.id === s.collection)?.name ?? s.collection,
            { collection: "" },
          ] as [string, Partial<State>],
        ]
      : []),
    ...(s.form ? [[s.form, { form: "" }] as [string, Partial<State>]] : []),
    ...(s.stage ? [[s.stage, { stage: "" }] as [string, Partial<State>]] : []),
    ...(s.tag ? [[s.tag, { tag: "" }] as [string, Partial<State>]] : []),
    ...(s.len
      ? [
          [LENGTHS.find(([id]) => id === s.len)?.[1] ?? s.len, { len: "" }] as [
            string,
            Partial<State>,
          ],
        ]
      : []),
    ...(s.q ? [[`“${s.q}”`, { q: "" }] as [string, Partial<State>]] : []),
  ];
  const chips = chosen.length
    ? `<div class="applied">${chosen
        .map(
          ([label, drop]) =>
            `<a href="${esc(href({ ...drop, page: 1 }))}" class="achip">${esc(label)}<span aria-hidden="true">×</span><span class="vh"> (remove)</span></a>`,
        )
        .join(
          "",
        )}${chosen.length > 1 ? `<a href="${esc(p.base)}" class="aclear">Clear all</a>` : ""}</div>`
    : "";

  const anyMinutes = list.some((i) => i.minutes);
  const sortLinks = SORTS.filter(
    (o) => (o.id !== "short" || anyMinutes) && (!("author" in o) || signedIn),
  )
    .map(
      (o) =>
        `<a href="${esc(href({ sort: o.id, page: 1 }))}" aria-current="${s.sort === o.id}">${o.label}</a>`,
    )
    .join("");
  const viewSeg = `<span class="seg sm" aria-label="View"><a href="${esc(href({ view: "cards", page: 1 }))}" aria-current="${s.view === "cards"}">Cards</a><a href="${esc(href({ view: "rows", page: 1 }))}" aria-current="${s.view === "rows"}">Rows</a></span>`;
  const countWords =
    isType(s.type) && !p.types?.every((t) => t === s.type)
      ? [typeDef(s.type).one.toLowerCase(), typeDef(s.type).many.toLowerCase()]
      : [p.one, p.many];
  const listHead = `<div class="lst-h"><span class="lst-n">${list.length} ${list.length === 1 ? countWords[0] : countWords[1]}</span><span class="lib-sort"><span class="l">Sort</span>${sortLinks}</span>${viewSeg}</div>`;

  const hidden = Object.entries({
    type: query.type === "all" ? "all" : s.type && s.type !== p.defaultType ? s.type : "",
    field: s.field ? topicSlug(s.field) : "",
    tag: s.tag ? topicSlug(s.tag) : "",
    in: s.collection,
    form: s.form,
    stage: s.stage,
    len: s.len,
    sort: s.sort === "newest" ? "" : s.sort,
    view: s.view === p.view ? "" : s.view,
  })
    .filter(([, v]) => v)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}" />`)
    .join("");
  const searchBox = `<form class="lib-search" role="search" method="get" action="${esc(p.base)}"><span aria-hidden="true">⌕</span>${hidden}<input type="search" name="q" value="${esc(s.q)}" placeholder="${esc(p.searchLabel ?? `Filter ${p.many} by title, summary or tag`)}" aria-label="${esc(`Filter ${p.many}`)}" data-search-input /></form>`;

  // ---- the list ------------------------------------------------------------
  const rowOf = (it: Item) => {
    if (it.type === "figure")
      return `<div class="lib-row"><span style="min-width:0"><a href="${esc(it.route)}" class="lib-t">${esc(it.title)}</a>${it.entry.sentence ? `<span class="er-h">${esc(it.entry.sentence)}</span>` : ""}</span><span class="e-meta lib-f"><span>${esc(it.field ?? "")}</span></span><span class="lib-r"><span class="lib-metric">${esc(it.figure ?? "")}</span><span class="lib-ml">${esc(it.dateLabel ?? "")}</span></span></div>`;
    if (it.type === "asked")
      return `<div class="lib-row"><span style="min-width:0"><a href="${esc(it.route)}" class="lib-t">${esc(it.title)}</a></span><span class="e-meta lib-f"><span>Asked by the research</span><span>${esc(it.field ?? "")}</span><span>${esc(it.date ? entryDate(it.date) : "")}</span></span></div>`;
    const row = entryRow(it.entry);
    return signedIn
      ? `<div class="entr-w">${row}<button type="button" class="useful" data-useful="${esc(it.route)}" aria-pressed="false" hidden>☆ Mark useful</button></div>`
      : row;
  };
  const inside = slice.some((i) => INSIDE.includes(i.type));
  const body = !list.length
    ? `<div class="lib-empty">Nothing matches. <a href="${esc(p.base)}" class="ulink">Clear the filters</a>.</div>`
    : s.view === "cards" && !inside
      ? `<div class="ent-grid">${slice.map((i) => entryCard(i.entry)).join("")}</div>`
      : `<div class="${inside ? "lib" : "entr-list"}">${slice.map(rowOf).join("")}</div>`;

  const pager =
    pages > 1
      ? `<nav class="pager" aria-label="Pages"><span>Showing ${(page - 1) * per + 1}–${Math.min(page * per, list.length)} of ${list.length}</span><span class="pages">${Array.from(
          { length: pages },
          (_, i) =>
            i + 1 === page
              ? `<span aria-current="page">${i + 1}</span>`
              : `<a href="${esc(href({ page: i + 1 }, true))}">${i + 1}</a>`,
        ).join("")}</span></nav>`
      : "";

  const note =
    s.type === "investigation"
      ? `<p class="lst-note">Working files: dossiers, fact-checks and stress tests. Sourced, but open lines of inquiry rather than conclusions, so they are kept out of Everything.</p>`
      : s.type === "figure"
        ? `<p class="lst-note">Every number the research reported, taken from the summaries and findings of the documents with the sentence it came in. The document it links to carries the source.</p>`
        : s.type === "asked"
          ? `<p class="lst-note">Questions the research documents set out to answer, each in the document's own words. Open the document for the answer it reached.</p>`
          : "";

  const fieldPage =
    p.layout === "rail" && s.field
      ? `<a href="/topics/${esc(topicSlug(s.field))}" class="btn sm hub-link">Everything on ${esc(s.field)}</a>`
      : "";

  const results = `${chips}${fieldPage}${listHead}${note}${body}${pager}`;
  const filters =
    p.layout === "rail"
      ? `<div class="lst rail-l"><details class="frail" open><summary>Filters${chosen.length ? ` <span class="n">${chosen.length}</span>` : ""}</summary><div class="frail-in">${show("type") ? typeRail() : ""}${groups.map(railGroup).join("")}</div></details><div class="lst-main">${searchBox}${results}</div></div>`
      : `<div class="lst"><div class="fbar">${typeSeg()}${groups.map(barGroup).join("")}${searchBox}</div>${results}</div>`;

  const total = scope.filter((it) => typeOk(it, "", p));
  const newest = total
    .map((i) => i.date)
    .sort()
    .pop();
  const head = pageHead({
    title: p.title,
    dek: p.dek,
    trail: p.trail,
    facts: countLine(total.length, p.one, p.many, newest),
    ...(p.follow ? { follow: p.follow } : {}),
    after: `${placeTabs(p.base)}${p.headAfter ?? ""}`,
  });
  return shell({
    ...p.shell,
    signedIn,
    // A search within a list, or a set of filters that matches nothing, is
    // not a page for a search engine.
    noindex: Boolean(s.q) || list.length === 0,
    body: `${head}<section${s.sort === "useful" ? " data-useful-sort" : ""}>${filters}</section>${p.after ?? ""}`,
  });
}
