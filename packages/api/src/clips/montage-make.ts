// The Montage maker (2026-12-27, the author, after the G20 and Stellantis
// montages were made for him in a session: "what have we learned from all this
// that could make editing better, and like, to put these features in canopticon
// so that canopticon can do these edits"). Short turns from many recordings,
// back to back, cut straight from the recordings: no clip is made first.
//
// A montage is a clip_commentaries row of kind 'montage' whose `plan` is the
// whole edit: the shots in order, what each says on screen, the question it
// follows and the music. Everything the renderer draws is worked out from the
// plan (`requestsOf`), so a shot's file is named by what it holds: change one
// shot and only that one is drawn again. The finished video is a clip row of
// kind 'montage' (montage.ts), off the site until he puts it on.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { Word } from "./align";
import { SITE } from "./commentary";
import { type ClipRow, clipById } from "./data";
import { playable } from "./fed";
import { type MontageSource, keepMontage } from "./montage";
import { newId, ottawaDay, sourceName, video, whisperWords } from "./watch";

type Fetch = typeof fetch;

export const MAX_SHOTS = 160;
/** The longest one shot may run. */
export const MAX_SHOT_S = 60;
const FPS = 30;
const TAIL_FRAMES = 57;
/** A shot added from the library starts and ends this much outside its words. */
const BEFORE_S = 0.12;
const AFTER_S = 0.3;
export const MUSIC = ["steady", "urgent", "calm", "none"] as const;
export type Music = (typeof MUSIC)[number];

export interface Frame {
  x?: [number, number];
  y?: [number, number];
  cx?: number;
  cy?: number;
  z?: number;
  whole?: boolean;
}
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
  /** Who is talking, from the shot's start; a second one later in the shot is
   *  someone answering. */
  who: Array<{ t: number; name: string; role: string }>;
  caps: Array<{ t: number; text: string }>;
  card?: { big: string; small: string };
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
  accent?: [number, number, number];
  /** The caption for posting it. */
  post: string;
  background: string;
  shots: Shot[];
  /** The shots before the last few changes, for Undo. */
  was?: Shot[][];
}
export interface MontageRow {
  id: string;
  status: string;
  token: string;
  error: string | null;
  out_id: string | null;
  plan: string | null;
  updated_at: string | null;
}

const words = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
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

function cleanFrame(raw: unknown): Frame | undefined {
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
  return {
    id: /^s[a-z0-9]{6,16}$/.test(String(raw.id ?? "")) ? String(raw.id) : `s${newId().slice(0, 8)}`,
    kind: isCard ? "card" : "said",
    src,
    from: r3(from),
    to: r3(to),
    day: /^\d{4}-\d\d-\d\d$/.test(day) ? day : "",
    ...(when ? { when } : {}),
    who: list(raw.who)
      .slice(0, 8)
      .map((w) => ({ t: at(w.t), name: words(w.name, 80), role: words(w.role, 120) }))
      .filter((w) => w.name),
    caps: list(raw.caps)
      .slice(0, 40)
      .map((c) => ({ t: at(c.t), text: words(c.text, 220) }))
      .filter((c) => c.text),
    ...(isCard ? { card: { big: words(card?.big, 60), small: words(card?.small, 200) } } : {}),
    ...(figure.length ? { figure } : {}),
    ...(frame ? { frame } : {}),
    ...(reframes.length ? { reframes } : {}),
    ...(wide ? { wide } : {}),
    ...(raw.join === true ? { join: true } : {}),
    ...(alone !== undefined ? { alone: r3(alone) } : {}),
    ...(raw.heard === true ? { heard: true } : {}),
    ...(typeof raw.seen === "boolean" ? { seen: raw.seen } : {}),
  };
}

const EMPTY: MontagePlan = {
  title: "A new montage",
  dek: "",
  story: "",
  ask: "",
  line: true,
  music: "steady",
  post: "",
  background: "",
  shots: [],
};

export function planOf(r: Pick<MontageRow, "plan">): MontagePlan {
  try {
    const p = JSON.parse(r.plan ?? "null") as Partial<MontagePlan> | null;
    return { ...EMPTY, ...p, shots: Array.isArray(p?.shots) ? p.shots : [] };
  } catch {
    return { ...EMPTY };
  }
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
  card?: { big: string; small: string };
  look?: { accent: number[] };
}

