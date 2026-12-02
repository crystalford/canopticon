// / — the front page (2026-11-29, from the "Next Front" design the author
// approved; brought up to the Library, fields, collections and methods on
// 2026-12-02): the masthead with the seven sections and the Library; the
// newest theory as one panel; News and the newest pieces as cards; one chain
// from a question to a method; theories and the methods built from them; one
// panel to follow along; the author's picked essays and briefs as rows; the
// Checked series beside the proposals; the seven fields; the words coined
// here. A card is a piece in miniature: its drawing on a wash, then what it
// is, its title and sentence. On a phone each row of cards scrolls sideways.

import { AUTHOR } from "../author";
import { catalog } from "../catalog";
import type { Article, Paper, Theory } from "../content/store";
import {
  allMethods,
  allProposals,
  allTheories,
  article,
  fields,
  libraryItems,
  term,
} from "../content/store";
import { allTags, libraryRowForRoute, writingFor } from "../data";
import { SITE_HEAD, SITE_LINE, SITE_SUB, esc, shell } from "../layout";
import { inline } from "../md";
import { termMark } from "../term-mark";
import { shortDate, topicSlug } from "../theme";
import { chainHtml } from "./about";
import { checkedEntries } from "./checked";
import { coverFor } from "./covers";
import {
  type Entry,
  entryCard,
  entryList,
  entryOfItem,
  entryOfMethod,
  entryOfTheory,
} from "./entry";
import { newsEntries } from "./news";

/** A row of cards. On a phone it scrolls sideways, one card and the edge of
 *  the next in view, so three cards cost one card's height. */
const cards = (list: Entry[]): string =>
  list.length ? `<div class="ent-grid hp-row">${list.map(entryCard).join("")}</div>` : "";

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
  // Essays, briefs, methods and proposals, from the Library's own list.
  const all: Entry[] = catalog()
    .filter((i) => ["essay", "brief", "method", "proposal"].includes(i.type) && !skip.has(i.route))
    .slice(0, 3)
    .map((i) => i.entry);
  const html = `<section class="sec" aria-labelledby="n-h"><div class="sec-h"><h2 id="n-h">Newest</h2><a href="/library" class="sec-a">The whole Library</a></div>${cards(all)}</section>`;
  return { html, shown: new Set(all.map((e) => e.route)) };
}

function theoriesSection(list: Theory[]): string {
  if (!list.length) return "";
  return `<section class="sec" aria-labelledby="t-h"><div class="sec-h"><h2 id="t-h">Theories</h2><a href="/theories" class="sec-a">All ${allTheories().length} theories</a></div><p class="sec-p">Ideas with a name. Each says what happens, why, how well the evidence supports it, and what helps.</p>${cards(list.slice(0, 3).map(entryOfTheory))}</section>`;
}

/** Methods (2026-12-02): the site line ends "turned into methods anyone can
 *  run", so the three newest stand on the front page. */
function methodsSection(skip: Set<string>): string {
  const all = [...allMethods()].sort((a, b) => b.date.localeCompare(a.date));
  // A method already under Newest is not shown twice.
  const list = all.filter((m) => !skip.has(`/methods/${m.slug}`));
  if (!list.length) return "";
  return `<section class="sec" aria-labelledby="m-h"><div class="sec-h"><h2 id="m-h">Methods</h2><a href="/methods" class="sec-a">All ${all.length} methods</a></div><p class="sec-p">Procedures built from the theories. Each gives the steps, an instruction to paste into an AI tool, a worked example and where it fails.</p>${cards(list.slice(0, 3).map(entryOfMethod))}</section>`;
}

/** One chain, start to finish (About's): what the site line means, shown
 *  with real pieces. */
function chainSection(): string {
  return `<section class="sec" aria-labelledby="c-h"><div class="sec-h"><h2 id="c-h">From a question to a method</h2><a href="/about#how" class="sec-a">How a piece is built</a></div><p class="sec-p">Each piece here leaves something behind: a pattern with a name, a claim set against the figures, or steps anyone can run. One chain, start to finish:</p>${chainHtml()}</section>`;
}

