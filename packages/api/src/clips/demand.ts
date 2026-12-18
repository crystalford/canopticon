// What people are watching, by story (2026-12-18, the author: "shouldnt we be
// figuring out what is a story that will get views like instead of analyzing
// what we posted and basing it on that").
//
// For each story the outlets are on now (bigtoday.ts `recentBig`, the event
// radar's included), YouTube is searched for videos on it posted in the last
// two days in Canada, best viewed first; the ones whose own title or
// description is on the story are kept, and each one's views are divided by
// the hours since it went up. A story's demand is the sum over its ten
// fastest: how many views an hour videos on it are drawing right now.
//
// It is used in two places. The editor is told every measured story's views
// an hour before it plans, so it looks for moments on what is drawing views;
// and every network's line is ordered by the editor's quality score plus up
// to DEMAND_MAX_PTS for the demand on the clip's story, relative to the
// day's most watched story (half its views an hour is a point less). The
// score still decides what may post at all. The timing points (timing.ts)
// no longer rank or bar anything: of the two weeks before, clips with two
// timing points and none drew the same typical views on YouTube.
//
// Quota: a search is 100 units of the YouTube Data API's 10,000 a day, a
// statistics read 1, so at most DEMAND_SEARCHES_PER_DAY a day, each story
// again only after DEMAND_EVERY_H.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { type BigStory, onStory, storyFor } from "./bigtoday";

type Fetch = typeof fetch;

/** Stories measured each time, biggest first. */
export const DEMAND_STORIES = 5;
/** A story is measured again after this many hours. */
export const DEMAND_EVERY_H = 3;
/** Searches a day at most (100 quota units each). */
export const DEMAND_SEARCHES_PER_DAY = 16;
/** How far back a video counts. */
export const DEMAND_WINDOW_H = 48;
/** The fastest videos added up for a story. */
export const DEMAND_TOP = 10;
/** A measurement is used for this long. */
export const DEMAND_KEEP_H = 12;
/** The most points a story's demand adds to a clip's rank. */
export const DEMAND_MAX_PTS = 3;

export interface DemandVideo {
  id: string;
  title: string;
  channel: string;
  /** The channel's id (from 18 December; older measurements lack it). */
  channelId?: string;
  publishedAt?: string;
  views: number;
  hours: number;
  vph: number;
}

export interface StoryDemand {
  title: string;
  keys: string[];
  terms: string[];
  /** Views an hour across its fastest videos. */
  vph: number;
  videos: number;
  views: number;
  top: DemandVideo[];
  at: string;
}

/** What YouTube is searched for: the story's telling words. */
export function queryOf(s: Pick<BigStory, "keys" | "terms" | "title">): string {
  const words = [...s.keys.slice(0, 3), ...s.terms.slice(0, 2)];
  const q = [...new Set(words)].slice(0, 4).join(" ");
  return q || s.title;
}

/** A story's demand from the videos found. Pure. */
export function demandOf(
  s: Pick<BigStory, "keys" | "terms" | "title">,
  items: Array<{
    id: string;
    title: string;
    description?: string;
    channel: string;
    channelId?: string;
    publishedAt: string;
    views: number;
  }>,
  now: number,
): StoryDemand {
  const vids: DemandVideo[] = items
    .filter((v) => onStory(`${v.title}\n${v.description ?? ""}`, s))
    .map((v) => {
      const hours = Math.max(1, (now - Date.parse(v.publishedAt)) / 3600_000);
      return {
        id: v.id,
        title: v.title,
        channel: v.channel,
        ...(v.channelId ? { channelId: v.channelId } : {}),
        publishedAt: v.publishedAt,
        views: v.views,
        hours: Math.round(hours * 10) / 10,
        vph: Math.round(v.views / hours),
      };
    })
    .filter((v) => v.hours <= DEMAND_WINDOW_H + 1)
    .sort((a, b) => b.vph - a.vph);
  const top = vids.slice(0, DEMAND_TOP);
  return {
    title: s.title,
    keys: s.keys,
    terms: s.terms,
    vph: top.reduce((a, v) => a + v.vph, 0),
    videos: vids.length,
    views: vids.reduce((a, v) => a + v.views, 0),
    top: top.slice(0, 5),
    at: new Date(now).toISOString(),
  };
}

/** Points a story's demand adds: DEMAND_MAX_PTS for the day's most watched,
 *  a point less for each halving, never under 0. Pure. */
export function demandPoints(vph: number, topVph: number): number {
  if (vph <= 0 || topVph <= 0) return 0;
  return Math.max(0, Math.round((DEMAND_MAX_PTS + Math.log2(vph / topVph)) * 10) / 10);
}

const decode = (s: string) =>
  s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

