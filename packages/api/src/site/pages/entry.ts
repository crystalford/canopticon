// The one way an entry is shown in a list or on a card, across the site:
// its title, one complete line saying what it is (the piece's own short
// version where it has one, never a cut-off summary), and one quiet line of
// facts. The kind is a word in the meta line, coloured, where a list mixes
// kinds; a list of one kind does not repeat it.

import {
  type Idea,
  type LibraryItem,
  type Method,
  type Probe,
  type Proposal,
  type Theory,
  article,
  paper,
  piecesFrom,
  theory,
} from "../content/store";
import { shown } from "../edits";
import { esc } from "../layout";
import { inline } from "../md";
import { photoFor, photoImg } from "../photos";
import { kindColours, kindLabel, longDate, shortDate } from "../theme";
import type { CoverSubject } from "./covers";

/** The darker of a kind's two colours: the one that reads as text on paper. */
function inkOf(pair: readonly [string, string]): string {
  const lum = (hex: string) => {
    const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16);
    if (Number.isNaN(n)) return 1;
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  };
  return lum(pair[0]) < lum(pair[1]) ? pair[0] : pair[1];
}

/** A kind as a word, in its colour. */
export function kindWord(kind: string, label = kindLabel(kind)): string {
  return `<span class="e-kind" style="color:${inkOf(kindColours(kind))}">${esc(label)}</span>`;
}

/** The facts under an entry, joined as a sentence-case phrase with commas.
 *  `lead` is already HTML (the kind word); the rest are plain text. */
export function metaLine(parts: Array<string | undefined | false>, lead = ""): string {
  // A part may itself be a list of facts ("9 sources · 6 min"): one separator.
  const rest = parts
    .filter((p): p is string => Boolean(p))
    .map((p) => esc(p.replace(/\s+·\s+/g, ", ")));
  if (!lead && !rest.length) return "";
  const body = lead ? [lead, ...rest].join(", ") : rest.join(", ");
  return `<span class="e-meta">${body}</span>`;
}

