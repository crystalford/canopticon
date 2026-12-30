// Posting on a schedule (2026-12-08, the author's ask: the editor cuts a dozen
// clips a day, too many to post at once; "a newsroom system that kind of
// figures that out for me", without logging in to press post, and never
// twenty clips at once).
//
// Two lanes (2026-12-09, the author: the big clips out right away, the rest
// on a steady schedule, and not only on the day they happen; "how many clips
// should I be posting a day"). With autopilot on, each check and each
// half-hourly run posts at most one clip to X and sends at most one short to
// Buffer, and only when its lane allows:
// - the lead lane: a clip the editor marked as one of the session's one or
//   two biggest moments, recorded today, goes out 20 minutes after the last
//   post on X (30 for shorts), so within a check of being cut;
// - the steady lane: everything else, best first, today before yesterday,
//   an hour apart on X and spread across the day for shorts, up to the
//   day's limits (set on the Clips page) and only between 7 am and 11 pm.
// A clip stays in the line for three days (KEEP_DAYS). A clip queued by hand
// for a time goes out at that time (postDue); a held clip never goes out by
// itself. Autopilot off, nothing goes out but by a button.

import { isOn } from "../addons/state";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { bufferChannels, isShort, postInput, postToChannel } from "./buffer";
import { HOUSE_SQL, clipById, clipTitle } from "./data";
import { HOUSE_AWAY_UNTIL } from "./editor";
import { isFresh, laneOrder, schedule } from "./rhythm";
import { bufferTakes, fitsShort } from "./short-fit";
import { KEY_SQL } from "./source-registry";
import { sourceBars } from "./source-state";
import { type LaneCand, type LanePast, arrange, spansOf } from "./spread";
import { spend, xKeys } from "./watch";
import { postVideo } from "./x";

/** Three a day on each network since the evening of 2026-12-12 (the author:
 *  after a day of a dozen posts the views fell, "3 times a day posting on
 *  each… every day but like they have to be 8-9 out of 10s"; the floodgates
 *  of the same morning had posted every hour). Published studies find no
 *  penalty for posting often (Buffer, 11.4 million TikTok posts; YouTube's
 *  Shorts lead: nothing in its systems rewards or punishes a daily count),
 *  so the limit is a pace, and the bar (AUTO_MIN_SCORE) does the work. */
export const X_PER_DAY = 4;
export const X_GAP_MIN = 60;
/** The Ottawa hours clips may go out in. */
export const POST_FROM = "07:00";
export const POST_UNTIL = "23:00";

/** The short-video lane has no day limit of its own since 2026-12-12 (the
 *  author: "a drip of content out, at least every hour… i don't think we
 *  want a daily cap"): one clip an hour, 7 am to 11 pm, sets the pace, and
 *  each network keeps only its own ceiling (TIKTOK_PER_DAY, YouTube's
 *  YOUTUBE_DIRECT_PER_DAY). This number is only a backstop above the
 *  seventeen hourly slots. It had been a setting, 8 and then 10, two hours
 *  apart. */
export const SHORTS_PER_DAY = 10;
/* Since 2026-12-13 (the drip, clips/drip.ts) the "shorts lane" is TikTok's
 * own: each network keeps its own pace and bar there, and these two numbers
 * are TikTok's and X's defaults. */
/** TikTok's own ceiling: "typically around 15 posts per day" per account
 *  through its API, shared by every tool that posts for it, posts made by
 *  hand included (developers.tiktok.com, Content Sharing Guidelines). Past
 *  it, the hourly clip goes to the other networks and TikTok waits for
 *  tomorrow. */
export const TIKTOK_PER_DAY = 15;
export const SHORTS_GAP_MIN = 60;
/** A gap counts as kept this many minutes early: posting runs at the
 *  half-hourly check, a few seconds after the hour, so an hour's gap after
 *  a post at 7:00:20 had not passed at 8:00:05 and the clip waited for the
 *  8:30 check (2026-12-12). */
export const GAP_SLACK_MIN = 5;

/** How many Ottawa days a clip stays in the line, today included. */
export const KEEP_DAYS = 3;

/** The day limits the author can set, and their bounds. */
export const LIMITS = { x: { min: 0, max: 48 }, shorts: { min: 0, max: 48 } } as const;

/** A clip taken off the queue by hand: never queued again by autopilot. */
export const HELD = "held";

/** Longest video X takes from an ordinary account. */
export const X_MAX_S = 140;

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "2026-12-09 09:00" for a moment, in Ottawa time. */
export function ottawaClock(d: Date): string {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** The moment an Ottawa date and clock time names. */
export function ottawaAt(ymd: string, hhmm: string): Date {
  for (const off of [5, 4]) {
    const d = new Date(`${ymd}T${hhmm}:00Z`);
    d.setUTCHours(d.getUTCHours() + off);
    if (ottawaClock(d) === `${ymd} ${hhmm}`) return d;
  }
  // A clock time the change to daylight time skips: an hour later.
  const d = new Date(`${ymd}T${hhmm}:00Z`);
  d.setUTCHours(d.getUTCHours() + 4);
  return d;
}

/** Today's Ottawa date, "2026-12-09". */
export const ottawaDay = (d: Date) => ottawaClock(d).slice(0, 10);

/** The next `n` free times today: the first five minutes from now (or an
 *  hour after the last one taken or posted today), then one an hour, within
 *  today's posting hours and under the day's cap. `used` is the times
 *  already queued or posted today. */
export function nextSlots(
  now: Date,
  used: Iterable<string>,
  n: number,
  cap: number = X_PER_DAY,
): Date[] {
  const today = ottawaDay(now);
  const times = [...used]
    .map((t) => new Date(t))
    .filter((d) => !Number.isNaN(d.getTime()) && ottawaDay(d) === today)
    .map((d) => d.getTime());
  const room = Math.max(0, cap - times.length);
  const gap = X_GAP_MIN * 60_000;
  const from = ottawaAt(today, POST_FROM).getTime();
  const until = ottawaAt(today, POST_UNTIL).getTime();
  let at = Math.max(now.getTime() + 5 * 60_000, from, ...times.map((t) => t + gap));
  // Round up to the next five minutes, so times read cleanly.
  at = Math.ceil(at / 300_000) * 300_000;
  const out: Date[] = [];
  while (out.length < Math.min(n, room) && at <= until) {
    out.push(new Date(at));
    at += gap;
  }
  return out;
}

/** A slot in words: "Wed 9:00 am". */
export function slotWords(iso: string): string {
  const d = new Date(iso);
  // A value that is not a time ("held", or anything else) is never formatted:
  // one such clip had taken the whole Clips page down (2026-12-12).
  if (Number.isNaN(d.getTime())) return "not scheduled";
  const c = ottawaClock(d);
  const h = Number(c.slice(11, 13));
  const m = c.slice(14, 16);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
  }).format(d);
  return `${day} ${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`;
}

/** The times already queued for X, and those posted to X since yesterday. */
async function taken(env: Env): Promise<string[]> {
  return (
    await all<{ t: string }>(
      env.DB,
      `SELECT x_queue_at AS t FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_id IS NULL
       UNION ALL SELECT x_posted_at AS t FROM clip_moments WHERE x_posted_at > ?`,
      [new Date(Date.now() - 36 * 3600_000).toISOString()],
    ).catch(() => [])
  ).map((r) => r.t);
}

