// YouTube insights (2026-12-15, the author: "ideas on how we can leverage
// both the youtube api and ideas you can come up with"; he chose three):
//
// 1. Retention. YouTube Analytics gives each upload's average share watched
//    and its drop-off curve. The editor is told which clips held people and
//    which lost them early, with their opening words, so cut start points
//    follow this channel's own audience.
// 2. The breakout radar. A list of Canadian politics and news channels
//    (editable on Admin's YouTube page) is read from the Data API: each
//    recent video's views against that channel's usual for the same form
//    (Short or video). Videos at three times their usual or more are the
//    editor's "breaking out elsewhere this week".
// 3. The comment desk. The top comments under our own uploads and under
//    breakout videos on the day's big stories, by likes, questions first.
//    No names are kept. They go into the story desk's brief and the
//    commentary notes as what viewers ask, never as facts.
//
// All three run with the full check, at most every six hours each, on the
// keys already kept for uploading. Retention needs the Analytics permission
// (Settings, Reconnect YouTube). Nothing here posts or replies.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import { recentBig, storyFor, wordsOf } from "./bigtoday";
import { type Channel, youtubeAccess } from "./youtube";
import { YT_CHANNELS } from "./ytsrc";

type Fetch = typeof fetch;

const DATA = "https://www.googleapis.com/youtube/v3";
const ANALYTICS = "https://youtubeanalytics.googleapis.com/v2/reports";
export const ANALYTICS_SCOPE = "https://www.googleapis.com/auth/yt-analytics.readonly";

/** How often each part runs, at most. */
export const EVERY_H = 6;
/** A video this many times its channel's usual views or more is breaking out. */
export const BREAKOUT_RATIO = 3;
/** …and has at least this many views. */
export const BREAKOUT_MIN_VIEWS = 2000;
/** Breakouts are videos this recent. */
export const RADAR_DAYS = 7;
/** Points on a drop-off curve: 5%, 10% … 100% of the video. */
export const CURVE_POINTS = 20;
/** Retention is read for uploads at least a day old (Analytics lags a day or
 *  two) and at most this many days old, this many a run. */
export const RETENTION_DAYS = 21;
export const RETENTION_PER_RUN = 20;
/** Comments read for each video, most relevant first. */
export const COMMENTS_PER_VIDEO = 50;
/** Breakout videos on the big stories whose comments are read each run. */
export const RADAR_COMMENT_VIDEOS = 6;

/** The channels watched to start with (2026-12-15): Canadian news outlets
 *  and political channels from across the spectrum. Each is a @handle; one
 *  YouTube does not know stays on the list marked not found, for the author
 *  to fix or remove. */
export const RADAR_DEFAULTS = [
  "@CBCNews",
  "@CTVNews",
  "@globalnews",
  "@CPAC",
  "@globeandmail",
  "@nationalpost",
  "@TorontoStar",
  "@CityNewsTO",
  "@RebelNewsOnline",
  "@TrueNorthCentre",
  "@JunoNews",
  "@TheHubCanada",
  "@canadaland",
  "@BreachMedia",
];

export interface RadarChannel {
  /** What was typed: a @handle, a channel id (UC…) or a name. */
  q: string;
  id?: string;
  title?: string;
  handle?: string;
  uploads?: string;
  /** YouTube found no such channel. */
  missing?: boolean;
}

const RADAR_KEY = "yt_radar_channels";

export async function radarChannels(env: Env): Promise<RadarChannel[]> {
  const v = (await getSecret(env, RADAR_KEY).catch(() => ({ value: null }))).value;
  if (!v) return RADAR_DEFAULTS.map((q) => ({ q }));
  try {
    const list = JSON.parse(v) as RadarChannel[];
    return Array.isArray(list) ? list.filter((c) => c && typeof c.q === "string") : [];
  } catch {
    return [];
  }
}

export async function saveRadarChannels(env: Env, list: RadarChannel[]): Promise<void> {
  await putSecret(env, RADAR_KEY, JSON.stringify(list.slice(0, 40)), `${list.length} channels`);
}

/** Adds channels typed one to a line or separated by commas, keeping what is
 *  already there; a line already on the list is not added again. Pure. */
export function addChannels(list: RadarChannel[], typed: string): RadarChannel[] {
  const seen = new Set(list.map((c) => c.q.toLowerCase()));
  const out = [...list];
  for (const raw of typed.split(/[\n,]+/)) {
    const q = cleanChannel(raw);
    if (!q || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase());
    out.push({ q });
  }
  return out;
}

