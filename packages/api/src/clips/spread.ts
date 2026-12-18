/** Spreading a lane's posts (2026-12-09, after a review of what went out):
 *  a cut that mostly repeats one already posted on the lane is skipped (the
 *  editor makes one moment as a clip, an exchange and a thread), and a story
 *  gets one post a day on a lane (story-first since 2026-12-18), never two
 *  in a row, so one running story cannot fill the day. Pure: the lanes in queue.ts read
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
  /** On one of the stories every outlet is on right now (bigtoday.ts), or
   *  one people are watching or searching for in large numbers (demand.ts). */
  wave?: boolean;
  /** Its posting score, for a story's second post (story-first, below). */
  score?: number | null | undefined;
}

/** Something already posted (or queued by hand) on the lane. */
export interface LanePast {
  story: string | null;
  spans: Span[];
  /** When it went, or goes, in ms. */
  at: number;
  /** Its posting score, when known. */
  score?: number | null | undefined;
}

/** Story-first (2026-12-18, the author: "if there are five really killer
 *  stories in one day … all five should be covered … that doesn't mean we
 *  need 10 clips of that … just the 5 clips … the best segments on it"):
 *  each network gets one post per story a day, so the day's stories set how
 *  many go out. A story may have a second post only when that cut is
 *  stronger than the one already out (a better clip came later), or when
 *  the story is one everyone is on or watching and the cut scores
 *  SECOND_MIN_SCORE or more. Never two in a row. Before 18 December a story
 *  had two a day, three on the wave, under a daily count per network. */
export const STORY_PER_DAY = 1;
/** The most a story may have on one network in one Ottawa day. */
export const WAVE_STORY_PER_DAY = 2;
/** A big story's second cut must score this much. */
export const SECOND_MIN_SCORE = 8;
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
 *  is the first cut whose story may have another post today (story-first,
 *  above) and differs from the post before it. Cuts held back by those
 *  rules, and everything past today's slots, follow in `later`, in the
 *  lane's order. */
export function arrange<T extends LaneCand>(
  cands: T[],
  past: LanePast[],
  dayStart: number,
  slots: number,
): { order: T[]; later: Set<string> } {
  const today = past.filter((p) => p.at >= dayStart).sort((a, b) => a.at - b.at);
  const count = new Map<string, number>();
  const best = new Map<string, number>();
  const note = (k: string, score: number | null | undefined) => {
    count.set(k, (count.get(k) ?? 0) + 1);
    best.set(k, Math.max(best.get(k) ?? 0, score ?? 0));
  };
  for (const p of today) {
    const k = key(p.story);
    if (k) note(k, p.score);
  }
  let prev = key(today.at(-1)?.story ?? null);
  const kept: T[] = [];
  for (const c of cands) {
    if (past.some((p) => repeats(c.spans, p.spans))) continue;
    if (kept.some((k) => repeats(c.spans, k.spans))) continue;
    kept.push(c);
  }
  const mayGo = (c: T) => {
    const k = key(c.story);
    if (!k) return true;
    if (k === prev) return false;
    const n = count.get(k) ?? 0;
    if (n < STORY_PER_DAY) return true;
    if (n >= WAVE_STORY_PER_DAY) return false;
    const s = c.score ?? 0;
    return s > (best.get(k) ?? 0) || (!!c.wave && s >= SECOND_MIN_SCORE);
  };
  const chosen: T[] = [];
  let pool = kept;
  while (chosen.length < slots) {
    const i = pool.findIndex(mayGo);
    if (i < 0) break;
    const c = pool[i] as T;
    chosen.push(c);
    pool = pool.filter((_, j) => j !== i);
    const k = key(c.story);
    if (k) note(k, c.score);
    prev = k;
  }
  return { order: [...chosen, ...pool], later: new Set(pool.map((c) => c.id)) };
}