/** Queue clips for X in the order given, each in the next free slot. */
export async function queueForX(
  env: Env,
  ids: string[],
  now = new Date(),
): Promise<{ ok: boolean; line: string }> {
  const rows = (await Promise.all(ids.map((id) => clipById(env, id)))).filter(
    (r): r is NonNullable<typeof r> => Boolean(r),
  );
  const fit = rows.filter(
    (r) =>
      r.clip_key &&
      r.public &&
      !r.x_id &&
      (!r.x_queue_at || r.x_queue_at === HELD) &&
      r.clip_start !== null &&
      r.clip_end !== null &&
      r.clip_end - r.clip_start <= X_MAX_S,
  );
  if (!fit.length)
    return {
      ok: false,
      line: "Nothing to queue: each is posted, queued, off the site or too long for X.",
    };
  const cap = (await postingLimits(env)).x;
  const slots = nextSlots(now, await taken(env), fit.length, cap);
  if (!slots.length)
    return {
      ok: false,
      line: `No time left today (${cap} a day, ${POST_FROM} to ${POST_UNTIL}). Post it now by hand if it should go out.`,
    };
  const lines: string[] = [];
  for (let i = 0; i < fit.length; i++) {
    const r = fit[i];
    const at = slots[i];
    if (!r || !at) break;
    await run(env.DB, "UPDATE clip_moments SET x_queue_at = ? WHERE id = ?", [
      at.toISOString(),
      r.id,
    ]);
    lines.push(`${slotWords(at.toISOString())}: ${r.headline?.trim() || clipTitle(r)}`);
  }
  return { ok: true, line: `Queued for X. ${lines.join("; ")}.` };
}

/** Take a clip off the queue and keep it off. */
export async function holdX(env: Env, id: string): Promise<void> {
  await run(env.DB, "UPDATE clip_moments SET x_queue_at = ? WHERE id = ? AND x_id IS NULL", [
    HELD,
    id,
  ]);
}

export async function autopilotOn(env: Env): Promise<boolean> {
  return (await getSecret(env, "clips_autopilot").catch(() => ({ value: null }))).value === "on";
}

export async function setAutopilot(env: Env, on: boolean): Promise<void> {
  if (on) await putSecret(env, "clips_autopilot", "on", "on");
  else await dropSecret(env, "clips_autopilot");
}

/** Since when finding and cutting clips by itself has been paused, from the
 *  switch on the Videos page (2026-12-29, the author: "there should be a switch
 *  on the videos page to sort of like, pause clipping / news seeking"); null when
 *  it is on. What he asks for by hand is still done, and posting is not part of
 *  it. When it cannot be read it counts as paused: nothing is cut on a guess. */
export async function clippingPaused(env: Env): Promise<string | null> {
  try {
    const r = await one<{ hint: string | null }>(
      env.DB,
      "SELECT hint FROM operator_secrets WHERE name = 'clips_paused'",
    );
    return r ? (r.hint ?? "") : null;
  } catch {
    return "";
  }
}
export async function setClipping(env: Env, on: boolean, now = new Date()): Promise<void> {
  if (on) return dropSecret(env, "clips_paused");
  if ((await clippingPaused(env)) === null) {
    const saved = await putSecret(env, "clips_paused", "paused", now.toISOString());
    if (!saved.ok) throw new Error(saved.reason);
  }
}

/** The day limits: X and shorts, from the Clips page, else the defaults. */
/** The X account's name, as stored when X was connected (no call to X:
 *  the Clips pages had asked X on every load). Null when not connected. */
export async function xHandle(env: Env): Promise<string | null> {
  if ((await xRoute(env)) === "buffer") return X_VIA_BUFFER;
  for (const name of ["x_oauth2", "x_keys"]) {
    const h = (await getSecret(env, name).catch(() => ({ hint: null }))).hint;
    if (h) return h.startsWith("@") ? h.slice(1) : h;
  }
  return null;
}

/** What xHandle says when X goes through Buffer. */
export const X_VIA_BUFFER = "through Buffer";

/** Buffer's name for an X channel. Pure. */
export const isXService = (service: string): boolean => /^(twitter|x)$/i.test(service);

/** How X is reached (2026-12-21, the author: X through Buffer, so as not to
 *  pay for X's API as well): Buffer when its channel list has an X channel,
 *  else X's own API when its keys are kept, else not at all. */
export async function xRoute(env: Env): Promise<"buffer" | "api" | null> {
  const { bufferState } = await import("./outlets");
  // If the list cannot be read at all, that is not a reason to pay X either.
  const b = await bufferState(env).catch(() => ({ services: [] as string[], known: false }));
  return routeOfX(b, !!(await xKeys(env)));
}

/** Buffer connected but refusing before it ever said which channels it has
 *  still means Buffer: X's own API costs money, and he moved off it (2026-12-29).
 *  Only a Buffer that has answered, without X, leaves X to its API. Pure. */
export function routeOfX(
  buffer: { services: string[]; known: boolean },
  keys: boolean,
): "buffer" | "api" | null {
  if (!buffer.known || buffer.services.some(isXService)) return "buffer";
  return keys ? "api" : null;
}

/** What Buffer's refusal says to him: when it takes posts again, if it said. Pure. */
export function bufferSays(reason: string, until: number | undefined): string {
  if (!until) return `Buffer: ${reason}`;
  const at = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(until);
  return `Buffer has used up its requests and takes nothing until ${at}. The clip was not posted.`;
}

export async function postingLimits(env: Env): Promise<{ x: number; shorts: number }> {
  // Each network's pace since 2026-12-13 (clips/drip.ts): X's and TikTok's.
  const { paces } = await import("./drip");
  const p = await paces(env).catch(() => null);
  return { x: p?.x.perDay ?? X_PER_DAY, shorts: p?.tiktok.perDay ?? SHORTS_PER_DAY };
}

export async function setPostingLimits(
  env: Env,
  x: number,
  shorts: number,
): Promise<{ x: number; shorts: number }> {
  const clamp = (n: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, Math.round(Number.isFinite(n) ? n : lo)));
  const out = {
    x: clamp(x, LIMITS.x.min, LIMITS.x.max),
    shorts: clamp(shorts, LIMITS.shorts.min, LIMITS.shorts.max),
  };
  await putSecret(env, "clips_x_per_day", String(out.x), String(out.x));
  await putSecret(env, "clips_shorts_per_day", String(out.shorts), String(out.shorts));
  return out;
}

/** The steady lane's spacing for shorts: the posting hours shared out by the
 *  day's limit, never closer than an hour. */
export function shortsGapMin(cap: number): number {
  const [h0, m0] = POST_FROM.split(":").map(Number) as [number, number];
  const [h1, m1] = POST_UNTIL.split(":").map(Number) as [number, number];
  const window = h1 * 60 + m1 - (h0 * 60 + m0);
  return Math.max(SHORTS_GAP_MIN, Math.floor(window / Math.max(1, cap)));
}

/** Whether a line may post now: inside its posting hours (POST_FROM to
 *  POST_UNTIL unless given), under the day's limit, and a gap after the last
 *  post. */
export function mayPost(
  now: Date,
  o: {
    postedToday: number;
    cap: number;
    last: number | null;
    gapMin: number;
    /** The network's own hours, "HH:MM" Ottawa time. */
    from?: string;
    until?: string;
  },
): boolean {
  const today = ottawaDay(now);
  const t = now.getTime();
  if (t < ottawaAt(today, o.from ?? POST_FROM).getTime()) return false;
  if (t > ottawaAt(today, o.until ?? POST_UNTIL).getTime()) return false;
  if (o.postedToday >= o.cap) return false;
  return o.last === null || t - o.last >= (o.gapMin - GAP_SLACK_MIN) * 60_000;
}

/** Under this posting score a cut is not posted automatically (2026-12-09);
 *  a cut with no score is not posted automatically either (it had counted
 *  as 5, and twenty unscored cuts, a rhyming statement among them, sat in
 *  both queues). */
export const MIN_POST_SCORE = 5;
/** What autopilot posts anywhere: a posting score (quality plus timing) of
 *  8 or more, the day's big names and big stories (2026-12-12, the author).
 *  Under it a cut stays on the site and can be posted by hand. */
export const AUTO_MIN_SCORE = 8;
/** The news channels' own cuts (CBC, CTV, Global: panels and interviews)
 *  wait for something really big: 9 or more (2026-12-12, the author: "hold
 *  onto the news clips… unless there is something really big dropping"). */
