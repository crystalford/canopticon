// Captions set the way film subtitles are (2026-12-09, the author: captions
// that read like a Netflix show). Parliament's live captions arrive as
// roll-up lines about 32 characters long, cut wherever the captioner's line
// ran out ("indebted Canadians another lump"). Here the lines are joined
// back into the speech and set again as whole phrases, following Netflix's
// English timed-text guide: at most two lines and 42 characters a line, one
// line when it fits, the bottom line the longer of two, a line broken after
// punctuation or before a conjunction or preposition, and never between a
// name or an article and its noun. Each caption replaces the last.

import { type Weight, textWidth } from "./look.js";

export interface TimedText {
  t0: number;
  t1: number;
  text: string;
  /** A new turn starts here (a speaker's label or ">>" in the captions). */
  brk?: boolean;
}

/** Netflix's English limits. */
export const MAX_CHARS = 42;
export const MAX_LINES = 2;
/** Netflix's shortest caption (20 frames) and the longest a phrase runs. */
export const MIN_S = 0.83;
export const MAX_S = 7;
/** A pause this long in the speech ends a caption. */
export const PAUSE_S = 0.8;

const CONJ = new Set([
  "and",
  "but",
  "or",
  "so",
  "because",
  "that",
  "which",
  "who",
  "when",
  "while",
  "if",
  "than",
  "where",
  "whether",
  "although",
]);
const PREP = new Set([
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "at",
  "from",
  "by",
  "about",
  "into",
  "over",
  "under",
  "after",
  "before",
  "against",
  "between",
]);
/** Words that belong with the word after them. */
const CLINGS = new Set([
  "a",
  "an",
  "the",
  "my",
  "your",
  "his",
  "her",
  "its",
  "our",
  "their",
  "this",
  "these",
  "those",
  "mr.",
  "mrs.",
  "ms.",
  "dr.",
  "hon.",
  "not",
  "to",
  "will",
  "would",
  "can",
  "could",
  "should",
  "must",
  "i",
  "we",
  "they",
  "he",
  "she",
  "you",
]);