/** News (2026-11-30): the three newest pieces on current stories. */
function newsSection(): { html: string; shown: Set<string> } {
  const list = newsEntries().slice(0, 3);
  if (!list.length) return { html: "", shown: new Set() };
  return {
    html: `<section class="sec" aria-labelledby="nw-h"><div class="sec-h"><h2 id="nw-h">News</h2><a href="/news" class="sec-a">All news</a></div><p class="sec-p">Current stories in Canadian politics and the economy, with the figures in the coverage set side by side.</p>${cards(list)}</section>`,
    shown: new Set(list.map((e) => e.route)),
  };
}

function essaysSection(skip: Set<string>): string {
  const picks = FRONT_PICKS.flatMap((slug) => {
    const a = article(slug);
    return a && live(a) ? [writingEntry(a)] : [];
  })
    .filter((e) => !skip.has(e.route))
    .slice(0, 6);
  if (!picks.length) return "";
  return `<section class="sec" aria-labelledby="w-h"><div class="sec-h"><h2 id="w-h">Essays and briefs</h2><a href="/essays" class="sec-a">All essays</a><a href="/research?type=brief" class="sec-a two">All briefs</a></div><p class="sec-p">Arguments, short and long, and briefs that each answer one question from the research. A few to start with:</p>${entryList(picks)}</section>`;
}

/** Two collections side by side, as lists: the Checked series, and the
 *  proposals with the demos that go with them. */
function collectionsSection(): string {
  const item = (href: string, title: string, meta: string) =>
    `<a href="${esc(href)}" class="hp-li"><span class="hp-lt">${esc(title)}</span><span class="hp-lm">${esc(meta)}</span></a>`;
  const checked = checkedEntries()
    .slice(0, 4)
    .map((e) => item(e.route, e.title, shortDate(e.date)))
    .join("");
  const proposals = [...allProposals()]
    .sort((a, b) => (b.revised ?? b.date).localeCompare(a.revised ?? a.date))
    .slice(0, 4)
    .map((p) =>
      item(`/proposals/${p.slug}`, p.title, p.demo ? "With a demo to try" : shortDate(p.date)),
    )
    .join("");
  const col = (id: string, href: string, name: string, what: string, list: string, all: string) =>
    list
      ? `<div class="hp-col" aria-labelledby="${id}"><div class="hp-ch"><h2 id="${id}"><a href="${href}">${name}</a></h2><a href="${href}" class="sec-a">${all}</a></div><p class="hp-cp">${what}</p><div class="hp-ul">${list}</div></div>`
      : "";
  return `<section class="sec hp-two">${col(
    "ck-h",
    "/checked",
    "Checked",
    "Lists of open questions, forecasts, temporary measures and budget figures, gone back to and set against what has happened since.",
    checked,
    "All checked",
  )}${col(
    "pr-h",
    "/proposals",
    "Proposals",
    "Ideas for doing something differently, argued from what has been tried and what the evidence shows, with the objections stated.",
    proposals,
    "All proposals",
  )}</section>`;
}

/** The seven fields (and the tags that run across them): the other way into
 *  the Library, by what a piece is about. */
