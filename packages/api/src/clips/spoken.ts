// A video he reads into a microphone, a line at a time (2026-12-31, the author:
// "it should be, as easy as loading up the thing. Okay, I see that the script is
// written for me ... so it's just so simple for me to just make content every
// day"). A clip plays, he answers it, the next clip plays. Each line is a
// recording of its own, so none has to be looked for in a longer one.
//
// It is a video of the one editor (stack.ts) whose clips are short turns, and it
// is drawn as one film: his voice goes over the speaker's picture, which carries
// on without its sound and is held well back, with his words large on it; or
// over a chart, or the words of a document. The music runs under all of it.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { Word } from "./align";
import type { CommentaryRow } from "./commentary";
import { cutSpans } from "./lines";
import {
  FILM_STYLES,
  FPS,
  type FilmStyle,
  type Frame,
  type Laid,
  NO_BANNER,
  type Over,
  type Shot,
  cleanFrame,
  cleanOver,
  cleanShots,
  framesOf,
  matchWords,
  phrases,
  saidBy,
  secondsOf,
  soundKey,
  timed,
  toks,
  unlearnt,
  unplaced,
} from "./montage-make";
import { SHORT_TARGET_S } from "./short-fit";
import { type ChartItem, type Piece, type Show, cleanShow } from "./shows";
import {
  STUDIO,
  type StackPart,
  type StackPlan,
  type StackTake,
  type YouPart,
  addRecordingOf,
  changeRow,
  findParts,
  heardWords,
  newStack,
  partId,
  planOf,
  recUrl,
  saveOpened,
  stackById,
  stackTakes,
  studioKey,
  studioUrl,
  writePlan,
  youParts,
} from "./stack";
import { drawClips, laidOut, makeTurns, soundOfAll } from "./turns";
import { video } from "./watch";
import type { Tone } from "./writer";

type Fetch = typeof fetch;
type Stage = (s: string, pct: number) => Promise<unknown>;

/** The look after the last video's, so no two in a row are the same. Pure. */
export const styleAfter = (last?: FilmStyle): FilmStyle =>
  FILM_STYLES[(last ? FILM_STYLES.indexOf(last) + 1 : 0) % FILM_STYLES.length] ?? "night";

/** How such a video looks and sounds until he says otherwise. */
export const SPOKEN = { ask: "", line: false, music: "dark", film: true } as const;
/** How the voices are set (montage/sound.py): raised, the sound is mixed again. */
const VOICES = 2;
/** His own turn runs this long at most before the picture starts afresh. */
const LONGEST_S = 50;
/** A line of his longer than this is not one line. */
export const MAX_LINE_S = 240;
/** How long the speaker is seen going dark before footage comes up. */
const GOES_DARK_S = 0.7;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Whether it can be made as one film: nothing in it but short turns and lines
 *  he speaks. One with a cut clip whose recording has gone is made the other way. */
export const isSpoken = (p: StackPlan): boolean =>
  !!p.spoken &&
  p.parts.some((x) => x.kind === "turn") &&
  p.parts.every((x) => x.kind !== "clip") &&
  // A line read on camera is one too; a whole video recorded in one go is not.
  p.recs.every((x) => /^audio\//.test(x.mime) || !!x.part);

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** The words of a line with its numbers in figures, for telling whether two are
 *  the same: a machine writes "45%" where he was given "forty-five percent".
 *  Pure. */
export function plainWords(s: string): string[] {
  const w = toks(
    s
      .replace(/%/g, " percent ")
      .replace(/(\d),(?=\d{3})/g, "$1")
      .replace(/-/g, " "),
  );
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) {
    const x = w[i] as string;
    const t = TENS.indexOf(x);
    const o = ONES.indexOf(w[i + 1] ?? "");
    if (t >= 0 && o > 0 && o < 10) {
      out.push(String((t + 2) * 10 + o));
      i++;
    } else out.push(t >= 0 ? String((t + 2) * 10) : ONES.includes(x) ? String(ONES.indexOf(x)) : x);
  }
  return out;
}

/** His words on the screen: as written where he read them near enough word for
 *  word, so a name is spelled right, else as they were heard. Times are the
 *  recording's own. Pure. */
export function wordsShown(
  say: string,
  words: Word[],
  max: number,
): Array<{ t: number; text: string }> {
  const first = words[0];
  if (!first) return [];
  const heard = words.map((w) => w.word.trim()).join(" ");
  const [want, got] = [plainWords(say), plainWords(heard)];
  const had = new Map<string, number>();
  for (const w of got) had.set(w, (had.get(w) ?? 0) + 1);
  let same = 0;
  for (const w of want) {
    const n = had.get(w) ?? 0;
    if (n) same++;
    had.set(w, n - 1);
  }
  const read =
    want.length > 0 &&
    same >= want.length * 0.76 &&
    Math.abs(got.length - want.length) <= Math.max(2, want.length * 0.2);
  const text = read ? say : heard;
  const t = timed(text, words, 0, 0, phrases(text, max));
  if (!t) return [{ t: first.start, text: phrases(heard, max).join(" ") }];
  return t.caps.map((c) => ({ t: r3(t.from + c.t), text: c.text }));
}

/** When he says some words of his line, in the recording's own time; null when
 *  they are not in what he read. Pure. */
export function saidAt(say: string, on: string, words: Word[]): number | null {
  const [all, want] = [toks(say), toks(on)];
  const i = want.length ? all.findIndex((_, k) => want.every((w, j) => all[k + j] === w)) : -1;
  const m = i < 0 ? null : matchWords(say, words);
  const hit = m?.slice(i, i + Math.max(4, want.length)).find((x) => x !== null);
  return hit === undefined || hit === null ? null : (words[hit]?.start ?? null);
}