const bare = (w: string) => w.toLowerCase().replace(/^[("'“‘]+|[)"'”’,.;:!?]+$/g, "");
const capital = (w: string) => /^[A-Z]/.test(w.replace(/^[("'“‘]+/, ""));

/** The fit of a line: its characters, and its width in the frame's face. */
export interface Fit {
  size: number;
  weight: Weight;
  /** The widest a line may be, in the frame's pixels. */
  px: number;
  chars?: number;
}

const fitsLine = (s: string, f: Fit) =>
  s.length <= (f.chars ?? MAX_CHARS) && textWidth(s, f.size, f.weight) <= f.px;

/** How bad it is to end a line or a caption after word i (lower is better). */
function breakCost(words: string[], i: number): number {
  const w = words[i] ?? "";
  const next = words[i + 1] ?? "";
  let cost = 0;
  if (/[.?!]["”’)]?$/.test(w)) cost -= 30;
  else if (/[,;:—–]["”’)]?$/.test(w)) cost -= 20;
  else if (CONJ.has(bare(next))) cost -= 10;
  else if (PREP.has(bare(next))) cost -= 6;
  if (CLINGS.has(bare(w))) cost += 30;
  if (capital(w) && capital(next) && !/[,.;:?!]$/.test(w) && !/['’]s$/.test(w)) cost += 25;
  // "Bank | of Canada", "Minister | of Finance": a name with "of" in it.
  if (capital(w) && /^(of|de|du)$/.test(bare(next)) && capital(words[i + 2] ?? "")) cost += 25;
  return cost;
}

/** One caption's text as one or two lines: one when it fits; else the split
 *  with the best break, the bottom line the longer, the top never one or
 *  two words. Null when it cannot be set in two lines. */
export function subtitleLines(text: string, f: Fit): string[] | null {
  return subtitleSet(text, f)?.lines ?? null;
}

/** A split this bad (a name or an article and its noun parted) means the
 *  text is too much for one caption. */
const BAD_SPLIT = 20;

/** The lines and what the split costs (0 for one line). */
export function subtitleSet(text: string, f: Fit): { lines: string[]; cost: number } | null {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return { lines: [], cost: 0 };
  const one = words.join(" ");
  if (fitsLine(one, f)) return { lines: [one], cost: 0 };
  let best: string[] | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  for (let i = 0; i < words.length - 1; i++) {
    const top = words.slice(0, i + 1).join(" ");
    const bottom = words.slice(i + 1).join(" ");
    if (!fitsLine(top, f) || !fitsLine(bottom, f)) continue;
    let cost = breakCost(words, i);
    // Bottom-heavy: a top line longer than the bottom costs more than the
    // other way round.
    const d = top.length - bottom.length;
    cost += d > 0 ? d * 1.5 : -d * 0.6;
    if (i < 2 && top.length < 12) cost += 40;
    if (cost < bestCost) {
      bestCost = cost;
      best = [top, bottom];
    }
  }
  return best ? { lines: best, cost: bestCost } : null;
}

interface Word {
  w: string;
  t0: number;
  t1: number;
  brk: boolean;
  /** The pause before this word, in seconds. */
  gap: number;
}

/** The words with times: each caption line's span shared out by length. */
function wordsOf(cues: TimedText[]): Word[] {
  const out: Word[] = [];
  let prevEnd = Number.NEGATIVE_INFINITY;
  for (const c of [...cues].sort((a, b) => a.t0 - b.t0)) {
    const ws = c.text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (!ws.length) continue;
    const total = ws.reduce((n, w) => n + w.length + 1, 0);
    let at = c.t0;
    const span = Math.max(0.05, c.t1 - c.t0);
    ws.forEach((w, k) => {
      const d = (span * (w.length + 1)) / total;
      out.push({
        w,
        t0: at,
        t1: at + d,
        brk: k === 0 && !!c.brk,
        gap: k === 0 ? c.t0 - prevEnd : 0,
      });
      at += d;
    });
    prevEnd = c.t1;
  }
  return out;
}

/** The captions as whole phrases (see the head of this file). A caption ends
 *  at a new turn, at a pause, at the end of a sentence once it has a few
 *  words, and before it would need a third line; where it must end early it
 *  ends at its best break. Each runs at least MIN_S where the next allows,
 *  and ends before the next begins. */
export function phraseCues(cues: TimedText[], f: Fit): TimedText[] {
  const words = wordsOf(cues);
  const out: TimedText[] = [];
  let cur: Word[] = [];
  const text = (ws: Word[]) => ws.map((x) => x.w).join(" ");
  const push = (ws: Word[]) => {
    const first = ws[0];
    const last = ws[ws.length - 1];
    if (first && last) out.push({ t0: first.t0, t1: last.t1, text: text(ws) });
  };
  for (const w of words) {
    if (cur.length && (w.brk || w.gap > PAUSE_S)) {
      push(cur);
      cur = [];
    }
    const next = [...cur, w];
    const set = subtitleSet(text(next), f);
    const fits = set !== null && set.cost < BAD_SPLIT;
    const long = cur.length && w.t1 - (cur[0]?.t0 ?? w.t0) > MAX_S;
    if (cur.length && (!fits || long)) {
      // End at the best break past the first third of what is held, and
      // carry the rest into the next caption.
      const held = cur.map((x) => x.w);
      const half = text(cur).length * 0.3;
      let cut = cur.length - 1;
      let bestCost = breakCost(held, cut);
      let chars = 0;
      for (let i = 0; i < cur.length - 1; i++) {
        chars += (held[i] ?? "").length + 1;
        if (chars < half) continue;
        const c = breakCost(held, i);
        if (c < bestCost) {
          bestCost = c;
          cut = i;
        }
      }
      push(cur.slice(0, cut + 1));
      cur = cur.slice(cut + 1);
    }
    cur.push(w);
    // The end of a sentence ends the caption once it holds a few words.
    if (/[.?!]["”’)]?$/.test(w.w) && text(cur).length >= 14) {
      push(cur);
      cur = [];
    }
  }
  push(cur);
  // A caption stays up at least MIN_S where the next one allows, and ends
  // before the next begins.
  for (let i = 0; i < out.length; i++) {
    const c = out[i] as TimedText;
    const next = out[i + 1];
    const limit = next ? next.t0 - 0.04 : c.t1 + MIN_S;
    if (c.t1 - c.t0 < MIN_S) c.t1 = Math.min(limit, c.t0 + MIN_S);
    if (next && c.t1 > next.t0 - 0.04) c.t1 = Math.max(c.t0 + 0.3, next.t0 - 0.04);
  }
  return out.filter((c) => c.t1 > c.t0 && c.text);
}
