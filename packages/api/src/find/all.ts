// One search (2026-12-24, step 3 of docs/admin-plan.md; the author: the
// Records desk, Hansard and "'footage' whatever that is" should "make sense,
// as specific features"). Words in; federal payments, Question Period, the
// recordings, his clips and his own work out, side by side. Every part reads
// what was already there with its own search (records/store.ts,
// clips/hansard.ts, clips/library.ts); nothing here calls a model or writes.
// A part that fails or takes too long says so and the others still answer.

import type { AddOnId } from "../addons/list";
import { on } from "../addons/state";
import { chatStore } from "../chat/store";
import { type ClipRow, clipHeadline } from "../clips/data";
import { type HansardHit, searchHansard } from "../clips/hansard";
import { type FootageHit, searchFootage } from "../clips/library";
import { coveringClip } from "../clips/said";
import type { Env } from "../env";
import { all } from "../lib/d1";
import { type Found, type Loaded, loaded, search as searchRecords } from "../records/store";
import { matchClips } from "../site/clip-text";
import type { LibraryItem } from "../site/content/store";
import { type PassageHit, siteHits } from "../site/pages/search";
import { type Fact, d1Facts } from "../write/facts";

export const PARTS = ["money", "house", "video", "facts", "yours"] as const;
export type Part = (typeof PARTS)[number];
const OF: Record<Part, AddOnId | null> = {
  money: "payments",
  house: "hansard",
  video: "recordings",
  facts: "research",
  yours: null,
};
/** Whether a part is searched: his own work always is. */
export const partOn = (p: Part): boolean => {
  const id = OF[p];
  return !id || on(id);
};

/** How many of each are asked for; a list this long may have more behind it. */
export const MOST = 40;

export interface VideoHit extends FootageHit {
  /** A clip already cut that covers the moment. */
  clip: { id: string; headline: string } | null;
}

export interface Yours {
  clips: Array<{ id: string; title: string; day: string; seconds: number | null; live: boolean }>;
  chats: Array<{ id: string; title: string; at: string }>;
  pieces: LibraryItem[];
  passages: PassageHit[];
}

/** `together`: how many hold the words side by side, listed first. */
export interface MoneyFound extends Found {
  together: number;
}

/** A part's answer, or null when it could not be searched. */
export interface AllFound {
  q: string;
  money: MoneyFound | null;
  house: HansardHit[] | null;
  video: VideoHit[] | null;
  /** What the research has checked (write/facts.ts). */
  facts: Fact[] | null;
  yours: Yours | null;
}

const NOTHING: MoneyFound = { rows: [], count: 0, total: 0, page: 1, more: false, together: 0 };

/** The answer, or null if it fails or is not back in time. */
export async function inTime<T>(p: Promise<T>, ms = 15_000): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((r) => {
    timer = setTimeout(() => r(null), ms);
  });
  return Promise.race([p.catch(() => null), late]).finally(() => clearTimeout(timer));
}

/** Largest first, but a search of several words puts the records that hold
 *  them together ahead: "Canada Water Agency" is the agency before it is
 *  every relief agency with a water project. */
async function money(env: Env, q: string): Promise<MoneyFound> {
  const at: Loaded | null = await loaded(env);
  if (!at) return NOTHING;
  const several = !q.includes('"') && /[\p{L}\p{N}]\S*\s+\S*[\p{L}\p{N}]/u.test(q);
  const [every, phrase] = await Promise.all([
    searchRecords(env, at, { q }),
    several ? searchRecords(env, at, { q: `"${q}"` }) : null,
  ]);
  if (!phrase?.count) return { ...every, together: 0 };
  const first = new Set(phrase.rows.map((r) => r.id));
  return {
    ...every,
    rows: [...phrase.rows, ...every.rows.filter((r) => !first.has(r.id))],
    together: phrase.count,
  };
}

async function video(env: Env, q: string): Promise<VideoHit[]> {
  const hits = await searchFootage(env, q, MOST);
  const ids = [...new Set(hits.map((h) => h.source_id))];
  const cut = ids.length
    ? await all<{ id: string; headline: string | null; source_id: string; a: number; b: number }>(
        env.DB,
        `SELECT id, headline, source_id, COALESCE(clip_start, start_s) AS a, COALESCE(clip_end, end_s) AS b
           FROM clip_moments WHERE clip_key IS NOT NULL AND source_id IN (${ids.map(() => "?").join(",")})`,
        ids,
      ).catch(() => [])
    : [];
  return hits.map((h) => ({ ...h, clip: coveringClip(cut, h.source_id, h.t) }));
}

async function yours(env: Env, userId: string | null, q: string): Promise<Yours> {
  const [rows, chats] = await Promise.all([
    // Every cut, on the site or not: this is his own search.
    all<ClipRow>(
      env.DB,
      `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url
         FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
        WHERE m.clip_key IS NOT NULL ORDER BY m.day DESC, m.created_at DESC LIMIT 600`,
      [],
    ).catch(() => [] as ClipRow[]),
    userId
      ? chatStore(env, userId)
          .list(200)
          .catch(() => [])
      : Promise.resolve([]),
  ]);
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1);
  const site = siteHits(q);
  return {
    clips: matchClips(rows, q).map((r) => ({
      id: r.id,
      title: clipHeadline(r),
      day: r.day,
      seconds:
        r.clip_start != null && r.clip_end != null ? Math.round(r.clip_end - r.clip_start) : null,
      live: !!r.public,
    })),
    chats: chats
      .filter((c) => words.length && words.every((w) => c.title.toLowerCase().includes(w)))
      .map((c) => ({ id: c.id, title: c.title, at: c.updatedAt })),
    pieces: site.pages,
    passages: site.passages,
  };
}

/** Everything that matches, or one part of it. Parts not asked for are empty. */
export async function searchAll(
  env: Env,
  userId: string | null,
  query: string,
  only?: Part,
): Promise<AllFound> {
  const q = query.trim().slice(0, 200);
  const want = (p: Part) => !!q && partOn(p) && (!only || only === p);
  const [m, h, v, k, y] = await Promise.all([
    want("money") ? inTime(money(env, q)) : NOTHING,
    want("house") ? inTime(searchHansard(env, q, { limit: MOST })) : [],
    want("video") ? inTime(video(env, q)) : [],
    want("facts") && userId ? inTime(d1Facts(env, userId).search(q, MOST)) : [],
    want("yours")
      ? inTime(yours(env, userId, q))
      : { clips: [], chats: [], pieces: [], passages: [] },
  ]);
  return { q, money: m, house: h, video: v, facts: k, yours: y };
}

export const yoursCount = (y: Yours): number =>
  y.clips.length + y.chats.length + y.pieces.length + y.passages.length;
