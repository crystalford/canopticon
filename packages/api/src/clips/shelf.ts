// Clips on the site's own pages (2026-12-08, the author's choice: Videos in
// the top bar, and each clip also shown on the News page and on the pieces it
// bears on). The public clips are read from D1 at most once a minute per
// isolate, like the uploads overlay, so a page view costs no query.

import type { Env } from "../env";
import { esc } from "../site/layout";
import { type ClipRow, clipHeadline, dayWords, lightClips, setting } from "./data";

export interface ClipCard {
  id: string;
  title: string;
  /** The dek, else the quote in quotation marks. */
  dek: string | null;
  where: string;
  day: string;
  seconds: number | null;
  related: string[];
  /** The story it is filed under (2026-12-09), which puts it in a story file. */
  story?: string | null;
  /** Which part of which recording it is, and how well it scored: two cuts of
   *  one exchange are shown once (subjects.ts). */
  part?: { of: string; from: number; to: number };
  score?: number;
  /** Whose recording it is, when `where` is that recording's own title. */
  outlet?: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Seconds as a clock: 41 → "0:41", 75 → "1:15". */
export const runTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** A list card: the still with its length, the headline, where and when,
 *  then the dek (or the quote). */
export function clipCardHtml(c: {
  id: string;
  title: string;
  where: string;
  day: string;
  dek: string | null;
  seconds: number | null;
  /** Other cuts of the same exchange (2026-12-09), linked under the card. */
  also?: Array<{ id: string; seconds: number | null }>;
}): string {
  const also = c.also?.length
    ? `<span class="clip-also">Also cut: ${c.also
        .map(
          (a) =>
            `<a href="/clips/${esc(a.id)}">${a.seconds ? runTime(a.seconds) : "another length"}</a>`,
        )
        .join(", ")}</span>`
    : "";
  return `<li class="clip-c"><a href="/clips/${esc(c.id)}" class="clip-a"><span class="clip-thumb"><img src="/clips/${esc(c.id)}.jpg" alt="" loading="lazy" width="320" height="180">${c.seconds ? `<span class="clip-dur">${runTime(c.seconds)}</span>` : ""}</span><span class="clip-t">${esc(c.title)}</span><span class="clip-m">${esc(cap(c.where))}, ${esc(dayWords(c.day))}</span>${c.dek ? `<span class="clip-q">${esc(c.dek)}</span>` : ""}</a>${also}</li>`;
}

const TTL_MS = 60_000;
let cards: ClipCard[] = [];
let rows: ClipRow[] = [];
let fetchedAt = 0;

export function toCard(r: ClipRow): ClipCard {
  let related: string[] = [];
  try {
    related = (JSON.parse(r.related || "[]") as Array<{ route: string }>).map((x) => x.route);
  } catch {}
  return {
    id: r.id,
    title: clipHeadline(r),
    dek: r.dek ?? (r.quote ? `“${r.quote}”` : null),
    where: setting(r),
    day: r.day,
    seconds:
      r.clip_start !== null && r.clip_end !== null ? Math.round(r.clip_end - r.clip_start) : null,
    related,
    story: r.story ?? null,
    ...(r.clip_start !== null && r.clip_end !== null && r.kind !== "thread"
      ? { part: { of: r.source_id, from: r.clip_start, to: r.clip_end } }
      : {}),
    ...(r.source === "cpac" ? { outlet: "CPAC" } : {}),
    score: (r.post_score ?? 0) + (r.post_timing ?? 0),
  };
}

/** With `later`, a reader is given the list there is and a newer one is read
 *  behind them, as the uploads are (site/uploads.ts). */
export async function refreshClips(
  env: Env,
  later?: { waitUntil(p: Promise<unknown>): void },
): Promise<void> {
  const age = Date.now() - fetchedAt;
  if (age < TTL_MS) return;
  if (later && rows.length && age < 15 * 60_000) {
    if (Date.now() - askedAt < 20_000) return;
    askedAt = Date.now();
    later.waitUntil(readClips(env));
    return;
  }
  return readClips(env);
}
let askedAt = 0;

async function readClips(env: Env): Promise<void> {
  // All of them (2026-12-26): it was the newest 60, so a story lost its clips
  // as others were cut. Kino Casino's (kino.ts) stay off News and the pieces.
  // The time is set once they are read, so a second visitor at the same moment
  // on a cold start reads them too and is not shown an empty page.
  const read = await lightClips(env).catch(() => null);
  if (!read) {
    fetchedAt = Date.now() - TTL_MS + 5_000;
    return;
  }
  fetchedAt = Date.now();
  rows = read;
  cards = rows.filter((r) => r.source !== "kino").map(toCard);
}

/** Every clip on the site as rows, for the Videos page. */
export const shelfRows = (): ClipRow[] => rows;
export const allCards = (): ClipCard[] => cards;

/** For tests: the next reading is a fresh one. */
export function resetShelf(): void {
  fetchedAt = 0;
}

/** For tests and the isolate that just cut a clip. */
export function setClipCards(list: ClipCard[]): void {
  cards = list;
  fetchedAt = Date.now();
}

export function clipsFor(route: string): ClipCard[] {
  return cards.filter((c) => c.related.includes(route));
}

/** The clips filed under one story, newest first (the cache's order). */
export function clipsOfStory(story: string): ClipCard[] {
  const k = story.trim().toLowerCase();
  return cards.filter((c) => (c.story ?? "").trim().toLowerCase() === k);
}

/** The clips on the site among these. */
export const clipsById = (ids: string[]): ClipCard[] =>
  ids.length ? cards.filter((c) => ids.includes(c.id)) : [];

export function recentClips(n: number): ClipCard[] {
  return cards.slice(0, n);
}

const one = (c: ClipCard) => clipCardHtml(c);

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
