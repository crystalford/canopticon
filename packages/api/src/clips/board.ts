// The Clips list (2026-12-26, the author: "come up with a more creative design
// way to display which clips were shared where", and "way better ways to sort
// and find and filter"). Every clip there is, read light, then narrowed,
// counted and ordered here, so each filter can say how many it would leave.
// The full rows are read only for the ones on the page.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { type NetStat, statsOf } from "./buffer-stats";
import { type ClipRow, cutMoment } from "./data";
import { HELD, ottawaDay } from "./queue";
import { type SourceKey, keyOfRecording } from "./source-registry";

/** Where a clip can go, in the order the columns stand. */
export const PLACES = [
  "youtube",
  "youtube2",
  "youtube3",
  "tiktok",
  "bluesky",
  "x",
  "instagram",
  "facebook",
  "threads",
  "linkedin",
  "mastodon",
] as const;
export type Place = (typeof PLACES)[number];
export const PLACE_NAMES: Record<Place, string> = {
  youtube: "YouTube 1",
  youtube2: "YouTube 2",
  youtube3: "Kino",
  tiktok: "TikTok",
  bluesky: "Bluesky",
  x: "X",
  instagram: "Instagram",
  facebook: "Facebook",
  threads: "Threads",
  linkedin: "LinkedIn",
  mastodon: "Mastodon",
};

export const SORTS = {
  "": "Newest",
  best: "Best score",
  views: "Most viewed",
  long: "Longest",
  recorded: "Day recorded",
} as const;
export type Sort = keyof typeof SORTS;
export const LENGTHS = {
  "": "Any length",
  short: "Up to 3 minutes",
  medium: "3 to 10 minutes",
  long: "Over 10 minutes",
} as const;
export type Length = keyof typeof LENGTHS;
export const WHENS = { "": "Any day", "7": "Last 7 days", "30": "Last 30 days" } as const;
export type When = keyof typeof WHENS;

export interface BoardQuery {
  q: string;
  sort: Sort;
  from: string;
  len: Length;
  when: When;
  /** One Ottawa day, by when the clip was cut. */
  day: string;
  /** The last day the strip shows; "" is today. */
  to: string;
  /** Only clips that went to these, and only clips that did not go to those. */
  on: Place[];
  off: Place[];
  /** Posted nowhere yet; scored 7 or more; worth a commentary. */
  nowhere: boolean;
  good: boolean;
  talk: boolean;
  view: "list" | "wall";
  n: number;
}
export const STEP = 40;
const MOST = 400;
export const GOOD = 7;
export const STRIP_DAYS = 30;

const DAY = /^20\d\d-\d\d-\d\d$/;
const places = (s: string | undefined): Place[] =>
  PLACES.filter((p) => (s ?? "").split(",").includes(p));

