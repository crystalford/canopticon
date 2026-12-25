// The pages inside each of Admin's places (admin-frame.ts), as one row of
// tabs under the page's heading (2026-12-24, five places; they had been
// grouped by tool since 2026-12-11). Pages reached from inside a page (To
// upload, This week) light their place's first tab.

import { esc } from "../layout";

export type ClipsTab =
  | "today"
  | "upload"
  | "week"
  | "library"
  | "search"
  | "records"
  | "sources"
  | "youtube"
  | "traffic"
  | "events"
  | "stories"
  | "productions"
  | "essays"
  | "practice"
  | "posts"
  | "email"
  | "connections"
  | "brand";

type Tab = { id: ClipsTab; label: string; href: string; also?: ClipsTab[] };

export const TAB_GROUPS: Record<"stories" | "search" | "published" | "settings", Tab[]> = {
  stories: [
    { id: "stories", label: "Stories", href: "/admin/clips/stories" },
    { id: "events", label: "Coming up", href: "/admin/clips/events" },
    { id: "essays", label: "Video ideas", href: "/admin/clips/essays" },
    { id: "productions", label: "Videos", href: "/admin/productions" },
    { id: "practice", label: "Practice", href: "/admin/practice" },
  ],
  search: [
    { id: "search", label: "Everything", href: "/admin/search" },
    { id: "records", label: "What was paid", href: "/admin/records" },
    { id: "library", label: "What was said", href: "/admin/clips/library" },
  ],
  published: [
    { id: "today", label: "Clips", href: "/admin/clips", also: ["upload", "week"] },
    { id: "posts", label: "Posts", href: "/admin/share" },
    { id: "email", label: "Weekly email", href: "/admin/digest" },
    { id: "traffic", label: "Visitors", href: "/admin/traffic" },
    { id: "youtube", label: "YouTube", href: "/admin/clips/youtube" },
  ],
  settings: [
    { id: "connections", label: "Accounts", href: "/admin/settings" },
    { id: "sources", label: "Clip sources", href: "/admin/clips/sources" },
    { id: "brand", label: "Brand", href: "/admin/brand" },
  ],
};

const lit = (t: Tab, active: ClipsTab) => t.id === active || (t.also ?? []).includes(active);

/** The tab row of the place the active tab belongs to. */
export function clipsTabs(active: ClipsTab): string {
  const [name, tabs] = Object.entries(TAB_GROUPS).find(([, ts]) =>
    ts.some((t) => lit(t, active)),
  ) ?? ["published", TAB_GROUPS.published];
  const row = tabs
    .map((t) => {
      const on = lit(t, active);
      return `<a href="${t.href}" class="ctab${on ? " on" : ""}"${on ? ' aria-current="page"' : ""}>${esc(t.label)}</a>`;
    })
    .join("");
  return `<nav class="ctabs" aria-label="${esc(`${name[0]?.toUpperCase()}${name.slice(1)}`)}">${row}</nav>`;
}

/** The Clips list's filter: every cut, or only those not on YouTube yet
 *  (the To upload page, once a tab of its own). */
export function clipsFilter(active: "all" | "upload"): string {
  const one = (id: "all" | "upload", label: string, href: string) =>
    `<a href="${href}" class="cf-o${id === active ? " on" : ""}"${id === active ? ' aria-current="true"' : ""}>${esc(label)}</a>`;
  return `<div class="cf" role="group" aria-label="Show">${one("all", "All cuts", "/admin/clips")}${one("upload", "Not on YouTube yet", "/admin/clips/uploads")}</div>`;
}