/** One line as he read it: its words, and the stretches of it that are used. */
export interface Read {
  say: string;
  words: Word[];
  spans: Array<{ from: number; to: number }>;
}
const lasts = (x: Read) => x.spans.reduce((n, s) => n + s.to - s.from, 0);

/** The parts of a graphic with when each arrives, in the time of the lines it
 *  stays up for, as they were cut. All of them or none: some by his words and
 *  some by the clock could come in the wrong order. Pure. */
export function cued<T extends { on?: string; at?: number }>(parts: T[], lines: Read[]): T[] {
  const at = parts.map((p) => {
    let before = 0;
    for (const x of lines) {
      const t = p.on ? saidAt(x.say, p.on, x.words) : null;
      if (t === null) {
        before += lasts(x);
        continue;
      }
      for (const s of x.spans) {
        if (t < s.to) return r3(Math.max(0, before + Math.max(0, t - s.from) - 0.2));
        before += s.to - s.from;
      }
      return r3(before);
    }
    return null;
  });
  const known = at.every((t, i) => t !== null && (!i || t >= (at[i - 1] as number)));
  return parts.map(({ on: _on, at: _at, ...p }, i) =>
    known ? { ...p, at: at[i] as number } : p,
  ) as T[];
}

/** A stretch in pieces of LONGEST_S at most, broken between words. Pure. */
function pieces(from: number, to: number, words: Word[]): Array<{ from: number; to: number }> {
  const out: Array<{ from: number; to: number }> = [];
  let a = from;
  while (to - a > LONGEST_S) {
    const gaps = words.flatMap((w, i) => {
      const n = words[i + 1];
      return n && w.end > a + LONGEST_S / 2 && n.start < a + LONGEST_S
        ? [{ at: (w.end + n.start) / 2, by: n.start - w.end }]
        : [];
    });
    const cut = gaps.sort((x, y) => y.by - x.by)[0]?.at ?? a + LONGEST_S;
    out.push({ from: a, to: cut });
    a = cut;
  }
  return [...out, { from: a, to }];
}

/** The pictures over a stretch of a line, the last one running to its end. Pure. */
export function overIn(over: Over[], from: number, len: number): Over[] {
  return over.flatMap((o, i) => {
    const end = over[i + 1]?.t ?? 1e9;
    const a = Math.max(o.t, from);
    const b = Math.min(end, from + len);
    return b - a < 0.1 ? [] : [{ ...o, t: r3(a - from), s: r3(b - a), from: r3(o.from + a - o.t) }];
  });
}

/** A cut thing's first part and its figures, timed together, put back apart. */
function splitBoard(
  show: Extract<Show, { kind: "split" }>,
  when: (x: Piece[]) => Piece[],
): Extract<NonNullable<Shot["board"]>, { kind: "split" }> {
  const [cut, ...items] = when([show.parts[0], ...show.items]);
  return {
    ...show,
    source: show.source ?? "",
    parts: [cut ?? show.parts[0], show.parts[1]],
    items: items as ChartItem[],
  };
}

/** Whether his next line (or the one before) comes straight after this one. */
function follows(plan: StackPlan, said: StackPart[], p: StackPart, by: 1 | -1): StackPart | null {
  for (let i = plan.parts.indexOf(p) + by; plan.parts[i]; i += by) {
    const x = plan.parts[i] as StackPart;
    if (x.kind !== "you") return null;
    if (said.includes(x)) return x;
  }
  return null;
}
/** Every line of his from `x` to `p` with nothing of anybody else's between. */
function between(plan: StackPlan, said: StackPart[], x: StackPart, p: StackPart): StackPart[] {
  const [a, b] = [plan.parts.indexOf(x), plan.parts.indexOf(p)].sort((m, n) => m - n) as [
    number,
    number,
  ];
  const all = plan.parts.slice(a, b + 1);
  return all.every((y) => y.kind === "you") ? all.filter((y) => said.includes(y)) : [];
}
const sameRun = (plan: StackPlan, said: StackPart[], x: StackPart, p: StackPart) =>
  between(plan, said, x, p).length > 0;
const shown = (p: StackPart) =>
  p.kind === "you" && p.look === "show" && p.show ? JSON.stringify(p.show) : "";
const sameShow = (plan: StackPlan, said: StackPart[], x: StackPart, p: StackPart) =>
  between(plan, said, x, p).every((y) => shown(y) === shown(p));

/** What is kept either side of his voice when its edges are known from the sound,
 *  and after the last line of a video (2027-01-01, the author: "it shows me like
 *  standing ... not saying anything at the beginning and the end"). */
const CLOSE_S: [number, number, number] = [0.08, 0.16, 0.6];

/** Words and a take brought in to where he really starts and stops. Pure. */
export function within<T extends { from: number; to: number }>(
  take: T,
  words: Word[],
  said?: [number, number],
): { take: T; words: Word[]; tight: boolean } {
  const a = Math.max(take.from, said?.[0] ?? 0);
  const z = Math.min(take.to, said?.[1] ?? 1e9);
  if (!said || z - a < 0.4) return { take, words, tight: false };
  return {
    take: { ...take, from: a, to: Math.max(z, a + 0.4) },
    words: words.flatMap((w) => {
      const start = Math.max(w.start, a);
      const end = Math.min(w.end, z);
      return end - start > 0.02 ? [{ ...w, start, end }] : [];
    }),
    tight: true,
  };
}

