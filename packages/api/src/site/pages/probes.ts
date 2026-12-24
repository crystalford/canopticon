// /probes — ideas in progress (2026-11-28): story ideas, scenes, characters,
// short probes, poems and lyrics, and notes on what is being built. Less
// formal than the theories and essays, and dated as they grow from a seed to a
// draft to a finished piece. A scene can be written in screenplay form inside
// a ```screenplay block, and is set the way a script page is.

import { AUTHOR } from "../author";
import type { Probe } from "../content/store";
import { allProbes, theory } from "../content/store";
import { esc, shell } from "../layout";
import { type Head, articleHtml, inline } from "../md";
import { photoFigure, photoFor } from "../photos";
import { longDate, topicSlug } from "../theme";
import { trailTo } from "../types";
import { argToc, citeBlock } from "./article";
import { coverFor } from "./covers";
import { byline, kindLine } from "./head";
import { type ListQuery, renderListing } from "./listing";
import { readNext } from "./read-next";

const SITE = "https://canopticon.com";
export const PROBES_URL = `${SITE}/probes`;

export const PROBE_FORMS = [
  "Story idea",
  "Scene",
  "Character",
  "Probe",
  "Poem",
  "Lyrics",
  "Build note",
  "Concept",
] as const;

// ---- screenplay ------------------------------------------------------------

const HEADING = /^(INT\.|EXT\.|INT\/EXT\.|INT\.\/EXT\.|I\/E\.?|EST\.)\s/i;
const TRANSITION = /^[A-Z][A-Z .']*TO:$/;
/** A character cue: capitals (and an extension such as (V.O.)), short. */
const CUE = /^[A-Z][A-Z0-9 .'\-]{0,38}(\s*\([A-Z.' ]+\))?$/;

/** A screenplay block, set as a script page: scene headings, action,
 *  character cues, parentheticals, dialogue and transitions, read from the
 *  plain text the way screenwriting software reads it (a subset of Fountain). */
export function screenplayHtml(text: string): string {
  const blocks = text
    .replace(/\r/g, "")
    .trim()
    .split(/\n\s*\n/);
  const out: string[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const first = (lines[0] ?? "").trim();
    if (HEADING.test(first) && lines.length === 1) {
      out.push(`<p class="sp-h">${esc(first.toUpperCase())}</p>`);
      continue;
    }
    if (TRANSITION.test(first) && lines.length === 1) {
      out.push(`<p class="sp-t">${esc(first)}</p>`);
      continue;
    }
    if (lines.length > 1 && CUE.test(first) && first === first.toUpperCase()) {
      out.push(`<p class="sp-c">${esc(first)}</p>`);
      for (const l of lines.slice(1)) {
        const t = l.trim();
        if (!t) continue;
        out.push(
          /^\(.*\)$/.test(t) ? `<p class="sp-p">${esc(t)}</p>` : `<p class="sp-d">${esc(t)}</p>`,
        );
      }
      continue;
    }
    out.push(`<p class="sp-a">${lines.map((l) => esc(l.trim())).join("<br />")}</p>`);
  }
  return `<div class="sp" role="group" aria-label="Screenplay">${out.join("")}</div>`;
}

/** A poem or lyric (```verse): stanzas split by a blank line, each line kept
 *  where the author broke it. */
export function verseHtml(text: string): string {
  const stanzas = text
    .replace(/\r/g, "")
    .trim()
    .split(/\n\s*\n/);
  return `<div class="verse">${stanzas
    .map(
      (st) =>
        `<p>${st
          .split("\n")
          .map((l) => esc(l.trim()))
          .join("<br />")}</p>`,
    )
    .join("")}</div>`;
}

/** The body, with each ```screenplay block set as a script page and the rest
 *  in the article dialect. */
