// Short pages that say one thing: not found, confirmed, unsubscribed.
// Same shell as everything else, so no corner of the site falls back to the
// old design.

import { catalog } from "../catalog";
import { esc, shell } from "../layout";
import type { TypeId } from "../types";
import { entryCard } from "./entry";

const NEWEST: readonly TypeId[] = ["theory", "essay", "brief", "method", "proposal"];

export function renderNotice(args: {
  title: string;
  body: string;
  path: string;
  links?: Array<{ href: string; label: string }>;
  signedIn?: boolean;
}): string {
  const links = (args.links ?? [])
    .map((l) => `<a href="${esc(l.href)}" class="btn">${esc(l.label)}</a>`)
    .join("");
  return shell({
    title: args.title,
    description: args.body,
    path: args.path,
    noindex: true,
    signedIn: args.signedIn ?? false,
    body: `<div style="max-width:720px;padding:48px 0 24px"><h1 class="h-page">${esc(args.title)}</h1><p class="lede" style="font-size:17px;line-height:1.6;color:var(--body)">${esc(args.body)}</p>${links ? `<div class="pills" style="gap:8px;margin-top:22px">${links}</div>` : ""}</div>`,
  });
}

/** The page for an address that holds nothing: a search for the words in
 *  the address, the ways in, and the newest pieces (2026-12-02; it had been
 *  two buttons and a line about the site being rebuilt). */
export function renderNotFound(path: string, signedIn = false): string {
  const words = decodeURIComponent(path.split("/").pop() ?? "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  const newest = catalog()
    .filter((i) => NEWEST.includes(i.type))
    .slice(0, 3);
  const ways: Array<[string, string]> = [
    ["/library", "The Library"],
    ["/theories", "Theories"],
    ["/essays", "Essays"],
    ["/research", "Research"],
    ["/methods", "Methods"],
    ["/news", "News"],
  ];
  return shell({
    title: "Page not found",
    description: "There is no page at this address.",
    path,
    noindex: true,
    signedIn,
    body: `<div class="nf"><h1 class="h-page">Page not found</h1><p class="nf-p">There is no page at this address. Search for it, or start from one of the sections.</p><form class="nf-s" role="search" method="get" action="/search"><label for="nf-q" class="vh">Search the site</label><input id="nf-q" class="field" type="search" name="q" value="${esc(words)}" placeholder="Search the site" /><button type="submit" class="btn tall">Search</button></form><nav class="nf-w" aria-label="Sections">${ways
      .map(([href, label]) => `<a href="${href}" class="btn">${esc(label)}</a>`)
      .join("")}</nav></div>${
      newest.length
        ? `<section class="rnext" aria-labelledby="nf-n"><div class="sec-h"><h2 id="nf-n">Newest</h2><a class="sec-a" href="/library">The whole Library</a></div><div class="ent-grid hp-row">${newest
            .map((i) => entryCard(i.entry))
            .join("")}</div></section>`
        : ""
    }`,
  });
}

/** The page for an error on the site's side (2026-12-12: every error had
 *  fallen through to the old design's page). It reads nothing from the
 *  store, so it renders even when what failed was the store. The reference
 *  is the error's id in the site's error log. */
export function renderServerError(path: string, reference: string): string {
  const admin = /^\/(admin|op)(\/|$)/.test(path);
  const links: Array<[string, string, string]> = [
    [path, "Reload the page", "btn primary"],
    ...(admin ? ([["/admin", "Back to Admin", "btn"]] as Array<[string, string, string]>) : []),
    ["/", "Front page", "btn"],
  ];
  return shell({
    title: "Something went wrong",
    description: "This page failed to load.",
    path,
    noindex: true,
    signedIn: admin,
    body: `<div class="nf"><h1 class="h-page">Something went wrong</h1><p class="nf-p">This page failed to load. The fault is on the site's side, not your connection, and reloading usually fixes it.</p><nav class="nf-w" aria-label="Where to go">${links
      .map(([href, label, cls]) => `<a href="${esc(href)}" class="${cls}">${esc(label)}</a>`)
      .join("")}</nav><p class="nf-ref">Reference: <code>${esc(reference)}</code></p></div>`,
  });
}
