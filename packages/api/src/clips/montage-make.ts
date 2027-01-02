// Short turns from many recordings, back to back (2026-12-27 as the Montage
// maker, the author, after the G20 and Stellantis montages were made for him in
// a session: "put these features in canopticon so that canopticon can do these
// edits"; from 2026-12-28 a kind of part in the one editor, stack.ts). A turn is
// cut straight from its recording: no clip is made first.
//
// This file is the turns themselves: what one holds, how its words are timed
// against the sound, how its speaker is found, what to look at, and drawing.
// Everything the renderer draws is worked out from the turns in order
// (`requestsOf`), so a turn's file is named by what it holds: change one and
// only that one is drawn again. How they sit in a video is turns.ts.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import type { Word } from "./align";
import { SITE } from "./commentary";
import { type ClipRow, clipById } from "./data";
import { playable } from "./fed";
import type { MontageSource } from "./montage";
import type { ChartItem, Moment, Show, Side } from "./shows";
import { SLIVER_S, mend, place } from "./turn-ends";
import { newId, sourceName, video, whisperWords } from "./watch";

type Fetch = typeof fetch;

export const MAX_SHOTS = 160;
/** The longest one shot may run. */
export const MAX_SHOT_S = 60;
export const FPS = 30;
const TAIL_FRAMES = 57;
/** A shot added from the library starts and ends this much outside its words. */
const BEFORE_S = 0.12;
const AFTER_S = 0.3;
export const MUSIC = ["steady", "urgent", "calm", "dark", "none"] as const;
export type Music = (typeof MUSIC)[number];

export interface Frame {
  x?: [number, number];
  y?: [number, number];
  cx?: number;
  cy?: number;
  z?: number;
  whole?: boolean;
}
/** Another recording's picture while this turn's voice goes on. */
export interface Over {
  t: number;
  /** How long it stays, in seconds. */
  s: number;
  src: string;
  from: number;
  frame?: Frame | undefined;
  /** What stands beside it on screen in place of the outlet's name, when the
   *  picture is older than the story: "Stellantis, 2018". */
  tag?: string;
  /** Its last picture stays if that recording cuts away. */
  hold?: boolean;
  /** How long it was on screen before this, so its slow push carries on. */
  on?: number;
}
/** The looks of a film he reads, in the order they take turns (draw.py). */
export const FILM_STYLES = ["night", "ink", "paper", "deep"] as const;
export type FilmStyle = (typeof FILM_STYLES)[number];

