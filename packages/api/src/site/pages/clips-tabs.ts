// The pages inside each of Admin's places (admin-frame.ts). Two places have a
// row of tabs: Stories and the Studio. Everywhere else a page that belongs to a
// place carries one way back to it (2026-12-27, when Admin came down to five
// places with Search and Settings beside them).

import type { AddOnId } from "../../addons/list";
import { on as isOn } from "../../addons/state";
import { esc } from "../layout";

export type ClipsTab = "events" | "stories" | "studio" | "productions" | "essays" | "practice";

type Tab = {
  id: ClipsTab;
  label: string;
  href: string;
  /** Shown while any of these add-ons is on. */
  of?: AddOnId[];
};

export const TAB_GROUPS: Record<"stories" | "studio", Tab[]> = {
  stories: [
    { id: "stories", label: "Stories", href: "/admin/clips/stories" },
    { id: "events", label: "Coming up", href: "/admin/clips/events", of: ["events"] },
  ],
  // Everything that is made, in one place (2026-12-27): Making, Make a video
  // and the montages had been three lists in two places.
  studio: [
    {
      id: "studio",
      label: "Everything",
      href: "/admin/studio",
      of: ["pieces", "research", "videos", "commentary", "practice"],
    },
    { id: "essays", label: "Video ideas", href: "/admin/clips/essays", of: ["videos"] },
    { id: "productions", label: "Shot by shot", href: "/admin/productions", of: ["videos"] },
    { id: "practice", label: "Practice", href: "/admin/practice", of: ["practice"] },
  ],
};

const shown = (t: Tab) => !t.of || t.of.some(isOn);
/** Where a place opens: its first tab that is switched on. */
export function placeHref(place: string, fallback: string): string {
  const t = TAB_GROUPS[place as keyof typeof TAB_GROUPS]?.find(shown);
  return t ? t.href : fallback;
}

/** The tab row of the place the active tab belongs to. */
export function clipsTabs(active: ClipsTab): string {
  const [name, tabs] = Object.entries(TAB_GROUPS).find(([, ts]) =>
    ts.some((t) => t.id === active),
  ) ?? ["studio", TAB_GROUPS.studio];
  const row = tabs
    .filter((t) => shown(t) || t.id === active)
    .map((t) => {
      const on = t.id === active;
      return `<a href="${t.href}" class="ctab${on ? " on" : ""}"${on ? ` aria-current="page"` : ""}>${esc(t.label)}</a>`;
    })
    .join("");
  return `<nav class="ctabs" aria-label="${esc(`${name[0]?.toUpperCase()}${name.slice(1)}`)}">${row}</nav>`;
}

/** The way back, on a page that belongs to a place. */
const back = (href: string, name: string) => `<p class="up-back"><a href="${href}">${name}</a></p>`;
export const publishedBack = () => back("/admin/published", "Published");
export const settingsBack = () => back("/admin/setup", "Settings");
export const searchBack = () => back("/admin/search", "Search");
