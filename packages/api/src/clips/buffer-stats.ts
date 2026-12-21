// How clips did through Buffer (2026-12-16, the author: "bring the buffer
// stats in"). Buffer's API gives each sent post's numbers back with the
// personal key we already keep: views, likes, comments, shares and, for
// TikTok, total and average watch time. Buffer collects them once a day and
// refreshes a post for 30 days (90 for YouTube, 20 for X), so a post is read
// at most once a day while it is under 30 days old (every six hours until 2026-12-21, when the account hit Buffer's request limit). Each clip keeps its
// numbers per network in clip_moments.net_stats (JSON), so every page that
// reads a clip row has them. YouTube is left out (read from YouTube itself),
// as are networks posted directly, which Buffer does not see.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import { type Fetch, gql, rateLimited } from "./buffer";

export interface NetStat {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  /** Average seconds watched, where the network reports it (TikTok). */
  avg_s?: number;
  /** When Buffer last pulled it from the network. */
  at?: string;
}

export type NetStats = Record<string, NetStat>;

/** How many posts go in one request: Buffer caps the aliases a query may carry. */
export const POSTS_PER_QUERY = 10;
/** A post is read again at most this often. */
export const STATS_EVERY_H = 24;
/** And while it is this young: Buffer stops refreshing after 30 days. */
export const STATS_DAYS = 30;
/** At most this many clips a run, so a check never spends long here. */
export const CLIPS_PER_RUN = 200;

const NAMES: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  threads: "Threads",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  substack: "Substack",
  twitter: "X",
  youtube: "YouTube",
};
export const netName = (n: string) => NAMES[n] ?? n;

/** Buffer's metrics list, made into our numbers. Pure. */
export function parseMetrics(
  metrics: Array<{ type?: string; value?: number | null }> | null | undefined,
  at?: string | null,
): NetStat | null {
  if (!metrics?.length) return null;
  const v = new Map<string, number>();
  for (const m of metrics)
    if (m.type && typeof m.value === "number" && Number.isFinite(m.value)) v.set(m.type, m.value);
  const n = (k: string) => Math.round(v.get(k) ?? 0);
  const out: NetStat = {
    views: n("views") || n("impressions"),
    likes: n("reactions") || n("likes"),
    comments: n("comments"),
    shares: n("shares") + n("reposts"),
  };
  const avg = v.get("averageTimeWatched");
  if (avg != null && avg > 0) out.avg_s = Math.round(avg * 10) / 10;
  if (at) out.at = at;
  return out;
}

/** The Buffer posts a clip's record holds, one per network: the services
 *  Buffer posted for us (not "direct", not failed, not YouTube). Pure. */
export function bufferPosts(bufferSent: string | null): Array<{ net: string; id: string }> {
  if (!bufferSent) return [];
  let list: Array<{ service?: string; name?: string; id?: string }> = [];
  try {
    list = JSON.parse(bufferSent);
  } catch {
    return [];
  }
  const out = new Map<string, string>();
  for (const s of Array.isArray(list) ? list : [])
    if (
      s.service &&
      s.id &&
      s.name !== "direct" &&
      s.service !== "failed" &&
      s.service !== "youtube" &&
      s.service !== "youtube2" &&
      /^[A-Za-z0-9_-]{6,64}$/.test(s.id)
    )
      out.set(s.service, s.id);
  return [...out].map(([net, id]) => ({ net, id }));
}

/** One GraphQL query asking for several posts by alias. Pure. */
export function statsQuery(ids: string[]): string {
  return `query { ${ids
    .map(
      (id, i) => `p${i}: post(input: { id: "${id}" }) { metrics { type value } metricsUpdatedAt }`,
    )
    .join(" ")} }`;
}

type PostAnswer = {
  metrics?: Array<{ type?: string; value?: number | null }> | null;
  metricsUpdatedAt?: string | null;
} | null;

/** Reads the posts' numbers from Buffer, ten a request; a request Buffer
 *  refuses (one post gone, say) is asked again post by post. */