/** A pasted channel address or handle, made into what the list keeps. */
export function cleanChannel(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  const at = s.match(/youtube\.com\/(@[\w.-]+)/i)?.[1];
  if (at) return at;
  const id = s.match(/youtube\.com\/channel\/(UC[\w-]{22})/i)?.[1];
  if (id) return id;
  return s.slice(0, 80);
}

// ---------------------------------------------------------------------------
// Pure helpers, for the tests.

/** "PT1M5S" → 65. */
export function isoSeconds(d: string | undefined | null): number | null {
  const m = (d ?? "").match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  const [, dd, h, mi, s] = m;
  return Number(dd ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(mi ?? 0) * 60 + Number(s ?? 0);
}

/** A Short is three minutes or less. */
export const formOf = (seconds: number | null): "short" | "video" =>
  seconds !== null && seconds <= 180 ? "short" : "video";

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? null) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};

export interface RadarVideo {
  id: string;
  title: string;
  publishedAt: string;
  seconds: number | null;
  views: number;
  likes: number | null;
  comments: number | null;
}

/** Each video with its channel's usual views for its form and its ratio to
 *  them. The usual is the median of the channel's videos of the same form
 *  three to sixty days old (old enough to have settled), else of all its
 *  videos a day old or more. A young video is compared with settled ones,
 *  which only makes a breakout harder to reach. Pure. */
export function withBaselines(
  videos: RadarVideo[],
  now = new Date(),
): Array<RadarVideo & { form: "short" | "video"; baseline: number | null; ratio: number | null }> {
  const age = (v: RadarVideo) => (now.getTime() - Date.parse(v.publishedAt)) / 86400_000;
  const base = new Map<"short" | "video", number | null>();
  for (const form of ["short", "video"] as const) {
    const same = videos.filter((v) => formOf(v.seconds) === form);
    const settled = same.filter((v) => age(v) >= 3 && age(v) <= 60).map((v) => v.views);
    const any = same.filter((v) => age(v) >= 1).map((v) => v.views);
    base.set(form, median(settled.length >= 5 ? settled : any));
  }
  return videos.map((v) => {
    const form = formOf(v.seconds);
    const b = base.get(form) ?? null;
    return {
      ...v,
      form,
      baseline: b === null ? null : Math.round(b),
      ratio: b && b > 0 ? Math.round((v.views / b) * 10) / 10 : null,
    };
  });
}

export const isBreakout = (v: { views: number; ratio: number | null }) =>
  (v.ratio ?? 0) >= BREAKOUT_RATIO && v.views >= BREAKOUT_MIN_VIEWS;

/** A drop-off curve from Analytics' rows (elapsed share, watch ratio), as
 *  CURVE_POINTS values at 5%, 10% … 100%: each the row nearest that point.
 *  Pure. */
export function curveOf(rows: Array<[number, number]>): number[] {
  if (!rows.length) return [];
  const out: number[] = [];
  for (let i = 1; i <= CURVE_POINTS; i++) {
    const at = i / CURVE_POINTS;
    let best = rows[0] as [number, number];
    for (const r of rows) if (Math.abs(r[0] - at) < Math.abs(best[0] - at)) best = r;
    out.push(Math.round(best[1] * 1000) / 1000);
  }
  return out;
}

/** The share of viewers still watching at a moment (seconds into a video of
 *  this length), read off the curve. Before its first point the first
 *  point is used. Pure. */
export function keptAt(curve: number[], seconds: number, length: number): number | null {
  if (!curve.length || length <= 0) return null;
  const pos = (seconds / length) * CURVE_POINTS - 1;
  if (pos <= 0) return curve[0] ?? null;
  const i = Math.floor(pos);
  if (i >= curve.length - 1) return curve[curve.length - 1] ?? null;
  const a = curve[i] ?? 0;
  const b = curve[i + 1] ?? a;
  return a + (b - a) * (pos - i);
}

/** Whether a comment is worth keeping: words, not a link, an emoji row or a
 *  tag of someone. Pure. */
