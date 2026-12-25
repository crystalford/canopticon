// /p/<id> — a research document, whole. docs/blackbox/README.md §Document;
// pages/Canopticon Doc.dc.html is the reference and its logic is ported here
// to the server: the summary block lifted out of the body, up to three key
// figures picked from it, numbered section anchors (#s-N), and a rail that
// follows the reader. Passage links (#q=…) are found and marked by /site.js.

import { AUTHOR } from "../author";
import type { AnsweredElsewhere, MeasuredElsewhere } from "../content/store";
import { publicResearch } from "../content/store";
import { correctionsFor } from "../corrections";
import { cutTitle, esc, searchTitle, shell } from "../layout";
import { type InlineLink, spliceLinks } from "../links";
import { documentHtml, plain } from "../md";
import { photoFor } from "../photos";
import { kindLabel, longDate, topicSlug } from "../theme";
import type { Evidence } from "./evidence";
import { byline, kindLine, pieceHead, tagsOf } from "./head";
import { readNext } from "./read-next";

export interface DocView {
  id: string;
  title: string;
  /** The document's own kind: "Research brief", "Dossier", "Fact-check"… */
  kind: string;
  topic: string;
  /** ISO date and the label to print for it ("22 Jul", or "Sep" when only
   *  the month is known — the record does not invent a day). */
  date: string;
  dateLabel: string;
  shelf: string;
  body: string;
  /** Articles and papers that quote this document. */
  citedBy: Array<{ route: string; title: string; kind: string; quotes: number }>;
  /** Other documents citing the same pages (a query over the URLs cited). */
  shares?: Array<{ route: string; title: string; common: number }>;
}

const SUMMARY =
  /^#{2,3}\s*(TL;?DR|Executive summary|Summary|Key findings|Bottom line)[^\n]*\n([\s\S]*?)(?=\n#{1,3}\s)/im;

/** Split the summary block out of the body (it renders above, and is cut
 *  from below so nothing is shown twice). */
export function splitSummary(body: string): { summary: string; label: string; rest: string } {
  const m = SUMMARY.exec(body);
  if (!m) return { summary: "", label: "Summary", rest: body };
  return {
    summary: (m[2] ?? "").trim(),
    label: /key findings/i.test(m[1] ?? "") ? "Key findings" : "Summary",
    rest: body.replace(m[0], ""),
  };
}

const NUM =
  /(\$\s?[\d,.]+\s?(?:billion|million|B|M|k)?|[\d,.]+\s?(?:%|×|x\b|per cent|percent)|\b\d{1,3}(?:,\d{3})+\b)/i;
const MARK =
  /(~?\$\d[\d,]*(?:\.\d+)?(?: ?(?:billion|million|B|M|k)\b)?|~?\d[\d,]*(?:\.\d+)?(?:%|×| per cent| percent)|~?\d{1,3}(?:,\d{3})+)/g;

function pickNum(sen: string): string | null {
  const ft =
    /from\s+(\$?[\d,.]+\s?(?:%|×|billion|million|B|M)?)\s+to\s+(\$?[\d,.]+\s?(?:%|×|billion|million|B|M)?)/i.exec(
      sen,
    );
  if (ft) return (ft[2] ?? "").trim();
  const noPar = sen.replace(/\([^)]*\)/g, " ");
  const pc = [...noPar.matchAll(/([\d,.]+\s?(?:%|×|per cent|percent))/gi)].map((m) =>
    (m[1] ?? "").trim(),
  );
  if (pc.length) return pc[pc.length - 1] ?? null;
  const m = NUM.exec(noPar);
  return m ? (m[1] ?? "").replace(/\s+/g, " ").trim() : null;
}

export interface KeyFigure {
  num: string;
  html: string;
  where: string;
  href: string;
}

/** Up to three figures, one per section, each a sentence carrying a number.
 *  Selected verbatim from the document, never composed. */
