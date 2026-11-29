// / — the front page, in the order of the site's four sections (2026-11-24):
// the masthead naming them (the idea, the argument, the evidence, the words),
// then Theories (live: every one is a deliberate act), Writing (the McLuhan
// series as one card, then the other papers and hand-picked essays),
// Research (hand-picked briefs beside the newest reports, then the topics)
// and the Lexicon with the open questions. New writing does not
// appear here on its own (author decision, 10 Oct) — the counts are live, the
// picks are not.

import { AUTHOR } from "../author";
import type { LibraryItem } from "../content/store";
import { allPapers, allTheories, article, libraryItems, sayOf, term } from "../content/store";
import {
  latestResearch,
  publicResearchCount,
  researchTopics,
  seriesPapers,
  writingFor,
} from "../data";
import { esc, shell } from "../layout";
import { longDate, shortDate } from "../theme";
import { handleOf, kindWord, metaLine, termCard } from "./entry";
import { theoryCard } from "./theories";

/** The author's picks, in order. A slug that disappears is skipped, not
 *  replaced: a curated page does not quietly re-curate itself. */
const FRONT_ESSAYS = [
  "guess-before-you-look",
  "self-extinguishing-maintenance",
  "the-counter-irritant-spiral",
  "unverified-hunches-in-ai-assisted-software-work",
  "seeing-what-you-rely-on",
];

const FRONT_ARTICLES = [
  "paying-yourself-to-do-your-own-tasks",
  "canadian-recessions-and-the-mortgage-channel",
  "temporary-foreign-workers-and-canadian-innovation",
  "whey-protein-in-hot-black-coffee",
  "bill-c-11-and-canadian-creators-in-2026",
];

/** The author's picks for the Lexicon section; each card is drawn from the
 *  term's own entry (terms.json), so it always says what the term page says. */
const NAMED_HERE = ["sensory-syncrasis", "narcocrasis", "typomora"];

function seriesCard(): string {
  const series = seriesPapers();
  const rows = series
    .map(
      ({ item, paper: p }, i) =>
        `<a href="/papers/${esc(p.slug)}" class="ser-row${i ? "" : " first"}"><span class="ser-n">${String(i + 1).padStart(2, "0")}</span><span style="min-width:0"><span class="ser-t">${esc(p.title)}</span><span class="ser-d">${esc(item.blurb)}</span></span><span class="ser-r"><span class="ser-m">${esc(item.tag)}, ${item.minutes} min</span></span></a>`,
    )
    .join("");
  const days = series.map((s) => s.paper.date).sort();
  const first = days[0] ?? "";
  const last = days[days.length - 1] ?? "";
  const d1 = shortDate(first).split(" ")[0] ?? "";
  const span = first === last ? longDate(first) : `${d1}–${longDate(last)}`;
  return `<section aria-label="The McLuhan paper series" class="ser"><div class="ser-head"><h3 class="ser-h">McLuhan said every medium changes the ratio among our senses. Seven papers take that literally.</h3><p class="ser-p">Six papers test it — from ADHD and typing to drugs and addiction — and the synthesis finds one configuration that media, drugs and illness all re-temper.</p></div><div class="ser-list">${rows}</div><p class="ser-foot">Published ${esc(span)}. Read them in order or start anywhere; each cites the published literature with numbered references.</p></section>`;
}

/** Every theory, newest revision first: the publication's formal work, live
 *  (there are few, and each one is a deliberate act of the author's). */
function theoriesSection(): string {
  const list = [...allTheories()].sort((a, b) =>
    (b.revised ?? b.date).localeCompare(a.revised ?? a.date),
  );
  if (!list.length) return "";
  const cards = list
    .slice(0, 3)
    .map((t) => theoryCard(t))
    .join("");
  return `<section class="sec" aria-labelledby="t-h"><div class="sec-h"><h2 id="t-h">Theories</h2><a href="/theories" class="sec-a">All theories</a></div><p class="sec-p">Named ideas stated formally: a claim, propositions graded by the evidence behind them, the primary studies they rest on, and what counts against them.</p><div class="grid3">${cards}</div></section>`;
}

