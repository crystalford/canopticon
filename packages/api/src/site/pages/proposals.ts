// /proposals — ideas for how something could be done differently (2026-11-30):
// each explored, argued from sources and, where it helps, shown as a working
// demo. The author asked for "a pitch": an idea of his, explored and argued,
// with a demo where one makes it concrete. The first is choosing where part of
// your federal tax goes.

import { AUTHOR } from "../author";
import type { Proposal } from "../content/store";
import { allProposals } from "../content/store";
import { esc, shell } from "../layout";
import { articleHtml, inline } from "../md";
import { photoFor } from "../photos";
import { longDate, topicSlug } from "../theme";
import { followLinks, trailTo } from "../types";
import { argToc, citeBlock, repeatsOpening, sectionAnswers, splitOpening } from "./article";
import { coverFor } from "./covers";
import { shortVersion } from "./glance";
import { byline, kindLine, pieceHead, tagsOf } from "./head";
import { type ListQuery, renderListing } from "./listing";
import { readNext } from "./read-next";

const SITE = "https://canopticon.com";
export const PROPOSALS_URL = `${SITE}/proposals`;
const DESCRIPTION =
  "Proposals by Chris Telford: ideas for how something could be done differently, each explored, argued from sources and, where it helps, shown as a working demo.";

export function renderProposals(query: ListQuery = {}, opts: { signedIn?: boolean } = {}): string {
  const all = allProposals();
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": PROPOSALS_URL,
    url: PROPOSALS_URL,
    name: "Proposals",
    description: DESCRIPTION,
    author: AUTHOR,
    hasPart: all.map((p) => ({
      "@type": "CreativeWork",
      name: p.title,
      genre: "Proposal",
      url: `${PROPOSALS_URL}/${p.slug}`,
    })),
  };
  return renderListing(
    {
      base: "/proposals",
      title: "Proposals",
      dek: "Ideas for how something could be done differently. Each one says what has been tried, what the evidence shows, how it would work and what counts against it, and some come with a demo to try.",
      trail: trailTo({ section: "proposals" }),
      follow: followLinks("proposal"),
      types: ["proposal"],
      facets: ["field"],
      layout: "bar",
      view: "cards",
      one: "proposal",
      many: "proposals",
      shell: {
        title: "Proposals",
        description: DESCRIPTION,
        path: "/proposals",
        nav: "proposals",
        head: `<link rel="alternate" type="text/markdown" href="/proposals.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
      },
    },
    query,
    opts,
  );
}

/** The panel that sends a reader to the demo. */
function demoPanel(p: Proposal): string {
  if (!p.demo) return "";
  return `<section class="pr-demo" aria-label="The demo"><div><p class="pr-demo-l">Try it</p><p class="pr-demo-t">${inline(p.demo)}</p></div><a class="btn primary" href="/proposals/${esc(p.slug)}/demo">Open the demo</a></section>`;
}

export function renderProposal(p: Proposal, opts: { signedIn?: boolean } = {}): string {
  const url = `${PROPOSALS_URL}/${p.slug}`;
  const route = `/proposals/${p.slug}`;
  const body = articleHtml(p.body, { docTitle: () => null });
  const date = p.revised ?? p.date;
  const nSources = ((p.body.split(/^## Sources\s*$/m)[1] ?? "").match(/^\d+\.\s/gm) ?? []).length;
  const words = (p.body.split(/^## Sources\s*$/m)[0] ?? "").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 230));
  const opening = splitOpening(body.html);
  const top = pieceHead(route, {
    kline: kindLine(
      "Proposal",
      { href: `/topics/${topicSlug(p.topic)}`, name: p.topic },
      "",
      tagsOf(p),
    ),
    title: p.title,
    long: p.title.length > 70,
    ...(repeatsOpening(p.dek, opening.html) ? {} : { dek: `<p class="dek">${esc(p.dek)}</p>` }),
    byline: byline([
      `<time datetime="${esc(date)}">${esc(longDate(date))}</time>`,
      `${minutes} min read`,
      `${nSources} sources`,
    ]),
  });
  // The proposal's own opening comes first (2026-12-22); the short version
  // and the demo follow it.
  const short = `<div class="rp-short">${shortVersion(
    p,
    photoFor(route)
      ? { alone: true }
      : {
          cover: coverFor(
            { route, kind: "Proposal", title: p.title, topic: p.topic },
            `sv-${p.slug}`,
          ),
        },
  )}${demoPanel(p)}</div>`;
  const cite = `Telford, C. (${p.date.slice(0, 4)}). ${p.title}. Canopticon. canopticon.com/proposals/${p.slug}`;
  const foot = `<section class="panel cols" aria-label="Citation"><div><h3>Plain text</h3><div class="src-list"><a class="src-pill" href="${esc(route)}.md">This proposal as Markdown</a></div></div>${citeBlock(cite)}</section>`;
  const col = `<article class="col prose">${opening.html}${short}${opening.rest}${foot}</article>`;
  const answers = sectionAnswers(p.body);
  const heads = body.heads.filter((h) => h.text !== "Sources");
  const rail = `<aside class="rail"><div class="pfacts-a"><a class="btn sm" href="${esc(route)}.md">Markdown</a>${
    p.demo ? `<a class="btn sm" href="${esc(route)}/demo">Demo</a>` : ""
  }</div>${argToc(
    heads,
    heads.map((h) => answers.get(h.text)),
  )}</aside>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": url,
    name: p.title,
    headline: p.title,
    description: p.dek,
    genre: "Proposal",
    url,
    datePublished: p.date,
    ...(p.revised ? { dateModified: p.revised } : {}),
    author: AUTHOR,
    license: "https://creativecommons.org/licenses/by/4.0/",
    ...(p.demo ? { hasPart: { "@type": "WebApplication", name: "Demo", url: `${url}/demo` } } : {}),
  };
  return shell({
    title: p.title,
    description: p.dek,
    path: route,
    nav: "proposals",
    progress: true,
    ogType: "article",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="${esc(route)}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div>${readNext(route)}</div>`,
  });
}

/** A proposal as Markdown: its facts and short version, then the body. */
export function proposalMarkdown(p: Proposal): string {
  return [
    `# ${p.title}`,
    "",
    `> ${p.dek}`,
    "",
    "- **Kind:** Proposal",
    `- **Topic:** ${p.topic}`,
    `- **Date:** ${p.revised ?? p.date}`,
    `- **In a few words:** ${p.glance_words}`,
    `- **In one sentence:** ${p.glance_sentence}`,
    ...(p.demo ? [`- **Demo:** ${p.demo} ${PROPOSALS_URL}/${p.slug}/demo`] : []),
    "",
    p.body.trim(),
    "",
  ].join("\n");
}

export function proposalsMarkdown(): string {
  return [
    "# Proposals",
    "",
    `> ${DESCRIPTION}`,
    "",
    ...allProposals().map((p) => `- [${p.title}](${PROPOSALS_URL}/${p.slug}): ${p.dek}`),
    "",
  ].join("\n");
}