export function readQuery(get: (k: string) => string | undefined, view = "list"): BoardQuery {
  const has = <T extends object>(o: T, k: string): k is Extract<keyof T, string> =>
    Object.hasOwn(o, k);
  const sort = get("sort") ?? "";
  const len = get("len") ?? "";
  const when = get("when") ?? "";
  const on = places(get("on"));
  const v = get("view") ?? view;
  return {
    q: (get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
    sort: has(SORTS, sort) ? sort : "",
    from: /^[a-z0-9]{1,24}$/.test(get("from") ?? "") ? (get("from") as string) : "",
    len: has(LENGTHS, len) ? len : "",
    when: has(WHENS, when) ? when : "",
    day: DAY.test(get("day") ?? "") ? (get("day") as string) : "",
    to: DAY.test(get("to") ?? "") ? (get("to") as string) : "",
    on,
    off: places(get("off")).filter((p) => !on.includes(p)),
    nowhere: get("nowhere") === "1",
    good: get("good") === "1",
    talk: get("talk") === "1",
    view: v === "wall" ? "wall" : "list",
    n: Math.min(MOST, Math.max(STEP, Math.round(Number(get("n")) || STEP))),
  };
}

/** The page's address with something changed. How many rows are shown starts
 *  again unless it is what changes. */
export function boardHref(q: BoardQuery, change: Partial<BoardQuery> = {}): string {
  const x = { ...q, n: STEP, ...change };
  const p = new URLSearchParams();
  const put = (k: string, v: string) => v && p.set(k, v);
  put("q", x.q);
  put("sort", x.sort);
  put("from", x.from);
  put("len", x.len);
  put("when", x.when);
  put("day", x.day);
  put("to", x.to);
  put("on", x.on.join(","));
  put("off", x.off.join(","));
  put("nowhere", x.nowhere ? "1" : "");
  put("good", x.good ? "1" : "");
  put("talk", x.talk ? "1" : "");
  // Said when it is asked for; the page remembers it after that.
  if (change.view) p.set("view", change.view);
  if (x.n > STEP) p.set("n", String(x.n));
  const s = p.toString().replace(/%2C/g, ",");
  return `/admin/clips${s ? `?${s}` : ""}`;
}

/** Whether anything is narrowing the list. */
export const narrowed = (q: BoardQuery): boolean =>
  !!(
    q.q ||
    q.from ||
    q.len ||
    q.when ||
    q.day ||
    q.on.length ||
    q.off.length ||
    q.nowhere ||
    q.good ||
    q.talk
  );

/** A logo pressed once shows the clips posted there, twice the ones that were
 *  not, and a third time everything again. */
export function press(q: BoardQuery, p: Place): Partial<BoardQuery> {
  const rest = (l: Place[]) => l.filter((x) => x !== p);
  if (q.on.includes(p)) return { on: rest(q.on), off: [...q.off, p] };
  if (q.off.includes(p)) return { off: rest(q.off) };
  return { on: [...q.on, p] };
}

// ---- where a clip has gone ----------------------------------------------------------

export interface Gone {
  /** Its address there, when it is known. */
  url?: string;
  /** When it went (ISO), when it is known. */
  at?: string;
  views?: number;
  /** In a schedule, and not out yet. */
  due?: string;
  /** He uploaded it himself. */
  hand?: boolean;
}
type Sent = {
  service?: string;
  id?: string;
  url?: string;
  at?: string;
  name?: string;
  queued?: boolean;
};
type Went = Pick<
  ClipRow,
  | "buffer_sent"
  | "x_id"
  | "x_url"
  | "x_views"
  | "x_queue_at"
  | "yt_views"
  | "net_stats"
  | "youtube_manual_at"
>;

export function goneTo(r: Went): Map<Place, Gone> {
  let sent: Sent[] = [];
  try {
    const v = JSON.parse(r.buffer_sent || "[]");
    if (Array.isArray(v)) sent = v;
  } catch {}
  const stats = statsOf(r.net_stats) as Record<string, NetStat | undefined>;
  const out = new Map<Place, Gone>();
  for (const s of sent) {
    const p = PLACES.find((x) => x === s.service);
    if (!p || out.has(p)) continue;
    const tube = p.startsWith("youtube");
    const url = s.url ?? (tube && s.name === "direct" && s.id ? `https://youtu.be/${s.id}` : "");
    const views = tube ? undefined : stats[p]?.views;
    out.set(p, {
      ...(url ? { url } : {}),
      ...(s.at ? { at: s.at } : {}),
      ...(views ? { views } : {}),
      ...(s.queued ? { due: "" } : {}),
    });
  }
  if (r.youtube_manual_at && !out.has("youtube"))
    out.set("youtube", { at: `${r.youtube_manual_at.replace(" ", "T")}Z`, hand: true });
  // YouTube's count is of every channel it is on together, so it stands once.
  const first = (["youtube", "youtube2", "youtube3"] as const).find((p) => out.has(p));
  if (first && r.yt_views != null) {
    const g = out.get(first);
    if (g) g.views = r.yt_views;
  }
  if (r.x_id)
    out.set("x", {
      ...(r.x_url ? { url: r.x_url } : {}),
      ...((r.x_views ?? stats.twitter?.views) ? { views: r.x_views ?? stats.twitter?.views } : {}),
    } as Gone);
  else if (r.x_queue_at && r.x_queue_at !== HELD) out.set("x", { due: r.x_queue_at });
  return out;
}
/** Out in public there: a scheduled one is not yet. */
const isOut = (g: Gone | undefined): boolean => !!g && g.due === undefined;

// ---- the list -----------------------------------------------------------------------

type Light = Went & {
  id: string;
  day: string;
  cut_at: string | null;
  created_at: string | null;
  score: number | null;
  post_score: number | null;
  post_timing: number | null;
  clip_start: number | null;
  clip_end: number | null;
  source: string;
  source_title: string;
};
interface Item {
  id: string;
  at: number;
  /** The Ottawa day it was cut. */
  day: string;
  /** How many days ago that was. */
  ago: number;
  recorded: string;
  score: number;
  seconds: number;
  views: number;
  from: SourceKey;
  talk: boolean;
  out: Set<Place>;
  /** Out, or in a schedule. */
  sent: Set<Place>;
}

export interface Board {
  rows: ClipRow[];
  /** How many the filters leave, and how many clips there are. */
  total: number;
  every: number;
  /** Each column: how many of the clips the other filters leave went there. */
  places: Array<{ id: Place; out: number; of: number }>;
  days: Array<{ day: string; n: number; out: number }>;
  from: Array<{ key: SourceKey; n: number }>;
  chips: { nowhere: number; good: number; talk: number };
}

/** Kino clips go to the Kino channel and nothing else does, so neither is
 *  "not there yet" for the other. */
const suits = (x: Item, p: Place): boolean => (x.from === "kino") === (p === "youtube3");

type Part = "day" | "from" | "len" | "nowhere" | "good" | "talk" | Place;

/** Whether a clip passes every filter but one. */
function passes(x: Item, q: BoardQuery, but?: Part): boolean {
  // The strip of days shows every day, so a run of days does not empty it.
  if (but !== "day" && q.when && x.ago >= Number(q.when)) return false;
  if (but !== "day" && q.day && x.day !== q.day) return false;
  if (but !== "from" && q.from && x.from !== q.from) return false;
  if (but !== "nowhere" && q.nowhere && x.out.size) return false;
  if (but !== "good" && q.good && x.score < GOOD) return false;
  if (but !== "talk" && q.talk && !x.talk) return false;
  if (q.on.some((p) => p !== but && !x.out.has(p))) return false;
  if (q.off.some((p) => p !== but && (x.out.has(p) || !suits(x, p)))) return false;
  if (but !== "len" && q.len) {
    const is = x.seconds <= 180 ? "short" : x.seconds <= 600 ? "medium" : "long";
    if (is !== q.len) return false;
  }
  return true;
}

const ORDER: Record<Sort, (a: Item, b: Item) => number> = {
  "": (a, b) => b.at - a.at,
  best: (a, b) => b.score - a.score || b.at - a.at,
  views: (a, b) => b.views - a.views || b.at - a.at,
  long: (a, b) => b.seconds - a.seconds || b.at - a.at,
  recorded: (a, b) => b.recorded.localeCompare(a.recorded) || b.score - a.score,
};

/** Before a day, by so many. */
export const dayBefore = (day: string, n = 1): string =>
  new Date(Date.parse(`${day}T12:00:00Z`) - n * 86400_000).toISOString().slice(0, 10);

/** Every word somewhere in the headline, the caption, the people, the
 *  recording's name or what was said. instr, since D1 refuses a long LIKE. */
const FOUND_IN =
  "lower(COALESCE(m.headline,'') || ' ' || COALESCE(m.dek,'') || ' ' || COALESCE(m.post,'') || ' ' || COALESCE(m.speaker,'') || ' ' || COALESCE(m.party,'') || ' ' || COALESCE(m.story,'') || ' ' || s.title || ' ' || COALESCE(m.text,''))";

export async function board(
  env: Env,
  q: BoardQuery,
  /** Sources whose cuts are worth a commentary (ytsrc.ts), and the networks
   *  he can post to now, which have a column whether or not used yet. */
  o: { talk: Set<string>; open: Set<string> },
  now = new Date(),
): Promise<Board> {
  const words = q.q.toLowerCase().split(" ").filter(Boolean).slice(0, 6);
  const light = await all<Light>(
    env.DB,
    `SELECT m.id, m.day, m.cut_at, m.created_at, m.score, m.post_score, m.post_timing, m.clip_start, m.clip_end,
            m.buffer_sent, m.x_id, m.x_url, m.x_views, m.x_queue_at, m.yt_views, m.net_stats, m.youtube_manual_at,
            s.source AS source, s.title AS source_title
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE (m.status IN ('chosen','cut','failed','interpreted') OR m.x_id IS NOT NULL)${words.map(() => ` AND instr(${FOUND_IN}, ?) > 0`).join("")}`,
    words,
  );
  const today = ottawaDay(now);
  const items = light.map((r): Item => {
    const at = cutMoment(r);
    const day = at ? ottawaDay(at) : r.day;
    const gone = goneTo(r);
    return {
      id: r.id,
      at: at?.getTime() ?? 0,
      day,
      ago: Math.round(
        (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400_000,
      ),
      recorded: r.day,
      score: r.post_score != null ? r.post_score + (r.post_timing ?? 0) : 0,
      seconds: Math.max(0, (r.clip_end ?? 0) - (r.clip_start ?? 0)),
      views: [...gone.values()].reduce((n, g) => n + (g.views ?? 0), 0),
      from: keyOfRecording(r.source, r.source_title ?? ""),
      talk: o.talk.has(r.source),
      sent: new Set(gone.keys()),
      out: new Set([...gone].filter(([, g]) => isOut(g)).map(([p]) => p)),
    };
  });
  const kept = items.filter((x) => passes(x, q)).sort(ORDER[q.sort]);
  const rows = await full(
    env,
    kept.slice(0, q.n).map((x) => x.id),
  );
  const kino = kept.slice(0, q.n).some((x) => x.from === "kino");
  const used = new Set(items.flatMap((x) => [...x.sent]));
  const end = q.to || today;
  const strip = Array.from({ length: STRIP_DAYS }, (_, i) => dayBefore(end, STRIP_DAYS - 1 - i));
  const forDays = items.filter((x) => passes(x, q, "day"));
  const from = new Map<SourceKey, number>();
  for (const x of items) if (passes(x, q, "from")) from.set(x.from, (from.get(x.from) ?? 0) + 1);
  const count = (but: Part, is: (x: Item) => boolean) =>
    items.filter((x) => is(x) && passes(x, q, but)).length;
  return {
    rows,
    total: kept.length,
    every: items.length,
    places: PLACES.filter((p) =>
      p === "youtube3"
        ? kino || q.on.includes(p) || q.off.includes(p)
        : o.open.has(p) || used.has(p),
    ).map((id) => {
      const of = items.filter((x) => passes(x, q, id) && (suits(x, id) || x.out.has(id)));
      return { id, of: of.length, out: of.filter((x) => x.out.has(id)).length };
    }),
    days: strip.map((day) => {
      const of = forDays.filter((x) => x.day === day);
      return { day, n: of.length, out: of.filter((x) => x.out.size).length };
    }),
    from: [...from].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n),
    chips: {
      nowhere: count("nowhere", (x) => !x.out.size),
      good: count("good", (x) => x.score >= GOOD),
      talk: count("talk", (x) => x.talk),
    },
  };
}

/** Good clips from the last week on neither YouTube channel, for Home, and the
 *  list it leads to: one question, so the two always agree. */
export const TO_UPLOAD = "/admin/clips?sort=best&when=7&off=youtube,youtube2&good=1";
export async function toUpload(env: Env, now = new Date()): Promise<number> {
  const p = new URL(TO_UPLOAD, "https://x").searchParams;
  const q = readQuery((k) => p.get(k) ?? undefined);
  return (await board(env, { ...q, n: 0 }, { talk: new Set(), open: new Set() }, now)).total;
}

/** The rows themselves, in the order given. D1 takes 100 values a query. */
async function full(env: Env, ids: string[]): Promise<ClipRow[]> {
  const got = new Map<string, ClipRow>();
  for (let i = 0; i < ids.length; i += 90) {
    const some = ids.slice(i, i + 90);
    for (const r of await all<ClipRow>(
      env.DB,
      `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url, s.media_url AS media_url
         FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id WHERE m.id IN (${some.map(() => "?").join(",")})`,
      some,
    ))
      got.set(r.id, r);
  }
  return ids.flatMap((id) => got.get(id) ?? []);
}