export const NEWS_MIN_SCORE = 9;
const NEWS_KEYS = ["cbc", "ctv", "global"] as const;
/** The posting score the lanes go by: the editor's, plus the timing points
 *  (src/clips/timing.ts) for a subject in today's news nobody has quoted.
 *  (Taken out on 18 December 2026 for what people are watching, demand.ts,
 *  and put back the same evening; the new ranking runs beside, shadow.ts.) */
const SCORE = `(COALESCE(post_score, ${MIN_POST_SCORE}) + COALESCE(post_timing, 0))`;
const WITH_TIMING = "(post_score + COALESCE(post_timing, 0))";
/** A lead goes out first only when it scored this high (2026-12-09: every
 *  session marks its own one or two leads, so a Senate committee's best
 *  moment, scored 6, had jumped ahead of the House's 7s on TikTok). */
export const LEAD_MIN_SCORE = 8;
/** X takes only cuts scored this high from autopilot (2026-12-09, the
 *  author: raise the bar on X as on YouTube, a quality bar, not a cap).
 *  Posting by hand still takes anything. */
export const X_MIN_SCORE = 7;
/** Outside the House (the Senate, committees, the Fed, the UN, the Pentagon
 *  and any later source) autopilot posts a cut to any lane only at this
 *  score (2026-12-09, the author: "a very high bar there as well"). */
export const OUTSIDE_MIN_SCORE = 8;
/** While the House is away (it rose on 9 December 2026 and returns on 25
 *  January 2027), the bar outside it is 7 (2026-12-11, the author: CPAC's
 *  press conferences scored 7 and none reached TikTok). It goes back to
 *  OUTSIDE_MIN_SCORE on the House's return. */
export const OUTSIDE_RECESS_SCORE = 7;
export const HOUSE_RETURNS = HOUSE_AWAY_UNTIL;
export const outsideMin = (now: Date = new Date()): number =>
  ottawaDay(now) < HOUSE_RETURNS ? OUTSIDE_RECESS_SCORE : OUTSIDE_MIN_SCORE;
/** The bar a lane holds a cut to: the House's, or the bar for everything
 *  outside it, unless the cut's source has its own (Admin's Sources page),
 *  which never goes under the lane's own minimum. */
export const barSql = (house: number, now: Date, bars: Record<string, number> = {}) => {
  const base = `CASE WHEN ${HOUSE_SQL} THEN ${house} ELSE ${Math.max(house, outsideMin(now))} END`;
  const own = Object.entries(bars).filter(([k]) => /^[a-z]+$/.test(k));
  if (!own.length) return `${WITH_TIMING} >= ${base}`;
  const key = `(SELECT ${KEY_SQL} FROM clip_sources s WHERE s.id = clip_moments.source_id)`;
  return `${WITH_TIMING} >= CASE ${key} ${own.map(([k, b]) => `WHEN '${k}' THEN ${Math.max(b, house)}`).join(" ")} ELSE ${base} END`;
};
const BIG = `(lead = 1 AND COALESCE(post_score, 0) >= ${LEAD_MIN_SCORE})`;

/** A network's bar in the drip (2026-12-13): its lowest posting score, the
 *  news channels' own footage `newsExtra` higher, a source's own bar from
 *  the Sources page never under it. Inside the House or out alike: the
 *  editor already cuts nothing under 7 outside the House. */
export const laneBarSql = (min: number, bars: Record<string, number>, newsExtra: number) => {
  const own: Record<string, number> = {};
  for (const [k, b] of Object.entries(bars)) if (/^[a-z0-9]+$/.test(k)) own[k] = Math.max(b, min);
  for (const k of NEWS_KEYS) own[k] = Math.max(own[k] ?? 0, min + newsExtra);
  const key = `(SELECT ${KEY_SQL} FROM clip_sources s WHERE s.id = clip_moments.source_id)`;
  const cases = Object.entries(own)
    .map(([k, b]) => `WHEN '${k}' THEN ${Math.round(b)}`)
    .join(" ");
  return `${WITH_TIMING} >= CASE ${key} ${cases} ELSE ${Math.round(min)} END`;
};

/** The first Ottawa day still in the line. */
export const oldestDay = (now: Date) =>
  ottawaDay(new Date(now.getTime() - (KEEP_DAYS - 1) * 86400_000));

export interface LaneClip {
  id: string;
  day: string;
  lead: number;
  headline: string | null;
  post_score?: number | null;
  /** Today's news (rhythm.ts `isFresh`): ahead in the line at the same score. */
  fresh?: boolean;
}

type LaneRow = LaneClip & {
  cut_at: string | null;
  story: string | null;
  source_id: string;
  start_s: number;
  end_s: number;
  segments: string | null;
};
type Lane = LaneClip & LaneCand;

const LANE_COLS = `id, day, ${BIG} AS lead, headline, ${WITH_TIMING} AS post_score, story, source_id, start_s, end_s, segments, cut_at`;
const asCand = (r: LaneRow): Lane => ({
  id: r.id,
  day: r.day,
  lead: r.lead,
  headline: r.headline,
  post_score: r.post_score ?? null,
  story: r.story,
  spans: spansOf(r),
});
/** The hopper (2026-12-19, the author: "drip out evenly… more like slots…
 *  a banger story… bumps it down the list of the hopper"): a cut stays in
 *  every posting line for a week from when it was cut, whatever day it was
 *  recorded (the G20 retrace cut clips of recordings days old). Each line's
 *  order still puts today's news and leads first, so a new story takes the
 *  next slot and the rest wait; the networks' own paces keep it a drip.
 *  (2026-12-17 to 19 it was a day: "i still see a huge backlog".) */
export const KEEP_HOURS = 7 * 24;
/** Cut in the last eight days: a post counted toward today's pace may be of
 *  a clip recorded long ago, so counting goes by when it was cut as well. */
export const recentlyCut = (now: Date) =>
  `COALESCE(cut_at, created_at) >= '${new Date(now.getTime() - 8 * 86400_000).toISOString().slice(0, 19).replace("T", " ")}'`;
export const keptSql = (now: Date) =>
  `COALESCE(cut_at, created_at) >= '${new Date(now.getTime() - KEEP_HOURS * 3600_000).toISOString().slice(0, 19).replace("T", " ")}'`;
const sinceDay = (now: Date) => ottawaDay(new Date(now.getTime() - (KEEP_DAYS + 1) * 86400_000));

/** X's waiting cuts in its order (today's leads, then the newest day, best
 *  first; not posted, queued by hand, held or too long for X), and what
 *  went out on X or is queued there by hand. */
async function xLane(env: Env, now: Date): Promise<{ cands: Lane[]; past: LanePast[] }> {
  const bars = await sourceBars(env);
  const { paces, NEWS_EXTRA } = await import("./drip");
  const pace = (await paces(env)).x;
  const [rows, done] = await Promise.all([
    all<LaneRow>(
      env.DB,
      `SELECT ${LANE_COLS} FROM clip_moments
       WHERE status = 'cut' AND public = 1 AND x_id IS NULL AND x_queue_at IS NULL AND source_id NOT LIKE 'kick%'
         AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week') AND clip_end - clip_start <= ?
         AND ${keptSql(now)}
         AND post_score IS NOT NULL AND ${laneBarSql(pace.min, bars, NEWS_EXTRA)}
       ORDER BY (day = ? AND ${BIG}) DESC, day DESC, ${SCORE} DESC, ${BIG} DESC, score DESC LIMIT 60`,
      [X_MAX_S, ottawaDay(now)],
    ).catch(() => []),
    all<LaneRow & { t: string | null }>(
      env.DB,
      `SELECT ${LANE_COLS}, COALESCE(x_posted_at, x_queue_at) AS t FROM clip_moments
       WHERE (day >= ? OR ${recentlyCut(now)}) AND (x_id IS NOT NULL OR x_queue_at LIKE '20%')`,
      [sinceDay(now)],
    ).catch(() => []),
  ]);
  // Today's news first (rhythm.ts), the rest in the lane's order.
  const today = ottawaDay(now);
  const yesterday = ottawaDay(new Date(now.getTime() - 86400_000));
  const cands = rows.map((r) => ({
    ...asCand(r),
    fresh: isFresh(r, today, yesterday, now.getTime()),
  }));
  return {
    cands: await withWaves(
      env,
      laneOrder(cands, (c) => c.post_score, today),
      now,
    ),
    past: done.map((r) => ({ story: r.story, spans: spansOf(r), at: r.t ? Date.parse(r.t) : 0 })),
  };
}

