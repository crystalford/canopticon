// /glossary/<id> — a standard term the site relies on and did not coin
// (content/glossary.json): surrogate endpoint, placebo, meta-analysis. Each
// page gives the definition with the body it comes from, how this site uses
// the term, the theories here that build on it, and every piece that uses it.
// The first mention of the term in a piece links here (site/links.ts).
// Listed in the Lexicon under "Terms we use", apart from the coined words.

import { AUTHOR } from "../author";
import type { GlossaryTerm } from "../content/store";
import { glossary } from "../content/store";
import { esc, shell } from "../layout";
import { coverFor } from "./covers";
import { briefPanel } from "./glance";
import { kindLine } from "./head";

const SITE = "https://canopticon.com";
export const USED_SET = `${SITE}/lexicon#used`;

export function renderGlossaryTerm(g: GlossaryTerm, opts: { signedIn?: boolean } = {}): string {
  const route = `/glossary/${g.id}`;
  const sec = (h: string, inner: string) =>
    `<section class="term-sec"><h2>${esc(h)}</h2>${inner}</section>`;
  const builds = g.builds.length
    ? sec(
        "Built on here",
        `<ul>${g.builds.map((b) => `<li><a href="${esc(b.route)}" class="ulink">${esc(b.label)}</a></li>`).join("")}</ul>`,
      )
    : "";
  const uses = `<section class="idea-uses" aria-labelledby="uses-h"><div class="idea-more" id="uses-h">Where it appears <span class="tnum">${g.appears.length}</span></div><div class="lrows">${g.appears
    .map(
      (u) =>
        `<a href="${esc(u.route)}" class="lrow"><span class="lrow-t">${esc(u.title)}</span><span class="lrow-k">${esc(u.kind)}</span></a>`,
    )
    .join("")}</div></section>`;
  const others = glossary()
    .filter((o) => o.id !== g.id)
    .map(
      (o) =>
        `<a href="/glossary/${esc(o.id)}" class="lrow"><span class="lrow-t">${esc(o.term)}</span><span class="lrow-k">${o.appears.length} pieces</span></a>`,
    )
    .join("");
  // The reading page's top (2026-12-02): what it is in words, the term, then
  // the definition with its source beside the cover.
  const top = [
    `<header class="rp-head">${kindLine("Term we use", { href: "/lexicon#used", name: "Lexicon" })}`,
    `<h1 class="h-display">${esc(g.term)}</h1>`,
    "</header>",
    briefPanel({
      cover: coverFor({ route, kind: "Concept", title: g.term }, `sv-${g.id}`),
      label: "Definition",
      sentence: esc(g.definition),
      big: true,
      foot: `From <a href="${esc(g.source.url)}" class="ulink" rel="noopener">${esc(g.source.name)}</a>, in this site's words.`,
    }),
  ].join("");
  const col = `<article class="col idea-col">${sec("How this site uses it", `<p>${esc(g.use)}</p>`)}${builds}${uses}<div class="idea-more">More terms we use</div><div class="lrows">${others}</div></article>`;
  const rail = `<aside class="rail"><dl class="pfacts"><div><dt>Pieces using it</dt><dd>${g.appears.length}</dd></div>${
    g.aliases.length
      ? `<div class="pf-stack"><dt>Also written</dt><dd>${g.aliases.map(esc).join(", ")}</dd></div>`
      : ""
  }<div class="pf-stack"><dt>Definition from</dt><dd><a href="${esc(g.source.url)}" class="ulink" rel="noopener">${esc(g.source.name)}</a></dd></div></dl></aside>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    "@id": `${SITE}${route}#term`,
    name: g.term,
    ...(g.aliases.length ? { alternateName: g.aliases } : {}),
    description: g.definition,
    url: `${SITE}${route}`,
    sameAs: g.source.url,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      "@id": USED_SET,
      name: "Terms used at Canopticon",
    },
  };
  return shell({
    title: `${g.term}: what it means`,
    description: g.definition,
    path: route,
    nav: "lexicon",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div></div>`,
  });
}

/** The Lexicon's section for these terms: one row each, A to Z. */
export function glossarySection(): string {
  const all = glossary();
  if (!all.length) return "";
  return `<section class="sec lx-g" id="used" aria-labelledby="used-h"><div class="sec-h"><h2 id="used-h">Terms we use</h2><span class="sec-m">${all.length} entries</span></div><p class="sec-p">Standard terms from medicine, statistics and psychology that the pieces here rely on, each defined in plain words with the body it comes from.</p><div class="lx-used">${all
    .map(
      (g) =>
        `<a href="/glossary/${esc(g.id)}" class="lrow"><span class="lrow-t">${esc(g.term)}</span><span class="lrow-d">${esc(g.definition)}</span><span class="lrow-k">${g.appears.length} pieces</span></a>`,
    )
    .join("")}</div></section>`;
}

/** The same terms for the Lexicon's JSON-LD: a set of their own, apart from
 *  the terms coined here. */
export function glossarySetLd(): Record<string, unknown> {
  return {
    "@type": "DefinedTermSet",
    "@id": USED_SET,
    name: "Terms used at Canopticon",
    url: `${SITE}/lexicon#used`,
    author: AUTHOR,
    hasDefinedTerm: glossary().map((g) => ({
      "@type": "DefinedTerm",
      "@id": `${SITE}/glossary/${g.id}#term`,
      name: g.term,
      description: g.definition,
      url: `${SITE}/glossary/${g.id}`,
      sameAs: g.source.url,
    })),
  };
}