function namedHere(): string {
  const cards = NAMED_HERE.flatMap((id) => {
    const t = term(id);
    if (!t) return [];
    return [
      termCard({
        name: t.title,
        route: t.route,
        definition: t.definition ?? t.body,
        say: sayOf(t),
        plain: t.plain,
        etymology: t.etymology,
        first: t.artTitle || t.from || undefined,
        date: t.coined,
      }),
    ];
  });
  const open = libraryItems().filter((r) => r.kind === "Open problem").length;
  return `<section class="sec" aria-labelledby="l-h"><div class="sec-h"><h2 id="l-h">Lexicon</h2><a href="/lexicon" class="sec-a">Every term</a></div><p class="sec-p">Names for patterns the work found that had none. Each has its own page with a definition, examples and how it differs from existing terms.</p><div class="grid3 wide">${cards.join("")}</div><a href="/open" class="open-line"><span class="open-n tnum">${open}</span><span><strong>Open questions.</strong> What the research raised and could not settle, each with what is known and what is missing.</span><span aria-hidden="true" class="open-arrow">\u2192</span></a></section>`;
}

function researchRow(r: LibraryItem): string {
  return `<a href="${esc(r.route)}" class="wrow"><span class="er-t">${esc(r.title)}</span>${metaLine([r.sub && r.sub !== "Research" ? r.sub : undefined, r.topic, r.dateLabel ?? shortDate(r.date)])}</a>`;
}

/** One small drawing per section, in the line weight of the theory figures:
 *  a loop, lines of text, a magnifier over a page, a letter pair, a track,
 *  a spark. */
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  theories: svg(
    '<path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19 4v4h-4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  ),
  writing: svg('<path d="M5 6h14M5 10h14M5 14h9M5 18h6"/>'),
  research: svg(
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v4h4v3"/><circle cx="16" cy="16" r="3"/><path d="m18.2 18.2 2.3 2.3"/>',
  ),
  lexicon: svg(
    '<path d="m4 18 4.5-12L13 18M5.7 14h5.6"/><path d="M15.5 12.5c.6-.6 1.4-1 2.3-1 1.6 0 2.7 1 2.7 2.6V18M20.5 15.2c-3.6 0-5 .7-5 1.6 0 .8.6 1.3 1.6 1.3 1.8 0 3.4-1.1 3.4-2.9"/>',
  ),
  methods: svg(
    '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>',
  ),
  probes: svg(
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  ),
};

/** The masthead: what the site is, in its own plain words, and its five
 *  sections as one strip — the idea, the argument, the evidence, the words,
 *  the tools.
 *  No counts: what a section is for says more than how full it is. */
function masthead(): string {
  const steps: Array<[string, string, string, string]> = [
    [
      "/theories",
      "Theories",
      "The ideas: named, stated formally and graded by their evidence.",
      ICONS.theories,
    ],
    ["/writing", "Writing", "The arguments: essays and papers, short and long.", ICONS.writing],
    [
      "/research",
      "Research",
      "The evidence: reports kept whole, and briefs written from them.",
      ICONS.research,
    ],
    ["/lexicon", "Lexicon", "The words: every term coined here, defined.", ICONS.lexicon],
    [
      "/methods",
      "Methods",
      "The tools: procedures built from the theories, to run on any piece.",
      ICONS.methods,
    ],
    ["/probes", "Probes", "Ideas in progress: stories, scenes, probes and poems.", ICONS.probes],
  ];
  const strip = steps
    .map(
      ([href, name, what, icon]) =>
        `<a href="${href}" class="lad-s"><span class="lad-i" aria-hidden="true">${icon}</span><span class="lad-t">${name}</span><span class="lad-d">${what}</span></a>`,
    )
    .join("");
  return `<section class="mast" aria-labelledby="mast-h"><h1 id="mast-h" class="mast-h">An independent research publication by Chris Telford.</h1><p class="mast-p">Theories of his own, the essays and papers that argue them, and the research they stand on.</p><nav class="lad" aria-label="Sections">${strip}</nav></section>`;
}

/** One row of writing: its title, its few words, then what it is and when. */
function wrow(w: ReturnType<typeof writingFor>, kind = true): string {
  const handle = handleOf(w.route, w.dek);
  return `<a href="${esc(w.route)}" class="wrow"><span class="er-t">${esc(w.title.split(/:\s/)[0] ?? w.title)}</span>${handle ? `<span class="er-h">${esc(handle)}</span>` : ""}${metaLine([`${w.minutes} min`, w.topic, shortDate(w.date)], kind ? kindWord(w.kind) : "")}</a>`;
}