/** The first sentence of a summary, whole. */
export function firstSentence(s: string): string {
  const text = s.trim();
  const m = text.match(/^.+?[.?!](?=\s+[A-Z“"(]|$)/);
  return (m ? m[0] : text).trim();
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** One complete sentence saying what the thing at `route` is: a piece's own
 *  one-sentence short version (`glance_sentence`), else the first sentence of
 *  its summary. Never a summary cut off mid-sentence. */
export function handleOf(route: string, dek = ""): string {
  const [, section, slug] = route.split("/");
  const own =
    section === "articles"
      ? article(slug ?? "")?.glance_sentence
      : section === "papers"
        ? paper(slug ?? "")?.glance_sentence
        : section === "theories"
          ? theory(slug ?? "")?.glance_sentence
          : undefined;
  if (own) return cap(own.trim());
  return dek ? firstSentence(dek) : "";
}

/** A short version's formula, drawn: each line its own row, the arrows in
 *  the author's colour. */
export function formulaHtml(formula: string, max = 4): string {
  const lines = formula
    .split(/\s*\|\|\s*/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max);
  if (!lines.length) return "";
  const line = (l: string) =>
    `<span class="fx-l">${l
      .split(/\s*→\s*/)
      .map((part) => `<span class="fx-p">${esc(part)}</span>`)
      .join(
        '<span class="fx-a" aria-hidden="true">→</span><span class="vh"> leads to </span>',
      )}</span>`;
  return `<span class="fx">${lines.map(line).join("")}</span>`;
}

/** A term's card, set like a dictionary entry: the word large, how to say
 *  it (for a coined word), its plain-English handle, the sentence that
 *  defines it, and where the word comes from (or, without an etymology,
 *  where it was first stated). */
export function termCard(e: {
  name: string;
  route: string;
  definition: string;
  say?: string | undefined;
  plain?: string | undefined;
  etymology?: string | undefined;
  first?: string | undefined;
  date?: string | undefined;
  id?: string | undefined;
  /** The word's mark (term-mark.ts), drawn above it. */
  mark?: string | undefined;
}): string {
  const say = e.say ? `<span class="tw-say">${esc(e.say)}</span>` : "";
  const plain = e.plain ? `<span class="tw-plain">${esc(cap(e.plain))}</span>` : "";
  const first = e.first
    ? `First stated in ${e.first}${e.date ? `, ${longDate(e.date)}` : ""}`
    : e.date
      ? `Stated ${longDate(e.date)}`
      : "";
  const foot = e.etymology
    ? `<span class="tw-et">${esc(e.etymology)}</span>`
    : first
      ? `<span class="tw-et plain">${esc(first)}</span>`
      : "";
  return `<a href="${esc(e.route)}" class="card tw"${e.id ? ` id="${esc(e.id)}"` : ""}>${e.mark ? `<span class="tw-m">${e.mark}</span>` : ""}<span class="tw-w">${esc(e.name)}</span>${say}${plain}<span class="tw-d">${esc(e.definition)}</span>${foot}</a>`;
}

const f1 = (v: number) => v.toFixed(1);

/** A loop drawn small for a card: its steps on an ellipse, each head beside
 *  its point, arrows round, and the arrow the way out cuts marked in brick.
 *  `id` keeps each card's arrowheads its own. */
export function ringFigure(id: string, steps: string[], cut?: number): string {
  const W = 400;
  const H = 220;
  const cx = W / 2;
  const cy = H / 2;
  const rx = W * 0.24;
  const ry = H * 0.3;
  const n = steps.length;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (a: number) => ({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  const heads = steps.map((s) => (s.split("|")[0] ?? "").trim());
  let arcs = "";
  for (let i = 0; i < n; i++) {
    const a0 = ang(i) + 0.17;
    const a1 = ang(i + 1) - 0.17;
    const pts: string[] = [];
    for (let k = 0; k <= 16; k++) {
      const p = pt(a0 + ((a1 - a0) * k) / 16);
      pts.push(`${f1(p.x)},${f1(p.y)}`);
    }
    const isCut = cut !== undefined && (i + 1) % n === cut - 1;
    arcs += `<polyline class="rg-a${isCut ? " cut" : ""}" points="${pts.join(" ")}" marker-end="url(#${id}-${isCut ? "c" : "h"})"/>`;
    if (isCut) {
      const m = pt((a0 + a1) / 2);
      arcs += `<path class="rg-x" d="M${f1(m.x - 5)} ${f1(m.y - 5)}l10 10M${f1(m.x + 5)} ${f1(m.y - 5)}l-10 10"/>`;
    }
  }
  // Each head's width, roughly (Geist 11.5px averages ~6.2px a character),
  // so the drawing's frame can widen to hold the longest label on each side.
  const widthOf = (t: string) => t.length * 6.2;
  let minX = 0;
  let maxX = W;
  const nodes = heads
    .map((head, i) => {
      const a = ang(i);
      const p = pt(a);
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const anchor = Math.abs(c) < 0.25 ? "middle" : c > 0 ? "start" : "end";
      const tx = p.x + c * 10 + (anchor === "start" ? 2 : anchor === "end" ? -2 : 0);
      const ty = p.y + sn * 12 + (Math.abs(c) < 0.25 ? (sn < 0 ? -2 : 10) : 4);
      const w = widthOf(head);
      const left = anchor === "start" ? tx : anchor === "end" ? tx - w : tx - w / 2;
      minX = Math.min(minX, left - 6);
      maxX = Math.max(maxX, left + w + 6);
      return `<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="3.6"/><text x="${f1(tx)}" y="${f1(ty)}" text-anchor="${anchor}">${esc(head)}</text>`;
    })
    .join("");
  const mk = (m: string) =>
    `<marker id="${id}-${m}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9"/></marker>`;
  const label = `A loop: ${heads.join(", then ")}, and back to the start.${cut ? ` The way out cuts the step into ${heads[cut - 1] ?? ""}.` : ""}`;
  return `<svg class="rg" viewBox="${f1(minX)} 0 ${f1(maxX - minX)} ${H}" role="img" aria-label="${esc(label)}"><defs>${mk("h")}<g class="cut">${mk("c")}</g></defs>${arcs}<g class="rg-n">${nodes}</g></svg>`;
}

/** How a theory's propositions are graded, as a bar of one segment each:
 *  strong solid, moderate grey, proposed open. */
export function gradeBar(grades: string[], references: number): string {
  const order = ["Strong", "Moderate", "Proposed"];
  const sorted = [...grades].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const n = (g: string) => grades.filter((x) => x === g).length;
  const words = order
    .filter((g) => n(g))
    .map((g) => `${n(g)} ${g.toLowerCase()}`)
    .join(", ");
  return `<span class="gb"><span class="gb-bar" aria-hidden="true">${sorted
    .map((g) => `<span class="gb-${g.toLowerCase()}"></span>`)
    .join(
      "",
    )}</span><span class="gb-t">${grades.length} propositions: ${words}. ${references} references</span></span>`;
}

/** The last line of a figure card: its facts (2026-11-29). */
export function cardFoot(text: string): string {
  return `<span class="fc-f"><span>${esc(text)}</span></span>`;
}

// ---- the entry (2026-11-29, BUILD-PLAN.md section 2) ----------------------
//
// Every place a piece is listed uses one unit: its cover, what it is, its
// title, one sentence, its facts and its date. Three densities: a card, a
// row and a lead. Built here so a list cannot drift from another.

export interface Entry {
  route: string;
  /** The reader's word for what it is ("Essay", "Report", "Term"). */
  type: string;
  topic?: string | undefined;
  /** ISO date. */
  date: string;
  title: string;
  /** Its own one-sentence short version, else its summary's first sentence. */
  sentence: string;
  /** One line in words, commas between: "Health & self-care, 9 min". */
  facts: string;
  /** What the cover is drawn from (covers.ts decides the cover). */
  subject: CoverSubject;
  /** Theories only: what helps. */
  help?: string | undefined;
  /** Reports only: the finished pieces written from it (store.piecesFrom). */
  from?: Array<{ route: string; title: string }> | undefined;
}

/** "29 Nov", with the year when it is not this year. */
export function entryDate(iso: string): string {
  const year = iso.slice(0, 4);
  const short = shortDate(iso);
  return /^\d{4}$/.test(year) && Number(year) !== new Date().getFullYear()
    ? `${short} ${year}`
    : short;
}

/** The picture on a card: the piece's photograph (site/photos.ts). A term or
 *  a question has none, and its card is its words in a panel (2026-12-24):
 *  the drawn tile is gone from every list. */
function coverHtml(e: Entry): string {
  const p = photoFor(e.route);
  return p ? `<span class="ent-c">${photoImg(p, "(max-width: 640px) 90vw, 480px")}</span>` : "";
}
const cls = (e: Entry, more = "") => `ent${more}${photoFor(e.route) ? "" : " nopic"}`;

function textOf(entry: Entry, help: boolean): string {
  const e = shown(entry);
  const facts = e.facts ? esc(e.facts) : "";
  return `<span class="ent-k"><b>${esc(e.type)}</b>${facts}</span><span class="ent-t">${esc(e.title)}</span>${e.sentence ? `<span class="ent-s">${inline(e.sentence)}</span>` : ""}${help && e.help ? `<span class="ent-h"><b>What helps</b>${inline(e.help)}</span>` : ""}`;
}

/** A card: the cover on top, then what it is and its facts, the title, the
 *  sentence (whole: never cut off) and the date. */
export function entryCard(e: Entry): string {
  return `<a href="${esc(e.route)}" class="${cls(e)}">${coverHtml(e)}<span class="ent-b">${textOf(e, true)}<span class="ent-d">${esc(entryDate(e.date))}</span></span></a>`;
}

/** The first card of a list, wide: cover on the left, text on the right. */
export function entryLead(e: Entry): string {
  return `<a href="${esc(e.route)}" class="${cls(e, " lead")}">${coverHtml(e)}<span class="ent-b">${textOf(e, true)}<span class="ent-d">${esc(entryDate(e.date))}</span></span></a>`;
}

/** A row: the cover as a thumbnail, the title and sentence, and what it is,
 *  its facts and date in their own column (under the sentence on a phone). */
export function entryRow(entry: Entry): string {
  const e = shown(entry);
  const facts = [e.facts, entryDate(e.date)].filter(Boolean).map((f) => `<span>${esc(f)}</span>`);
  // A row carries a picture only where the piece has a photograph
  // (2026-12-24). A research report, a term or a question is its words: the
  // drawn tile is gone from lists, so a finished piece stands out from the
  // documents under it. A report says which finished pieces came from it, on
  // a line of its own under the row (a link cannot sit inside the row's link).
  const p = photoFor(e.route);
  const cover = p
    ? `<span class="ent-c">${photoImg(p, "(max-width: 640px) 104px, 168px")}</span>`
    : "";
  const from = (e.from ?? []).slice(0, 2);
  const made = from.length
    ? `<div class="entr-u">${from.length > 1 ? "Finished pieces" : "Finished piece"}: ${from
        .map((f) => `<a href="${esc(f.route)}">${esc(f.title)}</a>`)
        .join(", ")}</div>`
    : "";
  return `<a href="${esc(e.route)}" class="entr${p ? "" : " nopic"}">${cover}<span class="entr-b"><span class="ent-t">${esc(e.title)}</span>${e.sentence ? `<span class="ent-s">${inline(e.sentence)}</span>` : ""}</span><span class="entr-f"><b>${esc(e.type)}</b>${facts.join("")}</span></a>${made}`;
}

/** Cards in a grid; the first may lead. */
export function entryGrid(list: Entry[], opts: { lead?: boolean } = {}): string {
  if (!list.length) return "";
  const [first, ...rest] = list;
  if (opts.lead && first)
    return `${entryLead(first)}${rest.length ? `<div class="ent-grid">${rest.map(entryCard).join("")}</div>` : ""}`;
  return `<div class="ent-grid">${list.map(entryCard).join("")}</div>`;
}

/** Rows in one panel. */
export function entryList(list: Entry[]): string {
  return list.length ? `<div class="entr-list">${list.map(entryRow).join("")}</div>` : "";
}

const join = (...parts: Array<string | undefined | false | null>) =>
  parts.filter((p): p is string => Boolean(p)).join(", ");

/** A library row as an entry: theories, essays, briefs, papers, reports,
 *  investigations, terms and open questions (and published uploads). */
export function entryOfItem(r: LibraryItem): Entry {
  const [, section, slug = ""] = r.route.split("/");
  const isReport = r.kind === "Research";
  const type = isReport
    ? r.shelf === "investigation"
      ? "Investigation"
      : "Report"
    : kindLabel(r.kind);
  const t = section === "theories" ? theory(slug) : null;
  const piece = section === "articles" ? article(slug) : section === "papers" ? paper(slug) : null;
  const minutes =
    r.min ??
    (piece && "words" in piece && piece.words
      ? Math.max(1, Math.round(piece.words / 200))
      : undefined);
  const stat = r.stat ? (r.stat.split(/\s+·\s+/).pop() ?? "") : "";
  const facts = t
    ? join(r.topic, `${t.propositions.length} propositions`)
    : isReport
      ? join(r.topic, stat)
      : r.kind === "Concept"
        ? join(r.topic)
        : join(r.topic, minutes ? `${minutes} min` : undefined);
  return {
    route: r.route,
    type,
    topic: r.topic,
    date: r.date,
    title: r.headline || r.title,
    sentence: handleOf(r.route, r.dek),
    facts,
    subject: {
      route: r.route,
      kind: r.kind,
      title: r.title,
      topic: r.topic,
      sub: r.sub,
      stat: r.stat,
    },
    ...(t?.cycle_exit ? { help: t.cycle_exit } : {}),
    ...(isReport && section === "p" ? { from: piecesFrom(slug) } : {}),
  };
}

export function entryOfTheory(t: Theory): Entry {
  const route = `/theories/${t.slug}`;
  return {
    route,
    type: "Theory",
    topic: t.topic,
    date: t.revised ?? t.date,
    title: t.title,
    sentence: handleOf(route, t.dek),
    facts: join(t.topic, `${t.propositions.length} propositions`),
    subject: { route, kind: "Theory", title: t.title, topic: t.topic },
    ...(t.cycle_exit ? { help: t.cycle_exit } : {}),
  };
}

export function entryOfMethod(m: Method): Entry {
  const route = `/methods/${m.slug}`;
  const t = theory(m.theory);
  return {
    route,
    type: "Method",
    topic: t?.topic,
    date: m.date,
    title: m.title,
    sentence: firstSentence(m.dek),
    facts: join(`${m.steps.length} steps`, t ? `from ${t.title}` : undefined),
    subject: { route, kind: "Method", title: m.title, topic: t?.topic },
  };
}

export function entryOfProbe(p: Probe): Entry {
  const route = `/probes/${p.slug}`;
  return {
    route,
    type: "Probe",
    date: p.date,
    title: p.title,
    sentence: firstSentence(p.dek),
    facts: join(p.form, p.stage.toLowerCase()),
    subject: { route, kind: "Probe", title: p.title },
  };
}

export function entryOfProposal(p: Proposal): Entry {
  const route = `/proposals/${p.slug}`;
  return {
    route,
    type: "Proposal",
    topic: p.topic,
    date: p.revised ?? p.date,
    title: p.title,
    sentence: handleOf(route, p.glance_sentence || p.dek),
    facts: join(p.topic, p.demo ? "with a demo" : undefined),
    subject: { route, kind: "Proposal", title: p.title, topic: p.topic },
  };
}

const FAMILY: Record<string, string> = {
  krasis: "The krasis family",
  voice: "The return of voice",
};

export function entryOfTerm(t: Idea): Entry {
  return {
    route: t.route,
    type: "Term",
    topic: t.kick,
    date: t.coined ?? "",
    title: t.title,
    sentence: t.plain ? cap(t.plain) : firstSentence(t.definition ?? t.body),
    facts: (t.family && FAMILY[t.family]) || "",
    subject: { route: t.route, kind: "Concept", title: t.title },
  };
}
