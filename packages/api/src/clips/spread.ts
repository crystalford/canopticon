/** Spreading a lane's posts (2026-12-09, after a review of what went out):
 *  a cut that mostly repeats one already posted on the lane is skipped (the
 *  editor makes one moment as a clip, an exchange and a thread), and a story
 *  gets at most STORY_PER_DAY posts a day on a lane, never two in a row, so
 *  one running story cannot fill the day. Pure: the lanes in queue.ts read
 *  the rows and call `arrange`. */

/** A stretch of a recording: which recording, and its caption times. */
export interface Span {
  source: string;
  from: number;
  to: number;
}

/** A cut waiting in a lane, in the lane's order. */
export interface LaneCand {
  id: string;
  story: string | null;
  spans: Span[];
  /** On one of the stories every outlet is on right now (bigtoday.ts). */
  wave?: boolean;
}

/** Something already posted (or queued by hand) on the lane. */
export interface LanePast {
  story: string | null;
  spans: Span[];
  /** When it went, or goes, in ms. */
  at: number;
}

/** Posts a story may have on one lane in one Ottawa day. */
/** Two posts a story a day on each network since the drip (2026-12-13; it
 *  had been one at three posts a day, after five Stellantis clips in one day
 *  had taken the feed). */
export const STORY_PER_DAY = 2;
/** A story every outlet is on right now may have three (2026-12-13, the
 *  author: ride the wave while it lasts), still never two in a row. */
export const WAVE_STORY_PER_DAY = 3;
/** Two cuts are one when they share this much of the shorter one. */
export const REPEAT_SHARE = 0.5;

/** A row's stretches: its segments when it has them, else its one stretch. */
export function spansOf(r: {
  source_id: string;
  start_s: number;
  end_s: number;
  segments?: string | null;
}): Span[] {
  if (r.segments) {
    try {
      const segs = JSON.parse(r.segments) as Array<{ from?: number; to?: number; source?: string }>;
      const out = segs
        .filter((s) => typeof s.from === "number" && typeof s.to === "number")
        .map((s) => ({
          source: s.source || r.source_id,
          from: s.from as number,
          to: s.to as number,
        }));
      if (out.length) return out;
    } catch {
      // fall through to the row's own stretch
    }
  }
  return [{ source: r.source_id, from: r.start_s, to: r.end_s }];
}

const length = (s: Span[]) => s.reduce((n, x) => n + Math.max(0, x.to - x.from), 0);

/** Whether two cuts are mostly the same footage. */
export function repeats(a: Span[], b: Span[]): boolean {
  let shared = 0;
  for (const x of a)
    for (const y of b)
      if (x.source === y.source)
        shared += Math.max(0, Math.min(x.to, y.to) - Math.max(x.from, y.from));
  const shorter = Math.min(length(a), length(b));
  return shorter > 0 && shared / shorter >= REPEAT_SHARE;
}

const key = (s: string | null) => (s ? s.trim().toLowerCase() : null);

/** The lane's order once spread: repeats of what went out (or of a cut
 *  ahead of it) are dropped; then, for the `slots` posts left today, each
 *  is the first cut whose story has fewer than STORY_PER_DAY posts today
 *  and differs from the post before it. Cuts held back by those rules, and
 *  everything past today's slots, follow in `later`, in the lane's order. */
export function arrange<T extends LaneCand>(
  cands: T[],
  past: LanePast[],
  dayStart: number,
  slots: number,
): { order: T[]; later: Set<string> } {
  const today = past.filter((p) => p.at >= dayStart).sort((a, b) => a.at - b.at);
  const count = new Map<string, number>();
  for (const p of today) {
    const k = key(p.story);
    if (k) count.set(k, (count.get(k) ?? 0) + 1);
  }
  let prev = key(today.at(-1)?.story ?? null);
  const kept: T[] = [];
  for (const c of cands) {
    if (past.some((p) => repeats(c.spans, p.spans))) continue;
    if (kept.some((k) => repeats(c.spans, k.spans))) continue;
    kept.push(c);
  }
  const chosen: T[] = [];
  let pool = kept;
  while (chosen.length < slots) {
    const i = pool.findIndex((c) => {
      const k = key(c.story);
      const most = c.wave ? WAVE_STORY_PER_DAY : STORY_PER_DAY;
      return !k || ((count.get(k) ?? 0) < most && k !== prev);
    });
    if (i < 0) break;
    const c = pool[i] as T;
    chosen.push(c);
    pool = pool.filter((_, j) => j !== i);
    const k = key(c.story);
    if (k) count.set(k, (count.get(k) ?? 0) + 1);
    prev = k;
  }
  return { order: [...chosen, ...pool], later: new Set(pool.map((c) => c.id)) };
}
