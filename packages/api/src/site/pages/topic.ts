// /topics/<slug> — everything on one subject, built at request time from the
// same rows the Library reads. docs/blackbox/README.md §Topic;
// pages/Canopticon Topic.dc.html. Sections in order: writing, concepts, open
// problems, research, questions, key figures, and — only when the research
// cites at least four dated works — the works it cites, by year.

import { AUTHOR } from "../author";
import type { DerivedRow, LibraryItem } from "../content/store";
import {
  fields,
  keyFigures,
  libraryItems,
  oldTopicsFor,
  questions,
  researchDoc,
  timeline,
} from "../content/store";
import { allTags } from "../data";
import { esc, pageHead, pill, shell } from "../layout";
import { passageHref } from "../md";
import { kindColours, topicSlug } from "../theme";
import { trailTo } from "../types";
import { entryList, entryOfItem, firstSentence, handleOf, kindWord, metaLine } from "./entry";

/** Tag notes appear only where the author wrote one; every field has its
 *  note in content/fields.json. */
const TAG_NOTES: Record<string, string> = {
  McLuhan:
    "The record's largest line of work: a seven-paper series that takes McLuhan's \"sense ratios\" literally, the research documents that test it, and the concepts it named. They share one question: whether the balance of the senses is a physiological fact that media, drugs and illness each re-temper.",
  Canada:
    "Everything on Canada, across every field: the economy, politics and power, and its media.",
};

