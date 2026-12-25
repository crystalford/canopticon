// Admin's frame (2026-12-08, the author's ask: "clean it up, sort of start
// over… more professional, like a SaaS"). Every Admin page sits in one frame:
// a side column of places on the left, the page on the right. Most of the
// work is done from the chat and by the schedule, so Admin is mostly what ran
// and what it made (Overview), with the tools a click away and every
// connection in one place (Settings).

import { esc } from "../layout";

export type AdminPlace =
  | "chat"
  | "overview"
  | "traffic"
  | "writing"
  | "clips"
  | "studio"
  | "records"
  | "send"
  | "brand"
  | "settings";

const PLACES: ReadonlyArray<{ id: AdminPlace; href: string; name: string; note: string }> = [
  {
    id: "chat",
    href: "/admin/chat",
    name: "Chat",
    note: "Change the site, or write a piece, by asking",
  },
  { id: "overview", href: "/admin", name: "Overview", note: "What ran, and what it made" },
  { id: "traffic", href: "/admin/traffic", name: "Traffic", note: "Who reads the site" },
  {
    id: "writing",
    href: "/admin/write",
    name: "Writing",
    note: "Conversations with Claude, and stories from the clips",
  },
  { id: "clips", href: "/admin/clips", name: "Clips", note: "The cuts and the footage" },
  {
    id: "studio",
    href: "/admin/productions",
    name: "Studio",
    note: "Videos you make: productions, video essays, commentary, practice",
  },
  {
    id: "records",
    href: "/admin/records",
    name: "Records",
    note: "Every federal grant and contribution, searchable",
  },
  { id: "send", href: "/admin/share", name: "Send out", note: "Posts and the weekly email" },
  {
    id: "brand",
    href: "/admin/brand",
    name: "Brand",
    note: "The mark, the words and everything made",
  },
  { id: "settings", href: "/admin/settings", name: "Settings", note: "Connections and keys" },
];

export const ADMIN_PLACES = PLACES;

/** The page inside the frame. `flush`: the page brings its own panes and
 *  padding (Writing's two columns). */
export function adminFrame(
  current: AdminPlace,
  body: string,
  opts: { flush?: boolean } = {},
): string {
  const links = PLACES.map(
    (p) =>
      `<a href="${p.href}" class="adm-l${p.id === current ? " on" : ""}"${p.id === current ? ' aria-current="page"' : ""} title="${esc(p.note)}">${esc(p.name)}</a>`,
  ).join("");
  return `<div class="adm"><nav class="adm-nav" aria-label="Admin"><div class="adm-nav-h">Admin</div>${links}<aside class="jobs" data-jobs hidden aria-live="polite" aria-label="Working in the background"></aside><div class="adm-nav-f"><a href="/" class="adm-l quiet">View the site</a></div></nav><div class="adm-body${opts.flush ? " flush" : ""}">${body}</div></div>`;
}

/** A page's own head: its name and one quiet line. */
export function adminHead(title: string, line = "", actions = ""): string {
  return `<header class="adm-h"><div><h1>${esc(title)}</h1>${line ? `<p>${line}</p>` : ""}</div>${actions ? `<div class="adm-h-a">${actions}</div>` : ""}</header>`;
}
