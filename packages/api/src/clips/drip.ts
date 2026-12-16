/**
 * The drip (2026-12-13, the author: autopilot was "not sharing enough out,
 * so i have to manually do that … as long as we're drip feeding them enough
 * it should be good"). Until then every short-video network rode one lane
 * that took the day's three clips scored 8 or more and sent each to all of
 * them at once, so a quiet weekend gave TikTok, Threads and Bluesky two or
 * three posts between them. The posting score was a blunt guide too: that
 * week, YouTube clips scored 6 and 7 drew 1,264 and 1,170 views while two
 * scored 9 drew 0 and 2.
 *
 * Now each network has its own pace (posts a day, spread over the posting
 * hours) and its own bar (the lowest posting score, quality plus timing),
 * and picks its own next clip: the best it has not had yet from the last
 * KEEP_DAYS days, the newest day first, today's leads ahead. The news
 * channels' own footage (CBC, CTV, Global) needs one point more than the
 * network's bar. The spread rules hold on every network (spread.ts: a story
 * at most twice a day, three times while every outlet is on it, never twice
 * in a row; a cut that repeats one already posted there is skipped).
 *
 * X keeps its own lane in queue.ts and the second YouTube channel its own in
 * youtube.ts; both read their pace from here. Substack is unchanged.
 */

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import { type Room, dayRoom, isFresh, laneOrder, schedule, slotFor } from "./catchup";
import {
  GAP_SLACK_MIN,
  HELD,
  KEEP_DAYS,
  LEAD_MIN_SCORE,
  LEAD_SHORT_GAP_MIN,
  POST_FROM,
  POST_UNTIL,
  TIKTOK_PER_DAY,
  claim,
  laneBarSql,
  mayPost,
  oldestDay,
  ottawaAt,
  ottawaDay,
  shortsGapMin,
} from "./queue";
import { sourceBars } from "./source-state";
import { type LaneCand, type LanePast, arrange, spansOf } from "./spread";

export type DripNet =
  | "tiktok"
  | "youtube"
  | "youtube2"
  | "instagram"
  | "threads"
  | "facebook"
  | "bluesky"
  | "mastodon"
  | "linkedin"
  | "x";

export interface Pace {
  /** Posts a day, spread over the posting hours. */
  perDay: number;
  /** The lowest posting score (quality plus timing) autopilot sends. */
  min: number;
}

/** The pace each network starts at (2026-12-13, the author's "go ahead" on
 *  the per-network plan). Saved changes on the Clips page override these. */
export const PACE_DEFAULTS: Record<DripNet, Pace> = {
  tiktok: { perDay: 10, min: 6 },
  youtube: { perDay: 3, min: 8 },
  youtube2: { perDay: 10, min: 6 },
  instagram: { perDay: 8, min: 6 },
  threads: { perDay: 8, min: 6 },
  facebook: { perDay: 6, min: 7 },
  bluesky: { perDay: 6, min: 7 },
  mastodon: { perDay: 6, min: 7 },
  linkedin: { perDay: 2, min: 8 },
  x: { perDay: 4, min: 7 },
};

/** The order networks are shown and posted in. */
export const DRIP_NETS = Object.keys(PACE_DEFAULTS) as DripNet[];

export const DRIP_NAMES: Record<DripNet, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  youtube2: "YouTube, second",
  instagram: "Instagram",
  threads: "Threads",
  facebook: "Facebook",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  linkedin: "LinkedIn",
  x: "X",
};

/** What can be set. TikTok takes about 15 a day from one account through
 *  its API (TIKTOK_PER_DAY); YouTube's app quota is 100 uploads a day for
 *  both channels together. */
export const PACE_BOUNDS = { perDay: { min: 0, max: 16 }, score: { min: 5, max: 10 } } as const;
export const maxPerDay = (n: DripNet) =>
  n === "tiktok" ? TIKTOK_PER_DAY : n === "youtube" ? 6 : PACE_BOUNDS.perDay.max;