/** One story measured on YouTube. */
export async function measureStory(
  env: Env,
  s: Pick<BigStory, "keys" | "terms" | "title">,
  f: Fetch = fetch,
  now = Date.now(),
): Promise<StoryDemand | { error: string }> {
  const { youtubeAccess } = await import("./youtube");
  const a = await youtubeAccess(env, f, 1).catch(() => null);
  if (!a?.ok) return { error: "YouTube is not connected" };
  const after = new Date(now - DEMAND_WINDOW_H * 3600_000).toISOString();
  const q = new URLSearchParams({
    part: "snippet",
    type: "video",
    q: queryOf(s),
    publishedAfter: after,
    order: "viewCount",
    regionCode: "CA",
    relevanceLanguage: "en",
    maxResults: "25",
  });
  const auth = { headers: { authorization: `Bearer ${a.access}` } };
  const res = await f(`https://www.googleapis.com/youtube/v3/search?${q}`, auth).catch(() => null);
  if (!res?.ok) return { error: `YouTube search answered ${res?.status ?? "nothing"}` };
  const j = (await res.json().catch(() => ({}))) as {
    items?: Array<{
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        description?: string;
        channelTitle?: string;
        channelId?: string;
        publishedAt?: string;
      };
    }>;
  };
  const found = (j.items ?? []).flatMap((i) =>
    i.id?.videoId && i.snippet?.publishedAt
      ? [
          {
            id: i.id.videoId,
            title: decode(i.snippet.title ?? ""),
            description: decode(i.snippet.description ?? ""),
            channel: decode(i.snippet.channelTitle ?? ""),
            ...(i.snippet.channelId ? { channelId: i.snippet.channelId } : {}),
            publishedAt: i.snippet.publishedAt,
          },
        ]
      : [],
  );
  if (!found.length) return demandOf(s, [], now);
  const st = await f(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${found.map((v) => v.id).join(",")}`,
    auth,
  ).catch(() => null);
  const sj = st?.ok
    ? ((await st.json().catch(() => ({}))) as {
        items?: Array<{ id: string; statistics?: { viewCount?: string } }>;
      })
    : {};
  const views = new Map((sj.items ?? []).map((i) => [i.id, Number(i.statistics?.viewCount ?? 0)]));
  return demandOf(
    s,
    found.map((v) => ({ ...v, views: views.get(v.id) ?? 0 })),
    now,
  );
}

interface DemandRow {
  title: string;
  keys: string;
  terms: string;
  vph: number;
  videos: number;
  views: number;
  top: string;
  at: string;
}

const parseRow = (r: DemandRow): StoryDemand | null => {
  try {
    return {
      title: r.title,
      keys: JSON.parse(r.keys),
      terms: JSON.parse(r.terms),
      vph: r.vph,
      videos: r.videos,
      views: r.views,
      top: JSON.parse(r.top || "[]"),
      at: r.at,
    };
  } catch {
    return null;
  }
};

/** The stories measured in the last DEMAND_KEEP_H, newest measurement of
 *  each, most watched first. */
export async function currentDemand(env: Env): Promise<StoryDemand[]> {
  const rows = await all<DemandRow>(
    env.DB,
    "SELECT title, keys, terms, vph, videos, views, top, at FROM story_demand WHERE at > datetime('now', ?) ORDER BY at DESC",
    [`-${DEMAND_KEEP_H} hours`],
  ).catch(() => [] as DemandRow[]);
  const seen = new Set<string>();
  const out: StoryDemand[] = [];
  for (const r of rows) {
    const d = parseRow(r);
    if (!d) continue;
    const k = d.keys.slice(0, 3).join(" ") || d.title;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(d);
  }
  return out.sort((a, b) => b.vph - a.vph);
}

/** Each full check: the biggest stories not measured lately, within the
 *  day's searches. */
export async function measureDemand(
  env: Env,
  f: Fetch = fetch,
  now = new Date(),
): Promise<string[]> {
  const { recentBig } = await import("./bigtoday");
  const stories = (await recentBig(env, 36, now).catch(() => [])).slice(0, DEMAND_STORIES);
  if (!stories.length) return [];
  const today = await all<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM story_demand WHERE at > datetime('now', '-24 hours')",
  ).catch(() => [{ n: 0 }]);
  let left = DEMAND_SEARCHES_PER_DAY - (today[0]?.n ?? 0);
  const recent = await all<{ keys: string }>(
    env.DB,
    "SELECT keys FROM story_demand WHERE at > datetime('now', ?)",
    [`-${DEMAND_EVERY_H} hours`],
  ).catch(() => []);
  const fresh = new Set(recent.map((r) => r.keys));
  const lines: string[] = [];
  for (const s of stories) {
    if (left <= 0) break;
    const keys = JSON.stringify(s.keys);
    if (fresh.has(keys)) continue;
    const d = await measureStory(env, s, f, now.getTime());
    left--;
    if ("error" in d) {
      lines.push(`Story demand: ${d.error}.`);
      break;
    }
    await run(
      env.DB,
      "INSERT INTO story_demand (title, keys, terms, vph, videos, views, top, at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))",
      [d.title, keys, JSON.stringify(d.terms), d.vph, d.videos, d.views, JSON.stringify(d.top)],
    );
    lines.push(
      `Story demand: ${d.title}: ${d.vph.toLocaleString("en-CA")} views an hour across ${d.videos} videos.`,
    );
  }
  return lines;
}

/** The stories people are watching most whose videos are worth fetching. */
export const WATCHED_STORIES = 2;
/** Views an hour a story needs before its videos are fetched for it. */
export const WATCHED_MIN_VPH = 500;
/** A video's own views an hour before it is fetched for its story. */
export const WATCHED_VIDEO_MIN_VPH = 100;

/** Going after what people are watching (2026-12-18, the author's "go" after
 *  the major projects bill drew about 2,900 views an hour on YouTube and
 *  nothing read was on it): the fastest videos on the most watched stories
 *  that come from a channel this site already reads, to be fetched like a
 *  breakout. A channel is known by its id, or by its exact name where the
 *  measurement has no id (measurements before the afternoon of 18 December
 *  kept only the name, and a day's searches can run out before the next).
 *  Pure. */
export function watchedVideos(
  stories: StoryDemand[],
  channels: ReadonlyArray<{ channel: string; name: string }>,
): Array<{ video: DemandVideo; story: StoryDemand; channel: string; published: string }> {
  const ids = new Set(channels.map((c) => c.channel));
  const byName = new Map(channels.map((c) => [c.name.toLowerCase(), c.channel]));
  const out: Array<{ video: DemandVideo; story: StoryDemand; channel: string; published: string }> =
    [];
  const seen = new Set<string>();
  for (const story of [...stories].sort((a, b) => b.vph - a.vph).slice(0, WATCHED_STORIES)) {
    if (story.vph < WATCHED_MIN_VPH) continue;
    for (const video of story.top) {
      const channel =
        video.channelId && ids.has(video.channelId)
          ? video.channelId
          : !video.channelId
            ? byName.get(video.channel.trim().toLowerCase())
            : undefined;
      // Older measurements kept the video's age, not its date.
      const at = Date.parse(story.at.includes("T") ? story.at : `${story.at.replace(" ", "T")}Z`);
      const published =
        video.publishedAt ??
        (Number.isFinite(at) ? new Date(at - video.hours * 3600_000).toISOString() : "");
      if (!channel || !published) continue;
      if (video.vph < WATCHED_VIDEO_MIN_VPH || seen.has(video.id)) continue;
      seen.add(video.id);
      out.push({ video, story, channel, published });
    }
  }
  return out;
}

/** A clip's story by its words, and the points its demand adds. Pure. */
export function clipDemand(
  text: string,
  stories: StoryDemand[],
): { story: StoryDemand | null; points: number } {
  const s = storyFor(text, stories);
  const top = stories[0]?.vph ?? 0;
  return { story: s, points: s ? demandPoints(s.vph, top) : 0 };
}

/** The points a clip's words earn: the larger of its story's YouTube demand
 *  and the Google search it carries (trends.ts), never over DEMAND_MAX_PTS.
 *  Pure. */
export function clipPoints(
  text: string,
  stories: StoryDemand[],
  trends: import("./trends").Trend[],
  clipSearch: typeof import("./trends").clipSearch,
): number {
  return Math.min(
    DEMAND_MAX_PTS,
    Math.max(clipDemand(text, stories).points, clipSearch(text, trends).points),
  );
}

/** A line's rank values by id: quality plus demand (YouTube views on its
 *  story, or the Google search it carries, whichever is more). */
export async function demandRanks<
  T extends {
    id: string;
    headline?: string | null;
    story?: string | null;
    quality?: number | null;
    post_score?: number | null;
  },
>(env: Env, rows: T[]): Promise<Map<string, number>> {
  const stories = await currentDemand(env).catch(() => []);
  const t = await import("./trends");
  const trends = await t.currentTrends(env).catch(() => []);
  return new Map(
    rows.map((r) => [
      r.id,
      (r.quality ?? r.post_score ?? 0) +
        clipPoints(`${r.headline ?? ""}\n${r.story ?? ""}`, stories, trends, t.clipSearch),
    ]),
  );
}

/** What the editor is told. Pure. */
export function demandLines(stories: StoryDemand[]): string[] {
  return stories.slice(0, 8).map((s) => {
    const lead = s.top[0];
    return `- ${s.title}: ${s.vph.toLocaleString("en-CA")} views an hour across ${s.videos} videos on YouTube in Canada${lead ? ` (fastest: "${lead.title}", ${lead.channel}, ${lead.vph.toLocaleString("en-CA")} an hour)` : ""}`;
  });
}