/** Marks the cuts on the stories every outlet is on now (the three biggest
 *  of the last 36 hours), which may post twice a day on a lane. */
export async function withWaves<T extends LaneCand & { headline: string | null }>(
  env: Env,
  cands: T[],
  now: Date,
): Promise<T[]> {
  const { recentBig, storyFor } = await import("./bigtoday");
  const big = (await recentBig(env, 36, now).catch(() => [])).slice(0, 3);
  if (!big.length) return cands;
  return cands.map((c) =>
    storyFor(`${c.story ?? ""} ${c.headline ?? ""}`, big) ? { ...c, wave: true } : c,
  );
}

/** The shorts lane is TikTok's own since 2026-12-13 (clips/drip.ts): its
 *  waiting clips in its order, and what went to it. */
async function shortsLane(env: Env, now: Date): Promise<{ cands: Lane[]; past: LanePast[] }> {
  const { netLane, paces } = await import("./drip");
  return netLane(env, "tiktok", (await paces(env)).tiktok, now);
}

const dayStartOf = (now: Date) => ottawaAt(ottawaDay(now), "00:00").getTime();

/** The first cut a lane may post now, after the spread rules. */
function firstSpread(l: { cands: Lane[]; past: LanePast[] }, now: Date): LaneClip | null {
  const { order, later } = arrange(l.cands, l.past, dayStartOf(now), 1);
  const c = order.find((x) => !later.has(x.id));
  return c
    ? {
        id: c.id,
        day: c.day,
        lead: c.lead,
        headline: c.headline,
        ...(c.fresh ? { fresh: true } : {}),
      }
    : null;
}

/** The next clip for X. */
export async function nextForX(env: Env, now: Date): Promise<LaneClip | null> {
  return firstSpread(await xLane(env, now), now);
}

/** The next short. */
export async function nextShort(env: Env, now: Date): Promise<LaneClip | null> {
  return firstSpread(await shortsLane(env, now), now);
}

/** Posts on X so far today, and the time of the last one. */
async function xToday(env: Env, now: Date): Promise<{ n: number; last: number | null }> {
  const since = ottawaAt(ottawaDay(now), "00:00").toISOString();
  const rows = await all<{ t: string }>(
    env.DB,
    "SELECT x_posted_at AS t FROM clip_moments WHERE x_posted_at > ?",
    [new Date(now.getTime() - 36 * 3600_000).toISOString()],
  ).catch(() => []);
  const times = rows.map((r) => r.t).filter(Boolean);
  const last = times.length ? Math.max(...times.map((t) => Date.parse(t))) : null;
  return { n: times.filter((t) => t >= since).length, last };
}

/** TikTok posts so far today, and the time of the last one. */
async function shortsToday(env: Env, now: Date): Promise<{ n: number; last: number | null }> {
  const { sentAt } = await import("./drip");
  const since = ottawaAt(ottawaDay(now), "00:00").getTime();
  const rows = await all<{ buffer_sent: string }>(
    env.DB,
    `SELECT buffer_sent FROM clip_moments WHERE buffer_sent LIKE '%"tiktok"%' AND (day >= ? OR ${recentlyCut(now)})`,
    [ottawaDay(new Date(now.getTime() - 14 * 86400_000))],
  ).catch(() => []);
  const times = rows.map((r) => sentAt(r.buffer_sent, "tiktok")).filter((t): t is number => !!t);
  const last = times.length ? Math.max(...times) : null;
  return { n: times.filter((t) => t >= since).length, last };
}

/** Autopilot's pass (each check and each half-hourly run): clips queued by
 *  hand more than KEEP_DAYS ago come off the queue; then at most one clip
 *  to X and one short to Buffer, each when its lane allows. */
