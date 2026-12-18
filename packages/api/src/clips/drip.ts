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
 *
 * Story-first since 2026-12-18 (the author: "if there are five really killer
 * stories in one day … all five should be covered … just the 5 clips"): a
 * network posts one clip a story a day, the best, as each story is ready, an
 * hour apart (`STORY_GAP_MIN`); its number is only the most in a day
 * (catchup.ts `dayRoom`), and the story rules are spread.ts's.
 */

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import {
  CLEAR_BY,
  LATE_UNTIL,
  type Room,
  dayRoom,
  isFresh,
  laneOrder,
  schedule,
  slotFor,
} from "./catchup";
import {
  GAP_SLACK_MIN,
  HELD,
  KEEP_DAYS,
  LEAD_MIN_SCORE,
  POST_FROM,
  POST_UNTIL,
  TIKTOK_PER_DAY,
  claim,
  keptSql,
  laneBarSql,
  mayPost,
  oldestDay,
  ottawaAt,
  ottawaClock,
  ottawaDay,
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
  /** The most posts a day (story-first since 2026-12-18: one a story, as
   *  each is ready; it had been a count spread over the day). */
  perDay: number;
  /** The lowest posting score (quality plus timing) autopilot sends. */
  min: number;
}

/** The pace each network starts at (2026-12-13, the author's "go ahead" on
 *  the per-network plan). Saved changes on the Clips page override these. */
// The catch-all networks' bar is PLAN_MIN, the editor's bar to cut, so
// whatever is cut is posted somewhere (2026-12-16); the score decides the
// order. X, LinkedIn and the main YouTube channel stay picky.
export const PACE_DEFAULTS: Record<DripNet, Pace> = {
  tiktok: { perDay: 10, min: 7 },
  youtube: { perDay: 3, min: 8 },
  youtube2: { perDay: 5, min: 7 },
  instagram: { perDay: 8, min: 7 },
  threads: { perDay: 8, min: 7 },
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
export const NEWS_EXTRA = 0;
export const NEWS_SOURCES = ["cbc", "ctv", "global"] as const;

/** Minutes between two posts on one network (story-first, 2026-12-18): a
 *  story goes out as soon as it is ready, an hour after the network's last
 *  post (today's news 20 minutes). It had been the posting hours shared out
 *  by the posts a day. */
export const STORY_GAP_MIN = 60;
export const gapFor = (_perDay: number) => STORY_GAP_MIN;

const PACE_KEY = "clips_pace";

/** Watching or searching points that make a story big (demand.ts). */
export const BIG_DEMAND_PTS = 2;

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
  p.perDay === 0 ? "Off" : `one a story, at most ${p.perDay} a day, scored ${p.min} or more`;

/** What each network takes: the longest clip, and whether it needs the
 *  vertical version. Networks posted to directly also go through
 *  social.ts's `fileFor` before they are sent. */
const FITS: Record<Exclude<DripNet, "x" | "youtube2">, { maxS: number; vertical: boolean }> = {
  tiktok: { maxS: 600, vertical: true },
  // Shorts only on autopilot (2026-12-17): of the last two weeks' uploads,
  // clips drew a typical 422 views and exchanges, mostly over three minutes
  // and so ordinary videos, 16. A longer cut goes up by hand.
  youtube: { maxS: 180, vertical: true },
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
  // Connected directly first; otherwise through Buffer when Buffer has it
  // (2026-12-16: Facebook, LinkedIn, Bluesky and Mastodon through Buffer too).
  for (const n of ["instagram", "threads", "facebook", "bluesky", "mastodon", "linkedin"] as const)
    if (direct[n]) {
      if (await autoOn(env, n)) out[n] = "direct";
    } else if (buf.includes(n)) out[n] = "buffer";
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
  /** The quality score alone, without timing points. */
  quality: number | null;
  turns: string | null;
};

export type DripCand = LaneCand & {
  day: string;
  lead: number;
  headline: string | null;
  post_score: number | null;
  /** Today's news (catchup.ts `isFresh`): first, sooner, past the pace. */
  fresh?: boolean;
  /** Goes first on this network and as soon as it is cut, like a lead
   *  (`FIRST_ON`: Poilievre on TikTok). */
  first?: boolean;
};

/** Names whose clips go first on a network, as soon as they are cut
 *  (2026-12-17, the author: his TikTok following was built on Poilievre and
 *  Conservative clips, "anything poilievre really, should just go straight
 *  to TikTok"). Ordering and timing only: the posting score and the bar
 *  are the same for everyone. */
export const FIRST_ON: Partial<Record<DripNet, string[]>> = { tiktok: ["Poilievre"] };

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
  route?: Route,
): boolean {
  if (net === "x" || net === "youtube2") return true;
  const f = FITS[net];
  const s = Math.max(0, (r.clip_end ?? 0) - (r.clip_start ?? 0));
  // Buffer takes the vertical, three minutes at most but on TikTok.
  if (route === "buffer" && net !== "tiktok") return !!r.vertical_key && s <= 180;
  if (s > f.maxS) return false;
  return f.vertical ? !!r.vertical_key : !!(r.clip_key || r.vertical_key);
}

const BIG = `(lead = 1 AND COALESCE(post_score, 0) >= ${LEAD_MIN_SCORE})`;
/** The editor's score alone (the timing points left on 18 December 2026;
 *  the order adds what people are watching on the story, demand.ts). */
const SCORE = "post_score";
const COLS = `id, day, ${BIG} AS lead, headline, ${SCORE} AS post_score, story, source_id, start_s, end_s, segments, vertical_key, clip_key, clip_start, clip_end, buffer_sent, cut_at, post_score AS quality, turns`;

/** One network's waiting clips in its order, and what went to it. */
export async function netLane(
  env: Env,
  net: DripNet,
  pace: Pace,
  now: Date,
  route?: Route,
): Promise<{ cands: DripCand[]; past: LanePast[] }> {
  const bars = await sourceBars(env);
  const since = ottawaDay(new Date(now.getTime() - (KEEP_DAYS + 1) * 86400_000));
  const [rows, done] = await Promise.all([
    all<Row>(
      env.DB,
      `SELECT ${COLS} FROM clip_moments
       WHERE day >= ? AND status = 'cut' AND public = 1 AND post_score IS NOT NULL
         AND COALESCE(x_queue_at, '') != ? AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week', 'practice')
         AND ${keptSql(now)}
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
  // The main YouTube channel: the big players only (main-channel.ts).
  const { mainNames, mainTakes } = await import("./main-channel");
  const names = net === "youtube" ? await mainNames(env) : [];
  const { bigPlayer, speakersOf } = await import("./main-channel");
  const firstNames = FIRST_ON[net] ?? [];
  const cands = rows
    .filter((r) => !sentTo(r.buffer_sent, net) && fits(net, r, route))
    .filter((r) => net !== "youtube" || mainTakes(names, r))
    .map((r) => ({
      id: r.id,
      day: r.day,
      lead: r.lead,
      headline: r.headline,
      post_score: r.post_score,
      story: r.story,
      spans: spansOf(r),
      score: r.post_score,
      fresh: isFresh(r, today, yesterday, now.getTime()),
      first:
        firstNames.length > 0 && bigPlayer(firstNames, r.headline, ...speakersOf(r.turns)) !== null,
    }));
  // Today's leads, then the best, today's news ranked up (catchup.ts).
  // The editor's score plus what people are watching on the story now.
  const ranks = await (await import("./demand")).demandRanks(env, cands);
  const ordered = laneOrder(cands, (c) => ranks.get(c.id) ?? c.post_score, today);
  const past = done
    .map((r) => ({
      story: r.story,
      spans: spansOf(r),
      at: sentAt(r.buffer_sent, net) ?? 0,
      score: r.post_score,
    }))
    .filter((p) => p.at > 0);
  const { withWaves } = await import("./queue");
  // A story people are watching or searching for in large numbers (2 points
  // or more, demand.ts) counts as big, like one every outlet is on.
  const waved = (await withWaves(env, ordered, now)).map((c) =>
    (ranks.get(c.id) ?? 0) - (c.post_score ?? 0) >= BIG_DEMAND_PTS ? { ...c, wave: true } : c,
  );
  return { cands: waved, past };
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
  /** Fresh cuts this network is expected to take later today (`freshFlow`). */
  expected = 0,
): {
  room: Room;
  order: T[];
  later: Set<string>;
  sofar: { n: number; last: number | null };
  from: number;
  until: number;
  lateUntil: number;
  backlog: number;
} {
  const today = ottawaDay(now);
  const dayStart = ottawaAt(today, "00:00").getTime();
  const from = ottawaAt(today, POST_FROM).getTime();
  const until = ottawaAt(today, POST_UNTIL).getTime();
  const lateUntil = ottawaAt(today, LATE_UNTIL).getTime();
  const sofar = netToday(l.past, now);
  const top = Math.max(0, ceiling - sofar.n);
  const { order, later } = arrange(l.cands, l.past, dayStart, top);
  const backlog = order.filter((c) => !later.has(c.id) && !c.fresh).length;
  const room = dayRoom({
    perDay,
    ceiling,
    postedToday: sofar.n,
    backlog,
    expected,
    baseGap,
    now: now.getTime(),
    from,
    until,
    clearBy: ottawaAt(today, CLEAR_BY).getTime(),
  });
  return { room, order, later, sofar, from, until, lateUntil, backlog };
}

/** How many fresh cuts a network can expect later today (2026-12-16, the
 *  author asked for the backlog to be weighed against what is still coming):
 *  over the last seven days, the cuts recorded that day, put on the site and
 *  cut between this time of day and 11 pm, at or over a posting score,
 *  averaged a day. Read once and kept ten minutes per isolate. */
let flowCache: {
  at: number;
  day: string;
  hm: string;
  rows: Array<{ day: string; t: number; s: number }>;
} | null = null;
export async function freshFlow(env: Env, now = new Date()): Promise<(bar: number) => number> {
  const today = ottawaDay(now);
  const hm = ottawaClock(now).slice(11, 16);
  if (!flowCache || flowCache.day !== today || now.getTime() - flowCache.at > 10 * 60_000) {
    const since = ottawaDay(new Date(now.getTime() - 7 * 86400_000));
    const rows = await all<{ day: string; cut_at: string; s: number }>(
      env.DB,
      `SELECT day, cut_at, ${SCORE} AS s FROM clip_moments
       WHERE public = 1 AND status = 'cut' AND post_score IS NOT NULL AND cut_at IS NOT NULL
         AND day >= ? AND day < ? AND COALESCE(kind, 'clip') NOT IN ('week', 'commentary', 'package', 'essay', 'practice')`,
      [since, today],
    ).catch(() => []);
    flowCache = {
      at: now.getTime(),
      day: today,
      hm,
      rows: rows.map((r) => ({
        day: r.day,
        t: Date.parse(`${r.cut_at.replace(" ", "T")}Z`),
        s: r.s,
      })),
    };
  }
  const rows = flowCache.rows;
  const days = Array.from({ length: 7 }, (_, i) =>
    ottawaDay(new Date(now.getTime() - (i + 1) * 86400_000)),
  );
  const windows = new Map(
    days.map((d) => [d, [ottawaAt(d, hm).getTime(), ottawaAt(d, POST_UNTIL).getTime()]] as const),
  );
  return (bar: number) => {
    let n = 0;
    for (const r of rows) {
      const w = windows.get(r.day);
      if (w && r.t >= w[0] && r.t <= w[1] && r.s >= bar) n++;
    }
    return n / days.length;
  };
}

/** Each network's posts in the order and at the times autopilot would make
 *  them today (an estimate: new cuts can come ahead), for the Clips page. */
export async function netPlan(
  env: Env,
  net: DripNet,
  pace: Pace,
  now: Date,
  gapMin = gapFor(pace.perDay),
  expected = 0,
  route?: Route,
): Promise<{
  today: number;
  /** Today's posts with the backlog's catch-up (catchup.ts), at least the pace. */
  dayCap: number;
  /** Older cuts waiting, and when the last of them goes today (null: some wait for tomorrow). */
  backlog: number;
  clearsAt: string | null;
  slots: Array<{
    id: string;
    headline: string | null;
    at: string | null;
    score: number | null;
    fresh?: boolean;
  }>;
}> {
  const lane = await netLane(env, net, pace, now, route);
  const today = ottawaDay(now);
  // The main channel keeps its own three a day, three hours apart.
  const ceiling = net === "youtube" ? pace.perDay : maxPerDay(net);
  const r = laneRoom(lane, pace.perDay, ceiling, now, gapMin, expected);
  const main = net === "youtube";
  const times = schedule(
    r.order.map((c) => ({
      ...c,
      lead: !main && ((c.lead === 1 && c.day === today) || !!c.first),
    })),
    r.later,
    main ? { cap: pace.perDay, top: pace.perDay, gapMin, freshGapMin: gapMin } : r.room,
    {
      postedToday: r.sofar.n,
      last: r.sofar.last,
      now: now.getTime(),
      from: r.from,
      until: r.until,
      lateUntil: main ? r.until : r.lateUntil,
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
      ...(c.fresh ? { fresh: true } : {}),
    };
  });
  // Older clips the spread rules let go today (a story's daily share held
  // back is not counted as waiting for tomorrow).
  const old = slots.filter((x) => !x.fresh && !r.later.has(x.id));
  const clearsAt = old.some((x) => x.at === null)
    ? null
    : old.reduce<string | null>((m, x) => (x.at && (!m || x.at > m) ? x.at : m), null);
  return {
    today: r.sofar.n,
    dayCap: main ? pace.perDay : r.room.cap,
    backlog: old.length,
    clearsAt,
    slots,
  };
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
  /** Older cuts waiting, when the last goes today (null: not all today), and
   *  the fresh cuts expected later today. */
  backlog?: number;
  clearsAt?: string | null;
  expected?: number;
  next: { id: string; headline: string | null; score: number | null; at: string | null } | null;
  /** Why the network is held (the YouTube brake), when it is. */
  held?: string;
};

export async function upNext(env: Env, now = new Date()): Promise<UpNext[]> {
  const [p, r, flow] = await Promise.all([paces(env), routes(env), freshFlow(env, now)]);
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
    const expected = flow(p[net].min);
    const plan = await netPlan(env, net, p[net], now, gap, expected, r[net]).catch(() => null);
    if (!plan) continue;
    const first = plan.slots[0] ?? null;
    out.push({
      net,
      today: plan.today,
      pace: p[net],
      dayCap: plan.dayCap,
      waiting: plan.slots.length,
      backlog: plan.backlog,
      clearsAt: plan.clearsAt,
      expected: Math.round(expected * 10) / 10,
      next: first && full ? { ...first, at: null } : first,
    });
  }
  const yt = await import("./youtube");
  if (await yt.youtubeConnected(env, 2).catch(() => false)) {
    const l = await yt.secondLane(env, now).catch(() => null);
    if (l) {
      const c = yt.pickSecond(l.cands, l.stories);
      const nx = await yt.secondNext(env, l, c, now);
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
  // The YouTube brake, said on its row (no call to YouTube here).
  const brake = await import("./yt-brake");
  for (const u of out)
    if (u.net === "youtube" || u.net === "youtube2") {
      const w = brake.brakeWords(
        await brake.brakeOf(env, u.net === "youtube" ? 1 : 2),
        now.getTime(),
      );
      if (w) u.held = w;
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
  const lane = await netLane(env, net, pace, now, route);
  // The main YouTube channel's brake, as the second's (yt-brake.ts).
  let testing = false;
  if (net === "youtube") {
    const brake = await import("./yt-brake");
    const g = await brake.gate(env, 1, now);
    if (!g.may) return null;
    testing = g.testing;
    lane.cands = brake.afterSince(lane.cands, g.since);
  }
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
  const lead = (c.lead === 1 && c.day === ottawaDay(now)) || !!c.first;
  const sofar = netToday(lane.past, now);
  // Today's news sooner and past the pace; the backlog caught up (catchup.ts).
  const flow = await freshFlow(env, now);
  const room = laneRoom(
    lane,
    pace.perDay,
    maxPerDay(net),
    now,
    gapFor(pace.perDay),
    flow(pace.min),
  ).room;
  const slot = slotFor(room, { fresh: c.fresh, lead });
  let gapMin = slot.gapMin;
  let cap = slot.limit;
  let late = slot.fresh;
  if (net === "youtube") {
    // The main channel's own room: its posts a day and three hours apart,
    // hand uploads and waiting jobs counted (queue.ts `mainChannelOpen`).
    const { mainChannelOpen } = await import("./queue");
    const { MAIN_GAP_MIN } = await import("./youtube");
    if (!(await mainChannelOpen(env, now)).open) return null;
    gapMin = MAIN_GAP_MIN;
    cap = pace.perDay;
    late = false;
  }
  if (!mayPost(now, { postedToday: sofar.n, cap, last: sofar.last, gapMin, late })) return null;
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
    if (testing) await (await import("./yt-brake")).markTest(env, 1, c.id, now);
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

/** Where each waiting cut stands in every network's line (2026-12-16, the
 *  author found a row saying "outside the House it takes 7", a rule from
 *  before the drip): clip id → each network and its place, 1 being next.
 *  X has its own lane and is not here. */
export async function linePlaces(
  env: Env,
  now = new Date(),
): Promise<Map<string, Array<{ net: DripNet; place: number }>>> {
  const out = new Map<string, Array<{ net: DripNet; place: number }>>();
  const add = (id: string, net: DripNet, place: number) => {
    const l = out.get(id) ?? [];
    l.push({ net, place });
    out.set(id, l);
  };
  const [p, r] = await Promise.all([paces(env), routes(env)]);
  const dayStart = ottawaAt(ottawaDay(now), "00:00").getTime();
  for (const net of DRIP_NETS) {
    if (net === "x" || net === "youtube2" || !r[net] || p[net].perDay <= 0) continue;
    const lane = await netLane(env, net, p[net], now, r[net]).catch(() => null);
    if (!lane) continue;
    const { order, later } = arrange(lane.cands, lane.past, dayStart, 99);
    let n = 0;
    for (const c of order) if (!later.has(c.id)) add(c.id, net, ++n);
  }
  const yt = await import("./youtube");
  if (p.youtube2.perDay > 0 && (await yt.youtubeConnected(env, 2).catch(() => false))) {
    const l = await yt.secondLane(env, now).catch(() => null);
    if (l) l.cands.forEach((c, i) => add(c.id, "youtube2", i + 1));
  }
  return out;
}