const tagged = (d: { tags?: string[] }, tag: string) => (d.tags ?? []).includes(tag);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A question's or figure's link goes to the passage it came from. */
function deep(route: string, text: string): string {
  const m = /^\/p\/([^#?]+)/.exec(route);
  if (!m || !text) return route;
  return passageHref(m[1] ?? "", text.split(/\s+/).slice(0, 14).join(" "));
}

interface TopicRow {
  href: string;
  title: string;
  dek: string;
  kind: string;
  kindPair: readonly [string, string];
  kindOf: string;
  handle: string;
  date: string;
  stat: string;
  /** The piece itself, for rows that are pieces: listed as entries. */
  item?: LibraryItem;
}

function rowFor(d: LibraryItem): TopicRow {
  return {
    href: d.route,
    title: d.title,
    dek: d.dek ?? "",
    kind: d.kind === "Research" ? (d.sub ?? "Research") : d.kind,
    kindPair: kindColours(d.kind),
    kindOf: d.kind,
    handle: handleOf(d.route, d.dek ?? ""),
    date: d.dateLabel ?? "",
    stat: d.kind === "Open problem" || d.kind === "Concept" ? "" : (d.stat ?? ""),
    item: d,
  };
}

function derivedRow(d: DerivedRow, figure: boolean): TopicRow {
  return {
    href: deep(d.route, d.title),
    title: d.title,
    dek: d.dek ?? "",
    kind: figure ? (d.v ?? "Figure") : "Question",
    kindPair: figure ? ["#e3f0e6", "#1f5e36"] : kindColours("Question"),
    kindOf: figure ? "Figure" : "Question",
    handle: d.dek ? firstSentence(d.dek) : "",
    date: "",
    stat: "",
  };
}

function section(
  id: string,
  title: string,
  countPair: readonly [string, string],
  rows: TopicRow[],
  cap: number,
  moreHref: string,
): string {
  if (!rows.length) return "";
  const shown = rows.slice(0, cap);
  const more =
    rows.length > cap
      ? `<a href="${esc(moreHref)}" class="btn sm" style="height:34px;margin-top:12px">All ${rows.length} in the Library</a>`
      : "";
  // Pieces list as entries, each with its cover; questions and figures stay
  // plain lines.
  if (shown.every((r) => r.item))
    return `<section id="${id}" class="tsec"><div class="ruled-h"><h2>${esc(title)}</h2>${pill(String(rows.length), countPair, "pill lg")}</div>${entryList(shown.flatMap((r) => (r.item ? [entryOfItem(r.item)] : [])))}${more}</section>`;
  return `<section id="${id}" class="tsec"><div class="ruled-h"><h2>${esc(title)}</h2>${pill(String(rows.length), countPair, "pill lg")}</div><div class="stack">${shown
    .map(
      (r) =>
        `<a href="${esc(r.href)}"><span class="stack-t">${esc(r.title)}</span>${r.handle ? `<span class="er-h">${esc(r.handle)}</span>` : ""}${metaLine([r.stat || undefined, r.date || undefined], kindWord(r.kindOf, r.kind))}</a>`,
    )
    .join(
      "",
    )}</div>${rows.length > cap ? `<a href="${esc(moreHref)}" class="btn sm" style="height:34px;margin-top:12px">All ${rows.length} in the Library</a>` : ""}</section>`;
}

/** A field's page, or (with `tag`) a tag's page: the same sections. */
export function renderTopic(
  topic: string,
  opts: { signedIn?: boolean; tag?: boolean } = {},
): string {
  const tag = opts.tag === true;
  const slug = topicSlug(topic);
  const has = (d: { topic: string; tags?: string[] }) =>
    tag ? tagged(d, topic) : d.topic === topic;
  const items = libraryItems()
    .filter((d) => has(d) && d.kind !== "Project" && d.shelf !== "investigation")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const of = (ks: string[]) => items.filter((d) => ks.includes(d.kind));
  const lib = tag ? `/tags/${slug}` : `/library?topic=${slug}`;

  const qs = questions()
    .filter((d) => has(d as unknown as { topic: string; tags?: string[] }))
    .map((d) => derivedRow(d, false));
  const fs = keyFigures()
    .filter((d) => has(d as unknown as { topic: string; tags?: string[] }))
    .map((d) => derivedRow(d, true));

  const parts: Array<[string, string, string, TopicRow[], number, string]> = [
    ["essays", "Essays", "Essay", of(["Paper", "Essay", "Article"]).map(rowFor), 99, lib],
    ["concepts", "Terms coined here", "Concept", of(["Concept"]).map(rowFor), 99, lib],
    ["open", "Open questions", "Open problem", of(["Open problem"]).map(rowFor), 99, lib],
    [
      "research",
      "Research",
      "Research",
      of(["Brief", "Research"]).map(rowFor),
      12,
      `${lib}&kind=Research`,
    ],
    ["questions", "Questions it raises", "Question", qs, 8, `${lib}&kind=Question`],
    ["figures", "Key figures", "Figure", fs, 8, `${lib}&kind=Figure`],
  ];
  const sections = parts
    .map(([id, title, kind, rows, cap, more]) =>
      section(id, title, kindColours(kind), rows, cap, more),
    )
    .join("");

  // Works the research cites — only from documents a reader can open, and
  // only when there are enough of them to be a timeline rather than a list.
  const works = [...new Set([topic, ...oldTopicsFor(topic, tag)])]
    .flatMap((t) => timeline(t))
    .map((w) => ({
      ...w,
      docs: w.docs.flatMap((x) => {
        const d = researchDoc(x.id);
        return d ? [{ title: d.title, href: passageHref(d.id, x.q) }] : [];
      }),
    }))
    .filter((w) => w.docs.length);
  const worksHtml =
    works.length >= 4
      ? `<section id="works" class="tsec" style="margin-bottom:24px"><div class="ruled-h" style="margin-bottom:6px"><h2>Works the research cites</h2>${pill(String(works.length), kindColours("Research"), "pill lg")}</div><p class="works-p">Books and other dated works named in this topic's research documents, by year. Each document pill opens the passage that cites it.</p><div class="stack">${works
          .map(
            (w) =>
              `<div class="work"><span class="work-y">${w.year}</span><div class="work-b"><span class="work-t"><em>${esc(w.title)}</em>${w.author ? `<span> · ${esc(w.author)}</span>` : ""}</span><div class="pills">${w.docs
                .map(
                  (d) =>
                    `<a href="${esc(d.href)}" title="${esc(d.title)}" class="work-doc">${esc(d.title)}</a>`,
                )
                .join("")}</div></div></div>`,
          )
          .join("")}</div></section>`
      : "";

  // Essays and papers are one kind to a reader (2026-11-29).
  const n = (k: string) => (k === "Essay" ? of(["Essay", "Paper", "Article"]) : of([k])).length;
  const countPills = (
    [
      ["Essay", "essay", "essays"],
      ["Brief", "brief", "briefs"],
      ["Research", "research document", "research documents"],
      ["Concept", "term", "terms"],
      ["Open problem", "open question", "open questions"],
    ] as const
  )
    .filter(([k]) => n(k))
    .map(([k, one, many]) => pill(`${n(k)} ${n(k) === 1 ? one : many}`, kindColours(k), "pill lg"))
    .join("");

  const facts = [
    ...parts
      .filter(([, , , rows]) => rows.length)
      .map(([id, title, , rows]) => ({ label: title, value: String(rows.length), href: `#${id}` })),
    ...(works.length >= 4
      ? [{ label: "Works cited", value: String(works.length), href: "#works" }]
      : []),
  ];
  const latest = items[0]?.date ?? "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(latest);
  const latestLabel = m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "—";

  const note = tag ? TAG_NOTES[topic] : fields().find((f) => f.name === topic)?.note;
  const feed = tag ? `/tags/${slug}/feed.xml` : `/feeds/${slug}.xml`;
  // A field's page lists the tags its pieces carry, so a reader can narrow.
  const tagCounts = new Map<string, number>();
  if (!tag)
    for (const d of items)
      for (const t of d.tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  const tagLinks = [...tagCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(
      ([t, n]) =>
        `<a href="/tags/${esc(topicSlug(t))}" class="tagchip">${esc(t)} <span>${n}</span></a>`,
    )
    .join("");
  const head = pageHead({
    title: topic,
    trail: tag ? trailTo({ tag: topic }) : trailTo({ field: topic }),
    ...(note ? { dek: esc(note) } : {}),
    after: `<div class="ph-a"><span class="pills">${countPills}</span>${
      tag
        ? `<a href="${esc(feed)}" class="btn sm">RSS for this tag</a>`
        : `<a href="/follow?topic=${esc(encodeURIComponent(topic))}" class="btn sm">Follow this field</a><a href="${esc(lib)}" class="btn sm">Browse it in the Library</a>`
    }</div>${tagLinks ? `<div class="tagchips">${tagLinks}</div>` : ""}`,
  });

  const body = items.length
    ? sections + worksHtml
    : `<p style="font-size:16px;line-height:1.5;color:var(--body)">Nothing is filed here yet. <a href="/library" class="ulink">See everything in the Library</a>.</p>`;

  const rail = `<aside class="rail tight" style="flex-basis:260px;gap:20px"><div class="facts">${facts
    .map(
      (f) =>
        `<a href="${esc(f.href)}"><span>${esc(f.label)}</span><span class="v">${esc(f.value)}</span></a>`,
    )
    .join(
      "",
    )}<div><span>Latest</span><span class="v">${esc(latestLabel)}</span></div></div></aside>`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${topic} · Canopticon`,
    url: `https://canopticon.com/${tag ? "tags" : "topics"}/${slug}`,
    about: topic,
    author: AUTHOR,
  };
  return shell({
    title: tag ? `${topic}, everything tagged` : topic,
    description:
      note ??
      `Everything Canopticon has on ${topic}: theories, essays, research documents, terms and open questions.`,
    path: `/${tag ? "tags" : "topics"}/${slug}`,
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="application/rss+xml" title="${esc(topic)} · Canopticon" href="${feed}" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `${head}<div class="rr"><div class="col">${body}</div>${rail}</div>`,
  });
}

/** /tags: every tag in use, grouped by nothing, biggest first. */
export function renderTags(opts: { signedIn?: boolean } = {}): string {
  const tags = allTags();
  const body = `${pageHead({
    title: "Tags",
    trail: trailTo({ tags: true }),
    dek: "Tags are open labels under the seven fields: a place, a person, a subject that runs across fields. Each has its own page and feed. Following by email is by field.",
  })}<div class="tagchips big">${tags
    .map(
      (t) =>
        `<a href="/tags/${esc(topicSlug(t.name))}" class="tagchip">${esc(t.name)} <span>${t.count}</span></a>`,
    )
    .join("")}</div>`;
  return shell({
    title: "Tags",
    description: "Every tag on Canopticon, with how many pieces carry it.",
    path: "/tags",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
