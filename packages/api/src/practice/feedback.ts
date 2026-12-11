// Feedback on a spoken take (2026-12-10, the author: public speaking is "the
// key", a ladder with feedback, slowly). No model: the take's words as Whisper
// heard them, timed, against what he meant to say. Pace, pauses, filler words,
// and how much of the text or the points he got through.

import type { Word } from "../clips/align";

/** A pause this long or longer is counted. */
export const PAUSE_S = 1.5;

/** Filler words and phrases, as Whisper writes them. */
export const FILLERS = [
  "um",
  "uh",
  "erm",
  "er",
  "ah",
  "you know",
  "i mean",
  "kind of",
  "sort of",
  "basically",
  "like",
] as const;

const PAIRS = new Set<string>(FILLERS.filter((f) => f.includes(" ")));
const SINGLES = new Set<string>(FILLERS.filter((f) => !f.includes(" ") && f !== "like"));

/** "Like" counts only after a word it cannot be joined to as a verb or a
 *  comparison ("and like", "was like", "um like"). */
const LIKE_AFTER = new Set(["um", "uh", "and", "but", "so", "just", "was"]);

/** "Kind of" and "sort of" are words, not fillers, after these ("a kind of tax"). */
const KIND_AFTER = new Set([
  "a",
  "the",
  "this",
  "that",
  "what",
  "any",
  "some",
  "every",
  "one",
  "same",
]);

export const norm = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "")
    .replace(/,/g, "");

/** A text's words, as compared. */
export const tokens = (text: string) => text.split(/\s+/).map(norm).filter(Boolean);

const STOP = new Set(
  "the a an and or but of to in on at for by with from as is are was were be been it its this that these those which who what when where how than then there their they them he she his her we our you your i me my not no so if into out up down over about more most less very also just only one two three".split(
    " ",
  ),
);

/** The words that carry a sentence: four letters or more, not a stop word. */
export const contentWords = (text: string) =>
  tokens(text).filter((w) => (w.length >= 4 || /\d/.test(w)) && !STOP.has(w));

export interface Pause {
  /** Seconds into the take where the pause starts. */
  at: number;
  s: number;
}

export interface Feedback {
  seconds: number;
  words: number;
  /** Words a minute, from the first word to the last. */
  wpm: number;
  pauses: Pause[];
  fillers: { total: number; perMin: number; kinds: Record<string, number> };
  /** Level 1: share of the text said, in order (0 to 1). */
  coverage?: number;
  /** Level 1: runs of the text left out (four words or more). */
  skipped?: string[];
  /** Level 1: runs said that are not in the text (four words or more). */
  added?: string[];
  /** Levels 2 and 3: each point, and whether he got to it. */
  points?: Array<{ text: string; said: boolean; share?: number }>;
  /** What he said, as heard. */
  heard: string;
}

/** Filler words in a take, by kind. */
export function fillersIn(said: string[]): Record<string, number> {
  const kinds: Record<string, number> = {};
  for (let i = 0; i < said.length; i++) {
    const w = said[i] ?? "";
    const two = `${w} ${said[i + 1] ?? ""}`;
    const kind =
      PAIRS.has(two) && !(/^(kind|sort) of$/.test(two) && KIND_AFTER.has(said[i - 1] ?? ""))
        ? two
        : w === "like"
          ? LIKE_AFTER.has(said[i - 1] ?? "")
            ? w
            : null
          : SINGLES.has(w)
            ? w
            : null;
    if (!kind) continue;
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    if (kind === two) i += 1;
  }
  return kinds;
}

/** Which words of two lists line up, in order (longest common subsequence). */
export function alignWords(want: string[], said: string[]): { a: boolean[]; b: boolean[] } {
  const n = want.length;
  const m = said.length;
  const a = new Array<boolean>(n).fill(false);
  const b = new Array<boolean>(m).fill(false);
  if (!n || !m) return { a, b };
  const dp: Uint16Array[] = [];
  for (let i = 0; i <= n; i++) dp.push(new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i] as Uint16Array;
    const below = dp[i + 1] as Uint16Array;
    for (let j = m - 1; j >= 0; j--)
      row[j] =
        want[i] === said[j]
          ? (below[j + 1] as number) + 1
          : Math.max(below[j] as number, row[j + 1] as number);
  }
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (want[i] === said[j]) {
      a[i] = true;
      b[j] = true;
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) i++;
    else j++;
  }
  return { a, b };
}

/** Runs of four or more words not matched, as text. */
export function runs(words: string[], matched: boolean[], min = 4): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length >= min) out.push(cur.join(" "));
    cur = [];
  };
  words.forEach((w, i) => {
    if (matched[i]) flush();
    else cur.push(w);
  });
  flush();
  return out;
}

