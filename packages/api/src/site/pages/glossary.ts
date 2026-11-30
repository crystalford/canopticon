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
  const uses = `<section class="idea-uses" aria-labelledby="uses-h"><div class="idea-more" id="uses-h">Where it appears <span class="tnum">${g.appears.length}</span></div><div style="display:flex;flex-direction:column">${g.appears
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
  const article = `<article class="idea-col"><div class="pills"><a href="/lexicon#used" class="pill lg">Term we use</a></div><h1 class="h-display" style="max-width:none;margin:14px 0 22px">${esc(g.term)}</h1><section class="idea-def concept"><div class="idea-def-h">Definition</div><p>${esc(g.definition)}</p><p class="term-src">From <a href="${esc(g.source.url)}" class="ulink" rel="noopener">${esc(g.source.name)}</a>, in this site's words.</p></section>${sec("How this site uses it", `<p>${esc(g.use)}</p>`)}${builds}${uses}<div class="idea-more">More terms we use</div><div style="display:flex;flex-direction:column">${others}</div></article>`;
  const rail = `<aside class="rail tight"><div class="meta"><div class="meta-r"><span>Kind</span><span>Term we use</span></div><div class="meta-r"><span>Pieces using it</span><span class="tnum">${g.appears.length}</span></div>${g.aliases.length ? `<div class="meta-r stack-v"><span>Also written</span><span>${g.aliases.map(esc).join(", ")}</span></div>` : ""}<div class="meta-r stack-v"><span>Definition from</span><a href="${esc(g.source.url)}" class="ulink" rel="noopener">${esc(g.source.name)}</a></div></div></aside>`;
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
    body: `<div class="idea-wrap">${article}${rail}</div>`,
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