/** The news channels' own footage needs this much more than a network's bar. */
export const NEWS_EXTRA = 1;
export const NEWS_SOURCES = ["cbc", "ctv", "global"] as const;

/** A network's spacing: the posting hours shared out by its posts a day,
 *  never closer than an hour. */
export const gapFor = (perDay: number) => shortsGapMin(perDay);

const PACE_KEY = "clips_pace";

/** Every network's pace: the defaults with any saved changes. */
export async function paces(env: Env): Promise<Record<DripNet, Pace>> {
  const out = structuredClone(PACE_DEFAULTS);
  const s = await getSecret(env, PACE_KEY).catch(() => ({ value: null }));
  if (s.value)
    try {
      const saved = JSON.parse(s.value) as Partial<Record<DripNet, Partial<Pace>>>;
      for (const n of DRIP_NETS) {
        const v = saved[n];
        if (!v) continue;
        out[n] = clampPace(n, { ...out[n], ...v });
      }
    } catch {}
  return out;
}

export function clampPace(n: DripNet, p: Pace): Pace {
  const c = (x: number, lo: number, hi: number, d: number) =>
    Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : d;
  return {
    perDay: c(p.perDay, PACE_BOUNDS.perDay.min, maxPerDay(n), PACE_DEFAULTS[n].perDay),
    min: c(p.min, PACE_BOUNDS.score.min, PACE_BOUNDS.score.max, PACE_DEFAULTS[n].min),
  };
}

/** Saves the pace of the networks given; the rest keep theirs. */
export async function setPaces(
  env: Env,
  changes: Partial<Record<DripNet, Partial<Pace>>>,
): Promise<Record<DripNet, Pace>> {
  const now = await paces(env);
  for (const n of DRIP_NETS) {
    const v = changes[n];
    if (v) now[n] = clampPace(n, { ...now[n], ...v });
  }
  const json = JSON.stringify(now);
  await putSecret(env, PACE_KEY, json, "pace");
  return now;
}

/** The pace in a few words, for the Clips page and Overview. */
export const paceWords = (p: Pace) =>
  p.perDay === 0 ? "Off" : `${p.perDay} a day, scored ${p.min} or more`;

/** What each network takes: the longest clip, and whether it needs the
 *  vertical version. Networks posted to directly also go through
 *  social.ts's `fileFor` before they are sent. */
const FITS: Record<Exclude<DripNet, "x" | "youtube2">, { maxS: number; vertical: boolean }> = {
  tiktok: { maxS: 600, vertical: true },
  youtube: { maxS: 3600, vertical: false },
  instagram: { maxS: 180, vertical: true },
  threads: { maxS: 180, vertical: true },
  facebook: { maxS: 1200, vertical: false },
  bluesky: { maxS: 180, vertical: true },
  mastodon: { maxS: 180, vertical: true },
  linkedin: { maxS: 600, vertical: false },
};

/** How a network is reached right now, or null when it is not. */
export type Route = "buffer" | "direct" | "youtube";

export async function routes(env: Env): Promise<Partial<Record<DripNet, Route>>> {
  const out: Partial<Record<DripNet, Route>> = {};
  const { connectedNetworks, autoOn } = await import("./social");
  const { youtubeConnected } = await import("./youtube");
  const { bufferServices } = await import("./outlets");
  const [direct, buf, yt] = await Promise.all([
    connectedNetworks(env),
    bufferServices(env),
    youtubeConnected(env, 1),
  ]);
  if (buf.includes("tiktok")) out.tiktok = "buffer";
  if (yt) out.youtube = "youtube";
  for (const n of ["instagram", "threads", "facebook", "bluesky", "mastodon", "linkedin"] as const)
    if (direct[n]) {
      if (await autoOn(env, n)) out[n] = "direct";
    } else if ((n === "instagram" || n === "threads") && buf.includes(n)) out[n] = "buffer";
  return out;
}