export async function readPosts(
  token: string,
  ids: string[],
  f: Fetch,
): Promise<Map<string, NetStat> & { limited?: boolean }> {
  const out: Map<string, NetStat> & { limited?: boolean } = new Map();
  const ask = async (batch: string[]) => {
    const r = await gql<Record<string, PostAnswer>>(token, statsQuery(batch), {}, f);
    if (!r.ok) {
      // Buffer's request limit (2026-12-21): stop at once. Asking post by post
      // after a refusal had sent ten more requests for each refused one, which
      // kept the account over its limit and hid the TikTok button.
      if (rateLimited(r.reason)) out.limited = true;
      return false;
    }
    batch.forEach((id, i) => {
      const p = r.data[`p${i}`];
      const s = parseMetrics(p?.metrics, p?.metricsUpdatedAt ?? null);
      if (s) out.set(id, s);
    });
    return true;
  };
  for (let k = 0; k < ids.length && !out.limited; k += POSTS_PER_QUERY) {
    const batch = ids.slice(k, k + POSTS_PER_QUERY);
    // A refused batch (one post gone, say) is split in halves, not asked
    // post by post: a few requests rather than ten.
    const split = async (b: string[]): Promise<void> => {
      if (out.limited || (await ask(b)) || b.length < 2) return;
      const h = Math.ceil(b.length / 2);
      await split(b.slice(0, h));
      await split(b.slice(h));
    };
    if (!(await ask(batch)) && batch.length > 1 && !out.limited) {
      const h = Math.ceil(batch.length / 2);
      await split(batch.slice(0, h));
      await split(batch.slice(h));
    }
  }
  return out;
}

/** Each full check: the clips Buffer posted in the last 30 days whose
 *  numbers are a day old, read and kept, once a day. */