/** The whole video as turns in a row. A line not read yet holds its place when
 *  `waiting`, and is left out otherwise. Pure. */
export function laidSpoken(
  plan: StackPlan,
  takes: StackTake[],
  words: (rec: number) => Word[],
  url: (rec: number) => string,
  waiting = false,
  /** Whether he was on camera for a recording. */
  cam: (rec: number) => boolean = () => false,
  /** His voice for a recording, as a studio would have heard it. */
  voice: (rec: number) => string | undefined = () => undefined,
  /** Where he starts and stops talking in a recording. */
  edges: (rec: number) => [number, number] | undefined = () => undefined,
): Laid {
  const base = laidOut(plan).plan;
  const shots: Shot[] = [];
  const said = plan.parts.filter(
    (p) => p.kind === "you" && (waiting || takes.some((t) => t.part === p.id)),
  );
  const last = said.at(-1);
  // Lines one after another are one stretch of him talking: the picture stays
  // dim and carries on, and a graphic they share stays up (2027-01-01, the
  // author: "the chunks of me having to record are long").
  const reads = new Map<string, Read>();
  for (const p of said) {
    const took = p.kind === "you" ? takes.find((t) => t.part === p.id) : undefined;
    if (p.kind !== "you" || !took) continue;
    const { take, words: all, tight } = within(took, words(took.rec), edges(took.rec));
    const heard = all.filter((w) => w.start >= take.from - 0.02 && w.end <= take.to + 0.02);
    const spans = cutSpans(
      take,
      all,
      p === last && p === plan.parts.at(-1),
      tight ? CLOSE_S : undefined,
    ).flatMap((s) => pieces(s.from, s.to, heard));
    // Straight on into his next line, with a breath and no more.
    const on = spans.at(-1);
    if (follows(plan, said, p, 1) && on && heard.length)
      on.to = Math.max(Math.min(on.to, (heard.at(-1)?.end ?? on.to) + 0.24), on.from + 0.5);
    reads.set(p.id, { say: p.say, words: heard, spans });
  }
  const seen = (p: StackPart | null) => {
    const t = p && takes.find((x) => x.part === p.id);
    return !!t && cam(t.rec);
  };
  let along = 0;
  plan.parts.forEach((p, i) => {
    if (p.kind === "turn") {
      shots.push(p.shot);
      return;
    }
    if (p.kind !== "you") return;
    let take = takes.find((t) => t.part === p.id);
    if (!take && !waiting) return;
    // How each line of a run is drawn rests on how long the others are, so none
    // is drawn before all of them have been read and heard.
    if (waiting && !said.every((x) => !sameRun(plan, said, x, p) || reads.get(x.id)?.words.length))
      take = undefined;
    // The picture he talks over: the speaker he answers, carrying on; before
    // anyone has spoken, the one who is about to.
    const shotsBefore = plan.parts
      .slice(0, i)
      .flatMap((x) => (x.kind === "turn" && x.shot.kind === "said" ? [x.shot] : []));
    const before = shotsBefore.at(-1);
    const after = plan.parts
      .slice(i)
      .flatMap((x) => (x.kind === "turn" && x.shot.kind === "said" ? [x.shot] : []))[0];
    const under = before ?? after;
    if (!under) return;
    const { t: _t, ...frame } = {
      y: NO_BANNER,
      ...under.frame,
      ...under.reframes?.at(-1),
    } as Frame & { t?: number };
    const show = p.look === "show" ? p.show : undefined;
    const spans = reads.get(p.id)?.spans ?? [];
    const run = said.filter((x) => x === p || sameRun(plan, said, x, p));
    const mates = run.filter((x) => x === p || sameShow(plan, said, x, p));
    const read = (xs: StackPart[]) => xs.flatMap((x) => reads.get(x.id) ?? []);
    const total = (xs: StackPart[]) => read(xs).reduce((n, x) => n + lasts(x), 0);
    const nth = mates.indexOf(p);
    const carries = run.indexOf(p) > 0;
    const when = <T extends { on?: string; at?: number }>(x: T[]) => cued(x, read(mates));
    const base1 = {
      kind: "said" as const,
      src: under.src,
      day: "",
      // Nothing of his is written on the picture: it dims, and he is heard.
      who: [],
      frame,
      seen: true,
      heard: true,
      ...(show?.kind === "chart"
        ? { chart: { title: show.title, source: show.source ?? "", items: when(show.items) } }
        : {}),
      ...(show?.kind === "quote"
        ? {
            quote: {
              text: show.quote,
              who: show.who,
              ...(show.before ? { before: show.before } : {}),
              ...(show.after ? { after: show.after } : {}),
            },
          }
        : {}),
      ...(show?.kind === "said"
        ? { board: { kind: "said" as const, text: show.quote, mark: show.mark, who: show.who } }
        : {}),
      ...(show?.kind === "versus" ? { board: show } : {}),
      ...(show?.kind === "timeline"
        ? { board: { ...show, source: show.source ?? "", items: when(show.items) } }
        : {}),
      ...(show?.kind === "cross" || show?.kind === "fork"
        ? { board: { ...show, source: show.source ?? "", items: when(show.items) } }
        : {}),
      ...(show?.kind === "split" ? { board: splitBoard(show, when) } : {}),
      // Footage of his own choosing is seen plainly; only a speaker he has just
      // stopped goes dim.
      ...(p.over?.length && !show ? { lit: true } : {}),
    };
    if (!take) {
      shots.push({
        ...base1,
        id: `s${p.id}0`,
        from: under.to,
        to: under.to + 2,
        caps: [],
        mine: { url: "" },
      });
      return;
    }
    if (!carries) along = 0;
    let at = (before ? under.to : Math.max(0, under.from - total(run))) + along;
    // Stopped on the speaker's last picture while he goes through their words.
    const stopped = show?.kind === "said";
    let done = total(mates.slice(0, nth));
    const of = r3(total(mates));
    // The speaker goes dark, then the footage comes up (2027-01-01, the author:
    // "it should fade to dark and then the graphic comes up, or the stock footage").
    const late = before && !carries ? GOES_DARK_S : 0;
    const over = p.over?.map((o, k) => {
      const by = k ? 0 : Math.max(0, late - o.t);
      return { ...o, t: o.t + by, s: Math.max(0.5, o.s - by) };
    });
    const on = seen(p);
    spans.forEach((s, n) => {
      const len = r3(Math.max(0.5, s.to - s.from));
      shots.push({
        ...base1,
        id: `s${p.id}${n}`,
        from: r3(at),
        to: r3(at + len),
        caps: [],
        mine: {
          url: url(take.rec),
          ...(voice(take.rec) ? { voice: voice(take.rec) as string } : {}),
          from: r3(s.from),
          to: r3(s.from + len),
          up: n ? 0.02 : 0.06,
          down: n < spans.length - 1 ? 0.03 : 0.12,
          ...(on
            ? {
                cam: {
                  ...(!n && !seen(follows(plan, said, p, -1)) ? { in: true as const } : {}),
                  ...(n === spans.length - 1 && !seen(follows(plan, said, p, 1))
                    ? { out: true as const }
                    : {}),
                },
              }
            : {}),
        },
        ...(over?.length && !show
          ? { over: overIn(over, done - total(mates.slice(0, nth)), len) }
          : {}),
        ...(plan.mt?.style ? { beat: { at: r3(done), of } } : {}),
        ...(n || carries ? { join: true } : {}),
        ...(n < spans.length - 1 || nth < mates.length - 1 ? { holds: true } : {}),
      });
      if (!stopped) {
        at += len;
        along += len;
      }
      done += len;
    });
  });
  return { plan: { ...base, shots }, starts: new Set([0]), end: true };
}

