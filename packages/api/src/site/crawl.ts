// What a crawler should and should not spend its visits on (2026-12-02).
// Search Console showed 10,388 addresses "excluded by noindex" and 2,414
// indexed against a sitemap of about 440: every retired subject page
// redirected to a search-results page, which is marked noindex, so Google
// followed thousands of dead addresses into dead ends. Three rules, kept in
// one place:
//   1. A retired subject page answers 410 Gone (retiredNotice).
//   2. robots.txt keeps crawlers off search results and filtered lists,
//      which are views of pages already in the sitemap (CRAWL_SKIP).
//   3. A plain-text or CSV copy of a page names the page as its canonical
//      address in a Link header (canonicalOf).

import { renderNotice } from "./pages/notice";

/** The query parameters a list page reads (pages/listing.ts, and the older
 *  names that still land). Any address carrying one is a view of a list. */
export const LIST_PARAMS = [
  "type",
  "field",
  "tag",
  "tags",
  "in",
  "form",
  "stage",
  "len",
  "sort",
  "view",
  "q",
  "page",
  "kind",
  "topic",
  "sub",
] as const;

/** The robots.txt lines every crawler gets after its own Disallow lines. */
export const CRAWL_SKIP: string[] = [
  "Disallow: /search?",
  // A million records, each with its own address.
  "Disallow: /paid?",
  "Disallow: /paid/",
  // The tax account demo: every search, page and placed line is another address.
  "Disallow: /proposals/your-tax-line-by-line/demo?",
  ...LIST_PARAMS.flatMap((p) => [`Disallow: /*?${p}=`, `Disallow: /*&${p}=`]),
];

/** The graph-era address prefixes: each was a view of one subject. */
export const RETIRED_PREFIXES = [
  "s",
  "d",
  "t",
  "profile",
  "n",
  "pr",
  "w",
  "b",
  "c",
  "f",
  "stat",
  "l",
  "m",
  "ct",
  "record",
] as const;

/** The page a retired subject address answers with, beside status 410. */
export function retiredNotice(path: string, signedIn = false): string {
  const subject = (path.split("/").pop() ?? "").replace(/[-_]+/g, " ").trim();
  return renderNotice({
    title: "This page was retired",
    body: "Canopticon no longer keeps a page for each person, organisation and subject. The research those pages drew on is in the Library.",
    path,
    signedIn,
    links: [
      { href: "/library", label: "Open the Library" },
      ...(subject
        ? [{ href: `/search?q=${encodeURIComponent(subject)}`, label: `Search for ${subject}` }]
        : []),
    ],
  });
}

/** The page a plain-text or CSV copy belongs to: "/theories/x.md" is a copy
 *  of "/theories/x", a method's SKILL.md and an article's table of its page.
 *  null for anything that is not a copy of one page (llms.txt, the feeds). */
export function canonicalOf(path: string): string | null {
  const skill = /^(\/methods\/[^/]+)\/SKILL\.md$/.exec(path);
  if (skill?.[1]) return skill[1];
  const table = /^(\/articles\/[^/]+)\/table-\d+\.csv$/.exec(path);
  if (table?.[1]) return table[1];
  const md = /^(\/.+)\.md$/.exec(path);
  return md?.[1] ?? null;
}
