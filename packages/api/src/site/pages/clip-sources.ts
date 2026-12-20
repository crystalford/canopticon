// Where the videos come from (2026-12-11, the author: "a sources section with
// actual logos (placeholders if we can't find their logo) with like parlvu,
// cpac, and all the sites we are monitoring"). Each source is shown with its
// own logo (site/source-logos.ts), or, where none could be fetched, a
// two-letter mark drawn like the Lexicon's term marks. The list itself is
// clips/source-registry.ts, shared with Admin's Sources page and the watch.
//
// Shown at the foot of /videos (#sources), each with what is taken from it,
// on what terms, how many clips on the site came from it, and its own site.

import type { Room } from "../../clips/data";
import { CLIP_SOURCES, type ClipSource, type SourceGroup } from "../../clips/source-registry";
import { logoKey } from "../source-logos";
import { termMark } from "../term-mark";

export { CLIP_SOURCES };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FAMILY: Record<SourceGroup, string> = {
  canada: "voice",
  world: "krasis",
  commentary: "",
  shows: "",
};

/** A source's logo, else its placeholder mark, `size` pixels square. */
export function sourceMark(s: Pick<ClipSource, "key" | "symbol" | "group">, size = 40): string {
  const k = logoKey(s.key);
  if (k)
    return `<img class="src-logo" src="/sources/logo/${k}.png" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
  return termMark({ symbol: s.symbol, family: FAMILY[s.group] }, size);
}

export const GROUPS: Array<{ id: SourceGroup; name: string }> = [
  { id: "canada", name: "In Canada" },
  { id: "world", name: "Elsewhere" },
  { id: "commentary", name: "News outlets" },
  { id: "shows", name: "Shows" },
];

/** The section at the foot of /videos; `counts` are clips on the site by room. */
export function sourcesSection(counts: Map<Room, number>): string {
  const card = (s: ClipSource) => {
    const n = s.room ? (counts.get(s.room) ?? 0) : 0;
    const clips =
      s.room && n
        ? `<a href="/videos?in=${s.room}">${n} ${n === 1 ? "clip" : "clips"} here</a>`
        : "";
    return `<li class="vsrc"><div class="vsrc-h">${sourceMark(s, 40)}<h3>${esc(s.name)}</h3></div><p>${esc(s.what)}</p><p class="vsrc-t">${esc(s.terms)}</p><p class="vsrc-l">${clips}<a href="${esc(s.href)}" rel="noopener">${esc(new URL(s.href).hostname.replace(/^www\./, ""))}</a></p></li>`;
  };
  return `<section class="vsrcs" id="sources" aria-labelledby="sources-h"><h2 class="sec-h" id="sources-h">Where the videos come from</h2><p class="vsrcs-d">Every clip is cut from a public recording by one of these. Each logo belongs to its source, and none of them endorses this site.</p>${GROUPS.map(
    (g) =>
      `<h3 class="vsrcs-g">${esc(g.name)}</h3><ul class="vsrc-grid">${CLIP_SOURCES.filter(
        (s) => s.group === g.id,
      )
        .map((s) => card(s))
        .join("")}</ul>`,
  ).join("")}</section>`;
}
