// Making a vertical fit YouTube Shorts (2026-12-26, the author: "even though i
// uploaded the vertical video recently, it went to the normal video instead of
// the shorts. so shorts should be cut basically at the youtube requirement").
// A square or vertical video of three minutes or less is a Short; past that it
// is an ordinary video (support.google.com/youtube/answer/15424877). A clip that
// runs just over is made to fit without losing a word: first with
// less air after the last word, then with its long pauses shortened. One that
// still runs over stays whole. No clip carries a closing card any more (the
// same day, the author: "remove the closing card from future clips also").

export const SHORT_LIMIT_S = 180;
/** The longest video each network takes through Buffer (2026-12-29; Buffer's
 *  help pages: Reels to 15 minutes, TikTok to 10, Threads to 5). A Short's
 *  three minutes for any not here. */
export const BUFFER_MAX_S: Record<string, number> = {
  tiktok: 600,
  instagram: 900,
  threads: 300,
  facebook: 1200,
  linkedin: 600,
};
/** Whether Buffer's channel for a network takes one this long. Pure. */
export const bufferTakes = (net: string, seconds: number | null): boolean =>
  (seconds ?? 0) <= (BUFFER_MAX_S[net] ?? SHORT_LIMIT_S);
/** What is aimed at: the limit less a frame or two and the file's own rounding. */
export const SHORT_TARGET_S = 179.3;
/** The closing card on verticals made before 26 December 2026, whose length was
 *  not kept. */
export const CARD_S = 1.6;
/** How far over a clip may run and still be tried. */
export const SHORT_ROOM_S = 25;
/** Air always left after the last word. */
const LEAST_AIR_S = 0.4;

type Seg = { start_s: number; duration_s: number };
export interface Fit<T extends Seg> {
  segs: T[];
  tighten: boolean;
  /** It is being made to fit, so what comes back has to be checked. */
  fitting: boolean;
  /** How long the file will run, before any pause is taken out. */
  seconds: number;
}

/** How to cut a vertical. `held` is what still cards add. Pure. */
export function fitShort<T extends Seg>(segs: T[], cues: Array<{ t1?: number }>, held = 0): Fit<T> {
  const total = segs.reduce((n, s) => n + s.duration_s, 0) + held;
  const whole = {
    segs,
    tighten: false,
    fitting: false,
    seconds: total,
  };
  if (total <= SHORT_TARGET_S || total > SHORT_TARGET_S + SHORT_ROOM_S) return whole;
  let over = total - SHORT_TARGET_S;
  // Air after the last caption, which the cut leaves on purpose.
  const last = Math.max(0, ...cues.map((c) => Number(c.t1) || 0));
  const air = last > 0 ? total - held - last : 0;
  const trim = Math.max(0, Math.min(over, air - LEAST_AIR_S));
  const end = segs.length - 1;
  const cut = segs.map((s, i) => (i === end ? { ...s, duration_s: s.duration_s - trim } : s));
  over -= trim;
  return {
    segs: cut,
    tighten: over > 0.01,
    fitting: true,
    seconds: total - trim,
  };
}

/** What a clip's vertical runs to: measured when it was made, else its length
 *  and the closing card it was made with. */
export const verticalSeconds = (r: {
  clip_start: number | null;
  clip_end: number | null;
  vertical_s?: number | null;
}): number => r.vertical_s ?? (r.clip_end ?? 0) - (r.clip_start ?? 0) + CARD_S;

/** Whether YouTube will take it as a Short. Before there is a vertical, a clip
 *  of three minutes or less will be made to fit. */
export function fitsShort(r: {
  clip_start: number | null;
  clip_end: number | null;
  vertical_key?: string | null;
  vertical_s?: number | null;
}): boolean {
  return r.vertical_key
    ? verticalSeconds(r) <= SHORT_LIMIT_S
    : (r.clip_end ?? 0) - (r.clip_start ?? 0) <= SHORT_LIMIT_S;
}

/** One made before this that runs over by little enough to be made again. */
export const couldFit = (r: Parameters<typeof fitsShort>[0]): boolean =>
  !!r.vertical_key &&
  r.vertical_s == null &&
  !fitsShort(r) &&
  (r.clip_end ?? 0) - (r.clip_start ?? 0) <= SHORT_TARGET_S + SHORT_ROOM_S;

/** The same test in SQL, over clip_moments. */
export const FITS_SHORT_SQL = `COALESCE(vertical_s, COALESCE(clip_end, 0) - COALESCE(clip_start, 0) + ${CARD_S}) <= ${SHORT_LIMIT_S}`;