export async function autoQueue(env: Env, now = new Date()): Promise<string[]> {
  if (!(await autopilotOn(env)) || !(await isOn(env, "social", false))) {
    // YouTube alone, when only it posts by itself (yt-plan.ts).
    if (!(await (await import("./yt-plan")).youtubeAuto(env))) return [];
    const first = await (await import("./drip")).dripAll(env, now, "youtube");
    const second = await (await import("./youtube"))
      .autoSecondYouTube(env, now)
      .catch((e: Error) => [`Second YouTube: ${e.message}`]);
    return [...first, ...second];
  }
  const lines: string[] = [];
  const today = ottawaDay(now);
  const stale = await run(
    env.DB,
    "UPDATE clip_moments SET x_queue_at = NULL WHERE x_queue_at LIKE '20%' AND x_id IS NULL AND day < ?",
    [oldestDay(now)],
  ).catch(() => null);
  const dropped = (stale as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0;
  if (dropped)
    lines.push(`Autopilot: ${dropped} clip(s) older than ${KEEP_DAYS} days taken off the X queue.`);

  // X.
  if (await xRoute(env)) {
    const xl = await xLane(env, now);
    const c = firstSpread(xl, now);
    const ready = c ? xEarliest(c, now) : null;
    if (c && ready !== null && now.getTime() >= ready) {
      const lead = c.lead === 1 && c.day === today;
      const sofar = await xToday(env, now);
      // X's rhythm (rhythm.ts): one gap after its last post, inside its hours.
      const px = (await (await import("./drip")).paces(env)).x;
      if (
        mayPost(now, {
          postedToday: sofar.n,
          cap: px.perDay,
          last: sofar.last,
          gapMin: px.gapMin,
          from: px.from,
          until: px.until,
        }) &&
        (await claim(env, "lane:x", 10))
      ) {
        const r = await postToX(env, c.id);
        if (!r.ok)
          await run(env.DB, "UPDATE clip_moments SET x_queue_at = ?, error = ? WHERE id = ?", [
            HELD,
            `Autopilot could not post it to X: ${r.line}`,
            c.id,
          ]);
        lines.push(`Autopilot, X${lead ? " (lead)" : ""}: ${c.headline ?? c.id}: ${r.line}`);
      }
    }
  }

  // Every other network at its own pace (2026-12-13, clips/drip.ts):
  // TikTok, the main YouTube channel, Threads, Instagram, Bluesky and the
  // rest, at most one post each a run.
  {
    const { dripAll } = await import("./drip");
    lines.push(...(await dripAll(env, now).catch((e: Error) => [`Drip: ${e.message}`])));
  }
  // The week's programme to YouTube as an ordinary video (2026-12-11).
  {
    const { autoWeekYouTube } = await import("./youtube");
    lines.push(...(await autoWeekYouTube(env, now).catch((e: Error) => [`YouTube: ${e.message}`])));
  }
  // The second YouTube channel's own, looser lane (2026-12-12).
  {
    const { autoSecondYouTube } = await import("./youtube");
    lines.push(
      ...(await autoSecondYouTube(env, now).catch((e: Error) => [`Second YouTube: ${e.message}`])),
    );
  }
  // The Kino Casino channel's lane (2026-12-20, kino.ts): Kino's cuts only.
  {
    const { autoKinoYouTube } = await import("./youtube");
    lines.push(
      ...(await autoKinoYouTube(env, now).catch((e: Error) => [`Kino channel: ${e.message}`])),
    );
  }
  // Substack Notes (2026-12-10): the best clip with a piece behind it.
  if ((await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value) {
    const { autoSubstack } = await import("./substack");
    if (await claim(env, "lane:substack", 10))
      lines.push(...(await autoSubstack(env, now).catch((e: Error) => [`Substack: ${e.message}`])));
  }
  return lines;
}

/** The earliest a clip may go to X today: from the start of the posting
 *  hours, like every other network (since 2026-12-12; X had taken only
 *  today's cuts, the day's one post from 6 pm). The lane already keeps
 *  clips no older than KEEP_DAYS and puts today's first. */
export function xEarliest(_c: { day: string; lead: number }, now: Date): number | null {
  return ottawaAt(ottawaDay(now), POST_FROM).getTime();
}

/** What goes out next, for the Clips page: the next clip in each lane and
 *  the earliest time it may go. */
export async function nextUp(
  env: Env,
  now = new Date(),
): Promise<{
  caps: { x: number; shorts: number };
  x: { clip: LaneClip | null; at: string | null; today: number };
  shorts: { clip: LaneClip | null; at: string | null; today: number };
}> {
  const caps = await postingLimits(env);
  const today = ottawaDay(now);
  const { paces } = await import("./drip");
  const pc = await paces(env);
  // Each network's rhythm (rhythm.ts): a gap after its last post, inside its hours.
  const when = (
    o: { n: number; last: number | null },
    p: { perDay: number; gapMin: number; from: string; until: string },
  ): string | null => {
    if (o.n >= p.perDay) return null;
    const from = ottawaAt(today, p.from).getTime();
    const until = ottawaAt(today, p.until).getTime();
    const at = Math.max(
      now.getTime(),
      from,
      o.last === null ? 0 : o.last + (p.gapMin - GAP_SLACK_MIN) * 60_000,
    );
    return at <= until ? new Date(at).toISOString() : null;
  };
  const [xc, sc, xs, ss] = await Promise.all([
    nextForX(env, now),
    nextShort(env, now),
    xToday(env, now),
    shortsToday(env, now),
  ]);
  return {
    caps,
    x: { clip: xc, at: xc ? when(xs, pc.x) : null, today: xs.n },
    shorts: { clip: sc, at: sc ? when(ss, pc.tiktok) : null, today: ss.n },
  };
}

/** Where one clip stands in a lane, for its row on the Clips page. */
export interface LanePlace {
  /** 1 = next. */
  pos: number;
  /** When it should go out (at the half-hourly check), or null: not today. */
  at: string | null;
  headline: string | null;
  /** The editor's posting score, 1 to 10, when it gave one. */
  score?: number | null;
}

/** Every clip waiting in each lane, in the order autopilot takes them, with
 *  the time each should go out: the lane's next free time, then one gap
 *  apart, each at the half-hourly check after it, up to the day's limit;
 *  the rest go tomorrow or later. An estimate: new cuts can come ahead. */
export async function lineUp(
  env: Env,
  now = new Date(),
): Promise<{ x: Map<string, LanePlace>; shorts: Map<string, LanePlace> }> {
  const today = ottawaDay(now);
  const [xl, sl, xo, so] = await Promise.all([
    xLane(env, now),
    shortsLane(env, now),
    xToday(env, now),
    shortsToday(env, now),
  ]);
  const until = ottawaAt(today, POST_UNTIL).getTime();
  const from = ottawaAt(today, POST_FROM).getTime();
  const check = (t: number) => Math.ceil(t / 1_800_000) * 1_800_000;
  // Each line's day (rhythm.ts): one gap apart from the last post, inside
  // the network's hours, up to the most it posts in a day.
  const plan = (
    lane: { cands: Lane[]; past: LanePast[] },
    sofar: { n: number; last: number | null },
    p: { perDay: number; gapMin: number; from: string; until: string },
    earliest: (c: LaneClip) => number | null = () => from,
  ) => {
    const { order, later } = arrange(
      lane.cands,
      lane.past,
      ottawaAt(today, "00:00").getTime(),
      Math.max(0, p.perDay - sofar.n),
    );
    const held = new Set(later);
    for (const c of order) if (earliest(c) === null) held.add(c.id);
    const times = schedule(
      order,
      held,
      {
        cap: p.perDay,
        gapMin: p.gapMin,
        postedToday: sofar.n,
        last: sofar.last,
        now: now.getTime(),
        from: ottawaAt(today, p.from).getTime(),
        until: ottawaAt(today, p.until).getTime(),
      },
      GAP_SLACK_MIN,
    );
    const out = new Map<string, LanePlace>();
    order.forEach((c, i) => {
      const at = times.get(c.id) ?? null;
      out.set(c.id, {
        pos: i + 1,
        at: at === null ? null : new Date(at).toISOString(),
        headline: c.headline,
        score: c.post_score ?? null,
      });
    });
    return out;
  };
  // Clips queued by hand for later today go out at the check after their
  // time and count against the day's limit, so autopilot's times follow them.
  const hand = await all<{ t: string }>(
    env.DB,
    "SELECT x_queue_at AS t FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_id IS NULL AND x_queue_at <= ? ORDER BY x_queue_at",
    [new Date(until).toISOString()],
  ).catch(() => []);
  const xByHand = hand.reduce(
    (o, r) => ({ n: o.n + 1, last: Math.max(o.last ?? 0, check(Date.parse(r.t))) }),
    xo,
  );
  const { paces } = await import("./drip");
  const pc = await paces(env);
  return {
    // Nobody is in a line that never moves: with X's posts a day at 0, a
    // video said "X 5th in line" while everything was posted by hand.
    x: pc.x.perDay > 0 ? plan(xl, xByHand, pc.x, (c) => xEarliest(c, now)) : new Map(),
    shorts: plan(sl, so, pc.tiktok),
  };
}

/** The schedule's heartbeat: when it last ran, under which name (read by
 *  the probe's /clips/tick). */
export async function beat(env: Env, cron: string): Promise<void> {
  await run(
    env.DB,
    "INSERT INTO clip_locks (name, until) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET until = excluded.until",
    [`beat:${cron}`, new Date().toISOString()],
  ).catch(() => null);
}

/** A lock for `minutes`, so two runs never do the same thing at once: true
 *  when this run holds it. */
export async function claim(env: Env, name: string, minutes: number): Promise<boolean> {
  const now = new Date();
  const until = new Date(now.getTime() + minutes * 60_000).toISOString();
  const r = await run(
    env.DB,
    `INSERT INTO clip_locks (name, until) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET until = excluded.until WHERE clip_locks.until < ?`,
    [name, until, now.toISOString()],
  ).catch(() => null);
  return ((r as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0) > 0;
}

export async function release(env: Env, name: string): Promise<void> {
  await run(env.DB, "DELETE FROM clip_locks WHERE name = ?", [name]).catch(() => null);
}

/** When the clipper looks every half hour (2026-12-11, chosen on Admin's
 *  Sources page): "afternoons", Monday to Friday 1:30 to 8:00 pm, Ottawa time
 *  (Question Period ends about 3 pm and is archived soon after), or
 *  "daytime", every day 7:00 am to 11:00 pm, so the Prime Minister's
 *  mornings, the White House's afternoons and the weekend are read too. Each
 *  source's daily caps, not the number of checks, set what it can cost. */
export type WatchHours = "afternoons" | "daytime";
export const WATCH_HOURS_DEFAULT: WatchHours = "daytime";

export function inWatchWindow(now: Date, hours: WatchHours = "afternoons"): boolean {
  const hm = ottawaClock(now).slice(11);
  if (hours === "daytime") return hm >= "07:00" && hm <= "23:00";
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
  }).format(now);
  if (day === "Sat" || day === "Sun") return false;
  return hm >= "13:30" && hm <= "20:00";
}

export async function watchHours(env: Env): Promise<WatchHours> {
  const v = (await getSecret(env, "clips_watch_hours").catch(() => ({ value: null }))).value;
  return v === "afternoons" || v === "daytime" ? v : WATCH_HOURS_DEFAULT;
}

export async function setWatchHours(env: Env, hours: WatchHours): Promise<void> {
  if (hours === WATCH_HOURS_DEFAULT) await dropSecret(env, "clips_watch_hours");
  else await putSecret(env, "clips_watch_hours", hours, hours);
}

/** When a clip's shorts went out, from its buffer_sent record. */
export function shortTimes(raw: string): number[] {
  try {
    return (JSON.parse(raw) as Array<{ at?: string }>)
      .map((x) => (x.at ? Date.parse(x.at) : Number.NaN))
      .filter((t) => Number.isFinite(t));
  } catch {
    return [];
  }
}

/** One clip to X now: the wide video and its caption. */
export async function postToX(
  env: Env,
  id: string,
  text?: string,
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.clip_key) return { ok: false, line: "That clip has no video yet." };
  if (r.x_id) return { ok: false, line: "That clip is already on X." };
  if (r.clip_start !== null && r.clip_end !== null && r.clip_end - r.clip_start > X_MAX_S)
    return { ok: false, line: "Longer than 2:20, the most X takes from an ordinary account." };
  const route = await xRoute(env);
  if (!route) return { ok: false, line: "X is not connected." };
  const caption = (text ?? r.post ?? "").trim();
  if (text) await run(env.DB, "UPDATE clip_moments SET post = ? WHERE id = ?", [caption, id]);
  if (route === "buffer") return postToXViaBuffer(env, r, caption);
  const keys = await xKeys(env);
  if (!keys) return { ok: false, line: "X is not connected." };
  const mp4 = await env.FILES.get(r.clip_key);
  if (!mp4) return { ok: false, line: "The video file is missing." };
  // No "Video: <source>" line in posts (2026-12-16, the author: it wastes
  // characters); the source stays burned on screen and in long descriptions.
  const res = await postVideo(keys, await mp4.arrayBuffer(), caption || clipTitle(r));
  if (!res.ok) return { ok: false, line: `X: ${res.reason}` };
  await spend(env, "x-post", 1.5);
  await run(
    env.DB,
    "UPDATE clip_moments SET x_id = ?, x_url = ?, x_queue_at = NULL, x_posted_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [res.id, res.url, new Date().toISOString(), id],
  );
  return { ok: true, line: "Posted to X." };
}