export interface Shot {
  id: string;
  /** Someone talking, or a date and a line over footage. */
  kind: "said" | "card";
  /** The recording (clip_sources) and the seconds of it. */
  src: string;
  from: number;
  to: number;
  /** When it was said (YYYY-MM-DD), and how the screen says it when that is
   *  not the whole date ("October 2025"). */
  day: string;
  when?: string | undefined;
  /** What stands on its picture in place of the outlet's name. */
  tag?: string;
  /** Who is talking, from the shot's start; a second one later in the shot is
   *  someone answering. */
  who: Array<{ t: number; name: string; role: string }>;
  caps: Array<{ t: number; text: string }>;
  card?: { big: string; small: string; black?: boolean };
  over?: Over[] | undefined;
  /** The moment the whole video builds to: the music climbs to it, stops just
   *  before, and lands on it. */
  peak?: boolean | undefined;
  /** A place and its own sound, with nobody talking. */
  scene?: boolean | undefined;
  /** The answer to the montage's question changes here. */
  figure?: Array<{ t: number; value: string; label: string }> | undefined;
  frame?: Frame;
  /** The camera changed inside the shot: where the speaker is from then. */
  reframes?: Array<Frame & { t: number }> | undefined;
  /** What the wide frame does differently. */
  wide?: Frame;
  /** Carries straight on from the shot before: no flash, no click. */
  join?: boolean | undefined;
  /** The music stops from this second, for a line that should stand alone. */
  alone?: number;
  /** The words were timed against the sound, and the speaker was found. */
  heard?: boolean;
  seen?: boolean;
  /** Its ends were moved by hand, so its words no longer say where they are. */
  trim?: boolean;
  // Found out by turn-ends.ts, not given:
  /** Its ends were checked against the sound and the picture. */
  ended?: boolean;
  /** Seconds of steady picture just before it and just after it. */
  before?: number;
  after?: number;
  /** The recording changes camera this far in, too near an end to be a shot. */
  cutIn?: number;
  cutOut?: number;
  /** Not all its words were found in the sound. */
  lost?: boolean;
  /** The last words of it, as a machine hears them. */
  tail?: string[];
  /** Where its words really are (word-cut.ts), in the recording's own seconds:
   *  its sound from `a` to `z`, the talking from `b` to `d`. */
  placed?: PlacedAt;
  /** Stretches where nobody is near enough to the camera to be talking. */
  away?: Array<[number, number]>;
  /** His own voice over this picture (spoken.ts). Worked out each time from what
   *  he recorded, never kept on a turn; with no address it is a line he has not
   *  read yet, which holds its place and is not drawn. */
  mine?:
    | {
        url: string;
        /** The same recording as a studio would have heard it, for the sound. */
        voice?: string;
        from: number;
        to: number;
        up: number;
        down: number;
        /** He was on camera for it, so he is seen in a corner; whether he comes up
         *  with this stretch and goes after it. */
        cam?: { in?: true; out?: true };
      }
    | { url: ""; voice?: never; from?: never; to?: never; up?: never; down?: never; cam?: never };
  holds?: boolean;
  /** Footage he chose to talk over: seen plainly, not held back. */
  lit?: boolean;
  chart?: { title: string; source: string; items: ChartItem[] };
  quote?: { text: string; who: string; before?: string; after?: string };
  board?:
    | { kind: "said"; text: string; mark: string; who: string }
    | { kind: "versus"; left: Side; right: Side }
    | { kind: "timeline"; title: string; source: string; items: Moment[] }
    | (Extract<Show, { kind: "split" | "cross" | "fork" }> & { source: string });
  /** Where this is in the line he is saying, and how long the line is. */
  beat?: { at: number; of: number };
}
export interface PlacedAt {
  a: number;
  z: number;
  b: number;
  d: number;
  /** Somebody talks right up to the start of it, or straight on past its end;
   *  `next` is where the next pause comes. */
  tightIn?: true;
  tightOut?: true;
  next?: number;
  /** Its words could not be found in the sound. */
  not?: true;
}
export interface MontagePlan {
  title: string;
  dek: string;
  story: string;
  /** The one question it follows ("How many jobs?"), kept in the corner. */
  ask: string;
  /** A line across the screen that moves through the dates. */
  line: boolean;
  music: Music;
  /** Made to look and move like a film (2026-12-28). */
  film?: boolean;
  /** Which of the looks a film he reads has (LOOKS_OF). */
  style?: FilmStyle;
  /** Counts down to this day: "10 days before the strike". */
  zero?: { day: string; what: string };
  accent?: [number, number, number];
  /** The caption for posting it. */
  post: string;
  background: string;
  shots: Shot[];
}
export const words = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
const num = (x: unknown, lo: number, hi: number) => {
  const n = typeof x === "string" && !x.trim() ? Number.NaN : Number(x);
  return x !== null && x !== undefined && Number.isFinite(n)
    ? Math.min(hi, Math.max(lo, n))
    : undefined;
};
const list = (x: unknown) =>
  (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []) as Array<
    Record<string, unknown>
  >;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function cleanFrame(raw: unknown): Frame | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const f = raw as Record<string, unknown>;
  const pair = (v: unknown): [number, number] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const a = num(v[0], 0, 0.95);
    const b = num(v[1], 0.05, 1);
    return a !== undefined && b !== undefined && b - a >= 0.05 ? [a, b] : undefined;
  };
  const x = pair(f.x);
  const y = pair(f.y);
  const cx = num(f.cx, 0, 1);
  const cy = num(f.cy, 0, 1);
  const z = num(f.z, 1, 3);
  const out: Frame = {
    ...(x ? { x } : {}),
    ...(y ? { y } : {}),
    ...(cx !== undefined ? { cx } : {}),
    ...(cy !== undefined ? { cy } : {}),
    ...(z !== undefined ? { z } : {}),
    ...(typeof f.whole === "boolean" ? { whole: f.whole } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

/** Pictures over a voice, in order and inside the turn. Pure. */
export function cleanOver(raw: unknown, len: number): Over[] {
  return list(raw)
    .slice(0, 10)
    .flatMap((o): Over[] => {
      const src = words(o.src, 80);
      const from = num(o.from, 0, 200_000);
      const t = r3(num(o.t, 0, len) ?? 0);
      const s = r3(Math.min(len - t, num(o.s, 0.1, 30) ?? 3));
      const frame = cleanFrame(o.frame);
      if (!/^[\w-]+:[\w:.-]+$/.test(src) || from === undefined || s < 0.1) return [];
      const tag = words(o.tag, 60);
      return [{ t, s, src, from: r3(from), ...(frame ? { frame } : {}), ...(tag ? { tag } : {}) }];
    })
    .sort((a, b) => a.t - b.t);
}

/** A shot as given, made safe. Its recording is checked by the caller. Pure. */
export function cleanShot(raw: Record<string, unknown>): Shot | string {
  const src = words(raw.src, 80);
  const from = num(raw.from, 0, 200_000);
  const to = num(raw.to, 0, 200_000);
  if (!/^[\w-]+:[\w:.-]+$/.test(src)) return "it names no recording";
  if (from === undefined || to === undefined || to < from + 0.4)
    return "its end is not after its start";
  if (to - from > MAX_SHOT_S) return `it runs past ${MAX_SHOT_S} seconds`;
  const len = to - from;
  const at = (v: unknown) => r3(num(v, 0, len) ?? 0);
  const card = raw.card as Record<string, unknown> | undefined;
  const isCard = raw.kind === "card" || (!!card && !!words(card.big, 60));
  const when = words(raw.when, 40);
  const day = words(raw.day, 10);
  const frame = cleanFrame(raw.frame);
  const wide = cleanFrame(raw.wide);
  const reframes = list(raw.reframes)
    .slice(0, 12)
    .map((r) => ({ t: at(r.t), ...cleanFrame(r) }));
  const figure = list(raw.figure)
    .filter((x) => words(x.value, 24))
    .slice(0, 4)
    .map((x) => ({ t: at(x.t), value: words(x.value, 24), label: words(x.label, 80) }));
  const alone = num(raw.alone, 0, len);
  const over = cleanOver(raw.over, len);
  return {
    id: /^s[a-z0-9]{6,16}$/.test(String(raw.id ?? "")) ? String(raw.id) : `s${newId().slice(0, 8)}`,
    kind: isCard ? "card" : "said",
    src,
    from: r3(from),
    to: r3(to),
    day: /^\d{4}-\d\d-\d\d$/.test(day) ? day : "",
    ...(when ? { when } : {}),
    ...(words(raw.tag, 60) ? { tag: words(raw.tag, 60) } : {}),
    who: list(raw.who)
      .slice(0, 8)
      .map((w) => ({ t: at(w.t), name: words(w.name, 80), role: words(w.role, 120) }))
      .filter((w) => w.name),
    caps: list(raw.caps)
      .slice(0, 40)
      .map((c) => ({ t: at(c.t), text: words(c.text, 220) }))
      .filter((c) => c.text),
    ...(isCard
      ? {
          card: {
            big: words(card?.big, 60),
            small: words(card?.small, 200),
            ...(card?.black === true ? { black: true } : {}),
          },
        }
      : {}),
    ...(over.length ? { over } : {}),
    ...(raw.peak === true ? { peak: true } : {}),
    ...(raw.scene === true ? { scene: true } : {}),
    ...(figure.length ? { figure } : {}),
    ...(frame ? { frame } : {}),
    ...(reframes.length ? { reframes } : {}),
    ...(wide ? { wide } : {}),
    ...(raw.join === true ? { join: true } : {}),
    ...(alone !== undefined ? { alone: r3(alone) } : {}),
    ...(raw.heard === true ? { heard: true } : {}),
    ...(typeof raw.seen === "boolean" ? { seen: raw.seen } : {}),
    ...(raw.trim === true ? { trim: true } : {}),
    ...(raw.ended === true ? learntOf(raw, len) : {}),
    ...placedOf(raw.placed),
  };
}

/** What was found out about a turn before, kept while it stays as it was. */
function learntOf(raw: Record<string, unknown>, len: number): Partial<Shot> {
  const n = (k: string, hi: number) => {
    const v = num(raw[k], 0, hi);
    return v === undefined ? {} : { [k]: r3(v) };
  };
  const tail = (Array.isArray(raw.tail) ? raw.tail : []).slice(0, 2).map((x) => words(x, 40));
  const away = (Array.isArray(raw.away) ? raw.away : []).slice(0, 12).flatMap((x) => {
    const a = num(Array.isArray(x) ? x[0] : null, 0, len);
    const b = num(Array.isArray(x) ? x[1] : null, 0, len);
    return a !== undefined && b !== undefined && b > a ? [[a, b] as [number, number]] : [];
  });
  return {
    ended: true,
    ...n("before", 10),
    ...n("after", 10),
    ...n("cutIn", len),
    ...n("cutOut", len),
    ...(raw.lost === true ? { lost: true } : {}),
    ...(tail.length ? { tail } : {}),
    ...(away.length ? { away } : {}),
  };
}
function placedOf(raw: unknown): { placed?: PlacedAt } {
  const p = (raw ?? null) as Record<string, unknown> | null;
  if (!p || typeof p !== "object") return {};
  const [a, z, b, d, next] = ["a", "z", "b", "d", "next"].map((k) => num(p[k], 0, 200_000));
  if (a === undefined || z === undefined || b === undefined || d === undefined) return {};
  return {
    placed: {
      a,
      z,
      b,
      d,
      ...(p.tightIn === true ? { tightIn: true } : {}),
      ...(p.tightOut === true ? { tightOut: true } : {}),
      ...(next !== undefined ? { next } : {}),
      ...(p.not === true ? { not: true } : {}),
    },
  };
}
const LEARNT = ["ended", "before", "after", "cutIn", "cutOut", "lost", "tail", "placed"] as const;
/** Forget it: the turn has changed. */
export function unlearnt(s: Shot, ...more: Array<"away" | "trim">): void {
  for (const k of [...LEARNT, ...more]) delete s[k];
}

// ------------------------------------------------------------------ dates

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
export function dayWords(day: string): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}` : "";
}
export const dateOf = (s: Pick<Shot, "day" | "when">) => s.when || dayWords(s.day);

/** Each date's place on the line across the screen, in the order of time and
 *  evenly spaced. None with fewer than two dates. Pure. */
export function datePlaces(shots: Array<Pick<Shot, "day">>): Map<string, number> {
  const days = [...new Set(shots.map((s) => s.day).filter(Boolean))].sort();
  return days.length < 2 ? new Map() : new Map(days.map((d, i) => [d, i / (days.length - 1)]));
}

// --------------------------------------------------------- what is drawn

export interface ShotRequest {
  layout: "wide" | "vertical";
  from: number;
  to: number;
  tag?: string;
  first?: boolean;
  last?: boolean;
  join?: boolean;
  frame: Frame;
  reframes: Array<Frame & { t: number }>;
  date: string;
  line?: { at: number[]; from: number; to: number };
  track?: {
    ask: string;
    now?: { value: string; label: string };
    pops: Array<{ t: number; value: string; label: string }>;
  };
  caps: Array<{ t: number; text: string }>;
  who: Array<{ t: number; name: string; role: string }>;
  card?: { big: string; small: string; black?: boolean };
  over?: Over[];
  count?: { text: string; new?: boolean };
  look?: { accent?: number[]; film?: boolean; style?: FilmStyle };
  mine?: true;
  me?: { url: string; from: number; in?: true; out?: true };
  holds?: true;
  lit?: true;
  chart?: Shot["chart"];
  quote?: Shot["quote"];
  board?: Shot["board"];
  beat?: Shot["beat"];
}

/** News channels run a banner across the bottom; it is cropped off unless the
 *  shot says otherwise. */
export const NO_BANNER: [number, number] = [0, 0.8];

/** The next person is heard this long before they are seen. */
const LEAD_S = 0.35;

/** What is left on the count, on the day a turn was said. Nothing on the day
 *  itself or after it. Pure. */
export function countOf(zero: MontagePlan["zero"], day: string): string {
  if (!zero || !day) return "";
  const n = Math.round((Date.parse(zero.day) - Date.parse(day)) / 86400_000);
  return n > 0 ? `${n} ${n === 1 ? "day" : "days"} before${zero.what ? ` ${zero.what}` : ""}` : "";
}

/** The picture on screen as a turn ends, carried on. */
function leavingOf(s: Shot): Over {
  const o = s.over?.at(-1);
  if (o && o.t + o.s > s.to - s.from - 0.05)
    return {
      t: 0,
      s: LEAD_S,
      src: o.src,
      from: r3(o.from + o.s),
      frame: o.frame,
      hold: true,
      on: o.s,
    };
  const f = { y: NO_BANNER, ...s.frame, ...s.reframes?.at(-1) } as Frame & { t?: number };
  const { t, ...frame } = f;
  return {
    t: 0,
    s: LEAD_S,
    src: s.src,
    from: s.to,
    frame,
    hold: true,
    on: r3(s.to - s.from - (t ?? 0)),
  };
}

/** In a film a new voice starts over the picture before it. Not where he turned
 *  up anyway, at a card, or in a turn too short to share. Pure. */
export function leadIn(plan: MontagePlan, i: number, starts: ReadonlySet<number>): Over | null {
  const s = plan.shots[i];
  const b = plan.shots[i - 1];
  if (!plan.film || !s || !b || starts.has(i) || s.join || s.peak) return null;
  if ([s, b].some((x) => x.kind === "card" || x.scene || x.mine) || s.to - s.from < 2.2)
    return null;
  return (s.over?.[0]?.t ?? 9) < LEAD_S ? null : leavingOf(b);
}

/** Pictures over a voice with no scrap of the voice's own left between them, or
 *  before or after them: half a second of a face looks like a mistake. Pure. */
export function snug(over: Over[], len: number): Over[] {
  const out = over.map((o) => ({ ...o }));
  out.forEach((o, i) => {
    if (!i && o.t > 0 && o.t < SCRAP_S && o.from >= o.t) {
      o.from = r3(o.from - o.t);
      o.s = r3(o.s + o.t);
      o.t = 0;
    }
    const to = out[i + 1]?.t ?? len;
    const gap = to - (o.t + o.s);
    if (gap > 0.001 && gap < SCRAP_S) o.s = r3(to - o.t);
  });
  return out;
}
const SCRAP_S = 0.7;

/** What covers a change of camera too near a turn's end: at its start the
 *  picture before it stays until then, at its end the next one comes early.
 *  Where there is none to borrow, its own is used. `own` is the frame its own
 *  picture is in. Pure. */
export function covers(
  plan: Pick<MontagePlan, "shots">,
  i: number,
  starts: ReadonlySet<number>,
): { head?: Over; foot?: Over; borrowed?: boolean } {
  const s = plan.shots[i];
  if (!s || s.kind === "card" || s.mine) return {};
  const len = s.to - s.from;
  const frameAt = (t: number): Frame => {
    const { t: _t, ...r } = [...(s.reframes ?? [])].reverse().find((x) => x.t <= t + 0.02) ?? {
      t: 0,
    };
    return { y: NO_BANNER, ...s.frame, ...r };
  };
  const out: { head?: Over; foot?: Over; borrowed?: boolean } = {};
  const first = s.over?.[0];
  if (s.cutIn && !(first && first.t < 0.05 && first.s >= s.cutIn - 0.05)) {
    const b = plan.shots[i - 1];
    const steady = b?.over?.length ? 0 : (b?.after ?? 0);
    out.head =
      b && b.kind === "said" && !b.mine && !b.scene && !starts.has(i) && steady >= s.cutIn
        ? { ...leavingOf(b), s: s.cutIn }
        : { t: 0, s: s.cutIn, src: s.src, from: r3(s.from + s.cutIn), frame: frameAt(s.cutIn) };
  }
  const last = s.over?.at(-1);
  if (s.cutOut && !(last && last.t <= s.cutOut + 0.05 && last.t + last.s > len - 0.1)) {
    const gap = r3(len - s.cutOut);
    const n = plan.shots[i + 1];
    // The next one's own picture, when that is what it opens on.
    const opens = !n?.over?.length || (n.over[0]?.t ?? 0) > LEAD_S;
    if (
      n &&
      opens &&
      n.kind === "said" &&
      !n.mine &&
      !n.scene &&
      !starts.has(i + 1) &&
      (n.before ?? 0) >= gap
    ) {
      out.foot = {
        t: s.cutOut,
        s: gap,
        src: n.src,
        from: r3(n.from - gap),
        frame: { y: NO_BANNER, ...n.frame, ...n.reframes?.[0] },
      };
      out.borrowed = true;
    } else
      out.foot = {
        t: s.cutOut,
        s: gap,
        src: s.src,
        from: r3(Math.max(s.from, s.from + s.cutOut - 0.07)),
        frame: frameAt(s.cutOut - 0.1),
        hold: true,
      };
  }
  return out;
}

/** Every shot as the renderer takes it, for one layout. `starts` are the shots
 *  that begin a run of them, after something else in the video; `end` is
 *  whether the video ends on the last one, whose picture then stays and fades.
 *  Pure. */
export function requestsOf(
  plan: MontagePlan,
  layout: "wide" | "vertical",
  starts: ReadonlySet<number> = new Set([0]),
  end = true,
): ShotRequest[] {
  const places = datePlaces(plan.shots);
  const at = [...places.values()];
  let was = 0;
  let now: { value: string; label: string } | undefined;
  return plan.shots.map((s, i) => {
    const here = places.get(s.day) ?? was;
    const from = i ? was : here;
    was = here;
    const base = {
      ...(s.seen ? { y: NO_BANNER } : {}),
      ...s.frame,
      ...(layout === "wide" ? s.wide : {}),
    };
    const before = now;
    const last = s.figure?.[s.figure.length - 1];
    if (last) now = { value: last.value, label: last.label };
    const mine = covers(plan, i, starts);
    // The next one's picture is up already when it was borrowed.
    const lead =
      mine.head ?? (i && covers(plan, i - 1, starts).borrowed ? null : leadIn(plan, i, starts));
    const over = [
      ...(lead ? [lead] : []),
      ...snug(s.over ?? [], s.to - s.from).map((o) => ({
        ...o,
        frame: { y: NO_BANNER, ...o.frame },
      })),
      ...(mine.foot ? [mine.foot] : []),
    ];
    const count = plan.film ? countOf(plan.zero, s.day) : "";
    const had = i ? countOf(plan.zero, plan.shots[i - 1]?.day ?? "") : "";
    return {
      layout,
      from: s.from,
      to: s.to,
      ...(s.tag ? { tag: s.tag } : {}),
      ...(starts.has(i) ? { first: true } : {}),
      ...(end && i === plan.shots.length - 1 ? { last: true } : {}),
      ...(s.join ? { join: true } : {}),
      frame: base,
      reframes: (s.reframes ?? []).map((r) => ({
        ...base,
        ...r,
      })),
      date:
        plan.film && layout === "vertical" && count ? dateOf(s).replace(/ \d{4}$/, "") : dateOf(s),
      ...(over.length ? { over } : {}),
      ...(count ? { count: { text: count, ...(count !== had ? { new: true } : {}) } } : {}),
      ...(plan.line && at.length ? { line: { at, from, to: here } } : {}),
      ...(plan.ask
        ? {
            track: {
              ask: plan.ask,
              ...(before ? { now: before } : {}),
              pops: s.figure ?? [],
            },
          }
        : {}),
      caps: s.kind === "card" ? [] : s.caps,
      who:
        s.kind === "card"
          ? []
          : lead
            ? s.who.map((w) => ({ ...w, t: Math.max(w.t, Math.min(lead.s, LEAD_S)) }))
            : s.who,
      ...(s.card ? { card: s.card } : {}),
      ...(s.mine ? { mine: true as const } : {}),
      ...(s.mine?.url && s.mine.cam
        ? { me: { url: s.mine.url, from: s.mine.from, ...s.mine.cam } }
        : {}),
      ...(s.holds ? { holds: true as const } : {}),
      ...(s.lit ? { lit: true as const } : {}),
      ...(s.chart ? { chart: s.chart } : {}),
      ...(s.quote ? { quote: s.quote } : {}),
      ...(s.board ? { board: s.board } : {}),
      ...(s.beat ? { beat: s.beat } : {}),
      ...(plan.accent || plan.film
        ? {
            look: {
              ...(plan.accent ? { accent: plan.accent } : {}),
              ...(plan.film ? { film: true } : {}),
              ...(plan.film && plan.style ? { style: plan.style } : {}),
            },
          }
        : {}),
    };
  });
}

export const framesOf = (s: Pick<Shot, "from" | "to">) => Math.round((s.to - s.from) * FPS);
export const secondsOf = (plan: Pick<MontagePlan, "shots">) =>
  plan.shots.length ? (plan.shots.reduce((n, s) => n + framesOf(s), 0) + TAIL_FRAMES) / FPS : 0;

/** The drawing's version: raised when the renderer draws differently, so
 *  every shot is drawn again. */
const DRAWN = 2;
const FILM_DRAWN = 4;
/** The renderer says which it is (x-draws, video-renderer's montage.ts), and one
 *  that is not out yet is waited for. What he talks over: a graphic comes up out of the dark (2027-01-01). */
const HIS_DRAWN = 10;
/** A film's cards were laid out again (2026-12-29). */
const CARD_DRAWN = 5;

async function nameOf(src: string, req: ShotRequest): Promise<string> {
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      req.look?.film
        ? req.card
          ? CARD_DRAWN
          : req.mine && req.look.style
            ? HIS_DRAWN
            : FILM_DRAWN
        : DRAWN,
      src,
      req,
    ]),
  );
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const shotKey = (id: string, name: string) => `montages/${id}/${name}.mp4`;
export const picKey = (id: string, shot: string) => `montages/${id}/${shot}.jpg`;

// ------------------------------------------------------ what to look at

export interface Check {
  shot: string;
  line: string;
}
const person = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L} ]/gu, "")
    .trim();
const gist = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N} ]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );

/** What went wrong in the first two montages, looked for in this one: a turn
 *  that runs on, one voice twice in a row, the same words twice, a jump in
 *  time with nothing to say so, a name missing. Pure. */
export function checksOn(plan: MontagePlan): Check[] {
  const out: Check[] = [];
  plan.shots.forEach((s, i) => {
    const before = plan.shots[i - 1];
    const len = s.to - s.from;
    if (s.kind === "card") {
      if (!s.card?.big) out.push({ shot: s.id, line: "This card has nothing on it." });
      if (len < 2.4) out.push({ shot: s.id, line: "Too short to read." });
      if (plan.film && /\?\s*$/.test(s.card?.big ?? ""))
        out.push({
          shot: s.id,
          line: "A question on a card. Say what this is, or let the first person who speaks open it.",
        });
      return;
    }
    if (s.scene) return;
    if (s.lost)
      out.push({
        shot: s.id,
        line: "Its words were not all found in the sound. Listen to how it ends.",
      });
    const bare = (s.away ?? []).map(([a, b]) => {
      const held = (s.over ?? []).reduce(
        (n, o) => n + Math.max(0, Math.min(b, o.t + o.s) - Math.max(a, o.t)),
        0,
      );
      return b - a - held;
    });
    const gone = Math.max(0, ...bare);
    if (gone > 2.5)
      out.push({
        shot: s.id,
        line: `Whoever is talking is not in the picture for ${Math.round(gone)} seconds. Put footage over it, or use another line.`,
      });
    if (s.cutOut && len - s.cutOut > 0.6 && covers(plan, i, new Set([0])).foot?.hold)
      out.push({
        shot: s.id,
        line: "The picture changes just before they finish. Put footage over the end.",
      });
    if ((s.over ?? []).some((o) => o.s < SLIVER_S && o.t + o.s < len - 0.1))
      out.push({ shot: s.id, line: "A picture over this voice is too short to be seen." });
    // His own turn dims the picture and writes nothing on it.
    if (len > 10 && !s.mine && s.who.length < 2 && !s.over?.length)
      out.push({
        shot: s.id,
        line: `One person for ${Math.round(len)} seconds. Cut before they explain it.`,
      });
    if (!s.mine && !s.who.length) out.push({ shot: s.id, line: "No name on screen." });
    if (!s.mine && !s.caps.length) out.push({ shot: s.id, line: "No words on screen." });
    if (s.caps.some((c) => c.text.length > 130))
      out.push({ shot: s.id, line: "Too many words on screen at once." });
    if (!before) return;
    const had = before.who[before.who.length - 1];
    if (
      before.kind === "said" &&
      !s.join &&
      had &&
      s.who[0] &&
      person(had.name) === person(s.who[0].name)
    )
      out.push({ shot: s.id, line: `${s.who[0].name} twice in a row.` });
    const a = gist(before.caps.map((c) => c.text).join(" "));
    const b = gist(s.caps.map((c) => c.text).join(" "));
    const both = [...b].filter((w) => a.has(w)).length;
    if (Math.min(a.size, b.size) >= 3 && both / Math.min(a.size, b.size) > 0.65)
      out.push({ shot: s.id, line: "Says nearly the same words as the one before." });
    if (before.kind !== "card" && before.day && s.day) {
      const months = Math.abs(Date.parse(s.day) - Date.parse(before.day)) / 86400_000 / 30;
      if (months > 9)
        out.push({
          shot: s.id,
          line: `Jumps from ${dateOf(before)} to ${dateOf(s)}. A date card would carry it.`,
        });
    }
  });
  if (plan.film) out.push(...paceOf(plan));
  return out;
}

/** What makes a run of turns move like a film: lengths that differ and shorten
 *  toward the moment it builds to. From the editing research of December 2026
 *  (lengths that vary by a third or more; no steady speeding up). Pure. */
export function paceOf(plan: Pick<MontagePlan, "shots">): Check[] {
  const said = plan.shots.filter((s) => s.kind === "said");
  if (said.length < 8) return [];
  const mean = (x: number[]) => x.reduce((n, v) => n + v, 0) / Math.max(1, x.length);
  const long = said.map((s) => s.to - s.from);
  const m = mean(long);
  const out: Check[] = [];
  const first = said[0]?.id ?? "";
  if (Math.sqrt(mean(long.map((v) => (v - m) ** 2))) / m < 0.35)
    out.push({ shot: first, line: "The turns are all about the same length. Vary them." });
  const at = plan.shots.findIndex((s) => s.peak);
  if (at < 0)
    return [...out, { shot: first, line: "Nothing is marked as the moment it builds to." }];
  const up = plan.shots.slice(0, at).filter((s) => s.kind === "said");
  const third = Math.floor(up.length / 3);
  const lengths = (xs: Shot[]) => mean(xs.map((s) => s.to - s.from));
  if (third >= 2 && lengths(up.slice(-third)) > lengths(up.slice(0, third)))
    out.push({
      shot: plan.shots[at]?.id ?? "",
      line: "The turns get longer on the way to this. Shorten the ones just before it.",
    });
  return out;
}

// --------------------------------------------------- finding the words

export const toks = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}$% ]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** Where the words of `text` were spoken: for each of its words, the spoken
 *  word it matches, in order. The run chosen is the one with the most matches
 *  nearest to `near` (seconds into the sound). Null when under half are found. Pure. */
export function matchWords(text: string, spoken: Word[], near = 0): Array<number | null> | null {
  const want = toks(text);
  const said = spoken.map((w) => toks(w.word).join(""));
  if (!want.length || !said.length) return null;
  let best: { hits: number; off: number; at: Array<number | null> } | null = null;
  const starts = said.flatMap((w, i) => (want.slice(0, 4).includes(w) ? [i] : []));
  for (const start of starts) {
    const at: Array<number | null> = [];
    let k = Math.max(0, start - want.indexOf(said[start] ?? ""));
    let hits = 0;
    for (const w of want) {
      let found = -1;
      for (let j = k; j < Math.min(said.length, k + 6); j++)
        if (said[j] === w) {
          found = j;
          break;
        }
      if (found < 0) at.push(null);
      else {
        at.push(found);
        hits++;
        k = found + 1;
      }
    }
    const off = Math.abs((spoken[start]?.start ?? 0) - near);
    if (!best || hits > best.hits || (hits === best.hits && off < best.off))
      best = { hits, off, at };
  }
  return best && best.hits >= Math.max(1, want.length * 0.5) ? best.at : null;
}

/** Where one sentence ends and the next starts: not after an initial or a
 *  title ("U.S. security", "Mr. President"), and not inside a number (2.5). */
const NEW_SENTENCE =
  /(?<=[.?!…]["”’]?)(?<!(?:^|[\s.("“])\p{Lu}\.)(?<!\b(?:Mr|Mrs|Ms|Dr|St|Sen|Gov|Gen|Rep|Prof)\.)\s+/u;

/** A run of words with nowhere to breathe, in even pieces of `max` at most. */
function evenly(p: string, max: number): string[] {
  // A little over still reads; it is the blocks that do not.
  if (p.length <= max * 1.2) return [p];
  const aim = p.length / Math.ceil(p.length / max);
  const out: string[] = [];
  let line = "";
  for (const w of p.split(/\s+/)) {
    // Broken at the space nearest the aim.
    if (line && line.length + w.length / 2 > aim) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  return line ? [...out, line] : out;
}

/** A turn's words as lines for the screen: whole phrases, each long enough to
 *  make sense with the sound off, and few enough to read. Pure. */
export function phrases(text: string, max = 84): string[] {
  const out: string[] = [];
  for (const sentence of text.trim().split(NEW_SENTENCE)) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= max) {
      const prev = out[out.length - 1];
      if (prev && prev.length + s.length < 48) out[out.length - 1] = `${prev} ${s}`;
      else out.push(s);
      continue;
    }
    // Broken where a speaker would breathe, into even lines.
    const parts = s
      .split(/(?<=[,;:])\s+|\s+(?=(?:and|but|because|so|which|that|when|if|or)\s)/i)
      .flatMap((p) => evenly(p, max));
    const aim = s.length / Math.ceil(s.length / max);
    // The split whose lines are nearest the same length, so none is left with a
    // word or two that mean nothing alone ("that sophisticated.").
    const best: Array<{ cost: number; from: number }> = [{ cost: 0, from: 0 }];
    for (let i = 1; i <= parts.length; i++) {
      let pick = { cost: Number.POSITIVE_INFINITY, from: i - 1 };
      for (let j = i - 1; j >= 0; j--) {
        const len = parts.slice(j, i).join(" ").length;
        if (len > max * 1.2 && j < i - 1) break;
        const cost = (best[j]?.cost ?? 0) + (len - aim) ** 2;
        if (cost < pick.cost) pick = { cost, from: j };
      }
      best.push(pick);
    }
    const lines: string[] = [];
    for (let i = parts.length; i > 0; i = best[i]?.from ?? 0)
      lines.unshift(parts.slice(best[i]?.from ?? 0, i).join(" "));
    out.push(...lines);
  }
  return out;
}

/** The shot's start, end and captions from the words heard around it. `at` is
 *  where the sound starts in the recording. Null when the words were not
 *  found, and the shot is left as it was. Pure. */
export function timed(
  text: string,
  spoken: Word[],
  at: number,
  near = 0,
  lines = phrases(text),
): { from: number; to: number; caps: Array<{ t: number; text: string }> } | null {
  const m = matchWords(text, spoken, near);
  if (!m) return null;
  const got = m.filter((x): x is number => x !== null);
  const first = spoken[got[0] ?? -1];
  const last = spoken[got[got.length - 1] ?? -1];
  if (!first || !last) return null;
  const prior = spoken[(got[0] ?? 0) - 1];
  const next = spoken[(got[got.length - 1] ?? 0) + 1];
  const start = Math.max(first.start - BEFORE_S, prior ? Math.min(prior.end, first.start) : 0);
  const stop = Math.min(last.end + AFTER_S, next ? Math.max(next.start - 0.02, last.end) : 1e9);
  const from = r3(at + start);
  const caps: Array<{ t: number; text: string }> = [];
  let k = 0;
  for (const p of lines) {
    const n = toks(p).length;
    const hit = m.slice(k, k + n).find((x) => x !== null);
    k += n;
    const w = hit === undefined || hit === null ? null : spoken[hit];
    caps.push({
      t: w ? r3(Math.max(0, w.start - start - 0.04)) : (caps[caps.length - 1]?.t ?? 0),
      text: p,
    });
  }
  return { from, to: r3(at + stop), caps };
}

/** Listen to a shot and time its words. The library's captions can run several
 *  seconds late or early, so the sound around the shot is heard, not trusted. */
async function hear(env: Env, s: Shot, media: string, f: Fetch): Promise<Shot> {
  const text = s.caps.map((c) => c.text).join(" ");
  if (s.kind === "card" || !text) return { ...s, heard: true };
  const at = Math.max(0, s.from - 9);
  const res = await video(
    env,
    "/clip/audio",
    { url: media, start_s: at, duration_s: Math.min(110, s.to - at + 9) },
    f,
  );
  if (!res.ok) return s;
  const spoken = await whisperWords(env, await res.arrayBuffer()).catch(() => [] as Word[]);
  // Lines he broke himself stay as he broke them.
  const lines = s.caps.flatMap((c) => (c.text.length > 100 ? phrases(c.text) : [c.text]));
  const got = timed(text, spoken, at, s.from - at, lines);
  if (!got || got.to - got.from > MAX_SHOT_S) return { ...s, heard: true };
  const len = got.to - got.from;
  return {
    ...s,
    ...got,
    ...(s.over ? { over: cleanOver(s.over, len) } : {}),
    who: s.who.map((w) => ({ ...w, t: Math.min(w.t, len) })),
    ...(s.figure ? { figure: s.figure.map((x) => ({ ...x, t: Math.min(x.t, len) })) } : {}),
    heard: true,
  };
}

interface Box {
  label?: string;
  score?: number;
  box?: { xmin: number; ymin: number; xmax: number; ymax: number };
}

/** The crop for one still from the people found in it: the largest one, or the
 *  whole width when two of the same size stand apart. Pure. */
export function frameFrom(boxes: Box[], w: number, h: number): Frame {
  const people = boxes
    .filter((b) => b.label === "person" && (b.score ?? 0) >= 0.7 && b.box)
    .map((b) => {
      const x = b.box as NonNullable<Box["box"]>;
      return {
        cx: (x.xmin + x.xmax) / 2 / w,
        top: x.ymin / h,
        tall: (x.ymax - x.ymin) / h,
        area: ((x.xmax - x.xmin) * (x.ymax - x.ymin)) / w / h,
      };
    })
    .filter((p) => p.tall > 0.25)
    .sort((a, b) => b.area - a.area);
  const big = people[0];
  if (!big) return { cx: 0.5 };
  const other = people.find((p) => p !== big && p.area > big.area * 0.6);
  if (other && Math.abs(other.cx - big.cx) > 0.3)
    return { cx: (big.cx + other.cx) / 2, whole: true };
  // Someone small in the picture is brought nearer.
  const z = Math.min(1.35, Math.max(1, 0.62 / Math.max(0.3, big.tall)));
  // One who sits low in the picture keeps his chin: the wide crop goes down.
  const low = Math.round(Math.min(1, (big.top - 0.04) / 0.255) * 100) / 100;
  return {
    cx: Math.round(Math.min(0.95, Math.max(0.05, big.cx)) * 100) / 100,
    ...(z <= 1.04 && low > 0.45 ? { cy: low } : {}),
    ...(z > 1.04
      ? {
          z: Math.round(z * 100) / 100,
          cy: Math.round(Math.min(1, Math.max(0, (big.top - 0.08) / 0.3)) * 100) / 100,
        }
      : {}),
  };
}

/** Somebody near enough to the camera to be the one talking: in the wide view
 *  of a room there is nobody. Pure. */
export const nearEnough = (boxes: Box[], h: number): boolean =>
  boxes.some(
    (b) =>
      b.label === "person" && (b.score ?? 0) >= 0.7 && b.box && (b.box.ymax - b.box.ymin) / h > 0.3,
  );

interface Looked {
  ok: boolean;
  seconds: number;
  cuts: number[];
  stills: Array<{ t: number; jpg: string }>;
}

/** Look at a shot: find the speaker, again after each change of camera, and
 *  keep a picture of it for the page. */
async function see(env: Env, id: string, s: Shot, media: string, f: Fetch): Promise<Shot> {
  const res = await video(env, "/clip/montage/look", { url: media, from: s.from, to: s.to }, f);
  if (!res.ok) return s;
  const got = (await res.json()) as Looked;
  const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const mid = got.stills[got.stills.length > 1 ? 1 : 0];
  if (mid)
    await env.FILES.put(picKey(id, s.id), bytes(mid.jpg), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  const edges = [0, ...got.cuts, got.seconds];
  const away: Array<[number, number]> = [];
  const frames: Array<Frame & { t: number }> = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = edges[i] as number;
    const inside = got.stills.filter((x) => x.t >= a && x.t < (edges[i + 1] as number));
    const seen: Frame[] = [];
    let close = false;
    for (const x of inside) {
      const boxes = (await env.AI.run(
        "@cf/facebook/detr-resnet-50" as never,
        {
          image: [...bytes(x.jpg)],
        } as never,
      ).catch(() => [])) as Box[];
      const found = Array.isArray(boxes) ? boxes : [];
      if (nearEnough(found, 540)) close = true;
      seen.push(frameFrom(found, 960, 540));
    }
    if (seen.length && !close) away.push([r3(a), r3(edges[i + 1] as number)]);
    const pick = seen.find((x) => x.whole) ?? seen[0] ?? { cx: 0.5 };
    const cx = seen.length ? seen.reduce((n, x) => n + (x.cx ?? 0.5), 0) / seen.length : 0.5;
    frames.push({ t: a, ...pick, cx: Math.round(cx * 100) / 100, whole: !!pick.whole });
  }
  const { away: _w, ...was } = s;
  const alone = away.length && s.kind !== "card" ? { away } : {};
  // Framed by hand: only what was seen is kept.
  if (s.frame || s.reframes?.length) return { ...was, ...alone, seen: s.seen ?? false };
  const { t: _t, ...first } = frames[0] ?? { t: 0, cx: 0.5 };
  return {
    ...was,
    ...alone,
    frame: s.kind === "card" ? { cx: 0.5 } : first,
    ...(frames.length > 1 && s.kind !== "card" ? { reframes: frames } : {}),
    seen: true,
  };
}

// ------------------------------------------------------- the recordings

export interface SourceLine {
  id: string;
  source: string;
  title: string;
  day: string;
  page_url: string | null;
  media_url: string | null;
}
export async function recordings(env: Env, ids: string[]): Promise<Map<string, SourceLine>> {
  const out = new Map<string, SourceLine>();
  const want = [...new Set(ids)];
  for (let i = 0; i < want.length; i += 50) {
    const part = want.slice(i, i + 50);
    for (const r of await all<SourceLine>(
      env.DB,
      `SELECT id, source, title, day, page_url, media_url FROM clip_sources WHERE id IN (${part.map(() => "?").join(",")})`,
      part,
    ))
      out.set(r.id, r);
  }
  return out;
}
export const outletOf = (source: string) => {
  const n = sourceName(source);
  return n.toLowerCase() === "cpac" ? "CPAC" : n;
};

/** A second of a clip as a second of the recording it was cut from. Pure. */
export function inRecording(
  c: Pick<ClipRow, "source_id" | "segments" | "clip_start">,
  t: number,
): { src: string; t: number } {
  let segs: Array<{ from: number; to: number; source?: string }> = [];
  try {
    const a = JSON.parse(c.segments || "[]");
    if (Array.isArray(a)) segs = a.filter((g) => Number(g?.to) > Number(g?.from));
  } catch {}
  let left = t;
  if (segs.length > 1)
    for (const g of segs) {
      if (left < g.to - g.from) return { src: g.source ?? c.source_id, t: g.from + left };
      left -= g.to - g.from;
    }
  return { src: c.source_id, t: (c.clip_start ?? 0) + t };
}

/** Turns as given, each naming a recording it can be cut from, by their place
 *  in the video. A turn may name a clip (`clip`) in place of a recording: its
 *  seconds are then the clip's. */
export async function cleanShots(
  env: Env,
  given: Array<{ n: number; shot: Record<string, unknown> }>,
): Promise<{ shots: Map<number, Shot>; wrong: string[] }> {
  const wrong: string[] = [];
  const shots = new Map<number, Shot>();
  const clips = new Map<string, ClipRow | null>();
  const ids = new Set<string>();
  for (const { n, shot: x } of given.slice(0, MAX_SHOTS)) {
    let r = x;
    if (typeof x.clip === "string" && !x.src) {
      if (!clips.has(x.clip)) clips.set(x.clip, await clipById(env, x.clip));
      const c = clips.get(x.clip);
      if (!c) {
        wrong.push(`Part ${n}: there is no clip ${x.clip}.`);
        continue;
      }
      const a = inRecording(c, Number(x.from) || 0);
      r = { ...x, src: a.src, from: a.t, to: a.t + (Number(x.to) - Number(x.from)) };
    }
    const s = cleanShot(r);
    if (typeof s === "string") {
      wrong.push(`Part ${n}: ${s}.`);
      continue;
    }
    const id = ids.has(s.id) ? `s${newId().slice(0, 8)}` : s.id;
    ids.add(id);
    shots.set(n, { ...s, id });
  }
  if (given.length > MAX_SHOTS) wrong.push(`A video has ${MAX_SHOTS} turns at most.`);
  const known = await recordings(
    env,
    [...shots.values()].map((s) => s.src),
  );
  for (const [n, s] of shots) {
    const k = known.get(s.src);
    if (k?.media_url) shots.set(n, { ...s, day: s.day || k.day });
    // One already in the video stays when its recording has gone, to be seen.
    else if (!s.heard) {
      wrong.push(`Part ${n}: that recording has no video kept.`);
      shots.delete(n);
    }
  }
  return { shots, wrong };
}

// ------------------------------------------------- changing one shot

/** Something found in the footage library, as a shot. */
export interface Found {
  src: string;
  t: number;
  t_end: number;
  text: string;
  speaker: string;
  day: string;
  source: string;
}
export function shotFrom(
  h: Found,
  roles: Map<string, string> = new Map(),
): Record<string, unknown> {
  const name = h.speaker.trim();
  const outlet = outletOf(h.source);
  const role = roles.get(person(name));
  return {
    src: h.src,
    from: Math.max(0, h.t - BEFORE_S),
    to: Math.min(h.t + MAX_SHOT_S, Math.max(h.t + 0.8, h.t_end + AFTER_S)),
    day: h.day,
    who: name ? [{ t: 0, name, role: role ? `${role}. ${outlet}` : outlet }] : [],
    caps: phrases(h.text).map((text) => ({ t: 0, text })),
  };
}

/** What each person was called on screen before, without the outlet, so a name
 *  is typed once. */
export function rolesIn(plans: Array<Pick<MontagePlan, "shots">>): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of plans)
    for (const s of p.shots)
      for (const w of s.who) {
        const cut = w.role.lastIndexOf(". ");
        const role = cut > 0 ? w.role.slice(0, cut) : "";
        if (role && !out.has(person(w.name))) out.set(person(w.name), role);
      }
  return out;
}

/** What he changed on one shot's form. The words move with its start; words
 *  broken into different lines are timed against the sound again. Pure. */
export function editShot(s: Shot, b: Record<string, string>): Shot {
  const out: Shot = { ...s };
  const from = num(b.from, 0, 200_000) ?? s.from;
  const to = num(b.to, 0, 200_000) ?? s.to;
  // The form shows hundredths of a second.
  const moved = Math.abs(from - s.from) > 0.006 || Math.abs(to - s.to) > 0.006;
  if (to > from + 0.4 && to - from <= MAX_SHOT_S && moved) {
    const by = s.from - from;
    const len = to - from;
    const move = <T extends { t: number }>(xs: T[]) =>
      xs.map((x) => ({ ...x, t: r3(Math.min(len, Math.max(0, x.t ? x.t + by : 0))) }));
    out.from = r3(from);
    out.to = r3(to);
    out.caps = move(s.caps);
    out.who = move(s.who);
    if (s.figure) out.figure = move(s.figure);
    if (s.over) {
      const kept = cleanOver(
        s.over.map((o) => ({ ...o, t: o.t + by })).filter((o) => o.t >= 0 && o.t < len),
        len,
      );
      out.over = kept.length ? kept : undefined;
    }
    if (s.reframes) out.reframes = move(s.reframes);
    unlearnt(out, "away");
    out.trim = true;
  }
  if (b.words !== undefined) {
    const lines = b.words
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    if (lines.length === out.caps.length)
      out.caps = out.caps.map((c, i) => ({ ...c, text: (lines[i] ?? c.text).slice(0, 220) }));
    else {
      out.caps = lines.map((text) => ({ t: 0, text: text.slice(0, 220) }));
      out.heard = false;
      unlearnt(out, "trim");
    }
  }
  out.who = out.who
    .map((w, i) => ({
      ...w,
      name: b[`name${i}`] !== undefined ? words(b[`name${i}`], 80) : w.name,
      role: b[`role${i}`] !== undefined ? words(b[`role${i}`], 120) : w.role,
    }))
    .filter((w) => w.name);
  if (!out.who.length && words(b.name0, 80))
    out.who = [{ t: 0, name: words(b.name0, 80), role: words(b.role0, 120) }];
  if (b.when !== undefined) {
    const day = /^\d{4}-\d\d-\d\d$/.test(b.when.trim()) ? b.when.trim() : null;
    if (day) out.day = day;
    if (day || !b.when.trim() || b.when.trim() === dayWords(out.day)) out.when = undefined;
    else out.when = words(b.when, 40);
  }
  if (s.kind === "card" && (b.big !== undefined || b.small !== undefined))
    out.card = {
      ...s.card,
      big: words(b.big ?? s.card?.big, 60),
      small: words(b.small ?? s.card?.small, 200),
    };
  if (b.value !== undefined)
    out.figure = words(b.value, 24)
      ? [
          {
            t: out.figure?.[0]?.t ?? out.caps[0]?.t ?? 0,
            value: words(b.value, 24),
            label: words(b.label, 80),
          },
        ]
      : undefined;
  const cx = num(b.cx, 0, 100);
  const whole = b.shape === "whole";
  const had = s.frame ?? {};
  if (
    (cx !== undefined && Math.round((had.cx ?? 0.5) * 100) !== Math.round(cx)) ||
    (b.shape !== undefined && whole !== !!had.whole)
  ) {
    out.frame = { ...had, cx: (cx ?? 50) / 100, whole };
    out.reframes = undefined;
  }
  if (b.has_join !== undefined && !!s.join !== (b.join === "1")) {
    out.join = b.join === "1" ? true : undefined;
    unlearnt(out);
  }
  if (b.has_peak !== undefined) out.peak = b.peak === "1" ? true : undefined;
  if (b.has_black !== undefined && out.card) {
    const { black: _b, ...card } = out.card;
    out.card = b.black === "1" ? { ...card, black: true } : card;
  }
  return out;
}

/** Whether its words have still to be looked for in the sound. One moved by hand
 *  is left where he put it. */
export const unplaced = (s: Shot) =>
  s.kind === "said" && !s.mine && !s.scene && !s.trim && !s.placed && !!s.caps.length;

/** Everything kept for a video's turns. */
export async function keptFor(env: Env, id: string): Promise<Set<string>> {
  const kept = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await env.FILES.list({
      prefix: `montages/${id}/`,
      ...(cursor ? { cursor } : {}),
    });
    for (const o of page.objects) kept.add(o.key);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return kept;
}

/** The turns as they stand in a video: which begin a run, and whether the
 *  video ends on one. */
export interface Laid {
  plan: MontagePlan;
  starts: ReadonlySet<number>;
  end: boolean;
}

/** Which turns are drawn already, and which have a picture. */
export async function drawnFiles(
  env: Env,
  r: { id: string; token: string },
  a: Laid,
): Promise<{ film: Map<string, string>; pics: Set<string>; sound?: string }> {
  if (!a.plan.shots.length) return { film: new Map(), pics: new Set() };
  const kept = await keptFor(env, r.id);
  const film = new Map<string, string>();
  const reqs = requestsOf(a.plan, "wide", a.starts, a.end);
  for (const [i, s] of a.plan.shots.entries()) {
    const name = await nameOf(s.src, reqs[i] as ShotRequest);
    if (kept.has(shotKey(r.id, name))) film.set(s.id, `/clips/mt/${r.token}/${name}.mp4`);
  }
  return {
    film,
    pics: new Set(a.plan.shots.filter((s) => kept.has(picKey(r.id, s.id))).map((s) => s.id)),
    ...(kept.has(soundKey(r.id)) ? { sound: `/clips/mt/${r.token}/sound.mp3` } : {}),
  };
}

/** A turn's file at its unlisted address, for the renderer and the page. */
export async function shotFile(env: Env, token: string, name: string): Promise<string | null> {
  if (!/^[a-f0-9]{48}$/.test(token) || !/^([a-f0-9]{24}|whole|sound)$/.test(name)) return null;
  const r = await one<{ id: string; out_id: string | null }>(
    env.DB,
    "SELECT id, out_id FROM clip_commentaries WHERE token = ? AND kind = 'stack'",
    [token],
  ).catch(() => null);
  // The finished film, which has no public address while it is off the site.
  if (name === "whole") return r?.out_id ? `clips/${r.out_id}.mp4` : null;
  return r ? (name === "sound" ? soundKey(r.id) : shotKey(r.id, name)) : null;
}

// ---------------------------------------------------------- making it

/** Leave with this much of the job's time unused, and carry on in the next. */
const WORK_MS = 8 * 60_000;
/** Things done at once in the one container: it has four processors. */
const AT_ONCE = 3;
/** Drawing goes to this many containers, two turns at a time in each, so a film
 *  is not drawn one corner after another (2027-01-01, the author: "can we make it
 *  work faster"). A Worker waits on six calls at most. The containers are paid for
 *  by the second, so three for a third of the time cost about the same. */
const LANES = 3;
const LANE_AT_ONCE = 2;
/** Fewer pieces than this are not worth starting more containers for. */
const FEW = 5;

/** Work through `xs`, a few at a time, until they are done or time is up. */
async function through<T>(
  xs: T[],
  until: number,
  work: (x: T) => Promise<void>,
  atOnce = AT_ONCE,
): Promise<boolean> {
  const left = [...xs];
  let wrong: Error | null = null;
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (left.length && !wrong && Date.now() < until) {
        const x = left.shift() as T;
        await work(x).catch((e: Error) => {
          wrong = e;
        });
      }
    }),
  );
  if (wrong) throw wrong;
  return !left.length;
}

/** The longest one turn may take to draw: the usual is under half a minute. A long
 *  line of his gets longer, or it is given up at the same place every time and
 *  begun again (2027-01-01: 45 seconds of him went round like that). */
const SHOT_MS = 3 * 60_000;
export const shotMs = (frames: number) => SHOT_MS + frames * 200;
/** Over this many frames, a turn's two shapes go to two containers. */
const LONG = 12 * 30;
/** Which container draws a piece: the one with the least to do. The two shapes of a
 *  short turn stay together, so its stretch is fetched once. Pure. */
export function laneFor(
  busy: number[],
  homes: Map<number, number>,
  x: { i: number; frames: number },
): number {
  const home = homes.get(x.i);
  if (home !== undefined && home < busy.length && x.frames <= LONG) return home;
  const lane = busy.indexOf(Math.min(...busy));
  homes.set(x.i, lane);
  return lane;
}
class TooSlow extends Error {}
/** Something he is waiting for wants the containers. */
class Yield extends Error {}
/** The answer, or an error once it has been waited for this long. */
export async function soon<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    t = setTimeout(() => no(new TooSlow(`${what} in ${Math.round(ms / 60_000)} minutes.`)), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(t));
}

/** A long film into R2 in parts, so it is never held whole. */
export async function streamToR2(env: Env, key: string, res: Response): Promise<number> {
  const PART = 16 * 1024 * 1024;
  const up = await env.FILES.createMultipartUpload(key, {
    httpMetadata: { contentType: "video/mp4" },
  });
  try {
    const parts: R2UploadedPart[] = [];
    let buf = new Uint8Array(PART);
    let have = 0;
    let bytes = 0;
    const flush = async () => {
      parts.push(await up.uploadPart(parts.length + 1, buf.slice(0, have)));
      bytes += have;
      buf = new Uint8Array(PART);
      have = 0;
    };
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (let at = 0; at < value.length; ) {
        const n = Math.min(PART - have, value.length - at);
        buf.set(value.subarray(at, at + n), have);
        have += n;
        at += n;
        if (have === PART) await flush();
      }
    }
    if (have || !parts.length) await flush();
    const want = Number(res.headers.get("x-bytes") ?? 0);
    if (want && want !== bytes) throw new Error("The finished video did not arrive whole.");
    await up.complete(parts);
    return bytes;
  } catch (e) {
    await up.abort().catch(() => {});
    throw e;
  }
}

interface Owner {
  id: string;
  token: string;
  laid: Laid;
  /** Keep what was learnt about the turns, and say how they stand now. */
  learnt: (was: Map<string, Shot>, now: Map<string, Shot>) => Promise<Laid>;
  /** Asked before each turn is drawn: true leaves the rest for later. */
  stop?: () => Promise<boolean>;
}
export interface Drawn {
  req: ShotRequest;
  s: Shot;
  i: number;
  name: string;
}
export interface DrawnAll {
  laid: Laid;
  tall: Drawn[];
  wide: Drawn[];
  known: Map<string, SourceLine>;
  kept: Set<string>;
  media: Map<string, string>;
}
type Stage = (s: string, pct: number) => Promise<unknown>;

/** Listen to and look at new turns, then draw what has changed, in both
 *  shapes. Whatever is done stays done, so a run that stops is picked up where
 *  it stopped; null when it has more to do. */
export async function drawTurns(
  env: Env,
  o: Owner,
  stage: Stage,
  f: Fetch = fetch,
  workMs = WORK_MS,
): Promise<DrawnAll | null> {
  const until = Date.now() + workMs;
  let laid = o.laid;
  const known = await recordings(
    env,
    laid.plan.shots.flatMap((s) => [s.src, ...(s.over ?? []).map((o) => o.src)]),
  );
  const open = new Map<string, string>();
  for (const [src, k] of known) if (k.media_url) open.set(src, await playable(k.media_url, f));
  const media = (s: Shot) => {
    const u = open.get(s.src);
    if (!u) {
      const who = s.card?.big ?? s.who[0]?.name;
      throw new Error(`The recording behind ${who || "one turn"} has no video any more.`);
    }
    return u;
  };

  // Listen, then look: looking needs the turn's real start and end.
  // Every turn's ends are checked, one timed by hand too.
  const fresh = laid.plan.shots.filter(
    (s) => !s.scene && !s.mine && (!s.heard || !s.ended || s.seen === undefined || unplaced(s)),
  );
  if (fresh.length) {
    const was = new Map(fresh.map((s) => [s.id, s]));
    const now = new Map<string, Shot>();
    const joins = new Map(
      laid.plan.shots.map((s, i) => [
        s.id,
        { before: !!s.join, after: !!laid.plan.shots[i + 1]?.join },
      ]),
    );
    const finished = await through(fresh, until, async (s) => {
      const p = unplaced(s) ? await place(env, s, media(s), joins.get(s.id) ?? {}, f) : s;
      const h = p.heard ? p : await hear(env, p, media(s), f);
      const a = h.ended ? h : await mend(env, h, media(s), joins.get(s.id) ?? {}, f);
      const b = s.seen === undefined || a !== h ? await see(env, o.id, a, media(s), f) : a;
      // Tried is tried: a turn that could not be read is drawn as it stands.
      now.set(s.id, { ...b, heard: true, seen: b.seen ?? false });
      await stage(
        `Listening to and framing turn ${now.size} of ${fresh.length}`,
        3 + (now.size / fresh.length) * 22,
      );
    });
    laid = await o.learnt(was, now);
    if (!finished) return null;
  }

  const kept = await keptFor(env, o.id);
  const build = (layout: "wide" | "vertical"): Promise<Drawn[]> =>
    Promise.all(
      requestsOf(laid.plan, layout, laid.starts, laid.end).map(async (req, i) => {
        const s = laid.plan.shots[i] as Shot;
        return { req, s, i, name: await nameOf(s.src, req) };
      }),
    );
  const tall = await build("vertical");
  const wide = await build("wide");
  // Both shapes of one turn together, so its stretch is fetched once.
  const todo = tall
    .flatMap((t, i) => [t, wide[i] as Drawn])
    .filter((x) => !kept.has(shotKey(o.id, x.name)) && x.s.mine?.url !== "")
    // The longest first, so the last thing waited for is a short one.
    .sort((a, b) => framesOf(b.s) - framesOf(a.s));
  const all = tall.length + wide.length;
  let drawn = 0;
  let lanes = todo.length < FEW && !todo.some((x) => framesOf(x.s) > LONG) ? 1 : LANES;
  const busy = Array.from({ length: lanes }, () => 0);
  const homes = new Map<number, number>();
  const draw = async (x: Drawn) => {
    if (o.stop && (await o.stop())) throw new Yield();
    const credit = (src: string, tag?: string) => {
      const k = known.get(src);
      return laid.plan.film && k ? { credit: tag || outletOf(k.source) } : {};
    };
    let lane = lanes === 1 ? 0 : laneFor(busy, homes, { i: x.i, frames: framesOf(x.s) });
    const mineOf = lane;
    busy[mineOf] = (busy[mineOf] ?? 0) + framesOf(x.s);
    const ask = () =>
      soon(
        video(env, "/clip/montage/shot", body, f, lane),
        shotMs(framesOf(x.s)),
        `Turn ${x.i + 1} was not drawn`,
      );
    const body = {
      ...x.req,
      url: media(x.s),
      ...credit(x.s.src, x.s.tag),
      // A picture whose recording has gone is left out: the voice has its own.
      over: (x.req.over ?? []).flatMap(({ src, ...o }) =>
        open.has(src) ? [{ ...o, url: open.get(src), ...credit(src, o.tag) }] : [],
      ),
    };
    // One that never answers is asked for again: it had held a film for twenty
    // minutes and then failed it (2026-12-29).
    let res = await ask().catch((e) => (e instanceof TooSlow ? ask() : Promise.reject(e)));
    // No room for another container (one is still stopping after a deploy): the
    // first one draws the rest.
    if (res.status >= 500 && lane) {
      lanes = 1;
      lane = 0;
      res = await ask();
    }
    if (!res.ok)
      throw new Error(
        // Not the address a recording is read at: it is unlisted.
        `Turn ${x.i + 1} could not be drawn (${res.status}: ${(await res.text()).replace(/https?:\/\/[^\s"]+/g, "its recording").slice(0, 160)}).`,
      );
    if (x.req.mine && x.req.look?.style && Number(res.headers.get("x-draws")) < HIS_DRAWN) {
      await res.body?.cancel();
      throw new Error("The container that draws it is still the one before this change.");
    }
    await env.FILES.put(shotKey(o.id, x.name), await res.arrayBuffer(), {
      httpMetadata: { contentType: "video/mp4" },
    });
    kept.add(shotKey(o.id, x.name));
    busy[mineOf] = (busy[mineOf] ?? 0) - framesOf(x.s);
    drawn += 1;
    const done = all - todo.length + drawn;
    await stage(`Drawing: ${done} of ${all}`, 25 + (done / all) * 60);
  };
  const finished = await through(
    todo,
    until,
    draw,
    lanes === 1 ? AT_ONCE : lanes * LANE_AT_ONCE,
  ).catch((e) => (e instanceof Yield ? false : Promise.reject(e)));
  if (!finished || (drawn > 0 && Date.now() > until - 60_000)) return null;
  return { laid, tall, wide, known, kept, media: open };
}

/** A turn as the sound of the film takes it: how long it is, what it is, and its
 *  voice cut by itself, a little longer than its picture, so the end of a word is
 *  not lost at the join (2026-12-30). Pure. */
export function soundFor(
  s: Shot,
  req: Pick<ShotRequest, "last" | "count">,
  media: Map<string, string>,
  /** Nothing is drawn, so a turn not found on its words needs its sound too. */
  only = false,
): Record<string, unknown> {
  const url = media.get(s.src);
  if (s.mine && s.mine.from !== undefined) {
    const { url, voice, from, to, up, down } = s.mine;
    const his = voice ?? url;
    return {
      frames: framesOf(s),
      tail: req.last ? TAIL_FRAMES : 0,
      ...(s.join ? { join: true } : {}),
      voice: { url: his, from, to, lead: 0, up, down, his: true },
    };
  }
  const p = s.placed && !s.placed.not && !s.trim ? s.placed : null;
  const voice =
    p && url && s.kind === "said" && !s.scene && p.a <= s.from + 0.001 && p.z >= s.to - 0.3
      ? {
          url,
          from: p.a,
          to: Math.max(p.z, Math.min(s.to, p.z + 0.3)),
          lead: r3(Math.max(0, s.from - p.a)),
          up: r3(p.tightIn ? 0.008 : Math.max(0.02, p.b - p.a - 0.02)),
          down: r3(p.tightOut ? 0.02 : Math.max(0.05, p.z - p.d - 0.02)),
          ...(p.tightOut ? { tight: true } : {}),
        }
      : only && url && s.kind === "said"
        ? { url, from: s.from, to: s.to, lead: 0, up: 0.018, down: 0.05 }
        : null;
  return {
    frames: framesOf(s),
    tail: req.last ? TAIL_FRAMES : 0,
    ...(s.kind === "card" ? { card: true, chapter: true } : {}),
    ...(s.join ? { join: true } : {}),
    ...(s.figure ? { pops: s.figure.map((x) => x.t) } : {}),
    ...(s.alone !== undefined ? { alone: s.alone } : {}),
    ...(s.peak ? { peak: true } : {}),
    ...(s.scene ? { scene: true } : {}),
    ...(req.count?.new ? { tick: true } : {}),
    ...(voice ? { voice } : {}),
  };
}

/** What to know about a film's cuts before it is drawn: which lines have no
 *  clean end, and which were not found. Pure. */
export function cutsLine(shots: Shot[]): string {
  const at = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  let t = 0;
  const on: string[] = [];
  const not: string[] = [];
  shots.forEach((s, i) => {
    const end = t + framesOf(s) / FPS;
    if (s.placed?.not) not.push(`${i + 1} (at ${at(t)})`);
    else if (s.placed?.tightOut)
      on.push(
        `${i + 1} (at ${at(end)}${s.placed.next ? `, next pause ${(s.placed.next - s.placed.d).toFixed(1)} s later` : ""})`,
      );
    t = end;
  });
  return [
    on.length
      ? `They talk straight on after ${on.length === 1 ? "turn" : "turns"} ${on.join(", ")}: end ${on.length === 1 ? "it" : "them"} at a pause if it sounds cut.`
      : "Every line found ends where the voice does.",
    not.length
      ? `Not found in the sound, so not checked: ${not.length === 1 ? "turn" : "turns"} ${not.join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** The whole sound of a film before any picture is drawn: every line found on its
 *  words, then the same mix the finished film gets. */
export async function soundFirst(
  env: Env,
  o: Owner,
  stage: Stage,
  f: Fetch = fetch,
  /** What it is the sound of, to know it again. */
  of = "",
): Promise<{ key: string; seconds: number; line: string }> {
  let laid = o.laid;
  const known = await recordings(
    env,
    laid.plan.shots.map((s) => s.src),
  );
  const media = new Map<string, string>();
  for (const [src, k] of known) if (k.media_url) media.set(src, await playable(k.media_url, f));
  const lost = laid.plan.shots.findIndex((s) => s.kind === "said" && !media.has(s.src));
  if (lost >= 0) throw new Error(`The recording behind turn ${lost + 1} has no video any more.`);
  const fresh = laid.plan.shots.filter(unplaced);
  if (fresh.length) {
    const was = new Map(fresh.map((s) => [s.id, s]));
    const now = new Map<string, Shot>();
    const shots = laid.plan.shots;
    await through(fresh, Date.now() + 6 * 60_000, async (s) => {
      const i = shots.findIndex((x) => x.id === s.id);
      now.set(
        s.id,
        await place(
          env,
          s,
          media.get(s.src) as string,
          { before: !!s.join, after: !!shots[i + 1]?.join },
          f,
        ),
      );
      await stage(
        `Finding the words of turn ${now.size} of ${fresh.length}`,
        5 + (now.size / fresh.length) * 70,
      );
    });
    laid = await o.learnt(was, now);
  }
  await stage("Mixing the sound", 80);
  const reqs = requestsOf(laid.plan, "wide", laid.starts, laid.end);
  const res = await video(
    env,
    "/clip/montage/sound",
    {
      music: laid.plan.music,
      shots: laid.plan.shots.map((s, i) => soundFor(s, reqs[i] as ShotRequest, media, true)),
    },
    f,
  );
  if (!res.ok)
    throw new Error(
      `The sound could not be mixed (${res.status}: ${(await res.text()).replace(/https?:\/\/[^\s"]+/g, "a recording").slice(0, 200)}).`,
    );
  const key = soundKey(o.id);
  await env.FILES.put(key, await res.arrayBuffer(), {
    httpMetadata: { contentType: "audio/mpeg" },
    ...(of ? { customMetadata: { of } } : {}),
  });
  return { key, seconds: secondsOf(laid.plan), line: cutsLine(laid.plan.shots) };
}
export const soundKey = (id: string) => `montages/${id}/sound.mp3`;

/** Drawn turns joined, with their sound and the music, into one file. */
export async function joinTurns(
  env: Env,
  o: { token: string; music: Music; media: Map<string, string> },
  set: Drawn[],
  key: string,
  f: Fetch,
): Promise<number> {
  const res = await video(
    env,
    "/clip/montage/join",
    {
      music: o.music,
      // The sound is the same for both shapes, so it is mixed for the first and
      // kept for the second.
      mix: await mixName(set, o.music),
      shots: set.map((x) => ({
        url: `${SITE}/clips/mt/${o.token}/${x.name}.mp4`,
        ...soundFor(x.s, x.req, o.media),
      })),
    },
    f,
  );
  if (!res.ok)
    throw new Error(
      `The turns could not be joined (${res.status}: ${(await res.text()).slice(0, 200)}).`,
    );
  return streamToR2(env, key, res);
}

const mixName = (set: Drawn[], music: Music) =>
  nameOf(
    // Raised, like the run's below, when the voices are set differently.
    `mix2:${music}`,
    set.map((x) => [
      x.s.id,
      x.s.src,
      x.s.from,
      x.s.to,
      x.s.mine ?? null,
      x.s.placed ?? null,
    ]) as never,
  );

/** The name of a run's joined file: what is in it, in order, and its music. */
export const runName = (set: Drawn[], music: Music) =>
  nameOf(
    // Raised when the voices are set differently (montage/sound.py).
    `run3:${music}`,
    set.map((x) => [
      x.name,
      x.s.alone ?? null,
      ...(x.s.peak ? ["peak"] : []),
      ...(x.s.mine?.url ? [x.s.mine] : []),
      ...(x.s.placed && !x.s.placed.not ? [x.s.placed.a, x.s.placed.z] : []),
    ]) as never,
  );
export const runSeconds = (set: Drawn[]) =>
  set.reduce((n, x) => n + framesOf(x.s) + (x.req.last ? TAIL_FRAMES : 0), 0) / FPS;

/** What was said in a turn, by name. Pure. */
export function saidBy(s: Shot): Array<{ speaker: string; party: null; text: string }> {
  if (s.kind === "card" || s.scene) return [];
  const out: Array<{ speaker: string; party: null; text: string }> = [];
  for (const c of s.caps) {
    const w = [...s.who].reverse().find((x) => x.t <= c.t + 0.05) ?? s.who[0];
    const speaker = w ? (w.role ? `${w.name} (${w.role})` : w.name) : "";
    const prev = out[out.length - 1];
    if (prev && prev.speaker === speaker) prev.text += ` ${c.text}`;
    else out.push({ speaker, party: null, text: c.text });
  }
  return out;
}

/** Every recording used, once, in the order it appears. Pure. */
export function sourcesOf(
  plan: Pick<MontagePlan, "shots">,
  known: Map<string, SourceLine>,
): MontageSource[] {
  const out = new Map<string, MontageSource>();
  for (const s of plan.shots)
    for (const src of [s.src, ...(s.over ?? []).map((o) => o.src)]) {
      const k = known.get(src);
      if (!k || out.has(src)) continue;
      out.set(src, {
        name: outletOf(k.source),
        title: k.title,
        day: (src === s.src && s.day) || k.day,
        ...(k.page_url?.startsWith("https://") ? { url: k.page_url } : {}),
      });
    }
  return [...out.values()];
}
