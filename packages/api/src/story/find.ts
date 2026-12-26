// What the record holds on a story's names (2026-12-25): federal agreements
// by who received them, answers in Question Period, and sentences in the
// recordings, newest first. One query each, whatever the number of names.

import type { ClipRow } from "../clips/data";
import type { HansardHit } from "../clips/hansard";
import { type FootageHit, onceEach } from "../clips/library";
import { coveringClip } from "../clips/said";
import type { Env } from "../env";
import type { VideoHit } from "../find/all";
import { all, one } from "../lib/d1";
import { type Found, loaded, search } from "../records/store";

/** A name a story looks for: as it is spoken, and as the government's file
 *  spells who was paid, where that differs ("Stellantis" is "FCA Canada").
 *  Empty words mean it is not looked for there: a law is spoken of and never
 *  paid, and some of the paid are never spoken of. */
export interface FollowName {
  name: string;
  said?: string;
  paid?: string;
}

/** Lists stop here; a longer one says so. */
export const LIST = 120;
const DEEP = 600;

/** Any of the names, each as a phrase, in the full-text tables' own terms.
 *  Anything that is not a letter or a digit only separates words. */
export function anyOf(names: string[]): string {
  const phrases = names
    .map((n) => (n.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []).join(" "))
    .filter(Boolean);
  return [...new Set(phrases)].map((p) => `"${p}"`).join(" OR ");
}
const said = (list: FollowName[]) => anyOf(list.map((n) => n.said ?? n.name));

const payees = (list: FollowName[]) => list.map((n) => n.paid ?? n.name);
/** Whether a name is looked for in the payments, or in what was said. */
export const looksIn = (part: "money" | "house" | "video", n: FollowName) =>
  !!anyOf([(part === "money" ? n.paid : n.said) ?? n.name]);

export async function paidTo(env: Env, list: FollowName[]): Promise<Found | null> {
  const names = payees(list);
  if (!anyOf(names)) return { rows: [], count: 0, total: 0, page: 1, more: false };
  const at = await loaded(env);
  return at ? search(env, at, { payees: names }) : null;
}

export interface House {
  rows: HansardHit[];
  count: number;
  /** How many came after the day given. */
  since: number;
}

export async function saidInHouse(
  env: Env,
  list: FollowName[],
  after: string,
  limit = LIST,
  from = "",
): Promise<House> {
  const q = said(list);
  if (!q) return { rows: [], count: 0, since: 0 };
  // The words only: a member called Ford is not the car maker.
  const match = `{text subject} : (${q})`;
  const [rows, n] = await Promise.all([
    all<HansardHit>(
      env.DB,
      `SELECT sitting, day, clock, name, detail, party, subject, lang, kind, person_id, item_id, text, '' AS snippet
         FROM hansard WHERE hansard MATCH ? AND day >= ? ORDER BY day DESC, clock DESC LIMIT ?`,
      [match, from, limit],
    ),
    one<{ n: number; since: number }>(
      env.DB,
      "SELECT COUNT(*) AS n, SUM(day > ?) AS since FROM hansard WHERE hansard MATCH ? AND day >= ?",
      [after, match, from],
    ),
  ]);
  return { rows, count: n?.n ?? 0, since: n?.since ?? 0 };
}

export interface Video {
  rows: VideoHit[];
  count: number;
  /** The search stopped at its limit, so there are more. */
  more: boolean;
  recordings: number;
  since: number;
}

export async function saidOnVideo(
  env: Env,
  list: FollowName[],
  after: string,
  from = "",
): Promise<Video> {
  const q = said(list);
  if (!q) return { rows: [], count: 0, more: false, recordings: 0, since: 0 };
  const hits = await all<FootageHit>(
    env.DB,
    `SELECT f.text, f.speaker, f.party, f.source_id, f.t, f.t_end, f.turn_t0, f.turn_t1,
            s.title, s.day, s.source, s.page_url
       FROM footage f JOIN clip_sources s ON s.id = f.source_id
      WHERE footage MATCH ? AND s.day >= ? ORDER BY s.day DESC, f.source_id, f.t LIMIT ?`,
    [`{text} : (${q})`, from, DEEP],
  );
  const rows = onceEach(hits);
  const ids = [...new Set(rows.map((h) => h.source_id))];
  const cut: Array<{
    id: string;
    headline: string | null;
    source_id: string;
    a: number;
    b: number;
  }> = [];
  // The database takes a hundred values a query.
  for (let i = 0; i < ids.length; i += 80) {
    const some = ids.slice(i, i + 80);
    cut.push(
      ...(await all<(typeof cut)[number]>(
        env.DB,
        `SELECT id, headline, source_id, COALESCE(clip_start, start_s) AS a, COALESCE(clip_end, end_s) AS b
           FROM clip_moments WHERE clip_key IS NOT NULL AND source_id IN (${some.map(() => "?").join(",")})`,
        some,
      ).catch(() => [])),
    );
  }
  return {
    rows: rows.slice(0, LIST).map((h) => ({ ...h, clip: coveringClip(cut, h.source_id, h.t) })),
    count: rows.length,
    more: hits.length === DEEP,
    recordings: ids.length,
    since: rows.filter((h) => h.day > after).length,
  };
}

