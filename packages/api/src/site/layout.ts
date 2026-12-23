// The shell every Black Box page shares: head, header, footer, reading
// progress, skip link. docs/blackbox/README.md §Shared chrome.
//
// Server-rendered and complete without JavaScript (standing rule 7). /site.js
// adds the conveniences — the / shortcut, the progress bar, the TOC that
// follows the reader, passage links, the cite button — and the
// page is whole without it.

import { fields } from "./content/store";
import { markThemed } from "./mark";
import { siteStylesHash } from "./styles";
import { kindLabel, shortDate, topicSlug } from "./theme";
import { COLLECTION_LIST, type Crumb, SECTION_LIST } from "./types";

export const SITE = "https://canopticon.com";

export interface ShellArgs {
  title: string;
  description: string;
  body: string;
  /** Path for the canonical link and og:url, e.g. "/library". */
  path: string;
  /** Which primary nav item is current. */
  nav?:
    | "library"
    | "theories"
    | "papers"
    | "essays"
    | "research"
    | "lexicon"
    | "methods"
    | "probes"
    | "proposals"
    | "news"
    | "videos"
    | "open"
    | "about"
    | "follow"
    | "search";
  /** Long pages carry the 2px reading-progress bar. */
  progress?: boolean;
  /** Signed in: shows the Admin pill (with its waiting count when known). */
  signedIn?: boolean;
  waiting?: number;
  ogType?: "website" | "article";
  /** Extra <head> lines: JSON-LD, citation_* meta, alternates. */
  head?: string;
  noindex?: boolean;
  /** Cloudflare Web Analytics token; nothing is emitted without one. */
  analyticsToken?: string | undefined;
  /** Extra class on <main> (e.g. "long" for the deeper bottom padding). */
  mainClass?: string;
  /** A working page (Admin's desk, a conversation): the header runs the full
   *  width, the page fills the window with its own scrolling panes, and
   *  there is no footer. */
  app?: boolean;
}

