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
 * Now each network has its own rhythm (since 2026-12-18 a gap between
 * posts and posting hours, rhythm.ts; it had been posts a day with
 * catch-up and early release for today's news) and its own bar (the lowest
 * posting score, quality plus timing),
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
import {
  GAP_SLACK_MIN,
  HELD,
  KEEP_DAYS,
  LEAD_MIN_SCORE,
  TIKTOK_PER_DAY,
  claim,
  keptSql,
  laneBarSql,
  mayPost,
  ottawaAt,
  ottawaDay,
  recentlyCut,
  shortsGapMin,
} from "./queue";
import { isFresh, laneOrder, minutesOf, postsADay, schedule } from "./rhythm";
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
  /** Minutes between two posts on this network; 0 turns it off. */
  gapMin: number;
  /** The posting hours, Ottawa time ("HH:MM"). */
  from: string;
  until: string;
  /** The lowest posting score (quality plus timing) autopilot sends. */
  min: number;
  /** The most it posts in a day: its hours over its gap, never past the
   *  network's own ceiling (rhythm.ts `postsADay`). Worked out, not saved. */
  perDay: number;
}

const rhythmOf = (gapMin: number, min: number, from = "07:00", until = "23:00"): Pace => ({
  gapMin,
  from,
  until,
  min,
  perDay: postsADay({ gapMin, from, until }),
});

/** The rhythm each network starts at (2026-12-18, the plan "The clipper,
 *  rebuilt as one system"): each network posts at its own gap, inside its
 *  hours, and nothing else decides when. Saved changes on the Clips page
 *  override these. The main YouTube channel keeps its three a day, three
 *  hours apart, as its hours and gap. */
export const PACE_DEFAULTS: Record<DripNet, Pace> = {
  tiktok: rhythmOf(120, 6),
  youtube: rhythmOf(180, 8, "09:00", "18:00"),
  youtube2: rhythmOf(320, 6),
  instagram: rhythmOf(240, 6),
  threads: rhythmOf(320, 8),
  facebook: rhythmOf(320, 7),
  bluesky: rhythmOf(320, 7),
  mastodon: rhythmOf(320, 7),
  linkedin: rhythmOf(960, 8),
  x: rhythmOf(240, 7),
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
export const PACE_BOUNDS = { gapMin: { min: 30, max: 1440 }, score: { min: 5, max: 10 } } as const;
/** youtube.ts YT2_MIN_GAP_MIN, kept here so drip.ts imports nothing from it. */
const YT2_MIN_GAP = 180;
export const maxPerDay = (n: DripNet) =>
  n === "tiktok" ? TIKTOK_PER_DAY : n === "youtube" ? 6 : 32;

/** The news channels' own footage needs this much more than a network's bar. */
export const NEWS_EXTRA = 1;
export const NEWS_SOURCES = ["cbc", "ctv", "global"] as const;

/** A gap in words: "2 hours", "90 minutes", "5 hours 20 minutes". */
export function gapWords(m: number): string {
  if (m <= 0) return "off";
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const hours = h === 1 ? "1 hour" : `${h} hours`;
  if (!h) return `${mm} minutes`;
  return mm ? `${hours} ${mm} minutes` : h === 1 ? "hour" : hours;
}

const PACE_KEY = "clips_pace";

/** A saved pace from before 18 December 2026 carried posts a day; its gap
 *  is the posting hours shared out by them, as the drip spaced them. */
function legacy(v: Partial<Pace>): Partial<Pace> {
  if (v.gapMin !== undefined || v.perDay === undefined) return v;
  return { ...v, gapMin: v.perDay <= 0 ? 0 : shortsGapMin(v.perDay) };
}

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
        out[n] = clampPace(n, { ...out[n], ...legacy(v) });
      }
    } catch {}
  return out;
}