export async function readBufferStats(
  env: Env,
  f: Fetch = fetch,
  opts: { force?: boolean; now?: Date } = {},
): Promise<string> {
  const token = (await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value;
  if (!token) return "Buffer stats: Buffer is not connected.";
  // Once an Ottawa day for the whole site (2026-12-21: read every half hour,
  // it helped put the account over Buffer's request limit).
  const { ottawaDay } = await import("./queue");
  const day = ottawaDay(opts.now ?? new Date());
  if (!opts.force) {
    const last = (await getSecret(env, "buffer_stats_day").catch(() => ({ value: null }))).value;
    if (last === day) return "Buffer stats: read once today already.";
  }
  const rows = await all<{ id: string; buffer_sent: string | null; net_stats: string | null }>(
    env.DB,
    `SELECT id, buffer_sent, net_stats FROM clip_moments
     WHERE buffer_sent IS NOT NULL AND day >= date('now', '-${STATS_DAYS} day')
       AND (net_stats_at IS NULL OR net_stats_at < datetime('now', '-${STATS_EVERY_H} hour'))
     ORDER BY day DESC LIMIT ${CLIPS_PER_RUN}`,
  ).catch(() => []);
  const wanted = rows
    .map((r) => ({ ...r, posts: bufferPosts(r.buffer_sent) }))
    .filter((r) => r.posts.length);
  if (!wanted.length) {
    await putSecret(env, "buffer_stats_day", day, day).catch(() => {});
    return "Buffer stats: nothing to read.";
  }
  const got = await readPosts(
    token,
    wanted.flatMap((r) => r.posts.map((p) => p.id)),
    f,
  );
  // Refused for too many requests: keep nothing as read, so these are asked
  // again next time, and say so.
  if (got.limited)
    return `Buffer stats: Buffer refused for too many requests after ${got.size} posts; stopped until the next check.`;
  let posts = 0;
  for (const r of wanted) {
    let stats: NetStats = {};
    try {
      stats = r.net_stats ? (JSON.parse(r.net_stats) as NetStats) : {};
    } catch {}
    for (const p of r.posts) {
      const s = got.get(p.id);
      if (s) {
        stats[p.net] = s;
        posts++;
      }
    }
    await run(
      env.DB,
      "UPDATE clip_moments SET net_stats = ?, net_stats_at = datetime('now') WHERE id = ?",
      [JSON.stringify(stats), r.id],
    ).catch(() => {});
  }
  await putSecret(env, "buffer_stats_day", day, day).catch(() => {});
  return `Buffer stats: ${posts} posts read for ${wanted.length} clips.`;
}

/** A clip's numbers, parsed. Pure. */
export function statsOf(netStats: string | null | undefined): NetStats {
  if (!netStats) return {};
  try {
    const o = JSON.parse(netStats) as NetStats;
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}

/** "6,282 views on TikTok" for each network with views, most first. Pure. */
export function viewsWords(stats: NetStats): string[] {
  return Object.entries(stats)
    .filter(([, s]) => s.views > 0)
    .sort((a, b) => b[1].views - a[1].views)
    .map(([n, s]) => `${s.views.toLocaleString("en-CA")} views on ${netName(n)}`);
}

/** One line per network for a clip's page. Pure. */
export function statsLines(stats: NetStats): string[] {
  return Object.entries(stats)
    .sort((a, b) => b[1].views - a[1].views)
    .map(
      ([n, s]) =>
        `On ${netName(n)}: ${s.views.toLocaleString("en-CA")} views, ${s.likes} likes, ${s.comments} comments, ${s.shares} shares${s.avg_s ? `, ${Math.round(s.avg_s)} seconds watched on average` : ""}.`,
    );
}

export interface LessonRow {
  headline: string | null;
  post_score: number | null;
  clip_start: number | null;
  clip_end: number | null;
  title: string | null;
  net_stats: string | null;
}

/** The most and least watched clips on one network, for the editor, as
 *  the YouTube lessons are written. Needs at least six with numbers. Pure. */
export function netLessonLines(rows: LessonRow[], net = "tiktok"): string[] {
  const withViews = rows
    .map((r) => ({ r, s: statsOf(r.net_stats)[net] }))
    .filter((x): x is { r: LessonRow; s: NetStat } => !!x.s);
  if (withViews.length < 6) return [];
  withViews.sort((a, b) => b.s.views - a.s.views);
  const top = withViews.slice(0, 8);
  const bottom = withViews.slice(Math.max(8, withViews.length - 6));
  const line = ({ r, s }: { r: LessonRow; s: NetStat }) => {
    const len =
      r.clip_end != null && r.clip_start != null ? Math.round(r.clip_end - r.clip_start) : null;
    const mmss = len != null ? `${Math.floor(len / 60)}:${String(len % 60).padStart(2, "0")}` : "?";
    return `- ${s.views.toLocaleString("en-CA")} views${s.avg_s ? `, ${Math.round(s.avg_s)} s watched on average` : ""}, ${s.likes} likes, ${s.comments} comments, scored ${r.post_score ?? "?"}, ${mmss}, ${r.title ?? "?"}: ${r.headline ?? ""}`;
  };
  return [
    `On ${netName(net)}, most watched:`,
    ...top.map(line),
    ...(bottom.length ? [`On ${netName(net)}, least watched:`, ...bottom.map(line)] : []),
  ];
}

/** TikTok's lessons from the last two weeks, a day old or more. */
export async function tiktokLessons(env: Env): Promise<string[]> {
  const rows = await all<LessonRow>(
    env.DB,
    `SELECT m.headline, m.post_score, m.clip_start, m.clip_end, s.title, m.net_stats
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.net_stats LIKE '%"tiktok"%' AND m.day >= date('now', '-14 day') AND m.day <= date('now', '-1 day')
     LIMIT 300`,
  ).catch(() => []);
  return netLessonLines(rows, "tiktok");
}

export interface NetSummary {
  net: string;
  posts: number;
  views: number;
  median: number;
  avg_s: number | null;
  best: { id: string; headline: string | null; views: number } | null;
  /** The typical views of the clips scored 6, 7, 8 and 9 or more. */
  byScore: Array<{ score: string; posts: number; median: number }>;
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? 0) : Math.round(((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2);
};

/** Each network's week, from the clips' numbers: posts, views, the typical
 *  post, the best, and the typical post by posting score. Pure. */
export function summarize(
  rows: Array<{
    id: string;
    headline: string | null;
    post_score: number | null;
    net_stats: string | null;
  }>,
): NetSummary[] {
  const by = new Map<
    string,
    Array<{ id: string; headline: string | null; score: number | null; s: NetStat }>
  >();
  for (const r of rows)
    for (const [net, s] of Object.entries(statsOf(r.net_stats)))
      by.set(net, [
        ...(by.get(net) ?? []),
        { id: r.id, headline: r.headline, score: r.post_score, s },
      ]);
  const out: NetSummary[] = [];
  for (const [net, xs] of by) {
    const views = xs.map((x) => x.s.views);
    const watched = xs.map((x) => x.s.avg_s).filter((x): x is number => !!x);
    const best = [...xs].sort((a, b) => b.s.views - a.s.views)[0];
    const band = (lo: number, hi: number) =>
      xs.filter((x) => x.score != null && x.score >= lo && x.score < hi);
    out.push({
      net,
      posts: xs.length,
      views: views.reduce((a, b) => a + b, 0),
      median: median(views),
      avg_s: watched.length ? Math.round(median(watched)) : null,
      best: best ? { id: best.id, headline: best.headline, views: best.s.views } : null,
      byScore: (
        [
          ["6", 6, 7],
          ["7", 7, 8],
          ["8", 8, 9],
          ["9 or more", 9, 99],
        ] as const
      )
        .map(([score, lo, hi]) => {
          const b = band(lo, hi);
          return { score, posts: b.length, median: median(b.map((x) => x.s.views)) };
        })
        .filter((b) => b.posts > 0),
    });
  }
  return out.sort((a, b) => b.views - a.views);
}

/** The last seven days, by network. */
export async function networkWeek(env: Env): Promise<NetSummary[]> {
  const rows = await all<{
    id: string;
    headline: string | null;
    post_score: number | null;
    net_stats: string | null;
  }>(
    env.DB,
    `SELECT id, headline, post_score, net_stats FROM clip_moments
     WHERE net_stats IS NOT NULL AND net_stats != '{}' AND day >= date('now', '-7 day')`,
  ).catch(() => []);
  return summarize(rows);
}