type Row = {
  id: string;
  day: string;
  lead: number;
  headline: string | null;
  post_score: number | null;
  story: string | null;
  source_id: string;
  start_s: number;
  end_s: number;
  segments: string | null;
  vertical_key: string | null;
  clip_key: string | null;
  clip_start: number | null;
  clip_end: number | null;
  buffer_sent: string | null;
  cut_at: string | null;
};

export type DripCand = LaneCand & {
  day: string;
  lead: number;
  headline: string | null;
  post_score: number | null;
  /** Today's news (catchup.ts `isFresh`): first, sooner, past the pace. */
  fresh?: boolean;
};

/** The services in a clip's record that count as sent to `net`: its own,
 *  a failure kept for it, and for YouTube either channel. */
export function sentTo(raw: string | null, net: DripNet): boolean {
  if (!raw) return false;
  try {
    return (JSON.parse(raw) as Array<{ service?: string; net?: string }>).some(
      (e) =>
        e.service === net ||
        (e.service === "failed" && e.net === net) ||
        (net === "youtube" && e.service === "youtube2"),
    );
  } catch {
    return false;
  }
}

/** When a clip went to `net`, in ms, or null. */
export function sentAt(raw: string | null, net: string): number | null {
  if (!raw) return null;
  try {
    const e = (JSON.parse(raw) as Array<{ service?: string; at?: string }>).find(
      (x) => x.service === net,
    );
    const t = e?.at ? Date.parse(e.at) : Number.NaN;
    return Number.isFinite(t) ? t : null;
  } catch {
    return null;
  }
}

/** Whether a clip fits a network: long enough on the vertical, short enough. */
export function fits(
  net: DripNet,
  r: Pick<Row, "vertical_key" | "clip_key" | "clip_start" | "clip_end">,
): boolean {
  if (net === "x" || net === "youtube2") return true;
  const f = FITS[net];
  const s = Math.max(0, (r.clip_end ?? 0) - (r.clip_start ?? 0));
  if (s > f.maxS) return false;
  return f.vertical ? !!r.vertical_key : !!(r.clip_key || r.vertical_key);
}

const BIG = `(lead = 1 AND COALESCE(post_score, 0) >= ${LEAD_MIN_SCORE})`;
const SCORE = "(post_score + COALESCE(post_timing, 0))";
const COLS = `id, day, ${BIG} AS lead, headline, ${SCORE} AS post_score, story, source_id, start_s, end_s, segments, vertical_key, clip_key, clip_start, clip_end, buffer_sent, cut_at`;

/** One network's waiting clips in its order, and what went to it. */
export async function netLane(
  env: Env,
  net: DripNet,
  pace: Pace,
  now: Date,
): Promise<{ cands: DripCand[]; past: LanePast[] }> {
  const bars = await sourceBars(env);
  const since = ottawaDay(new Date(now.getTime() - (KEEP_DAYS + 1) * 86400_000));
  const [rows, done] = await Promise.all([
    all<Row>(
      env.DB,
      `SELECT ${COLS} FROM clip_moments
       WHERE day >= ? AND status = 'cut' AND public = 1 AND post_score IS NOT NULL
         AND COALESCE(x_queue_at, '') != ? AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week', 'practice')
         AND ${laneBarSql(pace.min, bars, NEWS_EXTRA)}
       ORDER BY (day = ? AND ${BIG}) DESC, day DESC, ${SCORE} DESC, shorts_fit DESC, score DESC LIMIT 80`,
      [oldestDay(now), HELD, ottawaDay(now)],
    ).catch(() => [] as Row[]),
    all<Row>(env.DB, `SELECT ${COLS} FROM clip_moments WHERE day >= ? AND buffer_sent LIKE ?`, [
      since,
      `%"${net}"%`,
    ]).catch(() => [] as Row[]),
  ]);
  const today = ottawaDay(now);
  const yesterday = ottawaDay(new Date(now.getTime() - 86400_000));
  const cands = rows
    .filter((r) => !sentTo(r.buffer_sent, net) && fits(net, r))
    .map((r) => ({
      id: r.id,
      day: r.day,
      lead: r.lead,
      headline: r.headline,
      post_score: r.post_score,
      story: r.story,
      spans: spansOf(r),
      fresh: isFresh(r, today, yesterday, now.getTime()),
    }));
  // Today's leads, then the best, today's news ranked up (catchup.ts).
  const ordered = laneOrder(cands, (c) => c.post_score, today);
  const past = done
    .map((r) => ({ story: r.story, spans: spansOf(r), at: sentAt(r.buffer_sent, net) ?? 0 }))
    .filter((p) => p.at > 0);
  const { withWaves } = await import("./queue");
  return { cands: await withWaves(env, ordered, now), past };
}