/** News channels run a banner across the bottom; it is cropped off unless the
 *  shot says otherwise. */
export const NO_BANNER: [number, number] = [0, 0.8];

/** Every shot as the renderer takes it, for one layout. Pure. */
export function requestsOf(plan: MontagePlan, layout: "wide" | "vertical"): ShotRequest[] {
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
    return {
      layout,
      from: s.from,
      to: s.to,
      ...(i === 0 ? { first: true } : {}),
      ...(i === plan.shots.length - 1 ? { last: true } : {}),
      ...(s.join ? { join: true } : {}),
      frame: base,
      reframes: (s.reframes ?? []).map((r) => ({
        ...base,
        ...r,
      })),
      date: dateOf(s),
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
      who: s.kind === "card" ? [] : s.who,
      ...(s.card ? { card: s.card } : {}),
      ...(plan.accent ? { look: { accent: plan.accent } } : {}),
    };
  });
}

export const framesOf = (s: Pick<Shot, "from" | "to">) => Math.round((s.to - s.from) * FPS);
export const secondsOf = (plan: Pick<MontagePlan, "shots">) =>
  plan.shots.length ? (plan.shots.reduce((n, s) => n + framesOf(s), 0) + TAIL_FRAMES) / FPS : 0;

/** The drawing's version: raised when the renderer draws differently, so
 *  every shot is drawn again. */
const DRAWN = 1;

async function nameOf(src: string, req: ShotRequest): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([DRAWN, src, req]));
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const shotKey = (id: string, name: string) => `montages/${id}/${name}.mp4`;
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
      return;
    }
    if (len > 10 && s.who.length < 2)
      out.push({
        shot: s.id,
        line: `One person for ${Math.round(len)} seconds. Cut before they explain it.`,
      });
    if (!s.who.length) out.push({ shot: s.id, line: "No name on screen." });
    if (!s.caps.length) out.push({ shot: s.id, line: "No words on screen." });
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
  return out;
}

// --------------------------------------------------- finding the words

const toks = (s: string) =>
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

/** A turn's words as lines for the screen: whole phrases, each long enough to
 *  make sense with the sound off, and few enough to read. Pure. */
