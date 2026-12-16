/** Catching up, with today's news first (2026-12-16, the author, with the
 *  lanes full after the G20 downloads came in late: "optimize the counts
 *  amounts of sharing so that we can 'catch up' and still be able to deliver
 *  todays news … prioritize todays when it is released, whereas others are
 *  on the schedule").
 *
 *  Every network keeps its pace (posts a day, spread over the posting
 *  hours). Two things change it for the day:
 *
 *  - **Today's news goes first and sooner.** A fresh cut (recorded today, or
 *    recorded yesterday and cut in the last FRESH_HOURS, an evening's event
 *    cut overnight) is first in every lane, may go half a gap after the last
 *    post (never under LEAD_GAP_MIN), and may go past the pace up to the
 *    day's top.
 *  - **The backlog catches up.** When more older cuts wait than the rest of
 *    the day's pace holds, the day is raised toward the top (CATCH_UP times
 *    the pace, never past the network's own ceiling), FRESH_ROOM posts are
 *    kept free for today's news, and the posts left are spread over the
 *    hours left, never closer than MIN_GAP_MIN.
 *
 *  Pure: no database, no clock of its own. The main YouTube channel keeps
 *  its own three a day and three hours apart (queue.ts `mainChannelOpen`). */

/** How far a backlog may raise a day: this many times the pace. */
export const CATCH_UP = 1.5;
/** Posts of the raised day kept free for today's cuts. */
export const FRESH_ROOM = 1;
/** A cut recorded yesterday counts as today's news this long after it is cut. */
export const FRESH_HOURS = 12;
/** Never closer than this between two posts on one network (catching up). */
export const MIN_GAP_MIN = 60;
/** Never closer than this after the last post for a fresh cut (a lead's own gap). */
export const LEAD_GAP_MIN = 30;

export interface Room {
  /** Posts today the backlog may fill. */
  cap: number;
  /** Posts today a fresh cut may fill. */
  top: number;
  /** Minutes between posts from the backlog. */
  gapMin: number;
  /** Minutes after the last post before a fresh cut may go. */
  freshGapMin: number;
}

export function dayRoom(o: {
  /** The network's pace: posts a day. */
  perDay: number;
  /** The network's own limit (TikTok's 15), else the pace's bound. */
  ceiling: number;
  postedToday: number;
  /** Older cuts waiting that the spread rules would let go today. */
  backlog: number;
  /** The pace's own gap, in minutes. */
  baseGap: number;
  now: number;
  /** The posting hours today, as times. */
  from: number;
  until: number;
}): Room {
  if (o.perDay <= 0) return { cap: 0, top: 0, gapMin: o.baseGap, freshGapMin: o.baseGap };
  const top = Math.max(o.perDay, Math.min(o.ceiling, Math.ceil(o.perDay * CATCH_UP)));
  const want = o.postedToday + o.backlog;
  const cap = Math.max(o.perDay, Math.min(top - FRESH_ROOM, want));
  const left = cap - o.postedToday;
  let gapMin = o.baseGap;
  // Enough waiting to fill the day: share the hours left among the posts left.
  if (left > 0 && o.backlog >= left) {
    const minutes = Math.max(0, (o.until - Math.max(o.now, o.from)) / 60_000);
    gapMin = Math.min(o.baseGap, Math.max(MIN_GAP_MIN, Math.floor(minutes / left)));
  }
  const freshGapMin = Math.max(LEAD_GAP_MIN, Math.min(gapMin, Math.floor(o.baseGap / 2)));
  return { cap, top, gapMin, freshGapMin };
}

/** "YYYY-MM-DD HH:MM:SS" (SQLite's CURRENT_TIMESTAMP, UTC) for a time. */
export const sqlTime = (t: number) => new Date(t).toISOString().slice(0, 19).replace("T", " ");

/** Whether a cut is today's news. */
export function isFresh(
  c: { day: string; cut_at?: string | null },
  today: string,
  yesterday: string,
  now: number,
): boolean {
  if (c.day === today) return true;
  if (c.day !== yesterday || !c.cut_at) return false;
  return c.cut_at >= sqlTime(now - FRESH_HOURS * 3600_000);
}

/** Points a fresh cut is ranked up by in its lane: today's 7 goes beside
 *  an older 8, an older 9 still goes ahead of it. */
export const FRESH_BONUS = 1;

/** A lane's order (2026-12-16): today's leads, then by posting score with
 *  FRESH_BONUS for today's news, fresh first on a tie, then the newest day;
 *  otherwise the lane's own order (a stable sort). The live check showed the
 *  newest-day-first order sending today's 7s ahead of the G20's 9s, which
 *  then aged out. */
export function laneOrder<
  T extends { day: string; fresh?: boolean | undefined; lead?: number | boolean | undefined },
>(cands: T[], score: (c: T) => number | null | undefined, today: string): T[] {
  const lead = (c: T) => (c.day === today && (c.lead === 1 || c.lead === true) ? 1 : 0);
  const rank = (c: T) => (score(c) ?? 0) + (c.fresh ? FRESH_BONUS : 0);
  return [...cands].sort(
    (a, b) =>
      lead(b) - lead(a) ||
      rank(b) - rank(a) ||
      Number(!!b.fresh) - Number(!!a.fresh) ||
      b.day.localeCompare(a.day),
  );
}

/** The limit and gap for one cut given the day's room. */
export function slotFor(
  room: Room,
  c: { fresh?: boolean | undefined; lead?: boolean | undefined },
  leadGapMin = LEAD_GAP_MIN,
): { limit: number; gapMin: number } {
  if (c.lead) return { limit: room.top, gapMin: leadGapMin };
  return c.fresh
    ? { limit: room.top, gapMin: room.freshGapMin }
    : { limit: room.cap, gapMin: room.gapMin };
}

/** A lane's day as times: each cut in order gets the half-hourly check at
 *  or after its earliest time, while its limit allows; the rest wait for
 *  tomorrow (null). Used by every lane's schedule on the Clips page. */
export function schedule<
  T extends { id: string; fresh?: boolean | undefined; lead?: boolean | undefined },
>(
  order: T[],
  held: Set<string>,
  room: Room,
  o: { postedToday: number; last: number | null; now: number; from: number; until: number },
  slackMin = 5,
  leadGapMin = LEAD_GAP_MIN,
): Map<string, number | null> {
  const check = (t: number) => Math.ceil(t / 1_800_000) * 1_800_000;
  const out = new Map<string, number | null>();
  let n = o.postedToday;
  let last = o.last;
  let done = false;
  for (const c of order) {
    if (done || held.has(c.id)) {
      out.set(c.id, null);
      continue;
    }
    const s = slotFor(room, c, leadGapMin);
    if (n >= s.limit) {
      out.set(c.id, null);
      continue;
    }
    const t = check(
      Math.max(o.now, o.from, last === null ? 0 : last + (s.gapMin - slackMin) * 60_000),
    );
    if (t > o.until) {
      out.set(c.id, null);
      done = true;
      continue;
    }
    out.set(c.id, t);
    last = t;
    n++;
  }
  return out;
}