export function esc(s: string | number | null | undefined): string {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** How many things are waiting in Admin, for the header pill on every page
 *  (set per request by the site middleware, signed-in requests only). */
let WAITING = 0;
export function setWaiting(n: number): void {
  WAITING = n;
}

/** The share card for a page (site/og/card.ts, served by the /card route):
 *  a content page gets its own, anything else the record's. */
export function cardPath(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? "/";
  if (/^\/(articles|papers|theories|p|concepts|open|topics)\/[A-Za-z0-9_-]+$/.test(clean))
    return `/card${clean}.png`;
  return "/card/index.png";
}

/** The <title> a search result can show whole: about 60 characters. A long
 *  title keeps the part before its colon when that stands alone; otherwise it
 *  is cut at a word. The page's own heading and og:title keep it in full. */
export function searchTitle(t: string): string {
  if (t.length <= 60) return t;
  const head = t.split(/:\s/)[0] ?? t;
  if (head.length >= 15 && head.length <= 60) return head;
  return cutTitle(t);
}

/** A long title cut at a word, colon and all: for a page whose short form
 *  (the part before the colon) another page already uses. */
export function cutTitle(t: string): string {
  if (t.length <= 60) return t;
  return `${t.slice(0, 58).replace(/\s+\S*$/, "")}…`;
}

/** A description a result can show whole: at most 160 characters, cut at a
 *  sentence where one ends late enough, else at a word. */
export function searchDescription(d: string): string {
  const t = d.replace(/\s+/g, " ").trim();
  if (t.length <= 160) return t;
  const cut = t.slice(0, 160);
  const stop = cut.lastIndexOf(". ");
  if (stop >= 90) return cut.slice(0, stop + 1);
  return `${cut.slice(0, 157).replace(/\s+\S*$/, "")}…`;
}

export function shell(a: ShellArgs): string {
  const canonical = `${SITE}${a.path}`;
  const title = a.title ? `${esc(searchTitle(a.title))} · Canopticon` : "Canopticon";
  const desc = esc(searchDescription(a.description));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${desc}" />
<link rel="canonical" href="${esc(canonical)}" />
${a.noindex ? '<meta name="robots" content="noindex,follow" />\n' : ""}<meta property="og:site_name" content="Canopticon" />
<meta property="og:type" content="${a.ogType ?? "website"}" />
<meta property="og:title" content="${esc(a.title || "Canopticon")}" />
<meta property="og:description" content="${desc}" />
<meta property="og:url" content="${esc(canonical)}" />
<meta property="og:image" content="${SITE}${cardPath(a.path)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${esc(a.title || "Canopticon")}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:site" content="@canoptics" />
<meta name="twitter:title" content="${esc(a.title || "Canopticon")}" />
<meta name="twitter:description" content="${desc}" />
<link rel="alternate" type="application/rss+xml" title="Canopticon" href="/feed.xml" />
<link rel="alternate" type="application/feed+json" title="Canopticon (JSON Feed)" href="/feed.json" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300..900&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;display=swap" />
<link rel="stylesheet" href="/site.css?v=${siteStylesHash()}" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<meta name="color-scheme" content="light dark" />
<script>try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}</script>
${googleTag(a)}${adsTag(a)}${a.head ?? ""}
<script defer src="/site.js?v=${siteStylesHash()}"></script>
</head>
<body${a.app ? ' class="app"' : ""}>
<a href="#main" class="skip">Skip to content</a>
${header(a)}
<main id="main" class="main${a.mainClass ? ` ${a.mainClass}` : ""}">
${a.body}
</main>
${a.app ? "" : footer()}
${beacon(a.analyticsToken)}</body>
</html>`;
}

/** The Library menu (2026-12-01, nav option A): every section with its job,
 *  the seven fields, the collections and the ways into everything. A plain
 *  disclosure, so it opens without a script; on a phone it is the menu. */
const IN_MENU = new Set(["library", "lexicon", "proposals", "probes", "open", "papers"]);
function libraryMenu(nav: ShellArgs["nav"]): string {
  const sec = SECTION_LIST.map(
    (x) =>
      `<a href="${x.path}"${nav === x.id ? ' aria-current="page"' : ""}><span>${esc(x.name)}</span><span class="nm-j">${esc(x.job)}</span></a>`,
  ).join("");
  const fld = fields()
    .map((f) => `<a href="/topics/${topicSlug(f.name)}">${esc(f.name)}</a>`)
    .join("");
  const col = COLLECTION_LIST.map((c) => `<a href="${c.path}">${esc(c.name)}</a>`).join("");
  return `<details class="nav-lib"><summary${nav && IN_MENU.has(nav) ? ' aria-current="page"' : ""}>Library</summary><div class="nav-p" role="group" aria-label="Library"><div class="nm-c"><span class="nm-h">Sections</span>${sec}</div><div class="nm-c"><span class="nm-h">Fields</span>${fld}</div><div class="nm-c"><span class="nm-h">Collections</span>${col}<span class="nm-h">Also</span><a href="/videos"${nav === "videos" ? ' aria-current="page"' : ""}>Videos</a><a href="/said">Search what was said</a><a href="/files">Story files</a><a href="/questions">Open questions</a><a href="/tags">All tags</a></div><div class="nm-c"><span class="nm-h">Everything</span><a href="/library"${nav === "library" ? ' aria-current="page"' : ""}>The whole Library</a><a href="/search">Search</a><a href="/follow">Follow by email</a></div></div></details>`;
}

function header(a: ShellArgs): string {
  const cur = (k: ShellArgs["nav"]) => (a.nav === k ? ' aria-current="page"' : "");
  const waiting = a.waiting ?? WAITING;
  const admin = a.signedIn
    ? `<a href="/admin" class="admin">Admin${
        waiting ? `<span class="admin-n" title="${waiting} things waiting">${waiting}</span>` : ""
      }</a>`
    : "";
  // Follow sits in the top bar on every page (2026-12-02): the signup is the
  // site's one ask. The author's own pages show Admin there instead.
  const follow = a.signedIn ? "" : `<a href="/follow" class="hd-follow"${cur("follow")}>Follow</a>`;
  return `<div class="hd${a.app ? " wide" : ""}"><header class="hd-in"><a href="/" class="wm">${markThemed(22)}<span class="wm-w">canopticon</span></a><nav aria-label="Primary" class="nav"><a href="/theories"${cur("theories")}>Theories</a><a href="/essays"${cur("essays")}>Essays</a><a href="/research"${cur("research")}>Research</a><a href="/methods" class="nav-m"${cur("methods")}>Methods</a><a href="/news"${cur("news")}>News</a><a href="/videos"${cur("videos")}>Videos</a>${libraryMenu(a.nav)}</nav><a href="/search" class="hd-search"${cur("search")}>Search</a>${follow}<button type="button" class="theme-t" data-theme-toggle hidden><span class="vh">Dark theme</span></button>${admin}</header>${
    a.progress ? '<div class="rp"><div id="read-progress"></div></div>' : ""
  }</div>`;
}

/** What the site is, in words (2026-12-02: the author found "patterns given
 *  names, checked against the record, turned into methods anyone can run"
 *  did not sell it, and chose subjects first). The front page's hero and
 *  About's heading use the headline and the sentence under it; the footer,
 *  llms.txt, feeds and share descriptions use the one line, which keeps the
 *  site's name for itself, "An independent research publication by Chris
 *  Telford", since answer engines repeat a site's self-description. */
export const SITE_HEAD = "Independent research on health, the economy, media and how people learn.";
export const SITE_SUB =
  "By Chris Telford. Each piece works one question through the studies and the figures, names the pattern behind it, and leaves a method you can use.";
export const SITE_LINE =
  "An independent research publication by Chris Telford on health, the economy, media and how people learn. Each piece works one question through the studies and the figures, names the pattern behind it, and leaves a method you can use.";

/** The footer (2026-12-01): the line and a place to subscribe, then the site
 *  in four columns: what to read, what to use, how to follow, the site. */
function footer(): string {
  const col = (h: string, links: Array<[string, string]>) =>
    `<div class="ft-col"><span class="ft-h">${h}</span>${links.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>`;
  return `<footer class="ft"><div class="ft-in"><div class="ftr-top"><div class="ftr-id"><a href="/" class="ft-wm">${markThemed(26)}<span class="wm-w">canopticon</span></a><p class="ft-line">${esc(SITE_LINE)}</p></div><form class="ftr-form" method="get" action="/follow"><label for="ft-email" class="ftr-fl">New work, once a week</label><div class="ftr-fr"><input id="ft-email" type="email" name="email" placeholder="you@example.com" autocomplete="email" required /><button type="submit">Follow</button></div></form></div><nav aria-label="Footer" class="ft-nav">${col(
    "Read",
    [
      ["/library", "The Library"],
      ["/theories", "Theories"],
      ["/essays", "Essays"],
      ["/research", "Research"],
      ["/news", "News"],
      ["/videos", "Videos"],
      ["/files", "Story files"],
      ["/checked", "Checked"],
      ["/proposals", "Proposals"],
      ["/probes", "Probes"],
    ],
  )}${col("Use", [
    ["/methods", "Methods"],
    ["/lexicon", "Lexicon"],
    ["/questions", "Open questions"],
    ["/about#use", "Connect an AI tool"],
    ["/tags", "Tags"],
  ])}${col("Follow", [
    ["/follow", "Weekly email"],
    ["/feed.xml", "RSS feed"],
    ["/follow#feeds", "Field and tag feeds"],
    ["https://x.com/canoptics", "@canoptics on X"],
  ])}${col("The site", [
    ["/about", "About"],
    ["/about#cite", "How to cite"],
    ...(SUPPORT_URL ? ([[esc(SUPPORT_URL), "Support the work"]] as Array<[string, string]>) : []),
    ["/corrections", "Corrections"],
    ["/privacy", "Privacy"],
    ["/about#m-author", "Contact"],
  ])}</nav><div class="ftr-bot"><span>Text and figures CC BY 4.0, Chris Telford</span><span><a href="/llms.txt">llms.txt</a> <a href="/about#use">canopticon.com/mcp</a></span></div></div></footer>`;
}

/** Google Tag Manager, as the author supplied it (2026-12-01). Public pages
 *  only: never on Admin or for a signed-in operator, so his own visits are not
 *  counted. The container id is public, not a secret. Reading needs none of it. */
export const GTM_ID = "GTM-MR4VTXPW";

/** The author's Buy Me a Coffee page (2026-12-01). Empty until he supplies the
 *  address; while empty, no support button is shown anywhere. */
export const SUPPORT_URL = "";
export const GTAG_INIT =
  "window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());";
/** Google AdSense, as the author supplied it (2026-12-18). The publisher id is
 *  public. Never on a page that shows a House, Senate, CPAC or news-outlet clip:
 *  the House's and Senate's terms bar use of their video for financial gain, and
 *  CPAC's and the outlets' clips are used as fair dealing, never monetised. */
export const ADSENSE_CLIENT = "ca-pub-7885903182885218";
const NO_ADS_PATHS = /^\/(clips|videos|embed|said|files|admin|op|card)(\/|$|\.|\?)/;
export function adsAllowed(
  a: Pick<ShellArgs, "path" | "body" | "signedIn" | "app" | "noindex">,
): boolean {
  if (a.signedIn || a.app || a.noindex) return false;
  if (NO_ADS_PATHS.test(a.path)) return false;
  // A clip card, a clip's video or an embedded player anywhere on the page.
  return !/class="clip-|<video\b|\/embed\/clips\//.test(a.body);
}
function adsTag(a: ShellArgs): string {
  if (!adsAllowed(a)) return "";
  return `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>\n`;
}
function googleTag(a: ShellArgs): string {
  if (a.signedIn || a.app) return "";
  return `<script async src="https://www.googletagmanager.com/gtm.js?id=${GTM_ID}"></script>\n<script>${GTAG_INIT}</script>\n`;
}

function beacon(token: string | undefined): string {
  const safe = (token ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  return safe
    ? `<script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${safe}"}'></script>\n`
    : "";
}

/** The one header every list page wears (2026-11-24; its label became the
 *  page's path in the Library on 2026-12-01, types.ts): where it sits, one
 *  title size, one intro paragraph, a line of facts with Follow and RSS, and
 *  a rule under it. Pages outside the Library (Search, About, Follow,
 *  Privacy) carry a plain label. Detail pages keep their own header. */
/** An index page's intro in two parts (2026-12-22): its first sentence, and
 *  the rest, which a phone leaves out so the list starts sooner. A sentence
 *  is never cut, and the whole intro is in the page either way. `dek` is
 *  HTML; the split never falls inside a tag. */
export function dekParts(dek: string): string {
  let depth = 0;
  for (let i = 0; i < dek.length - 2; i++) {
    const c = dek[i];
    if (c === "<") depth++;
    else if (c === ">") depth = Math.max(0, depth - 1);
    else if (c === "." && depth === 0 && dek[i + 1] === " " && i > 40) {
      // Not inside a link or other element that is still open.
      const before = dek.slice(0, i + 1);
      const open = (before.match(/<[a-z][^>]*>/gi) ?? []).length;
      const closed = (before.match(/<\/[a-z]+>/gi) ?? []).length;
      if (open !== closed) continue;
      return `${before}<span class="ph-d2">${dek.slice(i + 1)}</span>`;
    }
  }
  return dek;
}

export function pageHead(a: {
  title: string;
  dek?: string;
  trail?: readonly Crumb[];
  label?: string;
  /** "19 theories, newest 1 Dec". */
  facts?: string;
  follow?: { follow?: string; rss?: string; label?: string };
  after?: string;
}): string {
  const k = a.trail?.length
    ? `<nav class="ph-k ph-trail" aria-label="Where this page is">${a.trail
        .map(([t, href], i) =>
          href && i < (a.trail?.length ?? 0) - 1
            ? `<a href="${esc(href)}">${esc(t)}</a>`
            : i === (a.trail?.length ?? 0) - 1
              ? `<b aria-current="page">${esc(t)}</b>`
              : `<span>${esc(t)}</span>`,
        )
        .join('<span class="ph-s" aria-hidden="true">/</span>')}</nav>`
    : a.label
      ? `<div class="ph-k"><span>${esc(a.label)}</span></div>`
      : "";
  const f = a.follow;
  const acts =
    a.facts || f
      ? `<div class="ph-a">${a.facts ? `<span class="ph-f">${esc(a.facts)}</span>` : ""}${
          f?.follow
            ? `<a href="${esc(f.follow)}" class="btn sm">${esc(f.label ?? "Follow by email")}</a>`
            : ""
        }${f?.rss ? `<a href="${esc(f.rss)}" class="btn sm ghost">RSS</a>` : ""}</div>`
      : "";
  return `<header class="ph">${k}<h1 class="ph-t">${esc(a.title)}</h1>${a.dek ? `<p class="ph-d">${dekParts(a.dek)}</p>` : ""}${acts}${a.after ?? ""}</header>`;
}

/** "19 theories, newest 1 Dec": how many, and the newest date. */
export function countLine(n: number, one: string, many: string, newest?: string): string {
  const d = newest ? shortDate(newest) : "";
  const yr = newest?.slice(0, 4);
  const when = d && yr && Number(yr) !== new Date().getFullYear() ? `${d} ${yr}` : d;
  return `${n} ${n === 1 ? one : many}${when ? `, newest ${when}` : ""}`;
}

export function pill(label: string, pair: readonly [string, string], cls = "pill"): string {
  return `<span class="${cls}" style="background:${pair[0]};color:${pair[1]}">${esc(kindLabel(label))}</span>`;
}

export function linkPill(
  href: string,
  label: string,
  pair: readonly [string, string],
  cls = "pill",
): string {
  return `<a href="${esc(href)}" class="${cls}" style="background:${pair[0]};color:${pair[1]}">${esc(label)}</a>`;
}

export function html(body: string, init: ResponseInit = {}): Response {
  return new Response(body, {
    ...init,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Pages carry the signed-in operator's Admin pill, so nothing shared may
      // keep a copy; the browser checks back every time, and may keep the
      // page for its back button (no-store would forbid that). A signed-in
      // operator's pages are never kept (site/routes.ts).
      "cache-control": "private, no-cache",
      ...(init.headers ?? {}),
    },
  });
}