export function keyFigures(summary: string, label: string, rest: string): KeyFigure[] {
  const secOf: Array<[string, string]> = [];
  let cur = "Summary";
  let k = 0;
  for (const ln of `${summary}\n${rest}`.split("\n")) {
    if (/^##\s+/.test(ln)) {
      k++;
      cur = String(k);
    }
    secOf.push([ln, cur]);
  }
  const figs: KeyFigure[] = [];
  const seen = new Set<string>();
  const used = new Set<string>();
  for (const [ln0, s] of secOf) {
    if (figs.length >= 3) break;
    if (used.has(s) || /^\s*(#|\|)/.test(ln0)) continue;
    const ln = plain(ln0.replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
    for (const sen of ln.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      if (sen.length < 40 || sen.length > 230) continue;
      const num = pickNum(sen);
      if (!num || num.length < 2 || /^(19|20)\d\d$/.test(num) || seen.has(num)) continue;
      if (/^0?\.\d+%?$/.test(num)) continue;
      seen.add(num);
      used.add(s);
      figs.push({
        num,
        html: esc(sen).replace(MARK, "<strong>$1</strong>"),
        where: s === "Summary" ? label : `Section ${s}`,
        href: s === "Summary" ? "#doc-summary" : `#s-${s}`,
      });
      break;
    }
  }
  return figs;
}

/** "Elsewhere in the record": what other documents answer or measure, each
 *  with the terms the match rests on, so the reader sees why. */
function elsewhere(r?: { answered: AnsweredElsewhere[]; measured: MeasuredElsewhere[] }): string {
  if (!r || (!r.answered.length && !r.measured.length)) return "";
  const why = (terms: string[]) =>
    `<span class="ew-why">shared terms: ${terms.map((t) => esc(t)).join(", ")}</span>`;
  const answered = r.answered
    .map(
      (a) =>
        `<div class="ev-item"><div class="ev-t">${esc(a.question)}</div><div class="ev-l">This document leaves it open. Answered in <a href="${esc(a.route)}">${esc(a.title)}</a>:</div><blockquote class="ev-q">${esc(a.answer.replace(/\*\*|__/g, ""))}</blockquote>${why(a.terms)}</div>`,
    )
    .join("");
  const measured = r.measured
    .map(
      (m) =>
        `<div class="ev-item"><div class="ev-t">${esc(m.figure)} <span class="ew-m">${esc(m.measures)}</span></div><div class="ev-l"><a href="${esc(m.route)}">${esc(m.title)}</a> gives <strong>${esc(m.other)}</strong> for ${esc(m.otherMeasures)}. Both are carried; neither is chosen.</div>${why(m.terms)}</div>`,
    )
    .join("");
  return `<div class="ev"><section class="ev-sec" aria-labelledby="ev-elsewhere"><h2 id="ev-elsewhere" class="ev-h">Elsewhere in the record</h2><p class="ew-note">Found by the words they share, not by a judgement that they agree.</p>${answered}${measured}</section></div>`;
}

/** The first paragraph of prose in a body: what a result shows when the
 *  document has no summary block. Headings, lists, tables, quotations, rules
 *  and one-line labels ("Research brief · …") are passed over. */
export function firstProse(body: string): string {
  for (const block of body.split(/\n\s*\n/)) {
    const b = block.trim();
    if (!b || /^(#|[-*+]\s|\d+\.\s|\||>|---|```|<)/.test(b)) continue;
    const text = plain(b).replace(/\s+/g, " ").trim();
    if (text.length >= 80) return text;
  }
  return "";
}

export function renderDocument(
  d: DocView,
  /** readIt: offer Read it; with the draft of a read already made, open it. */
  opts: {
    signedIn?: boolean;
    readIt?: boolean | { draftId: string; when: string };
    /** What a read found, where the author put it on the page. */
    evidence?: Evidence | null;
    /** Phrases in the text that link to other documents and to concepts. */
    links?: InlineLink[];
    /** Questions it leaves open that others answer; figures others give too. */
    related?: { answered: AnsweredElsewhere[]; measured: MeasuredElsewhere[] };
  } = {},
): string {
  const inv = d.shelf === "investigation";
  const { summary, label, rest } = splitSummary(d.body.replace(/^---[\s\S]*?---\s*/, ""));
  const B0 = documentHtml(rest);
  // The record linking itself: shared subjects and named concepts, placed
  // where the text carries them (site/links.ts).
  const B = { ...B0, html: opts.links?.length ? spliceLinks(B0.html, opts.links).html : B0.html };
  const summaryHtml = summary ? documentHtml(summary).html : "";
  const figs = keyFigures(summary, label, rest);
  const chars = d.body.length;
  const minutes = Math.max(1, Math.round(chars / 1500));
  const topicHref = inv ? "/research?kind=Investigation" : `/topics/${topicSlug(d.topic)}`;

  // The same header as an essay or brief: what it is and its topic, the
  // title, then who, when and how long (2026-11-24). A document with a
  // photograph opens on it, as every piece does (pieceHead, 2026-12-24).
  const kline = kindLine(
    inv ? "Investigation" : "Research report",
    { href: topicHref, name: d.topic },
    d.kind && d.kind !== "Research" && d.kind !== "Investigations" ? d.kind : "",
    tagsOf(d),
  );
  const by = byline([
    d.date
      ? `<time datetime="${esc(d.date)}">${esc(longDate(d.date))}</time>`
      : d.dateLabel
        ? esc(d.dateLabel)
        : "",
    `${minutes} min read`,
  ]);
  const head = [
    photoFor(`/p/${d.id}`)
      ? pieceHead(`/p/${d.id}`, {
          kline,
          title: d.title,
          long: d.title.length > 70,
          byline: by,
        })
      : `${kline}<h1 class="h-display${d.title.length > 70 ? " long" : ""}">${esc(d.title)}</h1>${by}`,
    inv
      ? `<div class="inv-note"><strong>Working file. </strong>An investigation — an open line of inquiry, sourced but not a conclusion, kept on its own shelf.</div>`
      : "",
    summaryHtml
      ? `<section aria-label="${esc(label)}" class="summary"><div class="summary-h">${esc(label)}</div><div class="summary-b" id="doc-summary">${summaryHtml}</div></section>`
      : "",
    opts.evidence?.figures ||
      (figs.length >= 2
        ? `<section aria-label="Key figures" class="figs"><div class="figs-h">Key figures</div>${figs
            .map(
              (f) =>
                `<div class="fig"><span class="fig-t">${f.html}</span><a href="${f.href}">${esc(f.where)} →</a></div>`,
            )
            .join("")}</section>`
        : ""),
    opts.evidence?.strip ?? "",
  ].join("");

  const cite = `Telford, C. (${d.date.slice(0, 4) || "n.d."}). ${d.title}. Canopticon research document. canopticon.com/p/${d.id}`;
  // A replaced or corrected document says so above its text (corrections.ts).
  const corrected = correctionsFor(`/p/${d.id}`)
    .map(
      (c) =>
        `<div class="corrnote"><strong>${esc(c.kind)} ${esc(longDate(c.date))}.</strong> ${esc(c.what)} <a href="/corrections" class="ulink">All corrections</a></div>`,
    )
    .join("");
  const article = `<article class="dcol">${head}${corrected}<div class="dbody" id="doc-body">${B.html}</div>${opts.evidence?.after ?? ""}${elsewhere(opts.related)}<div class="dcite"><div class="dcite-h">Cite this</div>${esc(cite)}</div></article>`;

  const toc =
    B.heads.length > 1
      ? `<nav aria-label="In this document"><div class="drail-h">In this document</div><ol class="dtoc" data-toc>${B.heads
          .map(
            (h) => `<li><span class="n">${h.n}</span><a href="${h.href}">${esc(h.text)}</a></li>`,
          )
          .join("")}${(opts.evidence?.heads ?? [])
          .map((h) => `<li><span class="n">✓</span><a href="#${h.id}">${esc(h.text)}</a></li>`)
          .join("")}</ol></nav>`
      : "";
  const meta = `<dl class="pfacts"><div><dt>Kind</dt><dd>${esc(d.kind)}</dd></div><div><dt>Published</dt><dd>${esc(d.dateLabel || "date unknown")}</dd></div><div><dt>Length</dt><dd>${Math.round(chars / 1000)}k characters</dd></div></dl>`;
  const citedBy = d.citedBy.length
    ? `<div class="citedby"><div class="drail-h">Cited by</div>${d.citedBy
        .map(
          (c) =>
            `<a href="${esc(c.route)}"><span class="cb-k">${esc(kindLabel(c.kind))}</span>${esc(c.title)}</a>`,
        )
        .join("")}</div>`
    : "";
  // Signed in, the author can have Claude read it (docs/read-it.md).
  const readIt =
    !opts.signedIn || !opts.readIt
      ? ""
      : typeof opts.readIt === "object"
        ? `<div class="dread"><a class="btn sm" href="/admin/write/${esc(opts.readIt.draftId)}">Open its read</a><span>Read ${esc(opts.readIt.when)}.</span></div>`
        : `<form method="post" action="/op/read/${esc(d.id)}" class="dread"><button type="submit" class="btn sm">Read it</button><span>Claude reads it whole and lays out what is in it, for you to keep or dismiss.</span></form>`;
  const shared = d.shares?.length
    ? `<div class="citedby shares"><div class="drail-h">Shares sources with</div>${d.shares
        .slice(0, 6)
        .map(
          (s) =>
            `<a href="${esc(s.route)}">${esc(s.title)}<span class="shares-n">${s.common} ${s.common === 1 ? "page" : "pages"} cited by both</span></a>`,
        )
        .join("")}${
        d.shares.length > 6 ? `<div class="shares-more">and ${d.shares.length - 6} more</div>` : ""
      }</div>`
    : "";
  // Facts first, then the contents: the order an essay's and a theory's side column keep.
  const rail = `<aside class="drail">${toc}${citedBy}${shared}${meta}${readIt}</aside>`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "Report",
    headline: d.title,
    name: d.title,
    url: `https://canopticon.com/p/${d.id}`,
    ...(d.date ? { datePublished: d.date } : {}),
    author: AUTHOR,
    publisher: { "@type": "Organization", name: "Canopticon", url: "https://canopticon.com" },
    license: "https://creativecommons.org/licenses/by/4.0/",
    about: d.topic,
    isAccessibleForFree: true,
  };
  // Two documents can share the part before their colon ("The Medium Becomes
  // the Ground: …"); then the result keeps more of the title, so they differ.
  const short = searchTitle(d.title);
  const clash = publicResearch().some((o) => o.id !== d.id && searchTitle(o.title) === short);
  return shell({
    title: clash ? cutTitle(d.title) : d.title,
    description:
      plain(summary)
        .replace(/^\s*[-*+]\s+/, "")
        .slice(0, 300) ||
      firstProse(rest).slice(0, 300) ||
      `${d.kind} · ${d.topic}`,
    path: `/p/${d.id}`,
    nav: "research",
    progress: true,
    ogType: "article",
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="/p/${esc(d.id)}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="dwrap">${article}${rail}</div>${readNext(`/p/${d.id}`)}`,
  });
}