export function phrases(text: string, max = 84): string[] {
  const out: string[] = [];
  for (const sentence of text.trim().match(/[^.?!]+[.?!…]*["”’]?\s*/g) ?? []) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= max) {
      const prev = out[out.length - 1];
      if (prev && prev.length + s.length < 48) out[out.length - 1] = `${prev} ${s}`;
      else out.push(s);
      continue;
    }
    // Broken where a speaker would breathe, into even lines.
    const parts = s.split(/(?<=[,;:])\s+|\s+(?=(?:and|but|because|so|which|that|when|if|or)\s)/i);
    const n = Math.ceil(s.length / max);
    const aim = s.length / n;
    let line = "";
    for (const p of parts) {
      if (line && (line.length + p.length > max || line.length > aim)) {
        out.push(line);
        line = p;
      } else line = line ? `${line} ${p}` : p;
    }
    if (line) out.push(line);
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
  for (const p of phrases(text)) {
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
  const got = timed(text, spoken, at, s.from - at);
  if (!got || got.to - got.from > MAX_SHOT_S) return { ...s, heard: true };
  const len = got.to - got.from;
  return {
    ...s,
    ...got,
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
  return {
    cx: Math.round(Math.min(0.95, Math.max(0.05, big.cx)) * 100) / 100,
    ...(z > 1.04
      ? {
          z: Math.round(z * 100) / 100,
          cy: Math.round(Math.min(1, Math.max(0, (big.top - 0.08) / 0.3)) * 100) / 100,
        }
      : {}),
  };
}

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
  if (s.frame || s.reframes?.length) return { ...s, seen: s.seen ?? false };
  const edges = [0, ...got.cuts, got.seconds];
  const frames: Array<Frame & { t: number }> = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = edges[i] as number;
    const inside = got.stills.filter((x) => x.t >= a && x.t < (edges[i + 1] as number));
    const seen: Frame[] = [];
    for (const x of inside) {
      const boxes = (await env.AI.run(
        "@cf/facebook/detr-resnet-50" as never,
        {
          image: [...bytes(x.jpg)],
        } as never,
      ).catch(() => [])) as Box[];
      seen.push(frameFrom(Array.isArray(boxes) ? boxes : [], 960, 540));
    }
    const pick = seen.find((x) => x.whole) ?? seen[0] ?? { cx: 0.5 };
    const cx = seen.length ? seen.reduce((n, x) => n + (x.cx ?? 0.5), 0) / seen.length : 0.5;
    frames.push({ t: a, ...pick, cx: Math.round(cx * 100) / 100, whole: !!pick.whole });
  }
  const { t: _t, ...first } = frames[0] ?? { t: 0, cx: 0.5 };
  return {
    ...s,
    frame: s.kind === "card" ? { cx: 0.5 } : first,
    ...(frames.length > 1 && s.kind !== "card" ? { reframes: frames } : {}),
    seen: true,
  };
}

// ------------------------------------------------------------- the rows

const COLS = "id, status, token, error, out_id, plan, updated_at";
export const montageById = (env: Env, id: string) =>
  /^[a-f0-9]{16}$/.test(id)
    ? one<MontageRow>(
        env.DB,
        `SELECT ${COLS} FROM clip_commentaries WHERE id = ? AND kind = 'montage'`,
        [id],
      ).catch(() => null)
    : Promise.resolve(null);
export const montages = (env: Env) =>
  all<MontageRow>(
    env.DB,
    `SELECT ${COLS} FROM clip_commentaries WHERE kind = 'montage' ORDER BY updated_at DESC LIMIT 40`,
  ).catch(() => []);

interface SourceLine {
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

/** Shots as given, each naming a recording it can be cut from. A shot may name
 *  a clip (`clip`) in place of a recording: its seconds are then the clip's. */
export async function cleanShots(
  env: Env,
  raw: unknown,
): Promise<{ shots: Shot[]; wrong: string[] }> {
  const wrong: string[] = [];
  const shots: Shot[] = [];
  const clips = new Map<string, ClipRow | null>();
  const given = list(raw).slice(0, MAX_SHOTS);
  for (const [i, x] of given.entries()) {
    let r = x;
    if (typeof x.clip === "string" && !x.src) {
      if (!clips.has(x.clip)) clips.set(x.clip, await clipById(env, x.clip));
      const c = clips.get(x.clip);
      if (!c) {
        wrong.push(`Shot ${i + 1}: there is no clip ${x.clip}.`);
        continue;
      }
      const a = inRecording(c, Number(x.from) || 0);
      r = { ...x, src: a.src, from: a.t, to: a.t + (Number(x.to) - Number(x.from)) };
    }
    const s = cleanShot(r);
    if (typeof s === "string") wrong.push(`Shot ${i + 1}: ${s}.`);
    else shots.push(shots.some((y) => y.id === s.id) ? { ...s, id: `s${newId().slice(0, 8)}` } : s);
  }
  const known = await recordings(
    env,
    shots.map((s) => s.src),
  );
  return {
    wrong: [
      ...wrong,
      ...shots.flatMap((s, i) => {
        const k = known.get(s.src);
        return k?.media_url ? [] : [`Shot ${i + 1}: that recording has no video kept.`];
      }),
    ],
    shots: shots
      .filter((s) => known.get(s.src)?.media_url)
      .map((s) => ({ ...s, day: s.day || (known.get(s.src)?.day ?? "") })),
  };
}

export interface Change {
  title?: string;
  dek?: string;
  story?: string;
  ask?: string;
  line?: boolean;
  music?: string;
  accent?: unknown;
  post?: string;
  background?: string;
  shots?: unknown;
}

function withWords(plan: MontagePlan, o: Change): MontagePlan {
  const accent =
    Array.isArray(o.accent) &&
    o.accent.length === 3 &&
    o.accent.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
      ? (o.accent as [number, number, number])
      : plan.accent;
  return {
    ...plan,
    ...(o.title !== undefined ? { title: words(o.title, 140) || plan.title } : {}),
    ...(o.dek !== undefined ? { dek: words(o.dek, 400) } : {}),
    ...(o.story !== undefined ? { story: words(o.story, 80) } : {}),
    ...(o.ask !== undefined ? { ask: words(o.ask, 60) } : {}),
    ...(o.line !== undefined ? { line: o.line === true } : {}),
    ...(o.music !== undefined ? { music: MUSIC.find((m) => m === o.music) ?? plan.music } : {}),
    ...(o.post !== undefined ? { post: words(o.post, 1000) } : {}),
    ...(o.background !== undefined ? { background: words(o.background, 4000) } : {}),
    ...(accent ? { accent } : {}),
  };
}

const store = (env: Env, id: string, plan: MontagePlan) =>
  run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), id],
  );

