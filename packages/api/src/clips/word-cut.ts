// Cutting a line on its words (2026-12-30, the author on the Stellantis film:
// "it chops off some of the dialogue … precision cuts at words and the ends of
// words … still needs to be perfected"). Until now the times came from a speech
// recogniser, which can be half a second out; five of that film's fifteen lines
// ended in the middle of a word.
//
// The renderer finds where the given words are in the sound (clip/heard.ts
// there), and this chooses the cut: where the voice begins, where it has died
// away, and how much of the recording's own quiet can be heard either side. Where
// they talk straight on there is no clean end to be had, so the cut goes in the
// join between the two words and the turn says so, with where the next pause is.
//
// Pure. The rules began as Aldershot's (src/clip-words.ts there).

export const ANY = "*";

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = ["", "", ..."twenty thirty forty fifty sixty seventy eighty ninety".split(" ")];
const two = (n: number): string =>
  n < 20 ? (ONES[n] as string) : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;

/** The ways a whole number is said, the likeliest first. */
export function numberSaid(n: number): string[] {
  if (!Number.isInteger(n) || n < 0 || n >= 1_000_000) return [ANY];
  if (n < 100) return [two(n)];
  if (n < 1000) {
    const h = `${ONES[Math.floor(n / 100)]} hundred`;
    if (!(n % 100)) return [h, ...(n === 100 ? ["a hundred"] : [])];
    const rest = two(n % 100);
    return [
      `${h} ${rest}`,
      `${h} and ${rest}`,
      `${ONES[Math.floor(n / 100)]} ${n % 100 < 10 ? "oh " : ""}${rest}`,
    ];
  }
  const out: string[] = [];
  const pairs = n < 10_000 && n % 1000 !== 0;
  const high = Math.floor(n / 100);
  // 2023 is "twenty twenty three", 2,200 is "twenty two hundred".
  if (pairs)
    out.push(
      n % 100 ? `${two(high)} ${n % 100 < 10 ? "oh " : ""}${two(n % 100)}` : `${two(high)} hundred`,
    );
  const k = numberSaid(Math.floor(n / 1000))[0] as string;
  if (!(n % 1000)) return [`${k} thousand`];
  const rest = numberSaid(n % 1000);
  out.push(`${k} thousand ${rest[0]}`, `${k} thousand and ${rest[0]}`);
  // From 2000 on a year is as often said in full.
  return n >= 2000 && n < 2010 ? [out[1] as string, out[2] as string, out[0] as string] : out;
}