/** Posts to a network today and the time of the last (autopilot's and by
 *  hand alike). */
export function netToday(past: LanePast[], now: Date): { n: number; last: number | null } {
  const midnight = ottawaAt(ottawaDay(now), "00:00").getTime();
  const times = past.map((p) => p.at).filter((t) => t > 0);
  return {
    n: times.filter((t) => t >= midnight).length,
    last: times.length ? Math.max(...times) : null,
  };
}

/** The clip a network may take now, after the spread rules, or null. */
export function nextFor(l: { cands: DripCand[]; past: LanePast[] }, now: Date): DripCand | null {
  const { order, later } = arrange(l.cands, l.past, ottawaAt(ottawaDay(now), "00:00").getTime(), 1);
  return order.find((c) => !later.has(c.id)) ?? null;
}

/** A network's room today (catchup.ts): its pace, raised to catch up when
 *  more older cuts wait than the day's pace holds, with room kept for
 *  today's news. The order and held-back cuts come with it. */
export function laneRoom<T extends LaneCand & { fresh?: boolean }>(
  l: { cands: T[]; past: LanePast[] },
  perDay: number,
  ceiling: number,
  now: Date,
  baseGap = gapFor(perDay),
): {
  room: Room;
  order: T[];
  later: Set<string>;
  sofar: { n: number; last: number | null };
  from: number;
  until: number;
} {
  const today = ottawaDay(now);
  const dayStart = ottawaAt(today, "00:00").getTime();
  const from = ottawaAt(today, POST_FROM).getTime();
  const until = ottawaAt(today, POST_UNTIL).getTime();
  const sofar = netToday(l.past, now);
  const top = Math.max(0, ceiling - sofar.n);
  const { order, later } = arrange(l.cands, l.past, dayStart, top);
  const backlog = order.filter((c) => !later.has(c.id) && !c.fresh).length;
  const room = dayRoom({
    perDay,
    ceiling,
    postedToday: sofar.n,
    backlog,
    baseGap,
    now: now.getTime(),
    from,
    until,
  });
  return { room, order, later, sofar, from, until };
}

/** Each network's posts in the order and at the times autopilot would make
 *  them today (an estimate: new cuts can come ahead), for the Clips page. */
export async function netPlan(
  env: Env,
  net: DripNet,
  pace: Pace,
  now: Date,
  gapMin = gapFor(pace.perDay),
): Promise<{
  today: number;
  /** Today's posts with the backlog's catch-up (catchup.ts), at least the pace. */
  dayCap: number;
  slots: Array<{ id: string; headline: string | null; at: string | null; score: number | null }>;
}> {
  const lane = await netLane(env, net, pace, now);
  const today = ottawaDay(now);
  // The main channel keeps its own three a day, three hours apart.
  const ceiling = net === "youtube" ? pace.perDay : maxPerDay(net);
  const r = laneRoom(lane, pace.perDay, ceiling, now, gapMin);
  const main = net === "youtube";
  const times = schedule(
    r.order.map((c) => ({ ...c, lead: !main && c.lead === 1 && c.day === today })),
    r.later,
    main ? { cap: pace.perDay, top: pace.perDay, gapMin, freshGapMin: gapMin } : r.room,
    {
      postedToday: r.sofar.n,
      last: r.sofar.last,
      now: now.getTime(),
      from: r.from,
      until: r.until,
    },
    GAP_SLACK_MIN,
  );
  const slots = r.order.map((c) => {
    const at = times.get(c.id) ?? null;
    return {
      id: c.id,
      headline: c.headline,
      at: at === null ? null : new Date(at).toISOString(),
      score: c.post_score,
    };
  });
  return { today: r.sofar.n, dayCap: main ? pace.perDay : r.room.cap, slots };
}

