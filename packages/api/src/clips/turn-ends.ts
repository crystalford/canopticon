// Where a short turn starts and ends, checked against the sound and the picture
// before it is drawn (2026-12-29, the author on the Cuba film: "it cuts off
// before she says dangerous precedent", "it cuts briefly to a news clip … it
// looks like a mistake", "make sure you update the system so that it stops
// making these obvious errors in editing"). Four things went wrong there, and
// each is looked for in every turn, whoever chose its times:
//
//  - the last word cut off: the machine had spelled it differently, so the turn
//    ended at the word before; or its times were taken from the captions, which
//    run early. Now the last word is found by its place, and the sound itself
//    says when it is over.
//  - a sliver of another picture at either end, where the recording changed
//    camera just inside the turn. Once they have finished, the turn ends at the
//    change; otherwise the picture next door covers it.
//  - whoever is talking not in the picture at all. That is said, not mended:
//    what goes over it is a choice.
//  - and a film nobody listened to: it is heard again when it is made
//    (`listenBack`), each turn for the words it ends on.

import type { Env } from "../env";
import type { Word } from "./align";
import { playable } from "./fed";
import { type Shot, cleanOver, matchWords, phrases, recordings, toks } from "./montage-make";
import { video, whisperWords } from "./watch";
import { type HeardWays, bestCut, lineStarts, saysOf } from "./word-cut";

type Fetch = typeof fetch;

/** What was measured round a turn, all in the recording's own seconds. */
export interface Around {
  words: Word[];
  cuts: number[];
  pauses: Array<[number, number]>;
}

