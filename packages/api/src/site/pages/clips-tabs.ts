// The pages inside each of Admin's places (admin-frame.ts), as one row of
// tabs under the page's heading (2026-12-24, five places; they had been
// grouped by tool since 2026-12-11). Published is one page since 2026-12-25;
// the ones it opens carry a way back to it instead of tabs.

import type { AddOnId } from "../../addons/list";
import { on as isOn } from "../../addons/state";
import { esc } from "../layout";

export type ClipsTab =
  | "clips"
  | "youtube"
  | "library"
  | "search"
  | "records"
  | "sources"
  | "published"
  | "events"
  | "stories"
  | "making"
  | "productions"
  | "essays"
  | "practice"
  | "addons"
  | "connections"
  | "brand";

type Tab = {
  id: ClipsTab;
  label: string;
  href: string;
  /** Shown while any of these add-ons is on. */
  of?: AddOnId[];
  /** Pages it leads to, which keep its tab lit. */
  holds?: ClipsTab[];
};

export const TAB_GROUPS: Record<"stories" | "clips" | "search" | "published" | "settings", Tab[]> =
  {
    stories: [
      { id: "stories", label: "Stories", href: "/admin/clips/stories" },
      { id: "events", label: "Coming up", href: "/admin/clips/events", of: ["events"] },
      // Pieces, videos, ideas and practice, in one place (2026-12-25).
      {
        id: "making",
        label: "Making",
        href: "/admin/making",
        of: ["pieces", "research", "videos", "commentary", "practice"],
        holds: ["essays", "productions", "practice"],
      },
    ],
    // A place of its own since 2026-12-26 (it had been inside Published).
    clips: [
      { id: "clips", label: "All clips", href: "/admin/clips" },
      { id: "youtube", label: "YouTube", href: "/admin/clips/youtube", of: ["social"] },
      { id: "sources", label: "Clip sources", href: "/admin/clips/sources", of: ["clips"] },
    ],
    search: [
      { id: "search", label: "Everything", href: "/admin/search" },
      { id: "records", label: "What was paid", href: "/admin/records", of: ["payments"] },
      {
        id: "library",
        label: "What was said",
        href: "/admin/clips/library",
        of: ["recordings", "hansard"],
      },
    ],
    // One page since step 6; the ones it opens lead back to it.
    published: [{ id: "published", label: "Published", href: "/admin/published" }],
    settings: [
      { id: "addons", label: "Add-ons", href: "/admin/add-ons" },
      { id: "connections", label: "Accounts", href: "/admin/settings" },
      { id: "brand", label: "Brand", href: "/admin/brand" },
    ],
  };

const shown = (t: Tab) => !t.of || t.of.some(isOn);
/** What was said opens on the part that is on. */
const hrefOf = (t: Tab) =>
  t.id === "library" && !isOn("recordings") ? `${t.href}?in=hansard` : t.href;

/** Where a place opens: its first tab that is switched on. */
export function placeHref(place: string, fallback: string): string {
  const t = TAB_GROUPS[place as keyof typeof TAB_GROUPS]?.find(shown);
  return t ? hrefOf(t) : fallback;
}

const lit = (t: Tab, active: ClipsTab) => t.id === active || !!t.holds?.includes(active);

/** The tab row of the place the active tab belongs to. */
export function clipsTabs(active: ClipsTab): string {
  const [name, tabs] = Object.entries(TAB_GROUPS).find(([, ts]) =>
    ts.some((t) => lit(t, active)),
  ) ?? ["published", TAB_GROUPS.published];
  const row = tabs
    .filter((t) => shown(t) || lit(t, active))
    .map((t) => {
      const on = lit(t, active);
      return `<a href="${hrefOf(t)}" class="ctab${on ? " on" : ""}"${on ? ` aria-current="${t.id === active ? "page" : "true"}"` : ""}>${esc(t.label)}</a>`;
    })
    .join("");
  return `<nav class="ctabs" aria-label="${esc(`${name[0]?.toUpperCase()}${name.slice(1)}`)}">${row}</nav>`;
}

/** The Clips list's filter: every cut, or only those not on YouTube yet
 *  (the To upload page, once a tab of its own). */
export function clipsFilter(active: "all" | "upload"): string {
  if (!isOn("social")) return "";
  const one = (id: "all" | "upload", label: string, href: string) =>
    `<a href="${href}" class="cf-o${id === active ? " on" : ""}"${id === active ? ' aria-current="true"' : ""}>${esc(label)}</a>`;
  return `<div class="cf" role="group" aria-label="Show">${one("all", "All cuts", "/admin/clips")}${one("upload", "Not on YouTube yet", "/admin/clips/uploads")}</div>`;
}

/** The way back, on the pages Published opens. */
export const publishedBack = () =>
  '<p class="up-back"><a href="/admin/published">Published</a></p>';