/** What each network posts next (2026-12-14, the author asked why the Clips
 *  page showed only TikTok and X when six networks post): for every network
 *  autopilot reaches, today's posts against its pace, how many clips wait
 *  for it and the next one with its time (null: not today). X has its own
 *  lane and is filled in by the page. An estimate: a stronger new cut can
 *  go first. */
export type UpNext = {
  net: DripNet;
  today: number;
  pace: Pace;
  /** Today's posts with any catch-up (catchup.ts); the pace when none. */
  dayCap: number;
  waiting: number;
  next: { id: string; headline: string | null; score: number | null; at: string | null } | null;
};

export async function upNext(env: Env, now = new Date()): Promise<UpNext[]> {
  const [p, r] = await Promise.all([paces(env), routes(env)]);
  const out: UpNext[] = [];
  for (const net of DRIP_NETS) {
    if (net === "x" || net === "youtube2" || !r[net]) continue;
    let gap = gapFor(p[net].perDay);
    let full = false;
    if (net === "youtube") {
      const { mainChannelOpen } = await import("./queue");
      const { MAIN_GAP_MIN } = await import("./youtube");
      gap = MAIN_GAP_MIN;
      full = (await mainChannelOpen(env, now)).dayFull;
    }
    const plan = await netPlan(env, net, p[net], now, gap).catch(() => null);
    if (!plan) continue;
    const first = plan.slots[0] ?? null;
    out.push({
      net,
      today: plan.today,
      pace: p[net],
      dayCap: plan.dayCap,
      waiting: plan.slots.length,
      next: first && full ? { ...first, at: null } : first,
    });
  }
  const yt = await import("./youtube");
  if (await yt.youtubeConnected(env, 2).catch(() => false)) {
    const l = await yt.secondLane(env, now).catch(() => null);
    if (l) {
      const c = yt.pickSecond(l.cands, l.stories);
      const nx = await yt.secondNext(l, c, now);
      out.splice(r.youtube ? out.findIndex((u) => u.net === "youtube") + 1 : 0, 0, {
        net: "youtube2",
        today: l.n,
        pace: l.pace,
        dayCap: nx.dayCap,
        waiting: l.cands.length,
        next: c
          ? {
              id: c.id,
              headline: c.headline,
              score: c.s,
              at: nx.at === null ? null : new Date(nx.at).toISOString(),
            }
          : null,
      });
    }
  }
  return out;
}

/** One network's turn: the next clip, when its pace allows, sent the way the
 *  network is reached. A line for the check's log, or null. */