/** How a video's plan is laid out, with everything he has read so far. */
export async function layerOf(
  env: Env,
  r: CommentaryRow,
  waiting = false,
): Promise<(p: StackPlan) => Laid> {
  const plan = planOf(r);
  const takes = stackTakes(r);
  const words = new Map<number, Word[]>();
  for (const n of new Set(takes.map((t) => t.rec)))
    words.set(n, plan.recs[n]?.heard ? await heardWords(env, r.id, n) : []);
  // All of them or none, so he sounds the same from one line to the next.
  const used = [...new Set(takes.map((t) => t.rec))];
  const clean = used.length > 0 && used.every((n) => plan.recs[n]?.studio === STUDIO);
  return (p) =>
    laidSpoken(
      p,
      takes,
      (n) => words.get(n) ?? [],
      (n) => recUrl(r, n),
      waiting,
      (n) => /^video\//.test(plan.recs[n]?.mime ?? ""),
      (n) => (clean ? studioUrl(r, n) : undefined),
      (n) => plan.recs[n]?.said,
    );
}

/** Each recording the video uses, put through the studio once and kept beside it
 *  (2027-01-01, the author, on his lines heard three ways: "the studio version
 *  sounds the best"). One that fails is tried again the next time; until all are
 *  there, every line is heard as he recorded it. */
export async function studioVoices(
  env: Env,
  r: CommentaryRow,
  f: Fetch = fetch,
  stop: () => Promise<boolean> = async () => false,
): Promise<{ left: number }> {
  const plan = planOf(r);
  const todo = [...new Set(stackTakes(r).map((t) => t.rec))].filter(
    (n) => plan.recs[n] && !(plan.recs[n]?.studio === STUDIO && plan.recs[n]?.said),
  );
  const done = new Map<string, [number, number]>();
  const next = [...todo];
  // One at a time in each container: each takes all of it for some seconds.
  await Promise.all(
    [0, 1, 2].map(async (lane) => {
      for (let n = next.shift(); n !== undefined; n = next.shift()) {
        if (await stop()) return;
        const key = plan.recs[n]?.key ?? "";
        const res = await video(env, "/clip/montage/voice", { url: recUrl(r, n) }, f, lane).catch(
          () => null,
        );
        // One that does not say where he starts and stops is the renderer before this
        // change, still up for a minute after an update: asked again next time.
        const heard = res?.headers.get("x-said");
        if (!res?.ok || !heard) {
          console.error(
            "studio voice",
            res?.status,
            (await res?.text().catch(() => ""))?.slice(0, 300),
          );
          continue;
        }
        await env.FILES.put(studioKey(key), await res.arrayBuffer(), {
          httpMetadata: { contentType: "audio/flac" },
        });
        const [a, z] = heard.split(",").map(Number);
        done.set(key, [a || 0, z || 0]);
      }
    }),
  );
  if (done.size)
    await changeRow(env, r.id, (now) => {
      const p = planOf(now);
      p.recs = p.recs.map((x) => {
        const said = done.get(x.key);
        return said ? { ...x, studio: STUDIO, said } : x;
      });
      return { plan: p };
    });
  return { left: todo.length - done.size };
}

/** A clip cut before, as a turn straight from its recording: its picture clean,
 *  its words and who says them the clip's own. One whose recording has gone
 *  stays as it was. */
