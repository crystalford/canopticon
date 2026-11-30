// / — the front page (2026-11-29, from the "Next Front" design the author
// approved, keeping his six section cards at the top): the masthead and the
// six sections, the newest theory as one panel (its drawing, its few words,
// its sentence, what helps), the newest pieces as cards, the other theories,
// the author's picked essays and briefs, the words coined here, and one
// panel to follow along. A card is a piece in miniature: its drawing or its
// formula on a wash, then what it is, its few words, its title and sentence.

import { AUTHOR } from "../author";
import type { Article, Paper, Theory } from "../content/store";
import {
  allArticles,
  allMethods,
  allPapers,
  allTheories,
  article,
  libraryItems,
  term,
} from "../content/store";
import { libraryRowForRoute, writingFor } from "../data";
import { esc, shell } from "../layout";
import { inline } from "../md";
import { termMark } from "../term-mark";
import { coverFor } from "./covers";
import { type Entry, entryGrid, entryOfItem, entryOfMethod, entryOfTheory } from "./entry";
import { newsEntries } from "./news";

/** The author's picks for "Essays and briefs", in order. A slug that
 *  disappears is skipped, not replaced: a curated list does not quietly
 *  re-curate itself. */
const FRONT_PICKS = [
  "guess-before-you-look",
  "paying-yourself-to-do-your-own-tasks",
  "self-extinguishing-maintenance",
  "canadian-recessions-and-the-mortgage-channel",
  "the-counter-irritant-spiral",
  "whey-protein-in-hot-black-coffee",
  "unverified-hunches-in-ai-assisted-software-work",
  "temporary-foreign-workers-and-canadian-innovation",
  "seeing-what-you-rely-on",
  "bill-c-11-and-canadian-creators-in-2026",
];

/** The words shown under "Words coined here", drawn from each term's own
 *  entry (terms.json), so a card always says what the term page says. */
const NAMED_HERE = ["narcocrasis", "heterocrasis", "false-quiet", "typomora"];

/** An essay, brief or paper as an entry: its Library row where it has one. */
function writingEntry(a: Article | Paper): Entry {
  const w = writingFor(a);
  const row = libraryRowForRoute(w.route);
  if (row) return entryOfItem(row);
  return entryOfItem({
    route: w.route,
    kind: w.kind,
    topic: w.topic,
    date: w.date,
    title: w.title,
    dek: w.dek,
    stat: "",
    min: w.minutes,
  });
}

const live = (a: Article) => !a.withdrawn;

/** The newest theory, as one panel: its chart, its few words, its
 *  sentence and what helps. */
function featured(t: Theory): string {
  // Its chart, as on every cover (covers.ts): the emblem's washes and glows
  // belonged to the earlier style.
  const fig = coverFor(entryOfTheory(t).subject, `ft-${t.slug}`);
  return `<a href="/theories/${esc(t.slug)}" class="ft" aria-label="${esc(t.title)}, the newest theory"><span class="ft-fig">${fig}</span><span class="ft-say"><span class="ft-new">New theory</span>${t.glance_words ? `<span class="ft-w">${esc(t.glance_words)}</span>` : ""}<span class="ft-s"><b>${esc(t.title)}.</b> ${inline(t.glance_sentence ?? t.dek)}</span>${t.cycle_exit ? `<span class="sv-help"><b>What helps</b>${inline(t.cycle_exit)}</span>` : ""}</span></a>`;
}

function newest(skip: Set<string>): { html: string; shown: Set<string> } {
  const all: Entry[] = [
    ...allArticles().filter(live).map(writingEntry),
    ...allPapers().map(writingEntry),
    ...allMethods().map(entryOfMethod),
  ]
    .filter((e) => !skip.has(e.route))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const html = `<section class="sec" aria-labelledby="n-h"><div class="sec-h"><h2 id="n-h">Newest</h2><a href="/library" class="sec-a">Everything</a></div>${entryGrid(all)}</section>`;
  return { html, shown: new Set(all.map((e) => e.route)) };
}

function theoriesSection(list: Theory[]): string {
  if (!list.length) return "";
  return `<section class="sec" aria-labelledby="t-h"><div class="sec-h"><h2 id="t-h">Theories</h2><a href="/theories" class="sec-a">All ${allTheories().length} theories</a></div><p class="sec-p">Ideas with a name. Each says what happens, why, how well the evidence supports it, and what helps.</p>${entryGrid(list.slice(0, 3).map(entryOfTheory))}</section>`;
}

