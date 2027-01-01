// One recording, cut into the parts it was made for (2026-12-26, the author:
// he sets up his camera, holds his phone, and will "basically read it ish, or
// just have it as my notes", all in one go; "the system sort of edits it").
// So nothing here needs the words as written: the recording is cut into
// phrases where he pauses, and the phrases are shared out among the parts in
// their order, each to the part whose words it has most of, changing part
// where he left a gap. Said twice, the last time counts. Code only, no model.

import type { Word } from "./align";
import { CLOSING_AIR_S, lineWords, startsOf } from "./commentary";

/** A stretch of the recording. */
export interface Span {
  from: number;
  to: number;
}

interface Tok {
  tok: string;
  t0: number;
  t1: number;
}

interface Phrase {
  toks: Tok[];
  t0: number;
  t1: number;
  /** The quiet before it. */
  gap: number;
}

const SMALL = new Set(
  "a an and are as at be been but by can do for from had has have he her his i if in is it its just me my no not of on or our she so that the their them then there they this to too up us was we were what when which who will with would you your".split(
    " ",
  ),
);

/** Said between parts, to himself or the camera. */
const ASIDE =
  /^(ok|okay|alright|all right|right|so|um|uh|next|next one|next part|again|one more time|let me do that again|sorry|and cut|cut|done|that s it|thats it|take \w+|part \w+|number \w+|clip \w+)( (ok|okay|so|um|uh|next|again|one|two|three|four|five|six|seven|eight|nine|ten|\d+))*$/;

/** A pause this long ends a phrase; one this long inside a part is cut out. */
export const PHRASE_GAP_S = 0.55;
export const DEAD_AIR_S = 1.3;
/** The longest one stretch may run (the cutter's own limit is 300). */
const MAX_SPAN_S = 290;

export function phrasesOf(words: Word[]): Phrase[] {
  const out: Phrase[] = [];
  let cur: Tok[] = [];
  let last = 0;
  let stop = false;
  const flush = () => {
    const a = cur[0];
    const z = cur[cur.length - 1];
    if (a && z) out.push({ toks: cur, t0: a.t0, t1: z.t1, gap: a.t0 - last });
    if (z) last = z.t1;
    cur = [];
  };
  for (const w of words) {
    const toks = lineWords(w.word).map((tok) => ({ tok, t0: w.start, t1: w.end }));
    if (!toks.length) continue;
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.t1 > PHRASE_GAP_S || (stop && w.start - prev.t1 > 0.2))) flush();
    cur.push(...toks);
    stop = /[.?!]["”’']?$/.test(w.word.trim());
  }
  flush();
  return out;
}

const isAside = (p: Phrase) => p.toks.length <= 7 && ASIDE.test(p.toks.map((t) => t.tok).join(" "));

/** Each part's stretch of the recording, or null where it was not said. A
 *  part with no words written ("I'll just talk") takes what fits no other. */
