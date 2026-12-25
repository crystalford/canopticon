// / — the front page. Rebuilt on 2026-12-22 around what is newest, after the
// author asked for an upgrade across the site: a short masthead with the
// signup in it; the newest news piece beside the newest video (the page had
// shown no video, though clips are most of the daily work); a dated list of
// everything else that is new; then the standing work: theories, methods, one
// chain from a question to a method, the author's picked essays, the Checked
// series beside the proposals, and the ways in by kind and by field. On a
// phone the first piece is on the first screen. No piece is shown twice.

import { dayWords } from "../../clips/data";
import { type ClipCard, recentClips, runTime } from "../../clips/shelf";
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
import { libraryRowForRoute, writingFor } from "../data";
import { shown as asShown, chosenLead, editOf } from "../edits";
import { HERO_PHOTOS, type Hero, heroFor, heroNear } from "../heroes";
import { SITE_LINE, esc, shell } from "../layout";
import { inline } from "../md";
import { photoFor, photoImg } from "../photos";
import { termMark } from "../term-mark";
import { shortDate, topicSlug } from "../theme";
import { chainHtml } from "./about";
import { checkedEntries } from "./checked";
import {
  type Entry,
  entryCard,
  entryDate,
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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A piece as a photograph with its words over it (2026-12-24, the author:
 *  "almost feel like thats better.. across the board"): what it is, its title
 *  and one plain sentence (site/photos.ts). A piece with no photograph yet is
 *  the same card on black, so the newest always shows. */
export function photoCard(entry: Entry, lead = false): string {
  const e = asShown(entry);
  const p = photoFor(e.route);
  const sizes = lead ? "(max-width: 1240px) 100vw, 1180px" : "(max-width: 640px) 84vw, 580px";
  const line = editOf(e.route, "line") ?? p?.line ?? e.sentence;
  return `<a href="${esc(e.route)}" class="pho${lead ? " lead" : ""}${p ? "" : " bare"}">${p ? photoImg(p, sizes) : ""}<span class="pho-b"><span class="pho-k">${esc([e.type, entryDate(e.date)].filter(Boolean).join(", "))}</span><span class="pho-t">${esc(e.title)}</span>${line ? `<span class="pho-s">${inline(line)}</span>` : ""}</span></a>`;
}

/** The newest clips: one large still, then three beside it. The class names
 *  begin "clip-", which is what keeps ads off any page that shows a clip
 *  (adsAllowed in layout.ts). */
function videoSection(list: ClipCard[]): string {
  const [top, ...rest] = list;
  if (!top) return "";
  const meta = (c: ClipCard) => `${esc(cap(c.where))}, ${esc(dayWords(c.day))}`;
  const still = (c: ClipCard, w: number, h: number) =>
    `<span class="clip-thumb"><img src="/clips/${esc(c.id)}.jpg" alt="" loading="lazy" width="${w}" height="${h}">${c.seconds ? `<span class="clip-dur">${runTime(c.seconds)}</span>` : ""}</span>`;
  const more = rest
    .slice(0, 3)
    .map(
      (c) =>
        `<a href="/clips/${esc(c.id)}" class="clip-fp sm">${still(c, 160, 90)}<span class="clip-fp-b"><span class="clip-t">${esc(c.title)}</span><span class="clip-m">${meta(c)}</span></span></a>`,
    )
    .join("");
  return `<section class="sec fp-video" aria-labelledby="fp-video"><div class="sec-h fp-sh"><h2 id="fp-video">Video</h2><a href="/videos" class="sec-a">All videos</a></div><div class="fp-v"><a href="/clips/${esc(top.id)}" class="clip-fp big">${still(top, 640, 360)}<span class="clip-fp-b"><span class="clip-t">${esc(top.title)}</span><span class="clip-m">${meta(top)}</span>${top.dek ? `<span class="clip-q">${esc(top.dek)}</span>` : ""}</span></a><div class="fp-v-s">${more}</div></div></section>`;
}

const KINDS = ["essay", "brief", "theory", "method", "proposal", "report"];

/** Every piece, newest first. Lab notes are research for the author's own
 *  products, so they stay out of what is new. */
const newest = (): Entry[] =>
  catalog()
    .filter((i) => KINDS.includes(i.type) && i.date && i.field !== "Lab notes")
    .map((i) => i.entry);

/** The top of the page: the newest news piece across the width, then the four
 *  newest pieces, two across (a research report is in Latest, below). On a phone the four are a row to swipe, so
 *  the video under them is not five screens down. */
function topSection(): { html: string; shown: Set<string> } {
  // The author can choose what leads, from Admin's chat; it stays until he
  // changes it. The section is called Newest only while that is true.
  const newestNews = newsEntries()[0];
  const chosen = chosenLead();
  const lead = (chosen && catalog().find((i) => i.route === chosen)?.entry) || newestNews;
  const heading = lead?.route === newestNews?.route ? "Newest" : "Start here";
  const rest = newest()
    .filter((e) => e.route !== lead?.route && !e.route.startsWith("/p/") && e.type !== "Report")
    .slice(0, 4);
  const all = [...(lead ? [lead] : []), ...rest];
  if (!all.length) return { html: "", shown: new Set() };
  return {
    html: `<section class="fp-top" aria-labelledby="fp-new"><div class="sec-h fp-sh"><h2 id="fp-new">${heading}</h2><a href="/news" class="sec-a">All news</a></div>${lead ? photoCard(lead, true) : ""}<div class="pho-row">${rest.map((e) => photoCard(e)).join("")}</div></section>`,
    shown: new Set(all.map((e) => e.route)),
  };
}

/** Everything else that is new, as a dated list: a piece of any kind, its
 *  date and what it is. */
function latest(skip: Set<string>): { html: string; shown: Set<string> } {
  const all = newest()
    .filter((e) => !skip.has(e.route))
    .slice(0, 8);
  if (!all.length) return { html: "", shown: new Set() };
  const rows = all
    .map(asShown)
    .map(
      (e) =>
        `<a href="${esc(e.route)}" class="fp-r"><span class="fp-r-d">${esc(entryDate(e.date))}</span><span class="fp-r-k">${esc(e.type)}</span><span class="fp-r-t">${esc(e.title)}</span></a>`,
    )
    .join("");
  return {
    html: `<section class="sec fp-latest" aria-labelledby="n-h"><div class="sec-h fp-sh"><h2 id="n-h">Latest</h2><a href="/library" class="sec-a">The whole Library</a></div><div class="fp-rows">${rows}</div></section>`,
    shown: new Set(all.map((e) => e.route)),
  };
}

function theoriesSection(all: Theory[], skip: Set<string>): string {
  const list = all.filter((x) => !skip.has(`/theories/${x.slug}`));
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

function essaysSection(skip: Set<string>): string {
  const picks = FRONT_PICKS.flatMap((slug) => {
    const a = article(slug);
    return a && live(a) ? [writingEntry(a)] : [];
  })
    .filter((e) => !skip.has(e.route))
    .slice(0, 5);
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

/** The hero (2026-12-24, site/heroes.ts): an archive photograph with the
 *  day's two sentences over it, and nothing else. The signup that was here is
 *  the Follow button in the top bar and the form in the footer. What the site
 *  is, in plain words, stays in the footer and the page's description. The
 *  arrows are links to the pairs either side, so they work without a script;
 *  site.js changes the picture in place and adds the swipe. */
function masthead(hero: Hero): string {
  const p = HERO_PHOTOS[hero.photo];
  const near = heroNear(hero);
  const arrow = (n: number, words: string, d: string) =>
    `<a href="/?hero=${n}" rel="nofollow" aria-label="${words}">${svg(`<path d="${d}"/>`)}</a>`;
  return `<section class="hero" aria-labelledby="mast-h"><picture><source media="(max-width: 700px)" srcset="/hero/${hero.photo}-phone.webp" /><img src="/hero/${hero.photo}.webp" alt="${esc(p.alt)}" style="object-position:${p.at}" fetchpriority="high" decoding="async" /></picture><h1 id="mast-h" class="hero-h">${esc(hero.line)} <span${hero.then.length < 16 ? ' class="nb"' : ""}>${esc(hero.then)}</span></h1><a class="hero-c" href="${esc(p.href)}" rel="noopener">${esc(p.credit)}</a><nav class="hero-n" aria-label="More lines">${arrow(near.before, "Previous line", "M15 5l-7 7 7 7")}${arrow(near.after, "Next line", "M9 5l7 7-7 7")}</nav></section>`;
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

/** The ways in (2026-12-22): the seven sections and the Library as tiles,
 *  then the seven fields and the tags as one line of links. No counts: what
 *  a section is for says more than how full it is. */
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
  const byField = [
    ...fields().map((f) => `<a href="/topics/${esc(topicSlug(f.name))}">${esc(f.name)}</a>`),
    `<a href="/tags">Tags</a>`,
  ].join("");
  return `<section class="sec fp-dir" aria-labelledby="k-h"><div class="sec-h"><h2 id="k-h">What’s here</h2><a href="/about" class="sec-a">About the site</a></div><nav class="lad" aria-label="Sections">${strip}</nav><nav class="fp-fields" aria-label="Fields"><span>By field</span>${byField}</nav></section>`;
}

export function renderFront(opts: { signedIn?: boolean; hero?: Hero } = {}): string {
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
      const top = topSection();
      const shown = new Set(top.shown);
      const l = latest(shown);
      for (const r of l.shown) shown.add(r);
      return `${masthead(opts.hero ?? heroFor())}${top.html}${videoSection(recentClips(4))}${l.html}${theoriesSection(theories, shown)}${methodsSection(shown)}${chainSection()}${essaysSection(shown)}${collectionsSection()}${sectionsSection()}${wordsSection()}`;
    })(),
  });
}