async function asTurns(env: Env, plan: StackPlan): Promise<StackPart[]> {
  const { clipById } = await import("./data");
  const { clipCues } = await import("./commentary");
  const { heardClips, saidIn } = await import("./writer");
  const { outletOf, recordings } = await import("./montage-make");
  const out: StackPart[] = [];
  for (const p of plan.parts) {
    const c = p.kind === "clip" ? await clipById(env, p.clip) : null;
    if (p.kind !== "clip" || !c) {
      out.push(p);
      continue;
    }
    const lines = saidIn(c, await heardClips(env, [c])).filter(
      (s) => Math.min(s.t1, p.to) - Math.max(s.t0, p.from) > (s.t1 - s.t0) / 2,
    );
    const text = lines.length
      ? lines.map((s) => s.text).join(" ")
      : clipCues(c)
          .filter((q) => q.t1 > p.from && q.t0 < p.to)
          .map((q) => q.text)
          .join(" ");
    const src = (await recordings(env, [c.source_id])).get(c.source_id);
    const outlet = src ? outletOf(src.source) : "";
    let turns: Array<{ name?: string; speaker?: string; role?: string; text?: string }> = [];
    try {
      turns = JSON.parse(c.turns || "[]");
    } catch {}
    // Whose words these are: the turn of the clip that holds most of them.
    const mine = new Set(toks(text));
    const who = turns
      .map((t) => ({ t, n: toks(t.text ?? "").filter((w) => mine.has(w)).length }))
      .sort((a, b) => b.n - a.n)[0]?.t;
    // A clip's headline is never anybody's name: with none known, the outlet stands alone.
    const name = who?.name || who?.speaker || c.speaker || p.who || outlet || "Clip";
    const role = [who?.role, name === outlet ? "" : outlet].filter(Boolean).join(". ");
    const got = await cleanShots(env, [
      {
        n: 1,
        shot: {
          clip: c.id,
          from: p.from,
          to: Math.min(p.to, p.from + 59),
          day: c.day,
          who: [{ t: 0, name, role }],
          caps: phrases(text).map((x) => ({ t: 0, text: x })),
        },
      },
    ]);
    const shot = got.shots.get(1);
    out.push(shot ? { id: shot.id, kind: "turn", shot, ...(p.why ? { why: p.why } : {}) } : p);
  }
  return out;
}

/** Everything he needs before he reads: the clips drawn as they will be in the
 *  video, so what he answers is what people will have just seen. */
export async function getReady(
  env: Env,
  id: string,
  stage: Stage,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; more?: boolean }> {
  let r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  if (planOf(r).parts.some((p) => p.kind === "clip")) {
    await stage("Finding the clips in their recordings", 4);
    const parts = await asTurns(env, planOf(r));
    await writePlan(env, id, { ...planOf(r), parts });
    r = (await stackById(env, id)) ?? r;
  }
  if (!isSpoken(planOf(r)))
    return { ok: true, line: "Ready to read. The clips play once the video is made." };
  // Once he asks for the video itself, this stops and that starts.
  const wanted = async () =>
    !!(await one(
      env.DB,
      "SELECT id FROM admin_jobs WHERE kind = 'montage' AND target = ? AND status = 'queued' LIMIT 1",
      [id],
    ).catch(() => null));
  for (let k = 0; k < 12; k++) {
    const had = stackTakes(r);
    if (had.length) {
      await findParts(env, r, f);
      r = (await stackById(env, id)) ?? r;
      await studioVoices(env, r, f, wanted);
      r = (await stackById(env, id)) ?? r;
    }
    const all = await drawClips(env, r, await layerOf(env, r, true), stage, f, wanted);
    if (await wanted()) return { ok: true, line: "Making the video." };
    if (!all) return { ok: true, more: true, line: "Still getting the clips ready." };
    // Lines he read in the meantime.
    const now = await stackById(env, id);
    const read = (x: CommentaryRow) => JSON.stringify(stackTakes(x).map((t) => [t.part, t.rec]));
    if (!now || read(now) === read(r)) break;
    r = now;
  }
  return stackTakes(r).length
    ? { ok: true, line: "What you have read is drawn." }
    : { ok: true, line: "Ready to read." };
}

const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** The film: what he read is heard, the sound is mixed first so he can listen
 *  while the pictures are drawn, then it is drawn and joined. */
export async function spokenFilm(
  env: Env,
  row: CommentaryRow,
  stage: Stage,
  f: Fetch,
  workMs?: number,
): Promise<{ ok: boolean; line: string; out?: string; more?: boolean }> {
  const { stopped } = await import("./jobs");
  await stage("Listening to your lines", 3);
  const found = await findParts(env, row, f);
  const heard = (await stackById(env, row.id)) ?? row;
  await stage("Your voice through the studio", 4);
  const plain = (await studioVoices(env, heard, f, () => stopped(env, row.id))).left;
  const r = (await stackById(env, row.id)) ?? heard;
  if (!found.takes.length)
    return {
      ok: false,
      line: planOf(r).recs.length
        ? "Nothing could be heard in what you recorded. Check the microphone and read a line again."
        : "You have not read any of it yet.",
    };
  const lay = await layerOf(env, r);
  const of = await hash(
    JSON.stringify([
      VOICES,
      planOf(r).mt?.music,
      lay(planOf(r)).plan.shots.map((s) => s.mine ?? [s.id, saidBy(s).map((x) => x.text)]),
    ]),
  );
  const mix = async (say: Stage) => {
    if ((await env.FILES.head(soundKey(r.id)))?.customMetadata?.of !== of)
      await soundOfAll(env, r, lay, of, say, f);
  };
  // A clip whose words have not been found yet is found by the sound, and where it
  // starts and ends settles its picture, so the sound goes first. Otherwise the two
  // are done at once: the sound was a minute of three (2027-01-01).
  const first = lay(planOf(r)).plan.shots.some(unplaced);
  if (first) await mix((s, pct) => stage(s, 5 + pct * 0.15));
  // Kept as an answer, so a mix that fails while a picture does is not lost.
  const mixed = first
    ? null
    : mix(async () => {}).then(
        () => null,
        (e: Error) => e,
      );
  const made = await makeTurns(
    env,
    (await stackById(env, r.id)) ?? r,
    (s, pct) => stage(s, 20 + pct * 0.8),
    f,
    workMs,
    lay,
    () => stopped(env, r.id),
  );
  const wrong = await mixed;
  if (wrong) throw wrong;
  if (!("line" in made)) return { ok: false, line: "It could not be joined. Make it again." };
  const left = found.missing;
  // Said, so a voice that sounds different has a reason he can read.
  if (plain && !made.more)
    made.line += " Your voice is as you recorded it: the studio sound did not work this time.";
  return left.length && !made.more
    ? {
        ...made,
        line: `${made.line} ${left.length === 1 ? `Line ${left[0]} is` : `Lines ${left.join(", ")} are`} not in it: nothing was heard there.`,
      }
    : made;
}

