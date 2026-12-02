// /proposals — ideas for how something could be done differently (2026-11-30):
// each explored, argued from sources and, where it helps, shown as a working
// demo. The author asked for "a pitch": an idea of his, explored and argued,
// with a demo where one makes it concrete. The first is choosing where part of
// your federal tax goes.

import { AUTHOR } from "../author";
import type { Proposal } from "../content/store";
import { allProposals } from "../content/store";
import { countLine, esc, pageHead, shell } from "../layout";
import { articleHtml, inline } from "../md";
import { longDate, topicSlug } from "../theme";
import { followLinks, trailTo } from "../types";
import { argToc, citeBlock, sectionAnswers } from "./article";
import { coverFor } from "./covers";
import { entryGrid, entryOfProposal } from "./entry";
import { shortVersion } from "./glance";
import { byline, kindLine, tagsOf } from "./head";

const SITE = "https://canopticon.com";
export const PROPOSALS_URL = `${SITE}/proposals`;
const DESCRIPTION =
  "Proposals by Chris Telford: ideas for how something could be done differently, each explored, argued from sources and, where it helps, shown as a working demo.";

export function renderProposals(opts: { signedIn?: boolean } = {}): string {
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
  const body = `${pageHead({
    title: "Proposals",
    trail: trailTo({ section: "proposals" }),
    facts: countLine(
      all.length,
      "proposal",
      "proposals",
      [...all]
        .map((x) => x.date)
        .sort()
        .pop(),
    ),
    follow: followLinks("proposal"),
    dek: "Ideas for how something could be done differently. Each one says what has been tried, what the evidence shows, how it would work and what counts against it, and some come with a demo to try.",
  })}
${all.length ? entryGrid(all.map(entryOfProposal)) : '<p class="muted">No proposals yet.</p>'}`;
  return shell({
    title: "Proposals",
    description: DESCRIPTION,
    path: "/proposals",
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="/proposals.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body,
  });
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
  const top = [
    `<header class="rp-head">${kindLine("Proposal", { href: `/topics/${topicSlug(p.topic)}`, name: p.topic }, "", tagsOf(p))}`,
    `<h1 class="h-display${p.title.length > 70 ? " long" : ""}">${esc(p.title)}</h1>`,
    `<p class="dek">${esc(p.dek)}</p>`,
    byline([
      `<time datetime="${esc(date)}">${esc(longDate(date))}</time>`,
      `${minutes} min read`,
      `${nSources} sources`,
    ]),
    "</header>",
    shortVersion(p, {
      cover: coverFor({ route, kind: "Proposal", title: p.title, topic: p.topic }, `sv-${p.slug}`),
    }),
    demoPanel(p),
  ].join("");
  const cite = `Telford, C. (${p.date.slice(0, 4)}). ${p.title}. Canopticon. canopticon.com/proposals/${p.slug}`;
  const foot = `<section class="panel cols" aria-label="Citation"><div><h3>Plain text</h3><div class="src-list"><a class="src-pill" href="${esc(route)}.md">This proposal as Markdown</a></div></div>${citeBlock(cite)}</section>`;
  const col = `<article class="col prose">${body.html}${foot}</article>`;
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
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div></div>`,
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