/** One clip to X through Buffer's X channel (2026-12-21): the wide video by
 *  its canopticon.com address, posted at once, kept as the clip's X post (so
 *  X's rhythm counts it) and in its Buffer record (so Buffer's numbers are
 *  read back for it). */
async function postToXViaBuffer(
  env: Env,
  r: NonNullable<Awaited<ReturnType<typeof clipById>>>,
  caption: string,
): Promise<{ ok: boolean; line: string }> {
  const token = (await getSecret(env, "buffer_token")).value;
  if (!token) return { ok: false, line: "Buffer is not connected." };
  const list = await bufferChannels(token);
  if (!list.ok) {
    const { refusedUntil } = await import("./outlets");
    return { ok: false, line: bufferSays(list.reason, refusedUntil(list.reason, Date.now())) };
  }
  const ch = list.channels.find((c) => isXService(c.service));
  if (!ch) return { ok: false, line: "Buffer has no X channel." };
  const len = r.clip_start !== null && r.clip_end !== null ? r.clip_end - r.clip_start : undefined;
  const res = await postToChannel(
    token,
    postInput(
      ch,
      caption || clipTitle(r),
      `https://canopticon.com/clips/${r.id}.mp4`,
      clipTitle(r),
      len,
    ),
  );
  if (!res.ok) return { ok: false, line: `X through Buffer: ${res.reason}` };
  const at = new Date().toISOString();
  let sent: unknown[] = [];
  try {
    sent = r.buffer_sent ? (JSON.parse(r.buffer_sent) as unknown[]) : [];
  } catch {}
  sent.push({ service: ch.service, name: ch.name, id: res.id, at });
  await run(
    env.DB,
    "UPDATE clip_moments SET x_id = ?, x_url = NULL, x_queue_at = NULL, x_posted_at = ?, buffer_sent = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [`buffer:${res.id}`, at, JSON.stringify(sent), r.id],
  );
  return { ok: true, line: "Posted to X through Buffer." };
}

/** The half-hourly check: the one queued clip whose slot has come, if any. A
 *  failure takes it off the queue with the reason, so it is not tried again
 *  and again. */
export async function postDue(env: Env, now = new Date()): Promise<string> {
  const due = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_queue_at <= ? AND x_id IS NULL AND public = 1 AND day >= ? ORDER BY x_queue_at LIMIT 1",
    [now.toISOString(), oldestDay(now)],
  ).catch(() => null);
  if (!due) return "Nothing due.";
  if (!(await isOn(env, "social", false))) return "Social accounts are switched off; it waits.";
  if (!(await xRoute(env))) return "A clip is due but X is not connected; it waits.";
  const r = await postToX(env, due.id);
  if (!r.ok)
    await run(env.DB, "UPDATE clip_moments SET x_queue_at = NULL, error = ? WHERE id = ?", [
      `Not posted at its slot: ${r.line}`,
      due.id,
    ]);
  return r.line;
}

/** The vertical to every TikTok, YouTube and Instagram account in Buffer:
 *  into Buffer's own schedule ("queue") or out at once ("now"). */
/** YouTube takes at most this many of our posts a day through Buffer
 *  (2026-12-09: the fourth answered "You have already scheduled the maximum
 *  number of posts YouTube allows in a day (3)", on a verified channel). */
export const YOUTUBE_PER_DAY = 3;
/** Autopilot gives those three to cuts scored this high or more, so the
 *  day's best go to YouTube rather than the first three sent. */
export const YOUTUBE_MIN_SCORE = 8;

/** YouTube posts sent: through Buffer, over a rolling 24 hours (2026-12-10:
 *  Buffer refused three posts on 10 December because three had gone out the
 *  evening before, and the posts it refused stayed in its queue as failed);
 *  uploaded directly (`calendar`), since Ottawa's midnight (2026-12-11, the
 *  author: a rolling window carried yesterday's evening posts into today). */
export async function youtubeToday(env: Env, now = new Date(), calendar = false): Promise<number> {
  const since = calendar
    ? ottawaAt(ottawaDay(now), "00:00").getTime()
    : now.getTime() - 24 * 3600_000;
  const rows = await all<{ buffer_sent: string }>(
    env.DB,
    `SELECT buffer_sent FROM clip_moments WHERE buffer_sent LIKE '%"youtube"%' AND (day >= ? OR ${recentlyCut(now)})`,
    [ottawaDay(new Date(now.getTime() - 14 * 86400_000))],
  ).catch(() => []);
  return countYoutube(
    rows.map((r) => r.buffer_sent),
    since,
  );
}

/** Which short-video channels take a cut, and why any are left out: over
 *  three minutes only TikTok (2026-12-10); YouTube only while today's three
 *  are not used and, from autopilot, for a cut scored high enough. */
export function shortsChannels<T extends { service: string }>(
  all_: T[],
  o: {
    long: boolean;
    ytFull: boolean;
    ytLow: boolean;
    /** One network, by its own button (2026-12-29): whatever length it takes. */
    picked?: number;
  },
): { shorts: T[]; note: string } {
  const fits =
    o.long && o.picked !== undefined
      ? all_.filter((ch) => bufferTakes(ch.service, o.picked ?? null))
      : o.long
        ? all_.filter((ch) => ch.service === "tiktok")
        : all_;
  const shorts = fits.filter((ch) => ch.service !== "youtube" || (!o.ytFull && !o.ytLow));
  const note =
    (o.long && o.picked !== undefined && !fits.length
      ? " Not posted: it is longer than that network takes."
      : o.long && fits.length < all_.length
        ? " YouTube and Instagram left out: over three minutes, so TikTok only."
        : "") +
    (fits.some((ch) => ch.service === "youtube") && shorts.length < fits.length
      ? o.ytFull
        ? ` YouTube left out: ${YOUTUBE_PER_DAY} went out in the last 24 hours.`
        : ` YouTube left out: it takes only cuts scored ${YOUTUBE_MIN_SCORE} or more.`
      : "");
  return { shorts, note };
}

/** How many YouTube sends in these `buffer_sent` records were at or after `since`. */
export function countYoutube(records: string[], since: number): number {
  let n = 0;
  for (const raw of records) {
    try {
      for (const s of JSON.parse(raw) as Array<{ service?: string; at?: string }>)
        if (s.service === "youtube" && s.at && Date.parse(s.at) >= since) n++;
    } catch {}
  }
  return n;
}