/** One line as he read it, kept beside the takes of it there are. The newest is
 *  the one in the video unless the page says an earlier one sounds better. */
export async function keepLine(
  env: Env,
  id: string,
  part: string,
  body: ArrayBuffer,
  mime: string,
  seconds: number,
  o: { wave?: string; flaw?: string; use?: boolean } = {},
): Promise<{ ok: boolean; line: string; rec?: number }> {
  const r = await stackById(env, id);
  const p = r ? youParts(planOf(r)).find((x) => x.id === part) : null;
  if (!r || !p) return { ok: false, line: "That line is gone. Reload the page." };
  const kind = mime.split(";")[0]?.trim() ?? "";
  if (!/^(audio\/(webm|mp4|ogg|mpeg|wav|x-m4a|aac)|video\/(webm|mp4))$/.test(kind))
    return { ok: false, line: "That is not a recording." };
  if (body.byteLength < 800 || !(seconds > 0.4))
    return { ok: false, line: "That recording is empty. Read it again." };
  if (seconds > MAX_LINE_S)
    return {
      ok: false,
      line: "That is over four minutes for one line. Read it in shorter pieces.",
    };
  const key = `commentary/${id}/say-${part}-${Date.now().toString(36)}`;
  await env.FILES.put(key, body, { httpMetadata: { contentType: kind } });
  const rec = await addRecordingOf(
    env,
    id,
    {
      key,
      mime: kind,
      seconds: Math.round(seconds * 10) / 10,
      at: new Date().toISOString(),
      watched: true,
      part,
      ...(/^\d{8,60}$/.test(o.wave ?? "") ? { wave: o.wave as string } : {}),
      ...(o.flaw ? { flaw: o.flaw.slice(0, 40) } : {}),
    },
    part,
    o.use !== false,
  );
  await drawAhead(env, id).catch(() => {});
  return { ok: true, line: "Kept.", rec };
}

/** Draw what he has read while he reads the rest, so there is little left to do
 *  when he asks for the video (2027-01-01, the author: "it took a while to process
 *  that video"). */
async function drawAhead(env: Env, id: string): Promise<void> {
  const r = await stackById(env, id);
  if (!r || !isSpoken(planOf(r))) return;
  const { enqueue } = await import("./jobs");
  await enqueue(env, "ready", id, "Drawing what you have read", { page: `/admin/say/${id}` });
}

/** When each line of his starts in the film, and when what he answers does, in
 *  seconds. Pure. */
export function linesAt(laid: Laid, parts: StackPart[]): Map<string, { at: number; to: number }> {
  const out = new Map<string, { at: number; to: number }>();
  const mine = parts.filter((p) => p.kind === "you").map((p) => p.id);
  let t = 0;
  for (const s of laid.plan.shots) {
    const len = framesOf(s) / FPS;
    const id = s.mine ? mine.find((x) => s.id.startsWith(`s${x}`)) : undefined;
    if (id) out.set(id, { at: r3(out.get(id)?.at ?? t), to: r3(t + len) });
    t += len;
  }
  return out;
}

/** A line of his put before everything else, for a video that starts on a clip. */
export async function openOn(
  env: Env,
  id: string,
  o: { say?: string; alts?: string[]; show?: unknown } = {},
): Promise<{ ok: boolean; line: string; part?: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const plan = planOf(r);
  const first = plan.parts[0];
  const read = first && stackTakes(r).some((t) => t.part === first.id);
  // One not read yet can be written again.
  if (first?.kind === "you" && (read || !o.say))
    return { ok: true, line: "It opens on you already.", part: first.id };
  const say = (o.say ?? "").trim().slice(0, 1500);
  const show = cleanShow(o.show);
  const made: YouPart = {
    id: partId(),
    kind: "you",
    say,
    look: show ? "show" : "pause",
    ...(show ? { show } : {}),
    ...(say ? { wrote: say } : {}),
    ...(o.alts?.length ? { alts: o.alts.map((x) => x.trim().slice(0, 1500)).slice(0, 3) } : {}),
  };
  await writePlan(env, id, {
    ...plan,
    parts: [made, ...(first?.kind === "you" ? plan.parts.slice(1) : plan.parts)],
  });
  return { ok: true, line: "Added.", part: made.id };
}