function probeBody(p: Probe): { html: string; heads: Head[] } {
  // One pass of the article dialect over the whole body, so section numbers
  // run on; each screenplay block stands in as a marker paragraph and is
  // swapped for the script page afterwards.
  const scenes: string[] = [];
  const md = p.body
    .replace(/^```screenplay\s*\n([\s\S]*?)^```\s*$/gm, (_m, text: string) => {
      scenes.push(screenplayHtml(text));
      return `\n\nSCREENPLAYBLOCK${scenes.length - 1}\n\n`;
    })
    .replace(/^```verse\s*\n([\s\S]*?)^```\s*$/gm, (_m, text: string) => {
      scenes.push(verseHtml(text));
      return `\n\nSCREENPLAYBLOCK${scenes.length - 1}\n\n`;
    });
  const out = articleHtml(md, { docTitle: () => null });
  return {
    html: out.html.replace(
      /<p[^>]*>\s*SCREENPLAYBLOCK(\d+)\s*<\/p>/g,
      (_m, i: string) => scenes[Number(i)] ?? "",
    ),
    heads: out.heads,
  };
}

// ---- pages -----------------------------------------------------------------

export function renderProbes(query: ListQuery = {}, opts: { signedIn?: boolean } = {}) {
  const all = allProbes();
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": PROBES_URL,
    url: PROBES_URL,
    name: "Probes",
    description:
      "Ideas in progress by Chris Telford: story ideas, scenes, characters, short probes, poems and notes on what he is building.",
    author: AUTHOR,
    hasPart: all.map((p) => ({
      "@type": "CreativeWork",
      name: p.title,
      genre: p.form,
      url: `${PROBES_URL}/${p.slug}`,
    })),
  };
  return renderListing(
    {
      base: "/probes",
      title: "Probes",
      dek: "Ideas in progress: story ideas, scenes, characters, short probes in the manner of McLuhan's, poems and lyrics, and notes on what is being built. Each starts as a seed and is dated as it grows.",
      trail: trailTo({ section: "probes" }),
      types: ["probe"],
      facets: ["form", "stage", "field"],
      layout: "bar",
      view: "cards",
      one: "probe",
      many: "probes",
      shell: {
        title: "Probes",
        description:
          "Ideas in progress by Chris Telford: story ideas, scenes, characters, short probes, poems and notes on what he is building.",
        path: "/probes",
        nav: "probes",
        head: `<link rel="alternate" type="text/markdown" href="/probes.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
      },
    },
    query,
    opts,
  );
}

/** A probe's line on a search result. Many deks are a few words (a scene's
 *  subtitle), so a short one is followed by what the piece is. */
export function probeDescription(p: Probe): string {
  const dek = /[.?!]$/.test(p.dek) ? p.dek : `${p.dek}.`;
  if (dek.length >= 70) return p.dek;
  const what =
    p.form === "Lyrics"
      ? "Lyrics"
      : `${/^[AEIOU]/.test(p.form) ? "An" : "A"} ${p.form.toLowerCase()}`;
  return `${dek} ${what} from Chris Telford's probes, his ideas in progress.`;
}

export function renderProbe(p: Probe, opts: { signedIn?: boolean } = {}): string {
  const url = `${PROBES_URL}/${p.slug}`;
  const t = p.theory ? theory(p.theory) : null;
  const cite = `Telford, C. (${p.date.slice(0, 4)}). ${p.title}. Canopticon. canopticon.com/probes/${p.slug}`;
  const route = `/probes/${p.slug}`;
  const body = probeBody(p);
  const minutes = Math.max(1, Math.round(p.body.split(/\s+/).filter(Boolean).length / 230));
  // The reading page's top (2026-12-02): its form and stage in words, then
  // the byline. A probe has no short version; its cover heads the side.
  const top = [
    `<header class="rp-head">${kindLine(
      p.form,
      t ? { href: `/topics/${topicSlug(t.topic)}`, name: t.topic } : undefined,
      p.stage,
    )}`,
    `<h1 class="h-display${p.title.length > 70 ? " long" : ""}">${esc(p.title)}</h1>`,
    `<p class="dek">${esc(p.dek)}</p>`,
    byline([
      `<time datetime="${esc(p.date)}">${esc(longDate(p.date))}</time>`,
      `${minutes} min read`,
    ]),
    "</header>",
    photoFigure(route),
  ].join("");
  const facts = `<dl class="pfacts"><div><dt>Form</dt><dd>${esc(p.form)}</dd></div><div><dt>Stage</dt><dd>${esc(p.stage)}</dd></div>${
    t
      ? `<div><dt>Built on</dt><dd><a href="/theories/${esc(t.slug)}" class="ulink">${esc(t.title)}</a></dd></div>`
      : ""
  }</dl><div class="pfacts-a"><a class="btn sm" href="${esc(route)}.md">Markdown</a></div>`;
  // A probe with a photograph has it across the top; the side keeps a drawn
  // cover only where there is none.
  const drawn = photoFor(route)
    ? ""
    : `<div class="rail-cover">${coverFor({ route, kind: "Probe", title: p.title }, `rc-${p.slug}`)}</div>`;
  const rail = `<aside class="rail">${drawn}${facts}${body.heads.length > 1 ? argToc(body.heads, [], "In this probe") : ""}</aside>`;
  const spark =
    p.sparked_by || t
      ? `<section class="panel cols" aria-label="Where it came from"><div><h3>Sparked by</h3>${
          p.sparked_by
            ? `<p class="sp-src">${p.source_url ? `<a href="${esc(p.source_url)}" class="ulink">${inline(p.sparked_by)}</a>` : inline(p.sparked_by)}</p>`
            : ""
        }${t ? `<div class="src-list"><a class="src-pill" href="/theories/${esc(t.slug)}">${esc(t.title)}</a></div>` : ""}</div><div><h3>Plain text</h3><div class="src-list"><a class="src-pill" href="/probes/${esc(p.slug)}.md">This probe as Markdown</a></div></div>${citeBlock(cite)}</section>`
      : `<section class="panel cols" aria-label="Citation"><div><h3>Plain text</h3><div class="src-list"><a class="src-pill" href="/probes/${esc(p.slug)}.md">This probe as Markdown</a></div></div>${citeBlock(cite)}</section>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": url,
    name: p.title,
    description: p.dek,
    genre: p.form,
    creativeWorkStatus: p.stage,
    url,
    dateCreated: p.date,
    author: AUTHOR,
    license: "https://creativecommons.org/licenses/by/4.0/",
    ...(t ? { isBasedOn: `${SITE}/theories/${t.slug}` } : {}),
  };
  return shell({
    title: `${p.title}: ${p.form.toLowerCase()}`,
    description: probeDescription(p),
    path: `/probes/${p.slug}`,
    nav: "probes",
    progress: true,
    ogType: "article",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="/probes/${esc(p.slug)}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage">${top}<div class="rr"><article class="col prose probe">${body.html}${spark}</article>${rail}</div>${readNext(route)}</div>`,
  });
}

/** A probe as Markdown: its facts, then the body as written. */
export function probeMarkdown(p: Probe): string {
  return [
    `# ${p.title}`,
    "",
    `> ${p.dek}`,
    "",
    `- **Form:** ${p.form}`,
    `- **Stage:** ${p.stage}`,
    `- **Date:** ${p.date}`,
    ...(p.sparked_by
      ? [`- **Sparked by:** ${p.sparked_by}${p.source_url ? ` (${p.source_url})` : ""}`]
      : []),
    "",
    p.body.trim(),
    "",
  ].join("\n");
}

export function probesMarkdown(): string {
  return [
    "# Probes",
    "",
    "> Ideas in progress by Chris Telford: story ideas, scenes, characters, short probes, poems and lyrics, and notes on what is being built.",
    "",
    ...allProbes().map(
      (p) =>
        `- [${p.title}](${PROBES_URL}/${p.slug}) (${p.form}, ${p.stage.toLowerCase()}): ${p.dek}`,
    ),
    "",
  ].join("\n");
}