/** The kept moments on video as they are found, with the clip already cut
 *  over each, by "recording|second", so a kept one can be cut too. */
export async function keptMoments(env: Env, refs: string[]): Promise<Map<string, VideoHit>> {
  const out = new Map<string, VideoHit>();
  const some = refs.slice(0, 40).map((r) => {
    const k = r.lastIndexOf("|");
    return { source: r.slice(0, k), t: Number(r.slice(k + 1)) };
  });
  if (!some.length) return out;
  const [hits, cut] = await Promise.all([
    all<FootageHit>(
      env.DB,
      `SELECT f.text, f.speaker, f.party, f.source_id, f.t, f.t_end, f.turn_t0, f.turn_t1,
              s.title, s.day, s.source, s.page_url
         FROM footage f JOIN clip_sources s ON s.id = f.source_id
        WHERE ${some.map(() => "(f.source_id = ? AND f.t = ?)").join(" OR ")}`,
      some.flatMap((x) => [x.source, x.t]),
    ),
    all<{ id: string; headline: string | null; source_id: string; a: number; b: number }>(
      env.DB,
      `SELECT id, headline, source_id, COALESCE(clip_start, start_s) AS a, COALESCE(clip_end, end_s) AS b
         FROM clip_moments WHERE clip_key IS NOT NULL AND source_id IN (${some.map(() => "?").join(",")})`,
      some.map((x) => x.source),
    ),
  ]);
  for (const h of hits)
    out.set(`${h.source_id}|${h.t}`, { ...h, clip: coveringClip(cut, h.source_id, h.t) });
  return out;
}

const plain = (s: string) =>
  ` ${s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

/** Whether something is about a story: one of the story's names stands in it
 *  as a word or words of its own. Only ever asked of a title or a headline,
 *  which say what a thing is about; a name in passing files nothing. Pure. */
export function aboutIt(names: FollowName[], ...titles: Array<string | null | undefined>): boolean {
  const text = titles.map((t) => plain(t ?? "")).join("|");
  return names
    .flatMap((n) => [n.name, n.said ?? "", n.paid ?? ""])
    .map(plain)
    .some((n) => n.trim().length > 2 && text.includes(n));
}

/** Every cut on the story, on the site or not, newest first: filed under one
 *  of its names, named in its headline, or bearing on one of its pieces. */
export async function storyClips(
  env: Env,
  names: string[],
  pieces: string[],
  /** Cut from the story's own lists, by id. */
  ids: string[] = [],
  /** The moments kept for it, as "recording|second": a clip already cut over
   *  one of them is the story's too. */
  moments: string[] = [],
  /** The names it looks for: a clip whose headline has one files itself. */
  follow: FollowName[] = [],
): Promise<ClipRow[]> {
  const SELECT = `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id`;
  const at = moments.map((x) => {
    const k = x.lastIndexOf("|");
    return { source: x.slice(0, k), t: Number(x.slice(k + 1)) };
  });
  const some = ids.slice(0, 45);
  const from = [...new Set(at.map((x) => x.source))].slice(0, 45);
  const marks = (l: unknown[]) => l.map(() => "?").join(",");
  const like = [...new Set(follow.flatMap((n) => [n.name, n.said ?? ""]))]
    .filter((n) => n.length > 2)
    .slice(0, 40)
    .map((n) => `%${n.replace(/[%_]/g, " ")}%`);
  const [filed, own, named] = await Promise.all([
    all<ClipRow>(
      env.DB,
      `${SELECT} WHERE m.clip_key IS NOT NULL AND (m.story IS NOT NULL OR m.related IS NOT NULL)
      ORDER BY m.day DESC, m.created_at DESC LIMIT 1000`,
      [],
    ),
    some.length || from.length
      ? all<ClipRow>(
          env.DB,
          `${SELECT} WHERE m.clip_key IS NOT NULL AND (m.id IN (${marks(some)}) OR m.source_id IN (${marks(from)}))`,
          [...some, ...from],
        )
      : ([] as ClipRow[]),
    like.length
      ? all<ClipRow>(
          env.DB,
          `${SELECT} WHERE m.clip_key IS NOT NULL AND (${like.map(() => "m.headline LIKE ?").join(" OR ")})
          ORDER BY m.day DESC LIMIT 300`,
          like,
        )
      : ([] as ClipRow[]),
  ]);
  const known = new Set(names.map((n) => n.toLowerCase()));
  const routes = pieces.map((p) => `"/articles/${p}"`);
  const mine = filed.filter(
    (r) =>
      known.has((r.story ?? "").trim().toLowerCase()) ||
      routes.some((x) => (r.related ?? "").includes(x)),
  );
  const over = (r: ClipRow) =>
    at.some(
      (x) =>
        x.source === r.source_id &&
        (r.clip_start ?? r.start_s) - 1 <= x.t &&
        x.t <= (r.clip_end ?? r.end_s) + 1,
    );
  const seen = new Set(mine.map((r) => r.id));
  const add = (r: ClipRow) => !seen.has(r.id) && !!seen.add(r.id);
  return [
    ...mine,
    ...own.filter((r) => (some.includes(r.id) || over(r)) && add(r)),
    ...named.filter((r) => aboutIt(follow, r.headline) && add(r)),
  ].sort((a, b) => b.day.localeCompare(a.day));
}
