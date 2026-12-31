// Admin's frame: its places (2026-12-24, docs/admin-plan.md; five of them since
// 2026-12-27, each with one job). Home asks and says what needs him, Projects
// (Stories until 2026-12-30) is what there is on each, the Studio makes, Videos finds and shares, and
// Published says how it is doing. Down the left on a computer, along the bottom
// on a phone. Search and Settings stand beside them, not among them.

import type { AddOnId } from "../../addons/list";
import { on } from "../../addons/state";
import { esc } from "../layout";
import { placeHref } from "./clips-tabs";

export type AdminPlace =
  | "home"
  | "stories"
  | "studio"
  | "clips"
  | "search"
  | "published"
  | "settings";

const draw = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const PLACES: ReadonlyArray<{
  id: AdminPlace;
  href: string;
  name: string;
  note: string;
  icon: string;
  /** Shown while this add-on is on. */
  of?: AddOnId;
  /** Down the side only: on a phone it is in the bar at the top. */
  side?: boolean;
}> = [
  {
    id: "home",
    href: "/admin",
    name: "Home",
    note: "Ask for anything, and what needs you",
    icon: draw('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  },
  {
    id: "stories",
    href: "/admin/clips/stories",
    name: "Projects",
    note: "Each project's research and what you made from it, and what is coming up",
    icon: draw(
      '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    ),
  },
  {
    id: "studio",
    href: "/admin/studio",
    name: "Studio",
    note: "Everything you make: videos, montages, commentary, essays and pieces",
    icon: draw(
      '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3.3 9L20 4.6M8 7.8l2.6 -2.9M13.4 6.3L16 3.6"/>',
    ),
  },
  {
    id: "clips",
    href: "/admin/clips",
    name: "Videos",
    note: "Every video, short and long, and everywhere it can go",
    icon: draw(
      '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.2 9.3v5.4l4.6-2.7z"/>',
    ),
    of: "clips",
  },
  {
    id: "published",
    href: "/admin/published",
    name: "Published",
    note: "What is out, how it is doing and where it has gone",
    icon: draw('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.3l2.4 2.4 4.6-5"/>'),
  },
  {
    id: "search",
    href: "/admin/search",
    name: "Search",
    note: "What was paid, what was said, your own work, and new research",
    icon: draw('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
    // Search and Settings stand in the bar at the top of a phone (layout.ts).
    side: true,
  },
  {
    id: "settings",
    href: "/admin/setup",
    name: "Settings",
    note: "Accounts, where clips come from, posting, add-ons and the brand",
    icon: draw(
      '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    ),
    side: true,
  },
];

export const ADMIN_PLACES = PLACES;

/** The page inside the frame. `flush`: the page brings its own panes and
 *  padding (Writing's two columns). */
export function adminFrame(
  current: AdminPlace,
  body: string,
  opts: { flush?: boolean } = {},
): string {
  const links = PLACES.filter((p) => !p.of || p.id === current || on(p.of))
    .map(
      (p) =>
        `<a href="${placeHref(p.id, p.href)}" class="adm-l${p.id === current ? " on" : ""}${p.side ? " side" : ""}"${p.id === current ? ' aria-current="page"' : ""} title="${esc(p.note)}">${p.icon}<span>${esc(p.name)}</span></a>`,
    )
    .join("");
  return `<div class="adm"><nav class="adm-nav" aria-label="Admin">${links}<aside class="jobs" data-jobs hidden aria-live="polite" aria-label="Working in the background"></aside><div class="adm-nav-f"><a href="/" class="adm-l"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4.5h6v6M19.500 4.500L11 13M17 14v4.500H5.500V7H10"/></svg><span>View the site</span></a></div></nav><div class="adm-body${opts.flush ? " flush" : ""}">${body}</div></div>`;
}

/** A page's own head: its name and one quiet line. */
export function adminHead(title: string, line = "", actions = ""): string {
  return `<header class="adm-h"><div><h1>${esc(title)}</h1>${line ? `<p>${line}</p>` : ""}</div>${actions ? `<div class="adm-h-a">${actions}</div>` : ""}</header>`;
}
