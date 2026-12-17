/** Catching up, with today's news first (2026-12-16, the author, with the
 *  lanes full after the G20 downloads came in late: "optimize the counts
 *  amounts of sharing so that we can 'catch up' and still be able to deliver
 *  todays news … prioritize todays when it is released, whereas others are
 *  on the schedule"; then, the same morning: work out the backlog against
 *  what is still to come today, "wipe the slate", and get back to video on
 *  demand, "as soon as we get them, we basically release them").
 *
 *  - **Today's news goes out as it is cut.** A fresh cut (recorded today, or
 *    recorded yesterday and cut in the last FRESH_HOURS, an evening's event
 *    cut overnight) is first in every lane, goes FRESH_GAP_MIN after the last
 *    post on that network (the minute job looks for one, so it does not wait
 *    for the half-hourly check), past the pace up to the day's top, and until
 *    midnight (`LATE_UNTIL`).
 *  - **The backlog is cleared by the afternoon.** Older cuts fill the pace as
 *    before. When more wait than the pace has left, the day is raised up to
 *    the top (CATCH_UP times the pace, never past the network's own ceiling),
 *    less the cuts expected still to come today (from the last week at this
 *    hour, `expected`), and the backlog is spread to finish by CLEAR_BY
 *    (3 pm), never closer than MIN_GAP_MIN; what is left after 3 pm goes on
 *    to 11 pm.
 *
 *  Pure: no database, no clock of its own. The main YouTube channel keeps
 *  its own three a day and three hours apart (queue.ts `mainChannelOpen`). */

/** How far a backlog may raise a day: this many times the pace. */
export const CATCH_UP = 2;
/** A cut recorded yesterday counts as today's news this long after it is cut. */
export const FRESH_HOURS = 12;
/** Never closer than this between two backlog posts on one network. */
export const MIN_GAP_MIN = 60;
/** Today's news goes this long after the network's last post, a lead too. */
export const FRESH_GAP_MIN = 20;
/** Kept for X's lane and older callers: a lead's gap. */
export const LEAD_GAP_MIN = FRESH_GAP_MIN;
/** The backlog is spread to be gone by this Ottawa time. */
export const CLEAR_BY = "15:00";
/** Today's news may still go out until this Ottawa time. */
export const LATE_UNTIL = "23:59";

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
  /** Fresh cuts this network is expected to take later today. */
  expected?: number;
  /** The pace's own gap, in minutes. */
  baseGap: number;
  now: number;
  /** The posting hours today, as times. */
  from: number;
  until: number;
  /** When the backlog should be gone (CLEAR_BY today), as a time. */
  clearBy?: number;
}): Room {
  if (o.perDay <= 0) return { cap: 0, top: 0, gapMin: o.baseGap, freshGapMin: o.baseGap };
  const top = Math.max(o.perDay, Math.min(o.ceiling, Math.ceil(o.perDay * CATCH_UP)));
  const start = Math.max(o.now, o.from);
  const minutesLeft = Math.max(0, (o.until - start) / 60_000);
  // Posts the rest of the day can hold at the closest gap, under the top.
  const slots = Math.min(top - o.postedToday, Math.floor(minutesLeft / MIN_GAP_MIN) + 1);
  // Older cuts fill the pace and no more (2026-12-17: the day was raised to
  // clear a backlog, and the backlog stayed; cuts now leave the lines a day
  // after they were cut, queue.ts KEEP_HOURS). Only today's news goes past
  // the pace, up to the top.
  const paceLeft = Math.max(0, Math.min(slots, o.perDay - o.postedToday));
  const take = Math.min(o.backlog, paceLeft);
  const cap = o.postedToday + take;
  let gapMin = o.baseGap;
  if (take > 0) {
    // Spread over the hours left, at the pace's own gap or closer late in the day.
    const spread = Math.floor(minutesLeft / take);
    gapMin = Math.min(o.baseGap, Math.max(MIN_GAP_MIN, spread));
  }
  return { cap, top, gapMin, freshGapMin: Math.min(FRESH_GAP_MIN, o.baseGap) };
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
  T extends {
    day: string;
    fresh?: boolean | undefined;
    lead?: number | boolean | undefined;
    first?: boolean | undefined;
  },
>(cands: T[], score: (c: T) => number | null | undefined, today: string): T[] {
  const lead = (c: T) =>
    c.first || (c.day === today && (c.lead === 1 || c.lead === true)) ? 1 : 0;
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
): { limit: number; gapMin: number; fresh: boolean } {
  if (c.lead)
    return { limit: room.top, gapMin: Math.min(leadGapMin, room.freshGapMin), fresh: true };
  return c.fresh
    ? { limit: room.top, gapMin: room.freshGapMin, fresh: true }
    : { limit: room.cap, gapMin: room.gapMin, fresh: false };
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
  o: {
    postedToday: number;
    last: number | null;
    now: number;
    from: number;
    until: number;
    /** Today's news may go until this time (LATE_UNTIL), else `until`. */
    lateUntil?: number;
  },
  slackMin = 5,
  leadGapMin = LEAD_GAP_MIN,
): Map<string, number | null> {
  // The backlog goes at the half-hourly check; today's news at the next
  // minute (the minute job releases it).
  const check = (t: number) => Math.ceil(t / 1_800_000) * 1_800_000;
  const minute = (t: number) => Math.ceil(t / 60_000) * 60_000;
  const out = new Map<string, number | null>();
  let n = o.postedToday;
  let last = o.last;
  for (const c of order) {
    if (held.has(c.id)) {
      out.set(c.id, null);
      continue;
    }
    const s = slotFor(room, c, leadGapMin);
    if (n >= s.limit) {
      out.set(c.id, null);
      continue;
    }
    const at = Math.max(o.now, o.from, last === null ? 0 : last + (s.gapMin - slackMin) * 60_000);
    const t = s.fresh ? minute(at) : check(at);
    if (t > (s.fresh ? (o.lateUntil ?? o.until) : o.until)) {
      out.set(c.id, null);
      continue;
    }
    out.set(c.id, t);
    last = t;
    n++;
  }
  return out;
}