function fieldsSection(): string {
  const tiles = fields()
    .map(
      (f) =>
        `<a href="/topics/${esc(topicSlug(f.name))}" class="hp-f"><b>${esc(f.name)}</b><span>${esc(f.note)}</span></a>`,
    )
    .join("");
  const tags = allTags()
    .slice(0, 6)
    .map((t) => t.name);
  const tagTile = `<a href="/tags" class="hp-f t"><b>Tags</b><span>Places, people and subjects that run across the fields${tags.length ? `: ${esc(tags.join(", "))} and more.` : "."}</span></a>`;
  return `<section class="sec" aria-labelledby="f-h"><div class="sec-h"><h2 id="f-h">Browse by field</h2><a href="/library" class="sec-a">The whole Library</a></div><p class="sec-p">Every piece is filed under one field, whatever kind of piece it is.</p><div class="hp-fs">${tiles}${tagTile}</div></section>`;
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

/** The signup the hero features (2026-12-02): the dark Follow panel, stood
 *  beside the site line, with the ways to follow only part of the site. */
function signup(): string {
  const only = (
    [
      ["/follow?kind=theory", "New theories"],
      ["/follow?kind=method", "New methods"],
      ["/follow?kind=news", "News"],
      ["/follow", "Choose fields"],
      ["/feed.xml", "RSS"],
    ] as const
  )
    .map(([href, label]) => `<a href="${href}">${label}</a>`)
    .join("");
  return `<div class="fl hero-f"><span class="fl-l"><b>New work, once a week</b><span>One email, sent only when something new is published. Free, and one click to stop.</span></span><form class="fl-f" method="get" action="/follow" aria-label="Follow by email"><label for="home-email" class="vh">Email address</label><input id="home-email" type="email" name="email" placeholder="you@example.com" autocomplete="email" required /><button type="submit">Follow along</button></form><span class="fl-k"><span>Or only part of it:</span>${only}</span></div>`;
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
  library: svg(
    '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M14 16.5h5M16.5 14v5"/>',
  ),
};

/** The hero (2026-12-02, the author's ask): what the site is, in its own
 *  plain words, beside a signup. The section tiles that stood here moved
 *  down the page (sectionsSection). */
function hero(): string {
  return `<section class="mast hero" aria-labelledby="mast-h"><div class="hero-l"><h1 id="mast-h" class="mast-h">${esc(SITE_HEAD)}</h1><p class="mast-p">${esc(SITE_SUB)}</p><p class="hero-go"><a href="/theories" class="btn tall">Start with the theories</a><a href="/library" class="btn tall">Browse the Library</a><a href="/about" class="btn tall ghost">About</a></p></div>${signup()}</section>`;
}

/** The seven sections and the Library, as tiles: what a section is for.
 *  No counts: what a section is for says more than how full it is. */
function sectionsSection(): string {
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
    [
      "/lexicon",
      "Lexicon",
      "The words: terms coined here, defined, and the questions left open.",
      ICONS.lexicon,
    ],
    [
      "/methods",
      "Methods",
      "The tools: procedures built from the theories, to run by hand or in an AI tool.",
      ICONS.methods,
    ],
    [
      "/proposals",
      "Proposals",
      "Ideas argued: what has been tried, how it would work, and a demo.",
      ICONS.proposals,
    ],
    ["/probes", "Probes", "Ideas in progress: stories, scenes, probes and poems.", ICONS.probes],
    [
      "/library",
      "Library",
      "Everything in one list, with filters by type, field and tag.",
      ICONS.library,
    ],
  ];
  const strip = steps
    .map(
      ([href, name, what, icon]) =>
        `<a href="${href}" class="lad-s${href === "/library" ? " lad-lib" : ""}"><span class="lad-i" aria-hidden="true">${icon}</span><span class="lad-t">${name}</span><span class="lad-d">${what}</span></a>`,
    )
    .join("");
  return `<section class="sec" aria-labelledby="k-h"><div class="sec-h"><h2 id="k-h">What’s here</h2><a href="/about" class="sec-a">About the site</a></div><p class="sec-p">Eight ways in, by the kind of piece.</p><nav class="lad" aria-label="Sections">${strip}</nav></section>`;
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
        description: SITE_LINE,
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
    description: SITE_LINE,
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
      return `${hero()}${top ? featured(top) : ""}${nw.html}${n.html}${chainSection()}${theoriesSection(theories.slice(1))}${methodsSection(n.shown)}${essaysSection(n.shown)}${collectionsSection()}${sectionsSection()}${fieldsSection()}${wordsSection()}`;
    })(),
  });
}