/** A word with a plain plural or "-ies" taken off, for matching points. */
export const stem = (w: string) =>
  w.length > 4 ? w.replace(/ies$/, "y").replace(/(?<!s)s$/, "") : w;

/** A point counts as reached when a quarter of its carrying words (at least
 *  one) were said: spoken in his own words, a point keeps few of its own.
 *  `share` is how much of it was said. */
export function pointsSaid(
  points: string[],
  said: string[],
): Array<{ text: string; said: boolean; share: number }> {
  const heard = new Set(said.map(stem));
  return points.map((text) => {
    const cw = [...new Set(contentWords(text).map(stem))];
    const hit = cw.filter((w) => heard.has(w)).length;
    const share = cw.length ? Math.round((hit / cw.length) * 100) / 100 : 0;
    return { text, said: cw.length > 0 && hit >= Math.max(1, Math.ceil(cw.length / 4)), share };
  });
}

/** The feedback on one take. `text` is what he read (level 1); `points` what
 *  he meant to get to (levels 2 and 3); neither, at level 4. */
export function feedbackOf(
  words: Word[],
  want: { text?: string | undefined; points?: string[] | undefined } = {},
): Feedback {
  const said = words.map((w) => norm(w.word)).filter(Boolean);
  const first = words[0]?.start ?? 0;
  const last = words[words.length - 1]?.end ?? 0;
  const span = Math.max(0, last - first);
  const pauses: Pause[] = [];
  for (let i = 1; i < words.length; i++) {
    const gap = (words[i]?.start ?? 0) - (words[i - 1]?.end ?? 0);
    if (gap >= PAUSE_S)
      pauses.push({
        at: Math.round((words[i - 1]?.end ?? 0) * 10) / 10,
        s: Math.round(gap * 10) / 10,
      });
  }
  const kinds = fillersIn(said);
  const total = Object.values(kinds).reduce((s, n) => s + n, 0);
  const fb: Feedback = {
    seconds: Math.round(span * 10) / 10,
    words: said.length,
    wpm: span > 0 ? Math.round((said.length / span) * 60) : 0,
    pauses,
    fillers: { total, perMin: span > 0 ? Math.round((total / span) * 600) / 10 : 0, kinds },
    heard: words
      .map((w) => w.word.trim())
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  };
  if (want.text) {
    const wantRaw = want.text.split(/\s+/).filter(Boolean);
    const wantN = wantRaw.map(norm);
    const { a, b } = alignWords(wantN, said);
    const n = wantN.filter(Boolean).length;
    fb.coverage = n ? Math.round((a.filter(Boolean).length / n) * 100) / 100 : 0;
    fb.skipped = runs(
      wantRaw,
      a.map((x, i) => x || !wantN[i]),
    ).slice(0, 12);
    const saidRaw = words.map((w) => w.word.trim());
    const saidN = saidRaw.map(norm);
    const fill = saidN.map((w) => FILLERS.some((f) => f === w || f.split(" ").includes(w)));
    fb.added = runs(
      saidRaw,
      b.map((x, i) => x || !saidN[i] || !!fill[i]),
    ).slice(0, 12);
  }
  if (want.points?.length) fb.points = pointsSaid(want.points, said);
  return fb;
}

/** One line a person can read: what this take did against the one before. */
export function compared(now: Feedback, before: Feedback | null): string[] {
  if (!before) return [];
  const out: string[] = [];
  const d = (a: number, b: number) => Math.round((a - b) * 10) / 10;
  const dfill = d(now.fillers.perMin, before.fillers.perMin);
  if (dfill !== 0) out.push(`fillers ${dfill < 0 ? "down" : "up"} ${Math.abs(dfill)} a minute`);
  const dlong = d(longest(now), longest(before));
  if (dlong !== 0)
    out.push(`longest pause ${dlong < 0 ? "shorter" : "longer"} by ${Math.abs(dlong)} s`);
  if (now.coverage != null && before.coverage != null) {
    const dc = Math.round((now.coverage - before.coverage) * 100);
    if (dc) out.push(`${Math.abs(dc)} points ${dc > 0 ? "more" : "less"} of the text`);
  }
  if (now.points && before.points) {
    const a = now.points.filter((p) => p.said).length;
    const b = before.points.filter((p) => p.said).length;
    if (a !== b) out.push(`${Math.abs(a - b)} ${a > b ? "more" : "fewer"} points reached`);
  }
  return out;
}

export const longest = (f: Feedback) => f.pauses.reduce((m, p) => Math.max(m, p.s), 0);
