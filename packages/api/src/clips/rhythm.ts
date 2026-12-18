/** Each network's rhythm (2026-12-18, the plan "The clipper, rebuilt as one
 *  system": step 1, Post). After a long interview's cuts went to TikTok five
 *  in an hour, the author asked for posting to stop over- and
 *  under-shooting. A dozen rules had each been able to change when a clip
 *  posted (catch-up, release on arrival, a raised day, a lead's or a
 *  wave's shorter gap); now one thing does: each network's own rhythm, set
 *  on the Clips page.
 *
 *  - **A gap between posts**, counted from that network's last post, posts
 *    made by hand included.
 *  - **Posting hours**, Ottawa time.
 *  - **The lowest score it takes** (read by the lanes, not here).
 *
 *  The most a network posts in a day follows from them: its hours divided
 *  by its gap, never past the network's own ceiling (TikTok's 15). A slow
 *  day leaves a slot empty; a busy day changes which clip fills it, never
 *  how many go. Today's news goes to the front of the line (`laneOrder`)
 *  and never shortens the gap.
 *
 *  Pure: no database, no clock of its own. */

/** A cut recorded yesterday counts as today's news this long after it is cut. */
export const FRESH_HOURS = 12;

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

/** Points a fresh cut is ranked up by in its line: today's 7 goes beside
 *  an older 8, an older 9 still goes ahead of it. */
export const FRESH_BONUS = 1;

/** A line's order: today's leads (and a network's own first names, the
 *  Poilievre clips on TikTok), then by posting score with FRESH_BONUS for
 *  today's news, fresh first on a tie, then the newest day; otherwise the
 *  line's own order (a stable sort). */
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

/** "HH:MM" as minutes after midnight, or null. */
export function minutesOf(hm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h <= 24 && mi < 60 && h * 60 + mi <= 24 * 60 ? h * 60 + mi : null;
}

/** The most a rhythm posts in a day: its hours divided by its gap (a post
 *  at the start of the hours, then one each gap while the hours last),
 *  never past `ceiling`. 0 when the gap is 0 (off). */
export function postsADay(
  r: { gapMin: number; from: string; until: string },
  ceiling = 99,
): number {
  if (r.gapMin <= 0) return 0;
  const a = minutesOf(r.from);
  const b = minutesOf(r.until);
  if (a === null || b === null || b <= a) return 0;
  return Math.max(1, Math.min(ceiling, Math.floor((b - a) / r.gapMin)));
}

/** A line's day as times: each clip in order gets the half-hourly check at
 *  or after the network's next free time, one gap apart, while the day's
 *  count and the posting hours last; the rest wait (null). Used by every
 *  line's schedule on the Clips page. */
export function schedule<T extends { id: string }>(
  order: T[],
  held: Set<string>,
  o: {
    /** The most this network posts today. */
    cap: number;
    gapMin: number;
    postedToday: number;
    last: number | null;
    now: number;
    /** The posting hours today, as times. */
    from: number;
    until: number;
  },
  slackMin = 5,
): Map<string, number | null> {
  const check = (t: number) => Math.ceil(t / 1_800_000) * 1_800_000;
  const out = new Map<string, number | null>();
  let n = o.postedToday;
  let last = o.last;
  for (const c of order) {
    if (held.has(c.id) || n >= o.cap) {
      out.set(c.id, null);
      continue;
    }
    const t = check(
      Math.max(o.now, o.from, last === null ? 0 : last + (o.gapMin - slackMin) * 60_000),
    );
    if (t > o.until) {
      out.set(c.id, null);
      continue;
    }
    out.set(c.id, t);
    last = t;
    n++;
  }
  return out;
}