async function postOne(
  env: Env,
  net: DripNet,
  route: Route,
  pace: Pace,
  now: Date,
): Promise<string | null> {
  if (pace.perDay <= 0) return null;
  // A post to this network still waiting as a job: wait for it.
  const pending = await one<{ id: string }>(
    env.DB,
    `SELECT id FROM admin_jobs WHERE status IN ('queued', 'running') AND (
       (kind = 'social' AND target LIKE ?) OR (? = 'youtube' AND kind = 'youtube'))
     LIMIT 1`,
    [`%:${net}`, net],
  ).catch(() => null);
  if (pending) return null;
  const lane = await netLane(env, net, pace, now);
  // A clip whose post to this network failed as a job is not offered again.
  if (route === "direct") {
    const failed = await all<{ target: string }>(
      env.DB,
      "SELECT target FROM admin_jobs WHERE kind = 'social' AND status = 'failed' AND target LIKE ? AND created_at > datetime('now', '-4 day')",
      [`%:${net}`],
    ).catch(() => []);
    const bad = new Set(failed.map((f) => f.target.split(":")[0]));
    lane.cands = lane.cands.filter((c) => !bad.has(c.id));
  }
  const c = nextFor(lane, now);
  if (!c) return null;
  const lead = c.lead === 1 && c.day === ottawaDay(now);
  const sofar = netToday(lane.past, now);
  // Today's news sooner and past the pace; the backlog caught up (catchup.ts).
  const room = laneRoom(lane, pace.perDay, maxPerDay(net), now).room;
  const slot = slotFor(room, { fresh: c.fresh, lead });
  let gapMin = lead ? LEAD_SHORT_GAP_MIN : slot.gapMin;
  let cap = slot.limit;
  if (net === "youtube") {
    // The main channel's own room: its posts a day and three hours apart,
    // hand uploads and waiting jobs counted (queue.ts `mainChannelOpen`).
    const { mainChannelOpen } = await import("./queue");
    const { MAIN_GAP_MIN } = await import("./youtube");
    if (!(await mainChannelOpen(env, now)).open) return null;
    gapMin = MAIN_GAP_MIN;
    cap = pace.perDay;
  }
  if (!mayPost(now, { postedToday: sofar.n, cap, last: sofar.last, gapMin })) return null;
  if (!(await claim(env, `lane:${net}`, 10))) return null;
  const name = DRIP_NAMES[net];
  if (route === "direct") {
    const so = await import("./social");
    const r = await (await import("./data")).clipById(env, c.id);
    if (!r || !so.fileFor(net as Parameters<typeof so.fileFor>[0], r).ok) return null;
    const { enqueue } = await import("./jobs");
    await enqueue(env, "social", `${c.id}:${net}`, `Posting a clip to ${name}`, {
      page: `/admin/clips/${c.id}`,
    });
    return `Autopilot, ${name}${lead ? " (lead)" : ""}: ${c.headline ?? c.id}: posting.`;
  }
  if (route === "youtube") {
    const { enqueue } = await import("./jobs");
    await enqueue(env, "youtube", c.id, "Uploading a clip to YouTube", {
      args: { channel: 1 },
      page: `/admin/clips/${c.id}`,
    });
    return `Autopilot, YouTube${lead ? " (lead)" : ""}: ${c.headline ?? c.id}: uploading.`;
  }
  const { sendShorts } = await import("./queue");
  const r = await sendShorts(env, c.id, "now", { auto: true, only: net });
  // A failure is kept for this network, so the clip is not offered to it
  // every half hour; TikTok's own day being used is not a failure.
  if (!r.ok && !r.line.includes("TikTok left out")) await keepFailure(env, c.id, net, r.line, now);
  return `Autopilot, ${name}${lead ? " (lead)" : ""}: ${c.headline ?? c.id}: ${r.line}`;
}

/** Adds a failure for one network to a clip's record, beside what went out. */
export async function keepFailure(
  env: Env,
  id: string,
  net: DripNet,
  why: string,
  now: Date,
): Promise<void> {
  const row = await one<{ buffer_sent: string | null }>(
    env.DB,
    "SELECT buffer_sent FROM clip_moments WHERE id = ?",
    [id],
  ).catch(() => null);
  let list: Array<Record<string, unknown>> = [];
  try {
    list = JSON.parse(row?.buffer_sent || "[]");
  } catch {}
  list.push({ service: "failed", net, name: why.slice(0, 200), id: "", at: now.toISOString() });
  await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
    JSON.stringify(list),
    id,
  ]).catch(() => null);
}

/** Autopilot's turn on every network but X and the second YouTube channel
 *  (they have their own lanes): at most one post each a run. */
export async function dripAll(env: Env, now = new Date()): Promise<string[]> {
  const [p, r] = await Promise.all([paces(env), routes(env)]);
  const lines: string[] = [];
  for (const net of DRIP_NETS) {
    const route = r[net];
    if (!route || net === "x" || net === "youtube2") continue;
    const line = await postOne(env, net, route, p[net], now).catch(
      (e: Error) => `${DRIP_NAMES[net]}: ${e.message}`,
    );
    if (line) lines.push(line);
  }
  return lines;
}