/** News (2026-11-30): the three newest pieces on current stories. */
function newsSection(): { html: string; shown: Set<string> } {
  const list = newsEntries().slice(0, 3);
  if (!list.length) return { html: "", shown: new Set() };
  return {
    html: `<section class="sec" aria-labelledby="nw-h"><div class="sec-h"><h2 id="nw-h">News</h2><a href="/news" class="sec-a">All news</a></div><p class="sec-p">Current stories in Canadian politics and the economy, with the figures in the coverage set side by side.</p>${entryGrid(list)}</section>`,
    shown: new Set(list.map((e) => e.route)),
  };
}

function essaysSection(skip: Set<string>): string {
  const cards = FRONT_PICKS.flatMap((slug) => {
    const a = article(slug);
    return a && live(a) ? [writingEntry(a)] : [];
  })
    .filter((e) => !skip.has(e.route))
    .slice(0, 6);
  if (!cards.length) return "";
  return `<section class="sec" aria-labelledby="w-h"><div class="sec-h"><h2 id="w-h">Essays and briefs</h2><a href="/essays" class="sec-a">All essays</a></div><p class="sec-p">Arguments, short and long, and briefs that each answer one question from the research.</p>${entryGrid(cards)}</section>`;
}

function wordsSection(): string {
  const terms = NAMED_HERE.flatMap((id) => {
    const t = term(id);
    return t
      ? [
          `<a href="${esc(t.route)}" class="wd">${termMark(t, 40)}<span class="wd-t"><b>${esc(t.title)}</b>${t.plain ? `<span>${esc(t.plain)}</span>` : ""}</span></a>`,
        ]
      : [];
  });
  const open = libraryItems().filter((r) => r.kind === "Open problem").length;
  return `<section class="sec" aria-labelledby="l-h"><div class="sec-h"><h2 id="l-h">Words coined here</h2><a href="/lexicon" class="sec-a">The Lexicon</a></div><div class="wds">${terms.join("")}<a href="/questions" class="wd q"><span class="wd-t"><b>Open questions</b><span>${open} the research raised and could not settle</span></span></a></div></section>`;
}

function follow(): string {
  return `<section class="fl" aria-label="Follow along"><span class="fl-l"><b>New research, once a week</b><span>One email, sent only when something new is published. Or follow one topic, or the feed.</span></span><form class="fl-f" method="get" action="/follow"><label for="home-email" class="vh">Email address</label><input id="home-email" type="email" name="email" placeholder="you@example.com" autocomplete="email" required /><button type="submit">Follow along</button></form></section>`;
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
  essays: svg('<path d="M5 6h14M5 10h14M5 14h9M5 18h6"/>'),
  research: svg(
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v4h4v3"/><circle cx="16" cy="16" r="3"/><path d="m18.2 18.2 2.3 2.3"/>',
  ),
  lexicon: svg(
    '<path d="m4 18 4.5-12L13 18M5.7 14h5.6"/><path d="M15.5 12.5c.6-.6 1.4-1 2.3-1 1.6 0 2.7 1 2.7 2.6V18M20.5 15.2c-3.6 0-5 .7-5 1.6 0 .8.6 1.3 1.6 1.3 1.8 0 3.4-1.1 3.4-2.9"/>',
  ),
  methods: svg(
    '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>',
  ),
  proposals: svg(
    '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z"/>',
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
    ["/essays", "Essays", "The arguments, short and long.", ICONS.essays],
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
    [
      "/proposals",
      "Proposals",
      "Ideas argued: what has been tried, how it would work, and a demo.",
      ICONS.proposals,
    ],
    ["/probes", "Probes", "Ideas in progress: stories, scenes, probes and poems.", ICONS.probes],
  ];
  const strip = steps
    .map(
      ([href, name, what, icon]) =>
        `<a href="${href}" class="lad-s"><span class="lad-i" aria-hidden="true">${icon}</span><span class="lad-t">${name}</span><span class="lad-d">${what}</span></a>`,
    )
    .join("");
  return `<section class="mast" aria-labelledby="mast-h"><h1 id="mast-h" class="mast-h">An independent research publication by Chris Telford.</h1><nav class="lad" aria-label="Sections">${strip}</nav></section>`;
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
      "An independent research publication by Chris Telford: theories, the essays that argue them, and the research they stand on.",
    path: "/",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: (() => {
      const theories = [...allTheories()].sort((a, b) => b.date.localeCompare(a.date));
      const top = theories[0];
      const skip = new Set(top ? [`/theories/${top.slug}`] : []);
      const nw = newsSection();
      for (const r of nw.shown) skip.add(r);
      const n = newest(skip);
      for (const r of nw.shown) n.shown.add(r);
      return `${masthead()}${top ? featured(top) : ""}${nw.html}${n.html}${theoriesSection(theories.slice(1))}${essaysSection(n.shown)}${wordsSection()}${follow()}`;
    })(),
  });
}