export function clampPace(n: DripNet, p: Partial<Pace>): Pace {
  const d = PACE_DEFAULTS[n];
  const c = (x: unknown, lo: number, hi: number, dflt: number) =>
    typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : dflt;
  // The second YouTube channel never closer than three hours (2026-12-17:
  // its Shorts flatlined after a day of uploads twenty minutes apart).
  const lo = n === "youtube2" ? YT2_MIN_GAP : PACE_BOUNDS.gapMin.min;
  const gap =
    typeof p.gapMin === "number" && p.gapMin <= 0
      ? 0
      : c(p.gapMin, lo, PACE_BOUNDS.gapMin.max, d.gapMin);
  let from = typeof p.from === "string" && minutesOf(p.from) !== null ? p.from : d.from;
  let until = typeof p.until === "string" && minutesOf(p.until) !== null ? p.until : d.until;
  if ((minutesOf(until) ?? 0) <= (minutesOf(from) ?? 0)) {
    from = d.from;
    until = d.until;
  }
  const hm = (x: string) => {
    const m = minutesOf(x) ?? 0;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const r = { gapMin: gap, from: hm(from), until: hm(until) };
  return {
    ...r,
    min: c(p.min, PACE_BOUNDS.score.min, PACE_BOUNDS.score.max, d.min),
    perDay: postsADay(r, maxPerDay(n)),
  };
}

/** Saves the pace of the networks given; the rest keep theirs. A change may
 *  give posts a day instead of a gap (the probe's older form). */
export async function setPaces(
  env: Env,
  changes: Partial<Record<DripNet, Partial<Pace>>>,
): Promise<Record<DripNet, Pace>> {
  const now = await paces(env);
  for (const n of DRIP_NETS) {
    const v = changes[n];
    if (v) {
      const { perDay: _p, ...rest } = now[n];
      now[n] = clampPace(n, { ...rest, ...legacy(v) });
    }
  }
  const save = Object.fromEntries(
    DRIP_NETS.map((n) => {
      const { perDay: _p, ...rest } = now[n];
      return [n, rest];
    }),
  );
  await putSecret(env, PACE_KEY, JSON.stringify(save), "pace");
  return now;
}

/** "07:00" as "7 am", "23:00" as "11 pm", "09:30" as "9:30 am". */
export function hourWords(hm: string): string {
  const m = minutesOf(hm) ?? 0;
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** The pace in a few words, for the Clips page and Overview. */
export const paceWords = (p: Pace) =>
  p.perDay === 0
    ? "Off"
    : `Every ${gapWords(p.gapMin)}, ${hourWords(p.from)} to ${hourWords(p.until)}, scored ${p.min} or more`;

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
  /** Today's news (rhythm.ts `isFresh`): ahead in the line at the same score. */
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
/** The editor's score plus the timing points (timing.ts). On 18 December
 *  2026 the timing points left and what people are watching (demand.ts)
 *  ordered the lines; the same evening the rules went back to 16 December's
 *  and the new ranking runs beside them as a comparison (shadow.ts). */
const SCORE = "(post_score + COALESCE(post_timing, 0))";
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
       WHERE status = 'cut' AND public = 1 AND post_score IS NOT NULL AND source_id NOT LIKE 'kick%'
         AND COALESCE(x_queue_at, '') != ? AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week', 'practice')
         AND ${keptSql(now)}
         AND ${laneBarSql(pace.min, bars, NEWS_EXTRA)}
       ORDER BY (day = ? AND ${BIG}) DESC, day DESC, ${SCORE} DESC, shorts_fit DESC, score DESC LIMIT 80`,
      [HELD, ottawaDay(now)],
    ).catch(() => [] as Row[]),
    all<Row>(
      env.DB,
      `SELECT ${COLS} FROM clip_moments WHERE (day >= ? OR ${recentlyCut(now)}) AND buffer_sent LIKE ?`,
      [since, `%"${net}"%`],
    ).catch(() => [] as Row[]),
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
      fresh: isFresh(r, today, yesterday, now.getTime()),
      first:
        firstNames.length > 0 && bigPlayer(firstNames, r.headline, ...speakersOf(r.turns)) !== null,
    }));
  // Today's leads, then the best, today's news ranked up (rhythm.ts).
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

/** Each network's posts in the order and at the times autopilot would make
 *  them today (an estimate: new cuts can come ahead), for the Clips page:
 *  one gap apart from the network's last post, inside its hours, up to the
 *  most it posts in a day (rhythm.ts). */
export async function netPlan(
  env: Env,
  net: DripNet,
  pace: Pace,
  now: Date,
  route?: Route,
): Promise<{
  today: number;
  /** The most this network posts today. */
  dayCap: number;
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
  const sofar = netToday(lane.past, now);
  const { order, later } = arrange(
    lane.cands,
    lane.past,
    ottawaAt(today, "00:00").getTime(),
    Math.max(0, pace.perDay - sofar.n),
  );
  const times = schedule(
    order,
    later,
    {
      cap: pace.perDay,
      gapMin: pace.gapMin,
      postedToday: sofar.n,
      last: sofar.last,
      now: now.getTime(),
      from: ottawaAt(today, pace.from).getTime(),
      until: ottawaAt(today, pace.until).getTime(),
    },
    GAP_SLACK_MIN,
  );
  return {
    today: sofar.n,
    dayCap: pace.perDay,
    slots: order.map((c) => {
      const at = times.get(c.id) ?? null;
      return {
        id: c.id,
        headline: c.headline,
        at: at === null ? null : new Date(at).toISOString(),
        score: c.post_score,
        ...(c.fresh ? { fresh: true } : {}),
      };
    }),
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
  /** The most this network posts today. */
  dayCap: number;
  waiting: number;
  next: { id: string; headline: string | null; score: number | null; at: string | null } | null;
  /** Why the network is held (the YouTube brake), when it is. */
  held?: string;
};

export async function upNext(env: Env, now = new Date()): Promise<UpNext[]> {
  const [p, r] = await Promise.all([paces(env), routes(env)]);
  const out: UpNext[] = [];
  for (const net of DRIP_NETS) {
    if (net === "x" || net === "youtube2" || !r[net]) continue;
    let full = false;
    if (net === "youtube") {
      const { mainChannelOpen } = await import("./queue");
      full = (await mainChannelOpen(env, now)).dayFull;
    }
    const plan = await netPlan(env, net, p[net], now, r[net]).catch(() => null);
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
  // The main YouTube channel also counts hand uploads and jobs still waiting
  // (queue.ts `mainChannelOpen`).
  if (net === "youtube") {
    const { mainChannelOpen } = await import("./queue");
    if (!(await mainChannelOpen(env, now)).open) return null;
  }
  // The network's rhythm, and nothing else, decides when (rhythm.ts).
  if (
    !mayPost(now, {
      postedToday: sofar.n,
      cap: pace.perDay,
      last: sofar.last,
      gapMin: pace.gapMin,
      from: pace.from,
      until: pace.until,
    })
  )
    return null;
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
