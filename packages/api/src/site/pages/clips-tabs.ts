// The Clips workspace's tabs (2026-12-10, the author: "control everything
// from one or a few screens instead of all these links"): Today, To upload,
// Stories, This week and Footage sit under one heading row on every Clips
// page, in place of a row of links and "Back to Clips" buttons.

import { esc } from "../layout";

export type ClipsTab = "today" | "upload" | "stories" | "essays" | "week" | "library";

const TABS: Array<{ id: ClipsTab; label: string; href: string }> = [
  { id: "today", label: "Today", href: "/admin/clips" },
  { id: "upload", label: "To upload", href: "/admin/clips/uploads" },
  { id: "stories", label: "Stories to write", href: "/admin/clips/stories" },
  { id: "essays", label: "Video essays", href: "/admin/clips/essays" },
  { id: "week", label: "This week", href: "/admin/clips/week" },
  { id: "library", label: "Footage", href: "/admin/clips/library" },
];

export function clipsTabs(active: ClipsTab): string {
  const tabs = TABS.map(
    (t) =>
      `<a href="${t.href}" class="ctab${t.id === active ? " on" : ""}"${t.id === active ? ' aria-current="page"' : ""}>${esc(t.label)}</a>`,
  ).join("");
  return `<nav class="ctabs" aria-label="Clips">${tabs}<a href="/videos" class="ctab out">On the site</a></nav>`;
}