export async function newMontage(env: Env, o: Change): Promise<{ id: string; wrong: string[] }> {
  const { shots, wrong } = await cleanShots(env, o.shots ?? []);
  const id = newId();
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats, kind, plan, updated_at) VALUES (?, ?, 'draft', ?, '[]', 'montage', ?, CURRENT_TIMESTAMP)",
    [
      id,
      `montage:${id}`,
      crypto.randomUUID().replace(/-/g, "") + newId(),
      JSON.stringify({ ...withWords(EMPTY, o), shots }),
    ],
  );
  return { id, wrong };
}

/** Change the words, the settings or the shots. The shots before are kept for
 *  Undo, eight changes back. */
export async function saveMontage(
  env: Env,
  id: string,
  o: Change,
  /** A word being typed: not a change of its own to undo. */
  small = false,
): Promise<{ ok: boolean; wrong: string[] }> {
  const r = await montageById(env, id);
  if (!r) return { ok: false, wrong: ["No such montage."] };
  const plan = withWords(planOf(r), o);
  if (o.shots === undefined) {
    await store(env, id, plan);
    return { ok: true, wrong: [] };
  }
  const { shots, wrong } = await cleanShots(env, o.shots);
  const was = small ? (plan.was ?? []) : [plan.shots, ...(plan.was ?? [])].slice(0, 8);
  await store(env, id, { ...plan, shots, was });
  return { ok: true, wrong };
}

export async function undoMontage(env: Env, id: string): Promise<boolean> {
  const r = await montageById(env, id);
  const plan = r ? planOf(r) : null;
  const [before, ...rest] = plan?.was ?? [];
  if (!plan || !before) return false;
  await store(env, id, { ...plan, shots: before, was: rest });
  return true;
}