export function shareOut(says: string[], words: Word[]): Array<Span | null> {
  const n = says.length;
  const P = phrasesOf(words);
  if (!n || !P.length) return says.map(() => null);
  const lines = says.map(lineWords);
  const sets = lines.map((l) => new Set(l));
  const held = new Map<string, number>();
  for (const s of sets) for (const t of s) held.set(t, (held.get(t) ?? 0) + 1);
  const weight = (t: string) => (SMALL.has(t) ? 0.12 : 1) / (held.get(t) ?? 1);
  const score = (p: Phrase, k: number) => {
    const line = sets[k];
    if (!line?.size) return isAside(p) ? 0 : 0.4;
    let v = 0;
    for (const t of new Set(p.toks.map((x) => x.tok))) if (line.has(t)) v += weight(t);
    return v;
  };

  // The best sharing-out, phrase by phrase: stay on this part, or go on to a
  // later one, which a longer pause makes likelier.
  const best: number[][] = [];
  const from: number[][] = [];
  P.forEach((p, i) => {
    const row: number[] = [];
    const came: number[] = [];
    for (let k = 0; k < n; k++) {
      let v = i === 0 ? 0 : (best[i - 1]?.[k] ?? 0);
      let c = k;
      if (i > 0)
        for (let q = 0; q < k; q++) {
          const w = (best[i - 1]?.[q] ?? 0) + Math.min(3, Math.max(0, p.gap)) * 0.25;
          if (w > v) {
            v = w;
            c = q;
          }
        }
      row.push(v + score(p, k));
      came.push(c);
    }
    best.push(row);
    from.push(came);
  });
  const mine: Phrase[][] = says.map(() => []);
  let k = 0;
  const end = best[P.length - 1] ?? [];
  for (let q = 1; q < n; q++) if ((end[q] ?? 0) > (end[k] ?? 0)) k = q;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    if (p) mine[k]?.unshift(p);
    k = from[i]?.[k] ?? k;
  }

  return mine.map((ps, x) => {
    const line = lines[x] ?? [];
    let own = ps;
    if (line.length) {
      // What he said around it that has none of its words, off the ends, when
      // it is an aside or stands well apart.
      const has = (p: Phrase | undefined) => !!p && score(p, x) > 0.3;
      const loose = (p: Phrase, next: number) => !has(p) && (isAside(p) || next > 2);
      while (own.length && own[0] && loose(own[0], own[1]?.gap ?? 9)) own = own.slice(1);
      while (own.length) {
        const z = own[own.length - 1];
        if (!z || !loose(z, z.gap)) break;
        own = own.slice(0, -1);
      }
      const said = new Set(own.flatMap((p) => p.toks.map((t) => t.tok)));
      const want = [...new Set(line)].filter((t) => !SMALL.has(t));
      const hit = want.filter((t) => said.has(t)).length;
      if (!own.length || hit < Math.min(3, Math.max(1, Math.ceil(want.length * 0.25)))) return null;
    } else {
      while (own[0] && isAside(own[0])) own = own.slice(1);
      while (own.length && isAside(own[own.length - 1] as Phrase)) own = own.slice(0, -1);
      if (!own.length) return null;
    }
    let toks = own.flatMap((p) => p.toks);
    if (line.length >= 4) {
      // Started again: from the last start that still says most of it.
      const want = new Set(line.filter((t) => !SMALL.has(t)));
      const cover = (ts: Tok[]) =>
        new Set(ts.filter((t) => want.has(t.tok)).map((t) => t.tok)).size;
      const all = cover(toks);
      const again = startsOf(line, toks)
        .filter((j) => j > 0 && cover(toks.slice(j)) >= all * 0.7)
        .pop();
      if (again !== undefined) toks = toks.slice(again);
    }
    const a = toks[0];
    const z = toks[toks.length - 1];
    if (!a || !z || z.t1 - a.t0 < 0.5) return null;
    return { from: a.t0, to: z.t1 };
  });
}

/** A part's stretch as it is cut: a breath kept at each end, long silences
 *  inside taken out, and never into the words on either side. */
export function cutSpans(
  span: Span,
  words: Word[],
  last = false,
  /** The breath before and after, and after the last line of a video. */
  breath: [number, number, number] = [0.2, 0.4, CLOSING_AIR_S],
): Span[] {
  const inside = words.filter((w) => w.start >= span.from - 0.01 && w.end <= span.to + 0.01);
  const before = words.filter((w) => w.end <= span.from - 0.01).pop();
  const after = words.find((w) => w.start >= span.to - 0.01 && !inside.includes(w));
  const start = Math.max(0, span.from - breath[0], (before?.end ?? -1) + 0.02);
  const air = last ? breath[2] : breath[1];
  const stop = Math.max(span.to + 0.05, Math.min(span.to + air, (after?.start ?? 1e9) - 0.05));
  const out: Span[] = [];
  let from = start;
  for (let i = 1; i < inside.length; i++) {
    const a = inside[i - 1];
    const b = inside[i];
    if (!a || !b) continue;
    if (b.start - a.end > DEAD_AIR_S || b.end - from > MAX_SPAN_S) {
      const pad = Math.min(0.35, (b.start - a.end) / 2);
      out.push({ from, to: a.end + pad });
      from = b.start - pad;
    }
  }
  out.push({ from, to: stop });
  return out.filter((s) => s.to - s.from > 0.25);
}