/** Put a clip before a part, or change what is seen under his lines, leaving
 *  everything he recorded as it is (2027-01-01, the author: "I don't wanna
 *  re-record the audio"). */
export async function reEdit(
  env: Env,
  id: string,
  raw: unknown,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "No such video." };
  const o = (raw ?? {}) as { before?: unknown; turn?: unknown; lines?: unknown; drop?: unknown };
  const plan = planOf(r);
  for (const x of Array.isArray(o.lines) ? (o.lines as Array<Record<string, unknown>>) : []) {
    const p = plan.parts.find((y) => y.id === x.id);
    if (p?.kind !== "you") return { ok: false, line: `No such line: ${String(x.id)}.` };
    // The words he reads from; what he has recorded of them stays.
    if (typeof x.say === "string" && x.say.trim()) p.say = x.say.trim().slice(0, 1500);
    if (x.over !== undefined) {
      const over = cleanOver(x.over, MAX_LINE_S);
      if (over.length) p.over = over;
      else p.over = undefined;
      p.look = over.length ? "pause" : p.look;
    }
    if (x.show !== undefined) {
      const show = cleanShow(x.show);
      if (!show) return { ok: false, line: "That is not a graphic it can draw." };
      p.show = show;
      p.look = "show";
      p.over = undefined;
    }
  }
  // A line with no words and no recording taken out.
  if (typeof o.drop === "string") {
    const p = plan.parts.find((x) => x.id === o.drop);
    if (p?.kind !== "you" || p.say.trim() || stackTakes(r).some((t) => t.part === p.id))
      return { ok: false, line: "Only an empty line can be taken out here." };
    plan.parts = plan.parts.filter((x) => x !== p);
  }
  if (o.turn) {
    const got = await cleanShots(env, [{ n: 1, shot: o.turn as Record<string, unknown> }]);
    const shot = got.shots.get(1);
    if (!shot) return { ok: false, line: got.wrong.join(" ") || "That clip could not be used." };
    const at = plan.parts.findIndex((p) => p.id === o.before);
    plan.parts.splice(at < 0 ? plan.parts.length : at, 0, { id: shot.id, kind: "turn", shot });
  }
  await writePlan(env, id, plan);
  return { ok: true, line: "Changed. Make it again to see it." };
}

/** Where one turn's picture is looked at, set by hand; with `words`, its ends
 *  are found from what is said in it again and not from the times given. */
export async function setFrame(
  env: Env,
  id: string,
  part: string,
  raw: unknown,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  const o = (raw ?? {}) as { words?: unknown; from?: unknown; to?: unknown; caps?: unknown };
  const frame = cleanFrame(raw);
  if (!r || !(frame || o.words === true)) return { ok: false, line: "Nothing to change." };
  const plan = planOf(r);
  const p = plan.parts.find((x) => x.id === part);
  if (p?.kind !== "turn") return { ok: false, line: "No such turn." };
  if (frame) {
    const { reframes: _r, ...shot } = p.shot;
    p.shot = { ...shot, frame, seen: true };
  }
  if (o.words === true) {
    const [from, to] = [Number(o.from), Number(o.to)];
    if (from >= 0 && to > from) p.shot = { ...p.shot, from, to };
    // What is said in it, line for line as it stands now.
    const caps = Array.isArray(o.caps) ? o.caps.map((x) => String(x).trim().slice(0, 220)) : [];
    if (caps.length === p.shot.caps.length)
      p.shot.caps = p.shot.caps.map((c, i) => ({ ...c, text: caps[i] || c.text }));
    unlearnt(p.shot, "trim");
  }
  await writePlan(env, id, plan);
  return { ok: true, line: "Set." };
}

/** One line and the clip it answers, as a video of its own, from the same
 *  recordings. */
export async function shortFrom(
  env: Env,
  id: string,
  part: string,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const plan = planOf(r);
  const at = plan.parts.findIndex((p) => p.id === part && p.kind === "you");
  const take = stackTakes(r).find((t) => t.part === part);
  if (at < 0 || !take) return { ok: false, line: "Read that line first." };
  let from = at;
  while (from > 0 && plan.parts[from - 1]?.kind === "turn") from--;
  if (from === at) return { ok: false, line: "No clip plays before that line." };
  return ofItsOwn(env, id, plan, plan.parts.slice(from, at + 1), [take]);
}

/** The Short of one he read out: the same lines and recordings with some of its
 *  clips left out (2027-01-01, the author: "I need a YouTube shorts version"). */
export async function shorterOf(
  env: Env,
  id: string,
  keep: string[],
): Promise<{ ok: boolean; line: string; id?: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const plan = planOf(r);
  const parts = plan.parts.filter((p) => keep.includes(p.id));
  const takes = stackTakes(r).filter((t) => keep.includes(t.part));
  if (!parts.length || !takes.length) return { ok: false, line: "None of that is in the video." };
  const lay = await layerOf(env, { ...r, takes: JSON.stringify(takes) });
  const s = secondsOf(lay({ ...plan, parts }).plan);
  if (s > SHORT_TARGET_S)
    return {
      ok: false,
      line: `That runs ${Math.round(s)} seconds, and a Short may be three minutes. Leave some out.`,
    };
  return ofItsOwn(env, id, plan, parts, takes);
}