/** Room on the main YouTube channel (2026-12-13): at most `perDay` uploads
 *  since Ottawa's midnight and `gapMin` minutes between two. `times` are the
 *  main channel's uploads and the uploads still waiting as jobs. */
export function mainRoom(
  times: number[],
  now: number,
  dayStart: number,
  perDay: number,
  gapMin: number,
): { open: boolean; nextAt: number | null; why: string; dayFull: boolean } {
  const today = times.filter((t) => t >= dayStart).length;
  if (today >= perDay)
    return {
      dayFull: true,
      open: false,
      nextAt: dayStart + 24 * 3600_000,
      why: `The main YouTube channel has had today's ${perDay}.`,
    };
  const last = times.length ? Math.max(...times) : 0;
  if (last && now - last < gapMin * 60_000)
    return {
      dayFull: false,
      open: false,
      nextAt: last + gapMin * 60_000,
      why: `The main YouTube channel takes one upload every ${gapMin / 60} hours.`,
    };
  return { open: true, nextAt: null, why: "", dayFull: false };
}

/** The main channel's uploads in the last day and its upload jobs not yet
 *  done, then `mainRoom`. Hand uploads count the same as autopilot's. */
export async function mainChannelOpen(
  env: Env,
  now = new Date(),
): Promise<{ open: boolean; nextAt: number | null; why: string; dayFull: boolean }> {
  const { MAIN_GAP_MIN } = await import("./youtube");
  const { paces } = await import("./drip");
  const perDay = (await paces(env)).youtube.perDay;
  const since = now.getTime() - 26 * 3600_000;
  const rows = await all<{ buffer_sent: string }>(
    env.DB,
    `SELECT buffer_sent FROM clip_moments WHERE buffer_sent LIKE '%"youtube"%' AND (day >= ? OR ${recentlyCut(now)})`,
    [ottawaDay(new Date(now.getTime() - 14 * 86400_000))],
  ).catch(() => []);
  const times: number[] = [];
  for (const r of rows)
    try {
      for (const s of JSON.parse(r.buffer_sent) as Array<{ service?: string; at?: string }>) {
        const t = s.service === "youtube" && s.at ? Date.parse(s.at) : Number.NaN;
        if (t >= since) times.push(t);
      }
    } catch {}
  const jobs = await all<{ created_at: string; args: string | null }>(
    env.DB,
    "SELECT created_at, args FROM admin_jobs WHERE kind = 'youtube' AND status IN ('queued', 'running')",
  ).catch(() => []);
  for (const j of jobs)
    if (!/"channel":\s*2/.test(j.args ?? "")) {
      const t = Date.parse(`${j.created_at.replace(" ", "T")}Z`);
      if (Number.isFinite(t)) times.push(t);
    }
  const dayStart = ottawaAt(ottawaDay(now), "00:00").getTime();
  return mainRoom(times, now.getTime(), dayStart, perDay, MAIN_GAP_MIN);
}

/** "The next can go at 4:10 pm." in Ottawa time. */
export function nextWords(at: number | null): string {
  if (!at) return "";
  const t = new Date(at).toLocaleTimeString("en-CA", {
    timeZone: "America/Toronto",
    hour: "numeric",
    minute: "2-digit",
  });
  return `The next can go at ${t.replace(/\./g, "")}.`;
}

/** Posts made today on each network, by the service name kept in a clip's
 *  record (tiktok, youtube, instagram, threads, bluesky…), autopilot's and
 *  those made by hand alike; X from its own column. */
export async function networkDay(env: Env, now = new Date()): Promise<Record<string, number>> {
  const since = Date.parse(ottawaAt(ottawaDay(now), "00:00").toISOString());
  const rows = await all<{ buffer_sent: string | null; x_posted_at: string | null }>(
    env.DB,
    `SELECT buffer_sent, x_posted_at FROM clip_moments WHERE (buffer_sent IS NOT NULL OR x_posted_at IS NOT NULL) AND (day >= ? OR ${recentlyCut(now)})`,
    [ottawaDay(new Date(now.getTime() - 14 * 86400_000))],
  ).catch(() => []);
  return countByNetwork(rows, since);
}

/** The counting behind networkDay, kept apart to be tested. */
export function countByNetwork(
  rows: Array<{ buffer_sent: string | null; x_posted_at: string | null }>,
  since: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (r.x_posted_at && Date.parse(r.x_posted_at) >= since) out.x = (out.x ?? 0) + 1;
    if (!r.buffer_sent) continue;
    try {
      for (const e of JSON.parse(r.buffer_sent) as Array<{ service?: string; at?: string }>)
        if (e.service && e.service !== "failed" && e.at && Date.parse(e.at) >= since)
          out[e.service] = (out[e.service] ?? 0) + 1;
    } catch {}
  }
  return out;
}

/** Which YouTube channel a clip goes to, or none and why (2026-12-12; by
 *  quality alone since 2026-12-13, the author: "do it by quality level
 *  instead of keeping cpac and other news stuff off of it"): the main
 *  channel for a cut scored YOUTUBE_MIN_SCORE or more while it has room
 *  (`mainRoom`), else the second channel, the catch-all. `only` is a button
 *  for one channel. A short-lived rule that day kept CPAC and the news
 *  channels off the main channel; the India Short (CPAC footage, 312 views
 *  in four hours) showed the source was not the cause. */
export function youtubeChannel(o: {
  only: 1 | 2 | null;
  sent: boolean;
  main: boolean;
  second: boolean;
  mainFull: boolean;
  secondFull: boolean;
  high: boolean;
  /** Why the main channel has no room, when it has none (`mainRoom`). */
  mainWhy?: string;
}): { channel: 1 | 2 | null; line: string } {
  const up = (c: 1 | 2) => ({
    channel: c,
    line:
      c === 2
        ? "Uploading to the second YouTube channel in the background."
        : "Uploading to YouTube in the background.",
  });
  if (o.only === 1)
    return o.main && !o.mainFull
      ? up(1)
      : {
          channel: null,
          line: o.main ? o.mainWhy || "YouTube's day is used." : "YouTube is not connected.",
        };
  if (o.only === 2)
    return o.second && !o.secondFull
      ? up(2)
      : {
          channel: null,
          line: o.second
            ? "The second channel's day is used."
            : "The second YouTube channel is not connected.",
        };
  if (o.sent) return { channel: null, line: "Already on YouTube." };
  if (o.main && o.high && !o.mainFull) return up(1);
  if (o.second && !o.secondFull) return up(2);
  if (o.main && !o.high)
    return {
      channel: null,
      line: `YouTube left out: it takes only cuts scored ${YOUTUBE_MIN_SCORE} or more.`,
    };
  return {
    channel: null,
    line: o.mainWhy
      ? `YouTube left out: ${o.mainWhy}`
      : "YouTube left out: today's uploads are used.",
  };
}

/** The networks a clip can be sent to one at a time through Buffer. */
export const BUFFER_NETWORKS = ["tiktok", "youtube", "instagram", "threads"] as const;
export const networkName = (s: string) =>
  (
    ({
      tiktok: "TikTok",
      youtube: "YouTube",
      youtube2: "YouTube (second channel)",
      instagram: "Instagram",
      threads: "Threads",
    }) as Record<string, string>
  )[s] ?? s;
