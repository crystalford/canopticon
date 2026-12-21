// Admin's tab groups (2026-12-11, the author: "so much going on… take a good
// look at everything and let's consolidate"; it had been seven tabs under
// Clips, half of them not about clips). Each place in Admin's menu that has
// more than one page carries one row of tabs: Clips (the cuts, the
// footage), Writing (conversations, stories from the clips), Studio (video
// essays, practice) and Send out (posts, the weekly email). Pages reached
// from inside a page (To upload, This week) light their place's first tab.

import { esc } from "../layout";

export type ClipsTab =
  | "today"
  | "upload"
  | "week"
  | "library"
  | "sources"
  | "youtube"
  | "events"
  | "conversations"
  | "stories"
  | "productions"
  | "essays"
  | "practice"
  | "posts"
  | "email";

type Tab = { id: ClipsTab; label: string; href: string; also?: ClipsTab[] };

export const TAB_GROUPS: Record<"clips" | "writing" | "studio" | "send", Tab[]> = {
  clips: [
    { id: "today", label: "Clips", href: "/admin/clips", also: ["upload", "week"] },
    { id: "sources", label: "Sources", href: "/admin/clips/sources" },
    { id: "youtube", label: "YouTube", href: "/admin/clips/youtube" },
    { id: "events", label: "Events", href: "/admin/clips/events" },
    { id: "library", label: "Footage", href: "/admin/clips/library" },
  ],
  writing: [
    { id: "conversations", label: "Conversations", href: "/admin/write" },
    { id: "stories", label: "Stories from the clips", href: "/admin/clips/stories" },
  ],
  studio: [
    { id: "productions", label: "Productions", href: "/admin/productions" },
    { id: "essays", label: "Video essays", href: "/admin/clips/essays" },
    { id: "practice", label: "Practice", href: "/admin/practice" },
  ],
  send: [
    { id: "posts", label: "Posts", href: "/admin/share" },
    { id: "email", label: "Weekly email", href: "/admin/digest" },
  ],
};

const lit = (t: Tab, active: ClipsTab) => t.id === active || (t.also ?? []).includes(active);

/** The tab row of the place the active tab belongs to. */
export function clipsTabs(active: ClipsTab): string {
  const [name, tabs] = Object.entries(TAB_GROUPS).find(([, ts]) =>
    ts.some((t) => lit(t, active)),
  ) ?? ["clips", TAB_GROUPS.clips];
  const row = tabs
    .map((t) => {
      const on = lit(t, active);
      return `<a href="${t.href}" class="ctab${on ? " on" : ""}"${on ? ' aria-current="page"' : ""}>${esc(t.label)}</a>`;
    })
    .join("");
  return `<nav class="ctabs" aria-label="${esc(name === "send" ? "Send out" : name[0]?.toUpperCase() + name.slice(1))}">${row}</nav>`;
}

/** The Clips list's filter: every cut, or only those not on YouTube yet
 *  (the To upload page, once a tab of its own). */
export function clipsFilter(active: "all" | "upload"): string {
  const one = (id: "all" | "upload", label: string, href: string) =>
    `<a href="${href}" class="cf-o${id === active ? " on" : ""}"${id === active ? ' aria-current="true"' : ""}>${esc(label)}</a>`;
  return `<div class="cf" role="group" aria-label="Show">${one("all", "All cuts", "/admin/clips")}${one("upload", "Not on YouTube yet", "/admin/clips/uploads")}</div>`;
}