export function usableComment(text: string): boolean {
  const t = text.trim();
  if (t.length < 15) return false;
  if (/https?:\/\//i.test(t)) return false;
  if ((t.match(/[a-zà-ÿ]{2,}/gi) ?? []).length < 4) return false;
  return true;
}

/** A question asked in earnest: a question mark after a few words. Pure. */
export function isQuestion(text: string): boolean {
  return /\b\w+\b[^?]{8,}\?/.test(text);
}

/** Whether a breakout video's title is about a desk story: it shares two of
 *  the story's words (one when the story's name is one word). Pure. */
export function aboutStory(title: string, story: string): boolean {
  const s = wordsOf(story);
  if (!s.length) return false;
  const t = wordsOf(title);
  const shared = s.filter((w) => t.includes(w)).length;
  return shared >= Math.min(2, s.length);
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export interface RetentionRow {
  id?: string;
  headline: string | null;
  post_score: number | null;
  yt_views: number | null;
  yt_avg_pct: number;
  yt_curve: string | null;
  clip_start: number | null;
  clip_end: number | null;
  opening: string | null;
}

/** What the editor is told about how long people watched: the clips that
 *  held people best and worst (average share watched), each with the share
 *  still there at three seconds and its first words. Pure. */
export function retentionLines(rows: RetentionRow[]): string[] {
  if (rows.length < 4) return [];
  const sorted = [...rows].sort((a, b) => b.yt_avg_pct - a.yt_avg_pct);
  const top = sorted.slice(0, 6);
  const bottom = sorted.slice(Math.max(6, sorted.length - 6));
  const line = (r: RetentionRow) => {
    const len =
      r.clip_end !== null && r.clip_start !== null ? Math.max(0, r.clip_end - r.clip_start) : 0;
    let curve: number[] = [];
    try {
      curve = r.yt_curve ? (JSON.parse(r.yt_curve) as number[]) : [];
    } catch {}
    const k = keptAt(curve, 3, len);
    const open = (r.opening ?? "").replace(/\s+/g, " ").trim().slice(0, 90);
    return `${Math.round(r.yt_avg_pct)}% watched on average${k !== null ? `, ${Math.round(k * 100)}% still there at 3 s` : ""}, ${len ? mmss(len) : "?"}, ${r.yt_views ?? 0} views, scored ${r.post_score ?? "?"}: ${r.headline ?? ""}${open ? ` | opens: "${open}"` : ""}`;
  };
  return [
    "Held viewers best (average share of the clip watched):",
    ...top.map((r) => `- ${line(r)}`),
    ...(bottom.length ? ["Lost viewers fastest:", ...bottom.map((r) => `- ${line(r)}`)] : []),
  ];
}

export interface BreakoutRow {
  channel_title: string | null;
  title: string;
  published_at: string;
  form: string | null;
  seconds: number | null;
  views: number;
  ratio: number | null;
}

/** What the editor is told about what is breaking out elsewhere. Pure. */
export function breakoutLines(rows: BreakoutRow[], now = new Date()): string[] {
  if (!rows.length) return [];
  return rows.slice(0, 10).map((r) => {
    const days = Math.max(0, Math.floor((now.getTime() - Date.parse(r.published_at)) / 86400_000));
    return `- ${r.ratio}× its channel's usual, ${r.views.toLocaleString("en-CA")} views, ${r.channel_title ?? "?"}, ${r.form === "short" ? "Short" : "video"}${r.seconds ? ` ${mmss(r.seconds)}` : ""}, ${days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"} old`}: ${r.title}`;
  });
}

// ---------------------------------------------------------------------------
// Reading.

async function getJson<T>(
  f: Fetch,
  url: string,
  access: string,
): Promise<{ ok: true; body: T } | { ok: false; status: number; text: string }> {
  const res = await f(url, { headers: { authorization: `Bearer ${access}` } }).catch(
    (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response,
  );
  if (!res.ok) return { ok: false, status: res.status, text: (await res.text()).slice(0, 300) };
  return { ok: true, body: (await res.json()) as T };
}

/** Google's own reason from an error answer ({"error":{"message":…}}), else
 *  the answer's start. */
export function googleMessage(text: string): string {
  try {
    const m = (JSON.parse(text) as { error?: { message?: string } }).error?.message;
    if (m) return m.slice(0, 200);
  } catch {}
  // The answer is cut at 300 characters, so it may not parse.
  const m = /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(text)?.[1];
  return (m ?? text).replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Any connected channel's key, the main one first. */
async function anyAccess(env: Env, f: Fetch): Promise<string | null> {
  for (const ch of [1, 2] as Channel[]) {
    const a = await youtubeAccess(env, f, ch).catch(() => null);
    if (a?.ok) return a.access;
  }
  return null;
}

/** Whether the stored key for a channel was granted the Analytics
 *  permission: null when not known (a key kept before the scope was asked
 *  for records none). */
export async function analyticsGranted(env: Env, ch: Channel = 1): Promise<boolean | null> {
  const s = (await getSecret(env, ch === 2 ? "youtube2_oauth" : "youtube_oauth").catch(() => null))
    ?.value;
  if (!s) return null;
  try {
    const o = JSON.parse(s) as { scopes?: string; analytics?: boolean };
    if (typeof o.analytics === "boolean") return o.analytics;
    if (typeof o.scopes === "string") return o.scopes.includes("yt-analytics");
  } catch {}
  return null;
}

/** Remembers on a channel's key whether Analytics answered. */
async function markAnalytics(env: Env, ch: Channel, ok: boolean): Promise<void> {
  const name = ch === 2 ? "youtube2_oauth" : "youtube_oauth";
  const s = await getSecret(env, name).catch(() => null);
  if (!s?.value) return;
  try {
    const o = JSON.parse(s.value) as Record<string, unknown>;
    if (o.analytics === ok) return;
    o.analytics = ok;
    await putSecret(env, name, JSON.stringify(o), s.hint ?? "connected");
  } catch {}
}

type Upload = { clip: string; video: string; ch: Channel };

/** A YouTube video id (11 letters, digits, "-" and "_"). */
export const isVideoId = (id: unknown): id is string =>
  typeof id === "string" && /^[A-Za-z0-9_-]{11}$/.test(id);

/** Our uploads, from each clip's record. */
function uploadsOf(rows: Array<{ id: string; buffer_sent: string | null }>): Upload[] {
  const out: Upload[] = [];
  for (const r of rows) {
    try {
      // A YouTube video id is 11 characters; a post sent through Buffer
      // keeps Buffer's own id (24 hex characters), which Analytics refuses
      // and which made it refuse the whole report (400, 15 to 18 December).
      for (const x of JSON.parse(r.buffer_sent ?? "[]") as Array<{
        service?: string;
        id?: string;
      }>)
        if ((x.service === "youtube" || x.service === "youtube2") && isVideoId(x.id))
          out.push({ clip: r.id, video: x.id, ch: x.service === "youtube2" ? 2 : 1 });
    } catch {}
  }
  return out;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** 1. Retention: each recent upload's average share watched and its curve. */
export async function readRetention(env: Env, f: Fetch = fetch, now = new Date()): Promise<string> {
  const rows = await all<{ id: string; buffer_sent: string | null }>(
    env.DB,
    `SELECT id, buffer_sent FROM clip_moments
     WHERE buffer_sent LIKE '%"youtube%' AND day >= date('now', '-${RETENTION_DAYS} day')
       AND day <= date('now', '-1 day')
       AND (yt_retention_at IS NULL OR yt_retention_at < datetime('now', '-24 hour'))
     ORDER BY day DESC LIMIT ${RETENTION_PER_RUN}`,
  ).catch(() => []);
  const ups = uploadsOf(rows);
  if (!ups.length) return "Watch time: nothing to read.";
  const start = ymd(new Date(now.getTime() - (RETENTION_DAYS + 7) * 86400_000));
  const end = ymd(now);
  const byClip = new Map<string, { views: number; pctW: number; sW: number; curve: number[] }>();
  let refused = "";
  for (const ch of [1, 2] as Channel[]) {
    const mine = ups.filter((u) => u.ch === ch);
    if (!mine.length) continue;
    const a = await youtubeAccess(env, f, ch).catch(() => null);
    if (!a?.ok) continue;
    const ids = [...new Set(mine.map((u) => u.video))];
    const q = new URLSearchParams({
      ids: "channel==MINE",
      startDate: start,
      endDate: end,
      metrics: "views,averageViewDuration,averageViewPercentage",
      dimensions: "video",
      filters: `video==${ids.join(",")}`,
      // Analytics answers a report by video only with a sort and at most 200
      // rows (its "top videos" report); without the sort it answered 400 on
      // every check from 15 to 18 December.
      sort: "-views",
      maxResults: "200",
    });
    const r = await getJson<{ rows?: Array<[string, number, number, number]> }>(
      f,
      `${ANALYTICS}?${q}`,
      a.access,
    );
    if (!r.ok) {
      if (r.status === 403 || r.status === 401) {
        await markAnalytics(env, ch, false);
        refused = "Reconnect YouTube on Settings to let the site read watch time.";
      } else refused = `YouTube Analytics answered ${r.status}: ${googleMessage(r.text)}`;
      continue;
    }
    await markAnalytics(env, ch, true);
    const avg = new Map((r.body.rows ?? []).map((x) => [x[0], x]));
    for (const u of mine) {
      const v = avg.get(u.video);
      if (!v) continue;
      const [, views, avgS, avgPct] = v;
      let curve: number[] = [];
      const cq = new URLSearchParams({
        ids: "channel==MINE",
        startDate: start,
        endDate: end,
        metrics: "audienceWatchRatio",
        dimensions: "elapsedVideoTimeRatio",
        filters: `video==${u.video}`,
      });
      const cr = await getJson<{ rows?: Array<[number, number]> }>(
        f,
        `${ANALYTICS}?${cq}`,
        a.access,
      );
      if (cr.ok) curve = curveOf(cr.body.rows ?? []);
      const sum = byClip.get(u.clip) ?? { views: 0, pctW: 0, sW: 0, curve: [] as number[] };
      // Weighted by views across both channels; the curve of the upload
      // with the most views.
      if (views >= sum.views && curve.length) sum.curve = curve;
      sum.pctW += avgPct * views;
      sum.sW += avgS * views;
      sum.views += views;
      byClip.set(u.clip, sum);
    }
  }
  let done = 0;
  for (const r of rows) {
    const s = byClip.get(r.id);
    if (s && s.views > 0) {
      await run(
        env.DB,
        "UPDATE clip_moments SET yt_avg_pct = ?, yt_avg_s = ?, yt_curve = ?, yt_retention_at = CURRENT_TIMESTAMP WHERE id = ?",
        [
          Math.round((s.pctW / s.views) * 10) / 10,
          Math.round((s.sW / s.views) * 10) / 10,
          s.curve.length ? JSON.stringify(s.curve) : null,
          r.id,
        ],
      );
      done++;
    } else if (!refused) {
      // No views reported yet: look again tomorrow.
      await run(
        env.DB,
        "UPDATE clip_moments SET yt_retention_at = CURRENT_TIMESTAMP WHERE id = ?",
        [r.id],
      );
    }
  }
  return `Watch time read for ${done} clip${done === 1 ? "" : "s"}.${refused ? ` ${refused}` : ""}`;
}

/** Finds a channel: by @handle or id for one quota unit each, by name with
 *  a search (100 units, so only for a name the author typed). */
async function resolveChannel(c: RadarChannel, access: string, f: Fetch): Promise<RadarChannel> {
  // Found already, or not found once: a channel not found is looked for
  // again only when it is typed again.
  if ((c.id && c.uploads) || c.missing) return c;
  let id: string | undefined = c.q.startsWith("UC") && c.q.length === 24 ? c.q : undefined;
  if (!id && !c.q.startsWith("@")) {
    const s = await getJson<{ items?: Array<{ snippet?: { channelId?: string } }> }>(
      f,
      `${DATA}/search?part=snippet&type=channel&maxResults=1&q=${encodeURIComponent(c.q)}`,
      access,
    );
    id = s.ok ? s.body.items?.[0]?.snippet?.channelId : undefined;
    if (!id) return { ...c, missing: true };
  }
  const q = id ? `id=${id}` : `forHandle=${encodeURIComponent(c.q)}`;
  const r = await getJson<{
    items?: Array<{
      id: string;
      snippet?: { title?: string; customUrl?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }>;
  }>(f, `${DATA}/channels?part=snippet,contentDetails&${q}`, access);
  const it = r.ok ? r.body.items?.[0] : undefined;
  if (!it) return { ...c, missing: true };
  const out: RadarChannel = { q: c.q, id: it.id };
  if (it.snippet?.title) out.title = it.snippet.title;
  if (it.snippet?.customUrl) out.handle = it.snippet.customUrl.replace(/^@?/, "@");
  const up = it.contentDetails?.relatedPlaylists?.uploads;
  if (up) out.uploads = up;
  return out;
}

/** 2. The radar: every watched channel's latest videos and their ratio to
 *  the channel's usual. About three quota units a channel. */
export async function readRadar(
  env: Env,
  f: Fetch = fetch,
  now = new Date(),
  force = false,
): Promise<string> {
  if (!force) {
    const last = await one<{ at: string | null }>(
      env.DB,
      "SELECT MAX(checked_at) AS at FROM yt_radar",
    ).catch(() => null);
    if (
      last?.at &&
      now.getTime() - Date.parse(`${last.at.replace(" ", "T")}Z`) < EVERY_H * 3600_000
    )
      return "Breakout radar: read less than six hours ago.";
  }
  const access = await anyAccess(env, f);
  if (!access) return "Breakout radar: YouTube is not connected.";
  const list = await radarChannels(env);
  const next: RadarChannel[] = [];
  let videos = 0;
  let breakouts = 0;
  // The channels the clipper itself reads are always watched too
  // (2026-12-16), so a breakout there can be fetched at once (watch.ts);
  // they are not added to the list on the page, so removing one there
  // cannot switch that off. A channel's uploads playlist is its id with UU
  // for UC, so they cost no lookup.
  const own = new Set(list.map((c) => c.id ?? c.q));
  const extras: RadarChannel[] = YT_CHANNELS.filter((c) => !own.has(c.channel)).map((c) => ({
    q: c.channel,
    id: c.channel,
    title: c.name,
    uploads: `UU${c.channel.slice(2)}`,
  }));
  for (const c0 of [...list, ...extras]) {
    const isExtra = extras.includes(c0);
    const c = isExtra ? c0 : await resolveChannel(c0, access, f);
    if (!isExtra) next.push(c);
    if (!c.uploads || !c.id) continue;
    const pl = await getJson<{ items?: Array<{ contentDetails?: { videoId?: string } }> }>(
      f,
      `${DATA}/playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(c.uploads)}`,
      access,
    );
    const ids = pl.ok
      ? (pl.body.items ?? []).map((x) => x.contentDetails?.videoId).filter((x): x is string => !!x)
      : [];
    if (!ids.length) continue;
    const vr = await getJson<{
      items?: Array<{
        id: string;
        snippet?: { title?: string; publishedAt?: string };
        contentDetails?: { duration?: string; liveBroadcastContent?: string };
        statistics?: Record<string, string>;
      }>;
    }>(f, `${DATA}/videos?part=snippet,contentDetails,statistics&id=${ids.join(",")}`, access);
    if (!vr.ok) continue;
    const vids: RadarVideo[] = (vr.body.items ?? [])
      .filter((v) => v.snippet?.publishedAt && v.snippet.title)
      .map((v) => ({
        id: v.id,
        title: v.snippet?.title ?? "",
        publishedAt: v.snippet?.publishedAt ?? "",
        seconds: isoSeconds(v.contentDetails?.duration),
        views: Number(v.statistics?.viewCount ?? 0) || 0,
        likes: v.statistics?.likeCount ? Number(v.statistics.likeCount) : null,
        comments: v.statistics?.commentCount ? Number(v.statistics.commentCount) : null,
      }));
    const since = now.getTime() - RADAR_DAYS * 86400_000;
    for (const v of withBaselines(vids, now)) {
      if (Date.parse(v.publishedAt) < since) continue;
      await run(
        env.DB,
        `INSERT INTO yt_radar (video_id, channel_id, channel_title, title, published_at, seconds, form, views, likes, comments, baseline, ratio, checked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(video_id) DO UPDATE SET title = excluded.title, views = excluded.views, likes = excluded.likes,
           comments = excluded.comments, baseline = excluded.baseline, ratio = excluded.ratio, checked_at = CURRENT_TIMESTAMP`,
        [
          v.id,
          c.id,
          c.title ?? null,
          v.title,
          v.publishedAt,
          v.seconds,
          v.form,
          v.views,
          v.likes,
          v.comments,
          v.baseline,
          v.ratio,
        ],
      );
      videos++;
      if (isBreakout(v)) breakouts++;
    }
  }
  await saveRadarChannels(env, next);
  await run(env.DB, "DELETE FROM yt_radar WHERE published_at < ?", [
    new Date(now.getTime() - 30 * 86400_000).toISOString(),
  ]).catch(() => undefined);
  const missing = next.filter((c) => c.missing).length;
  return `Breakout radar: ${videos} recent videos from ${next.length - missing} channels, ${breakouts} breaking out${missing ? `; ${missing} channel${missing === 1 ? "" : "s"} not found` : ""}.`;
}

/** Breakouts of the last week, biggest first. */
export async function breakouts(
  env: Env,
  limit = 20,
): Promise<Array<BreakoutRow & { video_id: string }>> {
  return all<BreakoutRow & { video_id: string }>(
    env.DB,
    `SELECT video_id, channel_title, title, published_at, form, seconds, views, ratio FROM yt_radar
     WHERE ratio >= ? AND views >= ? AND published_at >= ?
     ORDER BY ratio DESC LIMIT ${Math.max(1, Math.min(100, limit))}`,
    [
      BREAKOUT_RATIO,
      BREAKOUT_MIN_VIEWS,
      new Date(Date.now() - RADAR_DAYS * 86400_000).toISOString(),
    ],
  ).catch(() => []);
}

/** 3. Comments: under our uploads of the last week that have any, and under
 *  breakout videos on the big stories. One quota unit a video. */
export async function readComments(env: Env, f: Fetch = fetch, now = new Date()): Promise<string> {
  const access = await anyAccess(env, f);
  if (!access) return "Comments: YouTube is not connected.";
  const fresh = new Date(now.getTime() - EVERY_H * 3600_000).toISOString();
  const ownRows = await all<{ id: string; buffer_sent: string | null; story: string | null }>(
    env.DB,
    `SELECT id, buffer_sent, story FROM clip_moments
     WHERE buffer_sent LIKE '%"youtube%' AND day >= date('now', '-7 day') AND COALESCE(yt_comments, 0) > 0`,
  ).catch(() => []);
  const storyOf = new Map(ownRows.map((r) => [r.id, r.story]));
  const want: Array<{
    video: string;
    own: boolean;
    clip: string | null;
    story: string | null;
    title: string | null;
  }> = uploadsOf(ownRows).map((u) => ({
    video: u.video,
    own: true,
    clip: u.clip,
    story: storyOf.get(u.clip) ?? null,
    title: null,
  }));
  const big = await recentBig(env, 36, now).catch(() => []);
  if (big.length) {
    const bo = await breakouts(env, 40);
    let n = 0;
    for (const b of bo) {
      const s = storyFor(b.title, big.slice(0, 3));
      if (!s) continue;
      want.push({ video: b.video_id, own: false, clip: null, story: null, title: b.title });
      if (++n >= RADAR_COMMENT_VIDEOS) break;
    }
  }
  let videos = 0;
  let kept = 0;
  for (const w of want) {
    const last = await one<{ read_at: string }>(
      env.DB,
      "SELECT read_at FROM yt_comment_reads WHERE video_id = ?",
      [w.video],
    ).catch(() => null);
    if (last && last.read_at > fresh) continue;
    const r = await getJson<{
      items?: Array<{
        id: string;
        snippet?: {
          totalReplyCount?: number;
          topLevelComment?: {
            snippet?: { textOriginal?: string; likeCount?: number; publishedAt?: string };
          };
        };
      }>;
    }>(
      f,
      `${DATA}/commentThreads?part=snippet&order=relevance&textFormat=plainText&maxResults=${COMMENTS_PER_VIDEO}&videoId=${encodeURIComponent(w.video)}`,
      access,
    );
    await run(
      env.DB,
      "INSERT INTO yt_comment_reads (video_id, read_at) VALUES (?, ?) ON CONFLICT(video_id) DO UPDATE SET read_at = excluded.read_at",
      [w.video, now.toISOString()],
    );
    if (!r.ok) continue;
    videos++;
    for (const it of r.body.items ?? []) {
      const s = it.snippet?.topLevelComment?.snippet;
      const text = (s?.textOriginal ?? "").trim();
      if (!usableComment(text)) continue;
      await run(
        env.DB,
        `INSERT INTO yt_comments (id, video_id, own, clip_id, story, video_title, text, likes, replies, question, published_at, read_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(id) DO UPDATE SET likes = excluded.likes, replies = excluded.replies, read_at = CURRENT_TIMESTAMP`,
        [
          it.id,
          w.video,
          w.own ? 1 : 0,
          w.clip,
          w.story,
          w.title,
          text.slice(0, 600),
          s?.likeCount ?? 0,
          it.snippet?.totalReplyCount ?? 0,
          isQuestion(text) ? 1 : 0,
          s?.publishedAt ?? null,
        ],
      );
      kept++;
    }
  }
  await run(env.DB, "DELETE FROM yt_comments WHERE read_at < datetime('now', '-30 day')").catch(
    () => undefined,
  );
  return `Comments: ${kept} kept from ${videos} video${videos === 1 ? "" : "s"}.`;
}

/** All three, as the full check runs them. Each is best effort. */
export async function readInsights(env: Env, f: Fetch = fetch, force = false): Promise<string[]> {
  const lines: string[] = [];
  for (const step of [
    () => readRetention(env, f),
    () => readRadar(env, f, new Date(), force),
    () => readComments(env, f),
    () => boostFromBreakouts(env),
  ])
    lines.push(await step().catch((e: Error) => `YouTube insights: ${e.message}`));
  return lines;
}

// ---------------------------------------------------------------------------
// Riding the wave (2026-12-16): a moment we cut that other channels' videos of
// are breaking out with is one people are watching now. Carney's reply to
// Putin at the G20 went round every network while our cut of it sat at a 7
// with 12 views. Such a cut gets the two timing points a story every outlet
// is on gets, with the breakout named as the reason.

/** Words too common to tie a cut to another channel's video on their own. */
const WAVE_COMMON = new Set(
  wordsOf(
    "canada canadian trump carney poilievre government minister prime president federal ottawa pm says said news live watch video full breaking update new",
  ),
);

/** The breakout a cut's headline is about: two shared words, one of them not
 *  a common one, the biggest breakout first. Pure. */
export function breakoutFor<B extends { title: string; ratio: number | null }>(
  headline: string,
  breakouts: B[],
): B | null {
  const h = wordsOf(headline);
  for (const b of [...breakouts].sort((x, y) => (y.ratio ?? 0) - (x.ratio ?? 0))) {
    const shared = wordsOf(b.title).filter((w) => h.includes(w));
    if (shared.length >= 2 && shared.some((w) => !WAVE_COMMON.has(w))) return b;
  }
  return null;
}

export async function boostFromBreakouts(env: Env): Promise<string> {
  const bo = await breakouts(env, 60);
  if (!bo.length) return "Riding the wave: nothing breaking out.";
  const cuts = await all<{ id: string; headline: string | null; story: string | null }>(
    env.DB,
    `SELECT id, headline, story FROM clip_moments
     WHERE status = 'cut' AND public = 1 AND day >= date('now', '-3 day')
       AND COALESCE(kind, 'clip') IN ('clip', 'exchange', 'thread', 'pair')
       AND COALESCE(post_timing, 0) < 2 AND headline IS NOT NULL`,
  ).catch(() => []);
  let n = 0;
  for (const c of cuts) {
    const b = breakoutFor(c.headline ?? "", bo);
    if (!b) continue;
    await run(env.DB, "UPDATE clip_moments SET post_timing = 2, timing_why = ? WHERE id = ?", [
      `Breaking out elsewhere: "${b.title.slice(0, 90)}" on ${b.channel_title ?? "another channel"}, ${b.ratio}× its usual views`,
      c.id,
    ]);
    n++;
  }
  return `Riding the wave: ${n} cut${n === 1 ? "" : "s"} on a breakout given timing points.`;
}

// ---------------------------------------------------------------------------
// What the editor, the story desk and the commentary notes are given.

export async function retentionRows(env: Env, days = 21): Promise<RetentionRow[]> {
  const rows = await all<RetentionRow & { burn_cues: string | null }>(
    env.DB,
    `SELECT id, headline, post_score, yt_views, yt_avg_pct, yt_curve, clip_start, clip_end, burn_cues FROM clip_moments
     WHERE yt_avg_pct IS NOT NULL AND day >= date('now', '-${days} day') AND COALESCE(yt_views, 0) >= 20
     ORDER BY yt_avg_pct DESC LIMIT 200`,
  ).catch(() => []);
  return rows.map(({ burn_cues, ...r }) => {
    let opening: string | null = null;
    try {
      const cues = JSON.parse(burn_cues ?? "[]") as Array<{ text?: string }>;
      opening =
        cues
          .slice(0, 3)
          .map((c) => c.text ?? "")
          .join(" ")
          .trim() || null;
    } catch {}
    return { ...r, opening };
  });
}

/** The editor's lines on watch time and on breakouts elsewhere. */
export async function insightLessons(
  env: Env,
): Promise<{ retention: string[]; breakouts: string[] }> {
  const [r, b] = await Promise.all([
    retentionRows(env).catch(() => []),
    breakouts(env, 10).catch(() => []),
  ]);
  return { retention: retentionLines(r), breakouts: breakoutLines(b) };
}

export interface ViewerComment {
  text: string;
  likes: number;
  question: number;
  own: number;
  video_title: string | null;
}

/** The comments on a story, questions first, then by likes: under our own
 *  clips filed to it, and under breakout videos whose titles are about it. */
export async function storyComments(env: Env, story: string, limit = 8): Promise<ViewerComment[]> {
  const own = await all<ViewerComment>(
    env.DB,
    `SELECT text, likes, question, own, video_title FROM yt_comments
     WHERE own = 1 AND lower(story) = lower(?) ORDER BY question DESC, likes DESC LIMIT 40`,
    [story],
  ).catch(() => []);
  const other = (
    await all<ViewerComment>(
      env.DB,
      `SELECT text, likes, question, own, video_title FROM yt_comments
       WHERE own = 0 AND read_at >= datetime('now', '-7 day') ORDER BY likes DESC LIMIT 300`,
    ).catch(() => [])
  ).filter((c) => aboutStory(c.video_title ?? "", story));
  return [...own, ...other]
    .sort((a, b) => b.question - a.question || b.likes - a.likes)
    .slice(0, limit);
}

/** Comments as lines for a brief or the notes. Pure. */
export function commentLines(cs: ViewerComment[]): string[] {
  return cs.map((c) => {
    const t = c.text.replace(/\s+/g, " ").trim();
    const where = c.own ? "under our clip" : `under "${(c.video_title ?? "").slice(0, 80)}"`;
    return `- "${t.length > 280 ? `${t.slice(0, 280).trimEnd()} …` : t}" (${c.likes} like${c.likes === 1 ? "" : "s"}, ${where})`;
  });
}

/** For Admin's YouTube page: the newest questions and top comments by story. */
export async function recentComments(
  env: Env,
  limit = 30,
): Promise<Array<ViewerComment & { story: string | null; clip_id: string | null }>> {
  return all<ViewerComment & { story: string | null; clip_id: string | null }>(
    env.DB,
    `SELECT text, likes, question, own, video_title, story, clip_id FROM yt_comments
     WHERE read_at >= datetime('now', '-7 day') ORDER BY question DESC, likes DESC LIMIT ${Math.max(1, Math.min(200, limit))}`,
  ).catch(() => []);
}