export async function removeMontage(env: Env, id: string): Promise<boolean> {
  const r = await montageById(env, id);
  if (!r) return false;
  const kept = await env.FILES.list({ prefix: `montages/${id}/`, limit: 1000 });
  if (kept.objects.length) await env.FILES.delete(kept.objects.map((o) => o.key));
  await run(env.DB, "DELETE FROM clip_commentaries WHERE id = ? AND kind = 'montage'", [id]);
  return true;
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
export function rolesIn(plans: MontagePlan[]): Map<string, string> {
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

/** Put shots in after one already there, or at the end. Pure. */
export function putAfter(
  shots: Array<Shot | Record<string, unknown>>,
  after: string,
  add: Array<Record<string, unknown>>,
): Array<Shot | Record<string, unknown>> {
  const i = after === "start" ? -1 : shots.findIndex((s) => s.id === after);
  const at = after === "start" || i >= 0 ? i + 1 : shots.length;
  return [...shots.slice(0, at), ...add, ...shots.slice(at)];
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
    if (s.reframes) out.reframes = move(s.reframes);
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
  if (b.has_join !== undefined) out.join = b.join === "1" ? true : undefined;
  return out;
}

/** Which of a montage's shots are drawn already, and which have a picture. */
export async function drawnFiles(
  env: Env,
  r: MontageRow,
  plan: MontagePlan,
): Promise<{ film: Map<string, string>; pics: Set<string> }> {
  const kept = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await env.FILES.list({
      prefix: `montages/${r.id}/`,
      ...(cursor ? { cursor } : {}),
    });
    for (const o of page.objects) kept.add(o.key);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  const film = new Map<string, string>();
  const reqs = requestsOf(plan, "wide");
  for (const [i, s] of plan.shots.entries()) {
    const name = await nameOf(s.src, reqs[i] as ShotRequest);
    if (kept.has(shotKey(r.id, name))) film.set(s.id, `/clips/mt/${r.token}/${name}.mp4`);
  }
  return {
    film,
    pics: new Set(plan.shots.filter((s) => kept.has(picKey(r.id, s.id))).map((s) => s.id)),
  };
}

/** A shot's file at its unlisted address, for the renderer and the page. */
export async function shotFile(env: Env, token: string, name: string): Promise<string | null> {
  if (!/^[a-f0-9]{48}$/.test(token) || !/^[a-f0-9]{24}$/.test(name)) return null;
  const r = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_commentaries WHERE token = ? AND kind = 'montage'",
    [token],
  ).catch(() => null);
  return r ? shotKey(r.id, name) : null;
}

// ---------------------------------------------------------- making it

/** Leave with this much of the job's time unused, and carry on in the next. */
const WORK_MS = 8 * 60_000;
/** Shots drawn at once: the container has four processors. */
const AT_ONCE = 3;

/** Work through `xs`, a few at a time, until they are done or time is up. */
async function through<T>(xs: T[], until: number, work: (x: T) => Promise<void>): Promise<boolean> {
  const left = [...xs];
  let wrong: Error | null = null;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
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

export interface MakeResult {
  ok: boolean;
  line: string;
  out?: string;
  /** Not finished: carry on in the next run. */
  more?: boolean;
}

/** Listen to and look at new shots, draw what has changed, join it. Whatever
 *  is done stays done, so a run that stops is picked up where it stopped. */
export async function makeMontage(
  env: Env,
  id: string,
  stage: (s: string, pct: number) => Promise<void> = async () => {},
  f: Fetch = fetch,
  workMs = WORK_MS,
): Promise<MakeResult> {
  const r = await montageById(env, id);
  if (!r) return { ok: false, line: "No such montage." };
  const until = Date.now() + workMs;
  const state = (status: string, error: string | null = null) =>
    run(
      env.DB,
      "UPDATE clip_commentaries SET status = ?, error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [status, error, id],
    );
  const fail = async (line: string): Promise<MakeResult> => {
    await state("failed", line);
    return { ok: false, line };
  };
  let plan = planOf(r);
  if (!plan.shots.length) return { ok: false, line: "It has no shots yet." };
  await state("rendering");
  try {
    const known = await recordings(
      env,
      plan.shots.map((s) => s.src),
    );
    const open = new Map<string, string>();
    for (const [src, k] of known) if (k.media_url) open.set(src, await playable(k.media_url, f));
    const media = (s: Shot, n: number) => {
      const u = open.get(s.src);
      if (!u) throw new Error(`Shot ${n + 1}: its recording has no video any more.`);
      return u;
    };

    // Listen, then look: looking needs the shot's real start and end.
    const fresh = plan.shots.filter((s) => !s.heard || s.seen === undefined);
    if (fresh.length) {
      const learnt = new Map<string, Shot>();
      const total = fresh.length;
      const finished = await through(fresh, until, async (s) => {
        const n = plan.shots.indexOf(s);
        const a = s.heard ? s : await hear(env, s, media(s, n), f);
        const b = s.seen === undefined ? await see(env, id, a, media(s, n), f) : a;
        // Tried is tried: a shot that could not be read is drawn as it stands.
        learnt.set(s.id, { ...b, heard: true, seen: b.seen ?? false });
        await stage(
          `Listening to and framing shot ${learnt.size} of ${total}`,
          3 + (learnt.size / total) * 22,
        );
      });
      // He may have changed something since: only what was learnt is written.
      const nowRow = await montageById(env, id);
      const now = nowRow ? planOf(nowRow) : plan;
      plan = {
        ...now,
        shots: now.shots.map((s) => {
          const was = plan.shots.find((x) => x.id === s.id);
          const got = learnt.get(s.id);
          return got && JSON.stringify(was) === JSON.stringify(s) ? got : s;
        }),
      };
      await store(env, id, plan);
      if (!finished) return { ok: true, more: true, line: "Still listening to the shots." };
    }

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

    const build = async (layout: "wide" | "vertical") =>
      Promise.all(
        requestsOf(plan, layout).map(async (req, i) => {
          const s = plan.shots[i] as Shot;
          return { req, s, i, name: await nameOf(s.src, req) };
        }),
      );
    const tall = await build("vertical");
    const wide = await build("wide");
    // Both shapes of one shot together, so its stretch is fetched once.
    const todo = tall
      .flatMap((t, i) => [t, wide[i] as (typeof wide)[number]])
      .filter((x) => !kept.has(shotKey(id, x.name)));
    let drawn = 0;
    const finished = await through(todo, until, async (x) => {
      const res = await video(env, "/clip/montage/shot", { ...x.req, url: media(x.s, x.i) }, f);
      if (!res.ok)
        throw new Error(
          `Shot ${x.i + 1} could not be drawn (${res.status}: ${(await res.text()).slice(0, 160)}).`,
        );
      await env.FILES.put(shotKey(id, x.name), await res.arrayBuffer(), {
        httpMetadata: { contentType: "video/mp4" },
      });
      drawn += 1;
      const done = tall.length + wide.length - todo.length + drawn;
      await stage(
        `Drawing: ${done} of ${tall.length + wide.length}`,
        25 + (done / (tall.length + wide.length)) * 60,
      );
    });
    if (!finished || (drawn > 0 && Date.now() > until - 60_000))
      return { ok: true, more: true, line: "Still drawing." };

    const out = r.out_id ?? newId();
    const join = async (set: typeof tall, key: string) => {
      const res = await video(
        env,
        "/clip/montage/join",
        {
          music: plan.music,
          shots: set.map((x) => ({
            url: `${SITE}/clips/mt/${r.token}/${x.name}.mp4`,
            frames: framesOf(x.s),
            tail: x.req.last ? TAIL_FRAMES : 0,
            ...(x.s.kind === "card" ? { card: true, chapter: true } : {}),
            ...(x.s.join ? { join: true } : {}),
            ...(x.s.figure ? { pops: x.s.figure.map((p) => p.t) } : {}),
            ...(x.s.alone !== undefined ? { alone: x.s.alone } : {}),
          })),
        },
        f,
      );
      if (!res.ok)
        throw new Error(
          `The shots could not be joined (${res.status}: ${(await res.text()).slice(0, 200)}).`,
        );
      return streamToR2(env, key, res);
    };
    await stage("Joining the vertical, with the music", 88);
    await join(tall, `clips/${out}-v.mp4`);
    await stage("Joining the horizontal", 94);
    const bytes = await join(wide, `clips/${out}.mp4`);
    const lead = plan.shots.find((s) => s.kind === "said" && kept.has(picKey(id, s.id)));
    const pic = lead ? await env.FILES.get(picKey(id, lead.id)) : null;
    if (pic)
      await env.FILES.put(`clips/${out}.jpg`, await pic.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    await keepMontage(env, out, metaOf(plan), {
      sources: sourcesOf(plan, known),
      bytes,
      onSite: false,
    });
    await run(env.DB, "UPDATE clip_commentaries SET out_id = ? WHERE id = ?", [out, id]);
    await state("done");
    // Files no shot uses any more.
    const used = new Set([...tall, ...wide].map((x) => shotKey(id, x.name)));
    const old = [...kept].filter((k) => k.endsWith(".mp4") && !used.has(k));
    if (old.length) await env.FILES.delete(old.slice(0, 1000));
    const s = Math.round(secondsOf(plan));
    return {
      ok: true,
      out,
      line: `Made: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}, ${plan.shots.length} shots, vertical and horizontal.`,
    };
  } catch (e) {
    return fail((e as Error).message);
  }
}

/** What the finished clip's page says: every turn in order, by name. Pure. */
export function metaOf(plan: MontagePlan) {
  return {
    headline: plan.title,
    dek: plan.dek,
    day: ottawaDay(),
    story: plan.story,
    post: plan.post || plan.dek || plan.title,
    background: plan.background,
    turns: plan.shots.flatMap((s) => {
      if (s.kind === "card") return [];
      const out: Array<{ speaker: string; party: null; text: string }> = [];
      for (const c of s.caps) {
        const w = [...s.who].reverse().find((x) => x.t <= c.t + 0.05) ?? s.who[0];
        const speaker = w ? (w.role ? `${w.name} (${w.role})` : w.name) : "";
        const prev = out[out.length - 1];
        if (prev && prev.speaker === speaker) prev.text += ` ${c.text}`;
        else out.push({ speaker, party: null, text: c.text });
      }
      return out;
    }),
    sources: [],
    clips: [],
    days: {},
    seconds: Math.round(secondsOf(plan) * 1000) / 1000,
  };
}

/** Every recording used, once, in the order it appears. Pure. */
export function sourcesOf(plan: MontagePlan, known: Map<string, SourceLine>): MontageSource[] {
  const out = new Map<string, MontageSource>();
  for (const s of plan.shots) {
    const k = known.get(s.src);
    if (!k || out.has(s.src)) continue;
    out.set(s.src, {
      name: outletOf(k.source),
      title: k.title,
      day: s.day || k.day,
      ...(k.page_url?.startsWith("https://") ? { url: k.page_url } : {}),
    });
  }
  return [...out.values()];
}