export async function sendShorts(
  env: Env,
  id: string,
  when: "queue" | "now",
  opts: { auto?: boolean; only?: string } = {},
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.vertical_key) return { ok: false, line: "That clip has no vertical version." };
  if (!r.public) return { ok: false, line: "Put the clip on the site first." };
  // With YouTube connected directly (2026-12-11, clips/youtube.ts), YouTube
  // goes up from the site in the background and Buffer keeps the rest.
  const { youtubeConnected, YOUTUBE2_PER_DAY } = await import("./youtube");
  const direct = await youtubeConnected(env);
  // The second channel (2026-12-12) takes the cuts the main channel does not.
  const second = await youtubeConnected(env, 2);
  let ytLine = "";
  const ytOnly = opts.only === "youtube" || opts.only === "youtube2";
  if ((direct || second) && (!opts.only || ytOnly)) {
    const sentTo = (() => {
      try {
        return (JSON.parse(r.buffer_sent || "[]") as Array<{ service?: string }>).map(
          (x) => x.service ?? "",
        );
      } catch {
        return [] as string[];
      }
    })();
    const sentYt = sentTo.includes("youtube") || sentTo.includes("youtube2");
    // A button pressed by hand overrides the channels' day limits and the
    // main channel's gap (2026-12-17, the author: "if i manually submit, that
    // should override any sort of limit"); hand uploads still count, so
    // autopilot waits after them. Only YouTube's own limit can refuse it.
    const hand = !opts.auto;
    const room = direct && !hand ? await mainChannelOpen(env) : null;
    const mainFull = !!room && !room.open;
    const secondFull =
      !hand && second && ((await networkDay(env)).youtube2 ?? 0) >= YOUTUBE2_PER_DAY;
    const high = (r.post_score ?? 0) + (r.post_timing ?? 0) >= YOUTUBE_MIN_SCORE;
    const pick = youtubeChannel({
      only: opts.only === "youtube2" ? 2 : opts.only === "youtube" ? 1 : null,
      sent: sentYt,
      main: direct,
      second,
      mainFull,
      secondFull,
      high,
      ...(room && !room.open ? { mainWhy: `${room.why} ${nextWords(room.nextAt)}` } : {}),
    });
    // The second channel is paced by its own lane (`autoSecondYouTube`), so
    // a clip it takes waits for its next slot unless its button was pressed.
    const later = pick.channel === 2 && opts.only !== "youtube2";
    if (pick.channel && !later) {
      const { enqueue } = await import("./jobs");
      await enqueue(
        env,
        "youtube",
        id,
        pick.channel === 2
          ? "Uploading a clip to the second YouTube channel"
          : "Uploading a clip to YouTube",
        { args: { channel: pick.channel }, page: `/admin/clips/${id}` },
      );
    }
    ytLine = later
      ? " The second YouTube channel takes it at its next free time."
      : ` ${pick.line}`;
    if (ytOnly) return { ok: !!pick.channel, line: pick.line };
  }
  // More networks connected directly (2026-12-11, clips/social.ts): with
  // "Post now to all" or autopilot, each one switched on for autopilot gets
  // the clip too, as its own background job; Instagram then skips Buffer.
  const so = await import("./social");
  const nets = await so.connectedNetworks(env);
  const igDirect = !!nets.instagram;
  if (!opts.only && when === "now") {
    const { enqueue } = await import("./jobs");
    const open = so.openNetworks(r, nets);
    const go: string[] = [];
    for (const n of open)
      if (!opts.auto || (await so.autoOn(env, n))) {
        await enqueue(env, "social", `${id}:${n}`, `Posting a clip to ${so.networkInfo(n).name}`, {
          page: `/admin/clips/${id}`,
        });
        go.push(so.networkInfo(n).name);
      }
    if (go.length) ytLine += ` Posting to ${go.join(", ")} in the background.`;
  }
  const token = (await getSecret(env, "buffer_token")).value;
  if (!token)
    return ytLine
      ? { ok: /Uploading|Posting/.test(ytLine), line: ytLine.trim() }
      : { ok: false, line: "Buffer is not connected." };
  const list = await bufferChannels(token);
  if (!list.ok) {
    const { refusedUntil } = await import("./outlets");
    return { ok: false, line: bufferSays(list.reason, refusedUntil(list.reason, Date.now())) };
  }
  // One network by button (2026-12-10), any channel Buffer has for it;
  // otherwise every short-video channel.
  const all_ = (
    opts.only
      ? list.channels.filter((ch) => ch.service === opts.only)
      : list.channels.filter(isShort)
  ).filter(
    (ch) => (!direct || ch.service !== "youtube") && (!igDirect || ch.service !== "instagram"),
  );
  // TikTok's own ceiling (2026-12-12): past it, the clip goes everywhere else.
  const tiktokFull = ((await networkDay(env)).tiktok ?? 0) >= TIKTOK_PER_DAY;
  const tiktokSent = (() => {
    try {
      return (JSON.parse(r.buffer_sent || "[]") as Array<{ service?: string }>).some(
        (x) => x.service === "tiktok",
      );
    } catch {
      return false;
    }
  })();
  if (tiktokFull && all_.some((ch) => ch.service === "tiktok")) {
    for (let i = all_.length - 1; i >= 0; i--) if (all_[i]?.service === "tiktok") all_.splice(i, 1);
    ytLine += ` TikTok left out: ${TIKTOK_PER_DAY} went up today, TikTok's own limit.`;
  } else if (tiktokSent && !opts.only)
    for (let i = all_.length - 1; i >= 0; i--) if (all_[i]?.service === "tiktok") all_.splice(i, 1);
  if (!all_.length)
    return {
      ok: /Uploading|Posting/.test(ytLine),
      line:
        ytLine.trim() && !opts.only
          ? ytLine.trim()
          : opts.only
            ? `No ${networkName(opts.only)} account is connected in Buffer.`
            : "No TikTok, YouTube or Instagram account in Buffer.",
    };
  // YouTube only while today's three are not used, and from autopilot only
  // for a cut scored YOUTUBE_MIN_SCORE or more.
  const ytFull = (await youtubeToday(env)) >= YOUTUBE_PER_DAY;
  const ytLow = !!opts.auto && (r.post_score ?? 0) + (r.post_timing ?? 0) < YOUTUBE_MIN_SCORE;
  const { shorts, note: ytNote } = shortsChannels(all_, {
    long: !fitsShort(r),
    ytFull,
    ytLow,
    ...(opts.only ? { picked: (r.clip_end ?? 0) - (r.clip_start ?? 0) } : {}),
  });
  if (!shorts.length)
    return { ok: /Uploading|Posting/.test(ytLine), line: `${ytNote}${ytLine}`.trim() };
  const url = `https://canopticon.com/clips/${id}-v.mp4`;
  // No "Video: <source>" line in posts (2026-12-16, the author: it wastes
  // characters); the source stays burned on screen and in long descriptions.
  const text = (r.post ?? r.quote ?? "").trim();
  const title = r.headline?.trim() || clipTitle(r);
  const sent: Array<{ service: string; name: string; id: string; queued?: boolean; at: string }> =
    [];
  const failed: string[] = [];
  for (const ch of shorts) {
    const input = {
      ...postInput(ch, text, url, title, (r.clip_end ?? 0) - (r.clip_start ?? 0)),
      mode: when === "queue" ? "addToQueue" : "shareNow",
    };
    const res = await postToChannel(token, input);
    if (res.ok)
      sent.push({
        service: ch.service,
        name: ch.name,
        id: res.id,
        at: new Date().toISOString(),
        ...(when === "queue" ? { queued: true } : {}),
      });
    else failed.push(`${ch.service}: ${res.reason}`);
  }
  if (sent.length) {
    // Kept beside what went out before, one entry per network.
    let before: Array<{ service?: string }> = [];
    try {
      before = JSON.parse(r.buffer_sent || "[]");
    } catch {}
    const now = new Set(sent.map((x) => x.service));
    const merged = [
      ...before.filter((x) => x.service && x.service !== "failed" && !now.has(x.service)),
      ...sent,
    ];
    await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
      JSON.stringify(merged),
      id,
    ]);
  }
  const verb = when === "queue" ? "Added to Buffer's schedule for" : "Sent to";
  return {
    ok: sent.length > 0,
    line: `${sent.length ? `${verb} ${sent.map((s) => s.service).join(", ")}.` : ""}${failed.length ? ` Failed: ${failed.join("; ")}` : ""}${ytNote}${ytLine}`.trim(),
  };
}
