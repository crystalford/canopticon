// / — the front page (2026-11-29, from the "Next Front" design the author
// approved, keeping his six section cards at the top): the masthead and the
// six sections, the newest theory as one panel (its drawing, its few words,
// its sentence, what helps), the newest pieces as cards, the other theories,
// the author's picked essays and briefs, the words coined here, and one
// panel to follow along. A card is a piece in miniature: its drawing or its
// formula on a wash, then what it is, its few words, its title and sentence.

import { AUTHOR } from "../author";
import type { Article, Method, Paper, Theory } from "../content/store";
import {
  allArticles,
  allMethods,
  allPapers,
  allTheories,
  article,
  libraryItems,
  term,
  theory,
} from "../content/store";
import { writingFor } from "../data";
import { esc, shell } from "../layout";
import { inline } from "../md";
import { emblem, methodFigure } from "./emblems";
import { chips } from "./glance";
import { pieceFigure } from "./piece-figures";
import { theoryCard } from "./theories";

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

const WASHES = ["blue", "teal", "violet", "rose"];

/** A piece in miniature, the same unit wherever it appears here. */
interface Mini {
  route: string;
  kind: string;
  meta: string;
  words?: string | undefined;
  title: string;
  sentence?: string | undefined;
  figure: string;
  date: string;
}

function formulaFigure(formula = ""): string {
  const lines = formula
    .split("||")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  return lines.length
    ? `<ul class="sv-f">${lines.map((l) => `<li>${chips(l)}</li>`).join("")}</ul>`
    : "";
}

function fromWriting(a: Article | Paper): Mini {
  const w = writingFor(a);
  const drawn = pieceFigure(a.slug);
  return {
    route: w.route,
    kind: w.kind === "Paper" ? "Essay" : w.kind,
    meta: [w.topic, `${w.minutes} min`].filter(Boolean).join(", "),
    words: a.glance_words,
    title: w.title,
    sentence: a.glance_sentence ?? w.dek,
    figure: drawn ? `<div class="mc-draw">${drawn}</div>` : formulaFigure(a.glance_formula),
    date: a.date,
  };
}

function fromMethod(m: Method): Mini {
  const t = theory(m.theory);
  return {
    route: `/methods/${m.slug}`,
    kind: "Method",
    meta: [`${m.steps.length} steps`, t ? `from ${t.title}` : ""].filter(Boolean).join(", "),
    title: m.title,
    sentence: m.dek,
    figure: `<div class="mc-draw">${methodFigure(m.slug, m.glance_formula, m.steps.length, m.theory)}</div>`,
    date: m.date,
  };
}

function miniCard(m: Mini, i: number): string {
  const wash = WASHES[i % WASHES.length];
  const head = m.words ?? m.title;
  return `<a href="${esc(m.route)}" class="mc"><span class="mc-f w-${wash}">${m.figure}</span><span class="mc-b"><span class="mc-k"><b>${esc(m.kind)}</b>${m.meta ? `, ${esc(m.meta)}` : ""}</span><span class="mc-w">${esc(head)}</span>${m.words ? `<span class="mc-t">${esc(m.title)}</span>` : ""}${m.sentence ? `<span class="mc-s">${inline(m.sentence)}</span>` : ""}</span></a>`;
}

const live = (a: Article) => !a.withdrawn;

/** The newest theory, as one panel: its drawing, its few words, its
 *  sentence and what helps. */
function featured(t: Theory): string {
  const fig = emblem(t.slug) || formulaFigure(t.glance_formula);
  return `<a href="/theories/${esc(t.slug)}" class="ft" aria-label="${esc(t.title)}, the newest theory"><span class="ft-fig">${fig}</span><span class="ft-say"><span class="ft-new">New theory</span>${t.glance_words ? `<span class="ft-w">${esc(t.glance_words)}</span>` : ""}<span class="ft-s"><b>${esc(t.title)}.</b> ${inline(t.glance_sentence ?? t.dek)}</span>${t.cycle_exit ? `<span class="sv-help"><b>What helps</b>${inline(t.cycle_exit)}</span>` : ""}</span></a>`;
}

function newest(skip: Set<string>): { html: string; shown: Set<string> } {
  const all: Mini[] = [
    ...allArticles().filter(live).map(fromWriting),
    ...allPapers().map(fromWriting),
    ...allMethods().map(fromMethod),
  ]
    .filter((m) => !skip.has(m.route))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const html = `<section class="sec" aria-labelledby="n-h"><div class="sec-h"><h2 id="n-h">Newest</h2><a href="/library" class="sec-a">Everything</a></div><div class="mgrid">${all.map(miniCard).join("")}</div></section>`;
  return { html, shown: new Set(all.map((m) => m.route)) };
}

function theoriesSection(list: Theory[]): string {
  if (!list.length) return "";
  return `<section class="sec" aria-labelledby="t-h"><div class="sec-h"><h2 id="t-h">Theories</h2><a href="/theories" class="sec-a">All ${allTheories().length} theories</a></div><p class="sec-p">Ideas with a name. Each says what happens, why, how well the evidence supports it, and what helps.</p><div class="grid3">${list
    .slice(0, 3)
    .map((t) => theoryCard(t))
    .join("")}</div></section>`;
}

function essaysSection(skip: Set<string>): string {
  const cards = FRONT_PICKS.flatMap((slug) => {
    const a = article(slug);
    return a && live(a) ? [fromWriting(a)] : [];
  })
    .filter((m) => !skip.has(m.route))
    .slice(0, 6);
  if (!cards.length) return "";
  return `<section class="sec" aria-labelledby="w-h"><div class="sec-h"><h2 id="w-h">Essays and briefs</h2><a href="/essays" class="sec-a">All essays</a></div><p class="sec-p">Arguments, short and long, and briefs that each answer one question from the research.</p><div class="mgrid">${cards.map((m, i) => miniCard(m, i + 1)).join("")}</div></section>`;
}

function wordsSection(): string {
  const terms = NAMED_HERE.flatMap((id) => {
    const t = term(id);
    return t
      ? [
          `<a href="${esc(t.route)}" class="wd"><b>${esc(t.title)}</b>${t.plain ? `<span>${esc(t.plain)}</span>` : ""}</a>`,
        ]
      : [];
  });
  const open = libraryItems().filter((r) => r.kind === "Open problem").length;
  return `<section class="sec" aria-labelledby="l-h"><div class="sec-h"><h2 id="l-h">Words coined here</h2><a href="/lexicon" class="sec-a">The Lexicon</a></div><div class="wds">${terms.join("")}<a href="/open" class="wd q"><b>Open questions</b><span>${open} the research raised and could not settle</span></a></div></section>`;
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
      const n = newest(skip);
      return `${masthead()}${top ? featured(top) : ""}${n.html}${theoriesSection(theories.slice(1))}${essaysSection(n.shown)}${wordsSection()}${follow()}`;
    })(),
  });
}