/** One word as written, in the ways it may be said. */
function sayings(raw: string, next: string): string[] {
  const m = /^\W*?(\$?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(%?)(?:st|nd|rd|th)?\W*$/i.exec(raw);
  if (m) {
    const n = Number((m[2] ?? "").replace(/,/g, ""));
    const point = m[3] ? ` point ${[...m[3]].map((d) => ONES[Number(d)]).join(" ")}` : "";
    // "$477 million" is said "… million dollars": the dollars go after it.
    const big = /^(?:thousand|million|billion|trillion)/i.test(next);
    const after = m[4] ? " percent" : m[1] && !big ? " dollars" : "";
    return numberSaid(n).map((x) => `${x}${point}${after}`);
  }
  if (/\d/.test(raw)) return [ANY];
  const w = raw
    .toLowerCase()
    .replace(/[^a-z']/g, "")
    .replace(/^'+|'+$/g, "");
  return [w || (/\p{L}/u.test(raw) ? ANY : "")];
}

/** The lines of a turn as words the aligner takes, in each way they may be
 *  said; every way has the same lines in it. */
export function saysOf(lines: string[]): string[][][] {
  const flat = lines.map((l) =>
    l
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/[‘’]/g, "'")
      .replace(/\[[^\]]*\]|…|\.{3,}/g, " \u2026 ")
      .replace(/(\p{L})\.(?=\p{L}\.)/gu, "$1")
      .replace(/(\p{L}|\d)[-–—/](?=\p{L})/gu, "$1 ")
      .split(/[\s—–]+/)
      .filter(Boolean),
  );
  const one = (k: number): string[][] =>
    flat.map((ws) => {
      const out: string[] = [];
      let owed = "";
      ws.forEach((raw, i) => {
        if (raw === "\u2026") {
          if (out.at(-1) !== ANY) out.push(ANY);
          return;
        }
        const ways = sayings(raw, ws[i + 1] ?? "");
        out.push(...(ways[Math.min(k, ways.length - 1)] ?? "").split(" ").filter(Boolean));
        if (owed && /^(?:thousand|million|billion|trillion)/i.test(raw)) out.push("dollars");
        owed = /^\W*\$/.test(raw) ? raw : "";
      });
      return out;
    });
  const seen = new Set<string>();
  return [0, 1, 2].map(one).filter((w) => {
    const key = JSON.stringify(w);
    return seen.has(key) || !w.flat().length ? false : !!seen.add(key);
  });
}

/** What the renderer answers: each way of saying it, against the same sound. */
export interface HeardWays {
  at: number;
  ways: Array<Omit<Placed, "levels"> | null>;
  levels: number[];
}
/** The way it was said, and where to cut it. */
export function bestCut(
  h: HeardWays,
  ways: string[][],
): { pick: number; placed: Placed; cut: Cut | null } | null {
  const all = h.ways.flatMap((w, pick) => {
    const words = ways[pick];
    if (!w || !words) return [];
    const placed: Placed = { ...w, levels: h.levels };
    return [{ pick, placed, cut: cutOn(placed, words), sure: sureness(placed, words) }];
  });
  all.sort((x, y) => Number(!!y.cut) - Number(!!x.cut) || y.sure - x.sure);
  return all[0] ?? null;
}

/** What the renderer says of the words, in seconds from where it listened. */
export interface Placed {
  words: Array<[number, number, number] | null>;
  score: number;
  before: number | null;
  after: number | null;
  levels: number[];
}
/** Where to cut, in the same seconds. */
export interface Cut {
  /** The sound: a little of the recording's own quiet either side. */
  a: number;
  z: number;
  /** When they begin, and when the last word has died away. */
  b: number;
  d: number;
  /** The picture. */
  from: number;
  to: number;
  /** Somebody is talking right up to the first word, or on past the last. */
  tightIn?: true;
  tightOut?: true;
  /** Where the next pause is, when they talk on. */
  next?: number;
}

const HEARD_AT = 0.4;
const EDGE_AT = 0.3;
const STEP = 0.01;
/** Less than this between two words is no pause. */
const GAP_S = 0.24;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** How quiet it is when nobody is talking, and the line a voice falls under. */
function quietLine(levels: number[]): number {
  const s = [...levels].sort((x, y) => x - y);
  const floor = s[Math.floor(s.length * 0.08)] ?? -60;
  const loud = s[Math.floor(s.length * 0.9)] ?? -20;
  return Math.max(floor + 5, loud - 26);
}
/** The quietest hundredth from `a` to `b`, each taken with its neighbours. */
export function quietest(levels: number[], a: number, b: number): number {
  const lo = Math.max(0, Math.round(a / STEP));
  const hi = Math.min(levels.length, Math.max(lo + 1, Math.round(b / STEP)));
  let at = lo;
  let least = Number.POSITIVE_INFINITY;
  for (let i = lo; i < hi; i++) {
    const v = levels[i] as number;
    const x = ((levels[i - 1] ?? v) + 2 * v + (levels[i + 1] ?? v)) / 4;
    if (x < least) {
      least = x;
      at = i;
    }
  }
  return at * STEP + STEP / 2;
}

/** A word spread over a second and more, and not heard well, is standing in for
 *  something else that was said there. */
const drawn = (w: [number, number, number]) => w[1] - w[0] > 1.3 && w[2] < 0.5;

/** How sure it is that these are the words: how well they match, less for each
 *  long hole between two of them. A number spelled the way it was not said leaves
 *  its first word seconds away from the rest ("three … hundred fifty jobs"). */
export function sureness(h: Placed, words: string[]): number {
  let sum = 0;
  let n = 0;
  let holes = 0;
  let was: number | null = null;
  h.words.forEach((w, i) => {
    if (words[i] === ANY) was = null;
    if (!w || words[i] === ANY) return;
    sum += w[2];
    n++;
    if ((was !== null && w[0] - was > 1.6) || drawn(w)) holes++;
    was = w[1];
  });
  return n ? sum / n - holes * 0.2 : 0;
}

/** Null when these are not the words: the turn is then timed the old way, and
 *  said to be unsure. */
export function cutOn(h: Placed, words: string[]): Cut | null {
  const real = h.words.flatMap((w, i) =>
    w && words[i] !== ANY ? [{ s: w[0], e: w[1], p: w[2] }] : [],
  );
  const mean = (xs: Array<{ p: number }>) => xs.reduce((n, x) => n + x.p, 0) / (xs.length || 1);
  if (!real.length || mean(real) < HEARD_AT) return null;
  // A first or last word left seconds away from the rest is somebody else's.
  const r0 = real[0] as { e: number; p: number };
  const r1 = real[1];
  const rz = real.at(-1) as { s: number; p: number };
  const ry = real.at(-2);
  if (r1 && r1.s - r0.e > 1.6 && r0.p < 0.8) return null;
  if (ry && rz.s - ry.e > 1.6 && rz.p < 0.8) return null;
  // The words it begins and ends on have to be heard themselves.
  if (words[0] === ANY || words.at(-1) === ANY || !h.words[0] || !h.words.at(-1)) return null;
  // Many people swallow the end of a sentence ("with the company"): the last word
  // may be faint where the four together are plain.
  const sure = (two: typeof real, four: typeof real, edge: { p: number } | undefined) =>
    (edge?.p ?? 0) >= 0.1 && (mean(two) >= EDGE_AT || mean(four) >= 0.5);
  if (!sure(real.slice(0, 2), real.slice(0, 4), real[0])) return null;
  if (!sure(real.slice(-2), real.slice(-4), real.at(-1))) return null;
  if ([...real.slice(0, 3), ...real.slice(-2)].some((x) => drawn([x.s, x.e, x.p]))) return null;
  const end = h.levels.length * STEP;
  const line = quietLine(h.levels);
  const at = (t: number) => h.levels[Math.round(t / STEP)] ?? -99;

  const s = (real[0] as { s: number }).s;
  const p = h.before === null ? 0 : Math.min(h.before, s);
  const tightIn = s - p < GAP_S;
  // A breath or a soft first letter is before where the letters were placed.
  let b = s;
  if (!tightIn) while (b > Math.max(p + 0.06, s - 0.22) && at(b - STEP) > line) b -= STEP;
  const a = tightIn ? quietest(h.levels, p + (s - p) * 0.25, p + (s - p) * 0.85) : 0;

  const e = (real.at(-1) as { e: number }).e;
  const n = h.after === null ? end : Math.max(h.after, e);
  const tightOut = n - e < GAP_S;
  // The last letter is placed where it is recognised; the voice rings on after.
  let d = e;
  if (!tightOut) {
    const most = Math.min(n - 0.05, e + 0.45);
    while (
      d < most &&
      !(at(d) < line && at(d + STEP) < line && at(d + 2 * STEP) < line && at(d + 4 * STEP) < line)
    )
      d += STEP;
    // It never goes quiet: that is the room and not the voice (a House cheering).
    if (d >= most) d = Math.min(most, e + 0.14);
  }
  const out: Cut = {
    a: tightIn ? a : Math.max(p + 0.04, b - 0.22),
    b: tightIn ? a : b,
    d: tightOut ? quietest(h.levels, e + (n - e) * 0.2, e + (n - e) * 0.8) : d,
    z: 0,
    from: 0,
    to: 0,
    ...(tightIn ? { tightIn: true as const } : {}),
    ...(tightOut ? { tightOut: true as const } : {}),
  };
  out.z = tightOut ? out.d : Math.min(n - 0.04, out.d + 0.6, end);
  // Whatever makes a sound next is not the end of this line, whether or not it was
  // heard as words: a cough, a cheer, somebody away from the microphone.
  if (!tightOut)
    for (let t = out.d + 0.04; t < out.z; t += STEP)
      if (at(t) > line && at(t + STEP) > line && at(t + 2 * STEP) > line) {
        out.z = Math.max(out.d + 0.06, t - 0.02);
        break;
      }
  out.from = tightIn ? out.a : Math.max(out.a, out.b - 0.1);
  // A quarter of a second of air, where there is that much.
  out.to = tightOut ? out.d : Math.min(out.z, out.d + 0.26);
  if (tightOut) {
    // The next quarter second in which nobody is heard.
    let run = 0;
    for (let i = Math.round(n / STEP); i < h.levels.length; i++) {
      run = (h.levels[i] as number) < line ? run + 1 : 0;
      if (run >= 25) {
        out.next = r3((i - run) * STEP);
        break;
      }
    }
  }
  if (out.to - out.from < 0.3) return null;
  for (const k of ["a", "b", "d", "z", "from", "to"] as const) out[k] = r3(out[k]);
  return out;
}

/** When each line's first word is said, by the words before it. */
export function lineStarts(h: Placed, lines: string[][]): Array<number | null> {
  let k = 0;
  return lines.map((ws) => {
    const hit = h.words.slice(k, k + ws.length).find((x) => x);
    k += ws.length;
    return hit ? hit[0] : null;
  });
}