/** A picture shown for less than this looks like a mistake. */
export const SLIVER_S = 1.3;
/** Air after the last word, where the sound has it to give. */
const AIR_S = 0.24;
/** The most an end is moved. */
const MOST_S = 3;
/** How far round a turn a steady picture is looked for. */
const SIGHT_S = 2;
/** Two frames inside a change of camera. */
const INSIDE_S = 0.07;

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const textOf = (s: Shot) => s.caps.map((c) => c.text).join(" ");
const ENDS = /[.?!…]["”’]?$/;

/** The spoken words a turn starts and ends on. A word the machine spelled its
 *  own way has no match, so it is counted along to. Pure. */
export function endsIn(
  text: string,
  spoken: Word[],
  near: number,
): { first: number; last: number; at: Array<number | null>; whole: boolean } | null {
  const at = matchWords(text, spoken, near);
  if (!at) return null;
  const hits = at.flatMap((x, i) => (x === null ? [] : [{ i, x }]));
  // "Well," from the question before is not the "Well," this answer starts on:
  // a first or last word standing apart from the rest belongs to somebody else.
  const apart = (p?: { i: number; x: number }, q?: { i: number; x: number }) =>
    !!p &&
    !!q &&
    q.x - p.x > q.i - p.i + 1 &&
    (spoken[q.x]?.start ?? 0) - (spoken[p.x]?.end ?? 0) > 0.8 &&
    // With a sentence finished in between: a phrase begun twice is one turn.
    spoken
      .slice(p.x, q.x)
      .some((w) => ENDS.test(w.word.trim()));
  for (let n = 0; n < 2 && hits.length > 3; n++) {
    if (apart(hits[0], hits[1])) hits.shift();
    if (apart(hits[hits.length - 2], hits[hits.length - 1])) hits.pop();
  }
  const a = hits[0];
  const z = hits[hits.length - 1];
  if (!a || !z) return null;
  let last = z.x;
  let left = at.length - 1 - z.i;
  while (left > 0) {
    const here = spoken[last];
    const next = spoken[last + 1];
    if (!here || !next || next.start - here.end > 0.7) break;
    // Not on into the next sentence.
    if (last > z.x && ENDS.test(here.word.trim())) break;
    last++;
    left--;
  }
  let first = a.x;
  for (let k = a.i; k > 0; k--) {
    const here = spoken[first];
    const prev = spoken[first - 1];
    if (!here || !prev || here.start - prev.end > 0.7 || ENDS.test(prev.word.trim())) break;
    first--;
  }
  // Counted along to, it should at least begin like the word it stands for.
  const want = toks(text).at(-1) ?? "";
  const heard = toks(spoken[last]?.word ?? "").join("");
  const like = z.i === at.length - 1 || (want.slice(0, 2) === heard.slice(0, 2) && !!heard);
  if (!like)
    // It does not, so the sentence is heard out.
    for (let k = last; k < Math.min(spoken.length, last + 9); k++) {
      const w = spoken[k];
      if (!w || w.start - (spoken[last]?.end ?? 0) > 3) break;
      if (ENDS.test(w.word.trim())) {
        last = k;
        break;
      }
    }
  return { first, last, at, whole: like };
}

/** Everything timed inside a turn, moved with its start. */
function moved(s: Shot, from: number, to: number): Shot {
  const by = s.from - from;
  const was = s.to - s.from;
  const len = to - from;
  const move = <T extends { t: number }>(xs: T[]) =>
    xs.map((x) => ({ ...x, t: r3(Math.min(len, Math.max(0, x.t > 0.02 ? x.t + by : 0))) }));
  const out: Shot = { ...s, from: r3(from), to: r3(to), caps: move(s.caps), who: move(s.who) };
  if (s.figure) out.figure = move(s.figure);
  if (s.reframes) out.reframes = move(s.reframes);
  if (s.alone !== undefined) out.alone = r3(Math.min(len, Math.max(0, s.alone + by)));
  if (s.over) {
    const over = cleanOver(
      s.over.flatMap((o) => {
        const t = o.t > 0.02 ? o.t + by : 0;
        // One that ran to the end still does.
        const end = o.t + o.s > was - 0.12 ? len : o.t + o.s + by;
        return t < len && end > t ? [{ ...o, t, s: end - t }] : [];
      }),
      len,
    );
    out.over = over.length ? over : undefined;
  }
  return out;
}

/** A turn that starts and ends where its words do, with what was found out
 *  about the picture at its ends. `join` is whether it carries on from the turn
 *  before, or the next one from it: those ends are left alone. Pure. */
export function settle(s: Shot, a: Around, join: { before?: boolean; after?: boolean } = {}): Shot {
  const { lost: _l, cutIn: _i, cutOut: _o, before: _b, after: _a, tail: _t, ...rest } = s;
  const text = textOf(s);
  const quiet = (t: number) => a.pauses.find(([p, q]) => t >= p - 0.02 && t <= q + 0.02);
  // Found on its words already: only the picture is left to settle.
  const known = s.placed && !s.placed.not && !s.trim ? s.placed : null;
  const got = text && s.kind === "said" && !s.trim && !known ? endsIn(text, a.words, s.from) : null;
  const lost = s.kind === "said" && !!text && !s.trim && !known && !got?.whole;
  let from = s.from;
  let to = s.to;
  // When they have started, and when they have finished.
  let begun = known?.b ?? s.from;
  let done = known?.d ?? s.to;
  if (known) {
    // Its ends are where the words said they are.
  } else if (got) {
    const w0 = a.words[got.first] as Word;
    const w1 = a.words[got.last] as Word;
    const prev = a.words[got.first - 1];
    const next = a.words[got.last + 1];
    // One word drawn out over somebody else's question ("Well," at the start of
    // it, "we know" after it): the time that was given is the better guide.
    const w0b = a.words[got.first + 1];
    const drawn = !!w0b && w0b.start - w0.start > 1.2 && s.from > w0.start + 0.8;
    const p = drawn
      ? a.pauses.find(([, y]) => y > s.from - 0.6 && y < w0b.start + 0.3)
      : (a.pauses.find(([x, y]) => y >= w0.start - 0.5 && y <= w0.start + 0.3 && x < w0.start) ??
        // Placed by the machine at the start of the quiet it comes after.
        a.pauses.find(([x, y]) => x <= w0.start + 0.1 && y > w0.start && y < w0.start + 1));
    begun = p ? p[1] : drawn ? s.from : w0.start;
    const q = a.pauses.find(([x, y]) => x >= w1.end - 0.4 && x <= w1.end + 0.9 && y > w1.end);
    done = q ? q[0] : w1.end;
    // One word drawn out over a pause is said after it ("we may go all the way
    // … strategically"): it ends as long after as it takes to say.
    const held = a.pauses.find(
      ([x, y]) => x < w1.start + 0.3 && y > w1.start + 0.6 && y < w1.end && y - x > 0.5,
    );
    if (held) {
      const takes = held[1] + 0.1 + 0.07 * w1.word.trim().length;
      const then = a.pauses.find(([x]) => x > held[1] + 0.25 && x < takes + 0.3);
      done = then ? then[0] : takes;
    }
    if (!join.before) {
      const start = p
        ? Math.max(p[0] + 0.02, begun - 0.14)
        : Math.max(begun - 0.06, prev?.end ?? 0);
      // Moved when it starts late, or with somebody else's last word in it.
      if (s.from > begun - 0.02 || (prev && prev.end > s.from + 0.1)) from = start;
    }
    if (!join.after) {
      const end =
        q && !held
          ? Math.min(done + AIR_S, q[1] - 0.03)
          : Math.min(done + 0.12, Math.max(done, (next?.start ?? 1e9) - 0.02));
      const nextIn = next && Math.max(next.start, held ? done : 0) < s.to - 0.06;
      if (s.to < end - 0.02 || nextIn) to = end;
    }
  } else if (!join.after && s.kind === "said" && !s.scene && !quiet(s.to)) {
    // The words were not found: at least not in the middle of one.
    const p = a.pauses.find(([x]) => x > s.to && x < s.to + (s.trim ? 0.8 : 2));
    if (p) {
      done = p[0];
      to = Math.min(done + AIR_S, p[1]);
    }
  }
  if (Math.abs(from - s.from) > MOST_S) from = s.from;
  if (Math.abs(to - s.to) > MOST_S || to < from + 0.4) to = s.to;
  let cutIn: number | undefined;
  let cutOut: number | undefined;
  if (s.kind === "said" && !s.scene) {
    const len = to - from;
    if (len > SLIVER_S * 1.6) {
      const out = a.cuts.find((c) => c > to - SLIVER_S && c < to);
      // They have finished: the turn is over when the picture changes.
      if (out !== undefined && out >= done - 0.03 && !join.after) to = out - INSIDE_S;
      else if (out !== undefined) cutOut = out;
      const ins = a.cuts.filter((c) => c > from && c < from + SLIVER_S);
      const last = ins[ins.length - 1];
      if (last !== undefined && last <= begun + 0.03 && !join.before) from = last + 0.02;
      else if (last !== undefined) cutIn = last;
    }
  }
  const out = moved(rest as Shot, from, to);
  // Each line comes up as its first word is said.
  if (got) {
    let k = 0;
    let was = 0;
    out.caps = out.caps.map((c, i) => {
      const n = toks(c.text).length;
      const hit = got.at.slice(k, k + n).find((x) => x !== null);
      k += n;
      const w = typeof hit === "number" ? a.words[hit] : undefined;
      const t = i && w ? Math.min(to - from - 0.3, Math.max(was, w.start - from - 0.04)) : c.t;
      was = i ? t : 0;
      return { ...c, t: r3(Math.max(0, was)) };
    });
  }
  const before = a.cuts.filter((c) => c <= from + 0.001).at(-1);
  const after = a.cuts.find((c) => c >= to - 0.001);
  return {
    ...out,
    ended: true,
    before: r3(Math.min(SIGHT_S, before === undefined ? SIGHT_S : from - before)),
    after: r3(Math.min(SIGHT_S, after === undefined ? SIGHT_S : after - to)),
    ...(cutIn !== undefined ? { cutIn: r3(cutIn - from) } : {}),
    ...(cutOut !== undefined ? { cutOut: r3(cutOut - from) } : {}),
    ...(lost ? { lost: true } : {}),
    ...(got
      ? {
          tail: a.words
            .slice(Math.max(got.first, got.last - 1), got.last + 1)
            .map((w) => toks(w.word).join(""))
            .filter(Boolean),
        }
      : known
        ? { tail: toks(text).slice(-2) }
        : {}),
  };
}

/** Where the words of a line are in a recording, to be read: each word, how sure,
 *  and the cut that would be made. */
export async function placeWords(
  env: Env,
  id: string,
  from: number,
  to: number,
  text: string,
  f: Fetch = fetch,
) {
  const src = (await recordings(env, [id])).get(id);
  if (!src?.media_url) return null;
  const ways = saysOf([text]).map((w) => w.flat());
  const url = await playable(src.media_url, f);
  const res = await video(env, "/clip/montage/heard", { url, from, to, says: ways }, f);
  if (!res.ok) return null;
  const h = (await res.json()) as HeardWays;
  const got = bestCut(h, ways);
  if (!got) return null;
  const abs = (t: number | null) => (t === null ? null : r3(t + h.at));
  return {
    words: (ways[got.pick] ?? []).map((w, i) => {
      const p = got.placed.words[i];
      return p ? [w, abs(p[0]), abs(p[1]), Math.round(p[2] * 100) / 100] : [w];
    }),
    before: abs(got.placed.before),
    after: abs(got.placed.after),
    cut: got.cut && {
      ...got.cut,
      ...Object.fromEntries(
        (["a", "z", "b", "d", "from", "to"] as const).map((k) => [k, abs(got.cut?.[k] ?? 0)]),
      ),
      ...(got.cut.next !== undefined ? { next: abs(got.cut.next) } : {}),
    },
  };
}

/** A turn cut on its words: the renderer is told what is said and finds each word
 *  in the sound (word-cut.ts). One whose words are not there is marked, and timed
 *  the old way. An end that carries on into the turn beside it stays. */
export async function place(
  env: Env,
  s: Shot,
  media: string,
  join: { before?: boolean; after?: boolean },
  f: Fetch = fetch,
): Promise<Shot> {
  const miss = (): Shot => ({
    ...s,
    placed: { a: s.from, z: s.to, b: s.from, d: s.to, not: true },
  });
  // Lines he broke himself stay as he broke them.
  const lines = s.caps.flatMap((c) => (c.text.length > 100 ? phrases(c.text) : [c.text]));
  const ways = saysOf(lines);
  if (!ways.length) return miss();
  const ask = () =>
    video(
      env,
      "/clip/montage/heard",
      { url: media, from: s.from, to: s.to, says: ways.map((w) => w.flat()) },
      f,
    ).catch(() => null);
  // Asked twice: the first after a rest finds the machine still waking.
  const first = await ask();
  const res = first?.ok ? first : await ask();
  if (!res?.ok) return miss();
  const h = (await res.json().catch(() => null)) as HeardWays | null;
  const got = h?.ways
    ? bestCut(
        h,
        ways.map((w) => w.flat()),
      )
    : null;
  const way = got ? ways[got.pick] : undefined;
  const cut = got?.cut;
  if (!h || !got || !way || !cut) return miss();
  const abs = (t: number) => r3(t + h.at);
  const from = join.before ? s.from : abs(cut.from);
  const to = join.after ? s.to : abs(cut.to);
  // Words found a long way from where they were asked for are somebody else's.
  if (Math.abs(from - s.from) > 9 || Math.abs(to - s.to) > 9 || to - from > 60) return miss();
  const { ended: _e, lost: _l, cutIn: _i, cutOut: _o, tail: _t, ...rest } = s;
  const out = moved(rest as Shot, from, to);
  const starts = lineStarts(got.placed, way);
  // Lines held back by hand, to clear something being read, keep their times.
  const held = (s.caps[0]?.t ?? 0) > 0.5;
  let was = 0;
  if (!held)
    out.caps = lines.map((text, i) => {
      const t = starts[i];
      if (i && typeof t === "number") was = Math.max(was, abs(t) - from - 0.04);
      return { t: r3(Math.min(to - from - 0.3, Math.max(0, was))), text };
    });
  return {
    ...out,
    heard: true,
    placed: {
      a: join.before ? from : Math.min(from, abs(cut.a)),
      z: join.after ? to : abs(cut.z),
      b: abs(cut.b),
      d: abs(cut.d),
      ...(cut.tightIn && !join.before ? { tightIn: true } : {}),
      ...(cut.tightOut && !join.after ? { tightOut: true } : {}),
      ...(cut.next !== undefined ? { next: abs(cut.next) } : {}),
    },
  };
}

/** What is heard and seen round a stretch; null when it cannot be measured. */
async function round(
  env: Env,
  media: string,
  from: number,
  to: number,
  f: Fetch,
): Promise<Around | null> {
  const res = await video(env, "/clip/montage/ends", { url: media, from, to }, f);
  if (!res.ok) return null;
  const got = (await res.json().catch(() => null)) as {
    at: number;
    cuts: number[];
    pauses: Array<[number, number]>;
    mp3: string;
  } | null;
  if (!got?.mp3) return null;
  const bytes = Uint8Array.from(atob(got.mp3), (c) => c.charCodeAt(0));
  const words = await whisperWords(env, bytes.buffer as ArrayBuffer).catch(() => [] as Word[]);
  return {
    words: words.map((w) => ({ ...w, start: w.start + got.at, end: w.end + got.at })),
    cuts: got.cuts.map((c) => c + got.at),
    pauses: got.pauses.map(([a, b]) => [a + got.at, b + got.at]),
  };
}

/** The same for a recording by its id, to be read. */
export async function listenTo(env: Env, id: string, from: number, to: number, f: Fetch = fetch) {
  const s = (await recordings(env, [id])).get(id);
  return s?.media_url ? round(env, await playable(s.media_url, f), from, to, f) : null;
}

/** Measure round a turn and settle its ends. One that cannot be measured is
 *  left as it was, and tried again the next time. */
export async function mend(
  env: Env,
  s: Shot,
  media: string,
  join: { before?: boolean; after?: boolean },
  f: Fetch,
): Promise<Shot> {
  if (s.kind === "card" || s.scene) return { ...s, ended: true };
  const a = await round(env, media, s.from, s.to, f);
  return a ? settle(s, a, join) : s;
}

/** Which turns do not end on the words they should, in the film as heard. `at`
 *  is where each turn starts in it. Pure. */
export function cutShort(
  turns: Array<Pick<Shot, "id" | "tail"> & { at: number; end: number }>,
  heard: Word[],
): string[] {
  return turns.flatMap((t) => {
    const last = t.tail?.at(-1);
    if (!last) return [];
    const near = heard
      .filter((w) => w.end > t.end - 2.6 && w.start < t.end + 0.35)
      .map((w) => toks(w.word).join(""));
    if (!near.length) return [];
    // Either of the last two, or the start of the last: a machine spells a word
    // two ways on two hearings.
    const ok = near.some((w) => w === last || (last.length > 4 && w.startsWith(last.slice(0, 4))));
    return ok ? [] : [t.id];
  });
}

const PIECE_S = 110;
/** The finished film heard again, for the turns whose last word is missing. */
export async function listenBack(
  env: Env,
  url: string,
  turns: Array<Pick<Shot, "id" | "tail"> & { at: number; end: number }>,
  f: Fetch,
): Promise<string[]> {
  const total = turns.at(-1)?.end ?? 0;
  const from: number[] = [];
  for (let t = 0; t < total; t += PIECE_S - 4) from.push(t);
  const heard: Word[] = [];
  for (let i = 0; i < from.length; i += 3)
    for (const ws of await Promise.all(
      from.slice(i, i + 3).map(async (at) => {
        const res = await video(
          env,
          "/clip/audio",
          { url, start_s: at, duration_s: Math.min(PIECE_S, total - at + 1) },
          f,
        );
        if (!res.ok) throw new Error("not heard");
        return (await whisperWords(env, await res.arrayBuffer())).map((w) => ({
          ...w,
          start: w.start + at,
          end: w.end + at,
        }));
      }),
    ))
      heard.push(...ws);
  return cutShort(turns, heard);
}