const picks = (slugs: string[]) =>
  slugs.flatMap((slug) => {
    const a = article(slug);
    return a && !a.withdrawn ? [writingFor(a)] : [];
  });

/** Writing: the McLuhan series as one card, then the papers outside it and
 *  the author's picked essays, side by side. */
function writingSection(): string {
  const inSeries = new Set(seriesPapers().map((s) => s.paper.slug));
  const papers = allPapers()
    .filter((p) => !inSeries.has(p.slug))
    .map((p) => writingFor(p));
  const rows = [...papers, ...picks(FRONT_ESSAYS)].map((w) => wrow(w)).join("");
  const n = libraryItems().filter((r) => r.kind === "Essay" || r.kind === "Paper").length;
  return `<section class="sec" aria-labelledby="w-h"><div class="sec-h"><h2 id="w-h">Writing</h2><a href="/writing" class="sec-a">All ${n} essays and papers</a></div><p class="sec-p">The arguments. Essays make one in a few minutes; papers work an idea through the published research with numbered references.</p>${seriesCard()}<div class="wgrid">${rows}</div></section>`;
}

/** Research: briefs beside the newest reports, then the topics. */
function researchSection(): string {
  const briefs = picks(FRONT_ARTICLES)
    .map((w) => wrow(w, false))
    .join("");
  const nBriefs = libraryItems().filter((r) => r.kind === "Brief").length;
  const reports = latestResearch(6)
    .map((r) => researchRow(r))
    .join("");
  const topics = researchTopics()
    .map(
      (t) =>
        `<a href="/topics/${esc(t.slug)}" class="tpill">${esc(t.name)}<span class="n">${t.count}</span></a>`,
    )
    .join("");
  return `<section class="sec" aria-labelledby="r-h"><div class="sec-h"><h2 id="r-h">Research</h2><a href="/research" class="sec-a">All research</a></div><p class="sec-p">The evidence everything above stands on: the reports, and briefs that each answer one question from them.</p><div class="wcols"><div class="wcol"><div class="wcol-h"><span class="wcol-n">Briefs</span><span>One question each, answered from the reports</span></div>${briefs}<a href="/research?kind=Brief" class="row-more">All ${nBriefs} briefs</a></div><div class="wcol"><div class="wcol-h"><span class="wcol-n">Reports</span><span>The newest</span></div><div class="rows slim wcol-rows">${reports}</div><a href="/research?kind=Report" class="row-more">All ${publicResearchCount()} reports</a></div></div><div class="topics-card"><span class="topics-h">Browse by topic</span><div class="pills" style="gap:8px">${topics}</div></div></section>`;
}

function checkable(): string {
  return `<section class="checkable"><div class="checkable-l"><strong>Follow along</strong>New theories, essays and research as they are published, by email, by topic or by feed.</div><div class="checkable-r"><p class="ck-p"><strong>Get new research by email.</strong> One email a week, only when something new is published. Unsubscribe any time.</p><form class="form-row" method="get" action="/follow"><label for="home-email" class="vh">Email address</label><input id="home-email" class="field ck-f" type="email" name="email" placeholder="you@example.com" autocomplete="email" required /><button type="submit" class="btn ck-b">Get the weekly email</button></form><div class="ck-l"><a href="/follow">Follow one topic</a><a href="/about#m-machines">RSS feed</a><a href="/about#m-machines">llms.txt for agents</a></div></div></section>`;
}

export function renderFront(opts: { signedIn?: boolean } = {}): string {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://canopticon.com/#org",
        name: "Canopticon",
        url: "https://canopticon.com/",
        founder: AUTHOR,
      },
      {
        "@type": "WebSite",
        "@id": "https://canopticon.com/#site",
        name: "Canopticon",
        url: "https://canopticon.com/",
        description: "An independent research publication by Chris Telford.",
        publisher: { "@id": "https://canopticon.com/#org" },
        author: AUTHOR,
        potentialAction: {
          "@type": "SearchAction",
          target: "https://canopticon.com/search?q={query}",
          "query-input": "required name=query",
        },
      },
    ],
  };
  return shell({
    title: "",
    description:
      "An independent research publication by Chris Telford: theories, the essays and papers that argue them, and the research they stand on.",
    path: "/",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `${masthead()}${theoriesSection()}${writingSection()}${researchSection()}${namedHere()}${checkable()}`,
  });
}
