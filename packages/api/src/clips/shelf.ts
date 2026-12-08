// Clips on the site's own pages (2026-12-08, the author's choice: Videos in
// the top bar, and each clip also shown on the News page and on the pieces it
// bears on). The public clips are read from D1 at most once a minute per
// isolate, like the uploads overlay, so a page view costs no query.

import type { Env } from "../env";
import { esc } from "../site/layout";
import { type ClipRow, clipTitle, publicClips, setting } from "./data";

export interface ClipCard {
  id: string;
  title: string;
  quote: string | null;
  where: string;
  day: string;
  related: string[];
}

const TTL_MS = 60_000;
let cards: ClipCard[] = [];
let fetchedAt = 0;

export function toCard(r: ClipRow): ClipCard {
  let related: string[] = [];
  try {
    related = (JSON.parse(r.related || "[]") as Array<{ route: string }>).map((x) => x.route);
  } catch {}
  return {
    id: r.id,
    title: clipTitle(r),
    quote: r.quote,
    where: setting(r),
    day: r.day,
    related,
  };
}

export async function refreshClips(env: Env): Promise<void> {
  if (Date.now() - fetchedAt < TTL_MS) return;
  fetchedAt = Date.now();
  cards = (await publicClips(env, 60)).map(toCard);
}

/** For tests and the isolate that just cut a clip. */
export function setClipCards(list: ClipCard[]): void {
  cards = list;
  fetchedAt = Date.now();
}

export function clipsFor(route: string): ClipCard[] {
  return cards.filter((c) => c.related.includes(route));
}

export function recentClips(n: number): ClipCard[] {
  return cards.slice(0, n);
}

function one(c: ClipCard): string {
  return `<li class="clip-c"><a href="/clips/${esc(c.id)}" class="clip-a"><span class="clip-thumb"><img src="/clips/${esc(c.id)}.jpg" alt="" loading="lazy" width="320" height="180"></span><span class="clip-t">${esc(c.title)}</span>${c.quote ? `<span class="clip-q">“${esc(c.quote)}”</span>` : ""}</a></li>`;
}

/** Under a piece: the clips that bear on it. */
export function clipsBlock(route: string): string {
  const list = clipsFor(route);
  if (!list.length) return "";
  return `<section class="clip-on" aria-label="Video"><h2>Video</h2><ul class="clip-grid">${list.slice(0, 3).map(one).join("")}</ul></section>`;
}

/** At the head of the News page: the newest clips, and the way to the rest. */
export function newsClips(): string {
  const list = recentClips(3);
  if (!list.length) return "";
  return `<section class="clip-news"><div class="sec-h"><h2>Video</h2><a href="/videos" class="sec-a">All videos</a></div><ul class="clip-grid">${list.map(one).join("")}</ul></section>`;
}