async function ofItsOwn(
  env: Env,
  id: string,
  plan: StackPlan,
  parts: StackPart[],
  takes: StackTake[],
): Promise<{ ok: boolean; line: string; id?: string }> {
  const m = await newStack(env, {
    title: `${plan.title}, short`,
    story: plan.story,
    more: {
      spoken: true,
      mt: plan.mt ?? { ...SPOKEN },
      recs: plan.recs.map((x) => ({ ...x, shared: true })),
      short_of: id,
    },
  });
  for (const n of new Set(takes.map((t) => t.rec))) {
    const o = await env.FILES.get(`commentary/${id}/heard-${n}.json`);
    if (o) await env.FILES.put(`commentary/${m.id}/heard-${n}.json`, await o.text());
  }
  await saveOpened(env, m.id, parts, takes);
  const { makeVideo } = await import("./turns");
  await makeVideo(env, m.id, "Making the short");
  return { ok: true, id: m.id, line: "Making it now." };
}

/** A video to read, begun from a story or his own words, and handed to the
 *  writer. */
export async function beginSpoken(
  env: Env,
  o: { story?: string; clip?: string; take?: string; minutes?: number; tone?: Tone },
): Promise<{ ok: boolean; line: string; id?: string }> {
  const { queueWrite } = await import("./writer");
  const { clipById, clipHeadline } = await import("./data");
  const story = (o.story ?? "").trim().slice(0, 120);
  const take = (o.take ?? "").trim().slice(0, 1200);
  const c = o.clip ? await clipById(env, o.clip) : null;
  if (!story && !take && !c) return { ok: false, line: "Pick a story, or say what it is about." };
  const { stacks } = await import("./stack");
  const last = (await stacks(env)).map(planOf).find((p) => p.spoken && !p.short_of)?.mt?.style;
  const { id } = await newStack(env, {
    title: story || (c ? clipHeadline(c) : take.slice(0, 80)),
    story: story || c?.story || "",
    parts: c ? [{ kind: "clip", clip: c.id }] : [],
    more: { spoken: true, mt: { ...SPOKEN, style: styleAfter(last) } },
  });
  await run(env.DB, "UPDATE clip_commentaries SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    id,
  ]);
  await queueWrite(env, id, { take, minutes: o.minutes ?? 2, tone: o.tone ?? "edge" });
  return { ok: true, line: "Being written.", id };
}

export interface Waiting {
  r: CommentaryRow;
  pic: string;
  at: "ready" | "read" | "failed" | "making" | "writing";
  /** How far a job on it has got. */
  pct?: number;
}
const FIRST: Array<Waiting["at"]> = ["ready", "read", "failed", "making", "writing"];

/** The top of the Studio: videos waiting to be read, and what is in the news
 *  with clips to answer. Nothing here asks a model. */
export async function sayToday(env: Env): Promise<{
  waiting: Waiting[];
  stories: Array<{ story: string; clip: string; headline: string; n: number }>;
}> {
  const { stacks } = await import("./stack");
  const { jobFor, jobsNow } = await import("./jobs");
  const { picKey } = await import("./montage-make");
  const [rows, jobs] = await Promise.all([stacks(env), jobsNow(env).catch(() => [])]);
  const since = Date.now() - 10 * 86400_000;
  const mine = rows.filter((r) => planOf(r).spoken);
  // Finished ones stay until he has downloaded them.
  const open = mine
    .filter(
      (r) =>
        !(r.status === "done" && planOf(r).got) &&
        Date.parse(`${(r.updated_at ?? r.created_at ?? "").replace(" ", "T")}Z`) > since,
    )
    .slice(0, 6);
  const waiting: Waiting[] = await Promise.all(
    open.map(async (r) => {
      const plan = planOf(r);
      const t = plan.parts.find((p) => p.kind === "turn");
      const c = plan.parts.find((p) => p.kind === "clip");
      const has = t ? await env.FILES.head(picKey(r.id, t.id)).catch(() => null) : null;
      const j = jobFor(jobs, r.id);
      const at: Waiting["at"] =
        j?.kind === "script"
          ? "writing"
          : j && j.kind !== "ready"
            ? "making"
            : r.status === "failed"
              ? "failed"
              : r.status === "done" && r.out_id
                ? "ready"
                : "read";
      return {
        r,
        pic: has
          ? `/admin/videos/${r.id}/turn/${t?.id}.jpg`
          : c?.kind === "clip"
            ? `/clips/${c.clip}.jpg`
            : "",
        at,
        ...(j && at !== "read" ? { pct: Math.round(j.pct ?? 0) } : {}),
      };
    }),
  );
  // What he can do now comes first, and one begun before one that is not.
  const begun = (w: Waiting) => (stackTakes(w.r).length ? 0 : 1);
  waiting.sort((a, b) => FIRST.indexOf(a.at) - FIRST.indexOf(b.at) || begun(a) - begun(b));
  const clips = await all<{ id: string; story: string | null; headline: string | null }>(
    env.DB,
    `SELECT id, story, COALESCE(headline, '') AS headline FROM clip_moments
     WHERE status = 'cut' AND clip_key IS NOT NULL AND COALESCE(kind, 'clip') IN ('clip', 'exchange')
     AND source_id NOT LIKE 'kino%' AND day >= date('now', '-4 days')
     ORDER BY day DESC, post_score DESC LIMIT 60`,
  ).catch(() => []);
  const taken = new Set(mine.map((r) => planOf(r).story).filter(Boolean));
  const stories = new Map<string, { story: string; clip: string; headline: string; n: number }>();
  for (const c of clips) {
    if (c.story && taken.has(c.story)) continue;
    const k = c.story || c.id;
    const had = stories.get(k);
    if (had) had.n++;
    else stories.set(k, { story: c.story ?? "", clip: c.id, headline: c.headline ?? "", n: 1 });
  }
  return { waiting, stories: [...stories.values()].slice(0, 5) };
}
