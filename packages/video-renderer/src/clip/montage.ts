// A montage (2026-12-27, the author: "put these features in canopticon so that
// canopticon can do these edits"): short turns from many recordings, cut
// straight from the recordings, one file a shot, then joined with their sound
// and music. Changing one shot draws that shot again and nothing else.
//
//   POST /montage/look  what a stretch looks like: where the camera changes,
//                       and a still from each camera's stretch
//   POST /montage/ends  the sound around a stretch, where it falls quiet, and
//                       every change of camera, all on one clock
//   POST /montage/shot  one shot, drawn (montage/draw.py)
//   POST /montage/join  the shots joined, voices levelled, music under them
//                       (montage/sound.py)
//   POST /montage/sound the same sound and no picture, to be heard first
//
// The drawing is Python because the frames are: OpenCV crops and pushes in
// below a whole pixel, which ffmpeg's own zoom cannot do without a shake.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { run } from "./cut.js";

export const MAX_SHOT_S = 60;
export const MAX_SHOTS = 160;
export const FPS = 30;
/** The last picture stays and fades this long, in frames. */
export const TAIL_FRAMES = 57;
/** Stretches kept between calls, so the tall shot does not fetch again what
 *  the wide one has just fetched. */
const KEPT = join(tmpdir(), "montage-kept");
const KEEP_MIN = 25;

const https = (u: unknown): u is string => typeof u === "string" && /^https:\/\//.test(u);
const num = (x: unknown, lo: number, hi: number, or: number) => {
  const n = Number(x);
  return x !== null && x !== undefined && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or;
};
const words = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
const list = (x: unknown) => (Array.isArray(x) ? (x as Array<Record<string, unknown>>) : []);

export interface Frame {
  /** The share of the picture used, so a news channel's banner is left out. */
  x?: [number, number];
  y?: [number, number];
  /** Where the speaker stands, across and up and down. */
  cx?: number;
  cy?: number;
  z?: number;
  /** The whole width on a tall frame (two people in one picture). */
  whole?: boolean;
}

/** Which drawing this is: the api's montage-make.ts (HIS_DRAWN) asks for one and
 *  keeps nothing drawn by an older. Raise both together. */
export const DRAWS = 10;

export interface ShotRequest {
  url: string;
  from: number;
  to: number;
  layout: "wide" | "vertical";
  frames: number;
  tail: number;
  first?: boolean;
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
  /** Other recordings' pictures while this one's voice goes on (2026-12-28).
   *  `hold` keeps the last picture if that recording cuts away. */
  over?: Array<{
    t: number;
    s: number;
    url: string;
    from: number;
    frame: Frame;
    hold?: boolean;
    /** How long it was on screen already, so its slow push carries on. */
    on?: number;
    credit?: string;
  }>;
  /** Days left to the one everything leads to; `new` when it has just changed. */
  count?: { text: string; new?: boolean };
  credit?: string;
  /** His own voice over it (2026-12-31): the picture is held back. */
  mine?: boolean;
  /** His camera, in a corner while he speaks (2027-01-01). `in` and `out` are
   *  where he comes up and goes, not a cut inside what he says. */
  me?: { url: string; from: number; in?: boolean; out?: boolean };
  /** This goes on into the next one, a pause of his cut out between them. */
  holds?: boolean;
  lit?: boolean;
  chart?: {
    title: string;
    source: string;
    items: Array<{ label: string; value: number; text: string; hot?: boolean; at?: number }>;
  };
  quote?: { text: string; who: string; before?: string; after?: string };
  board?: Board;
  /** Where the shot is in the line he is saying, and how long the line is. */
  beat?: { at: number; of: number };
  look?: { accent?: number[]; ground?: number[]; font?: string; film?: boolean; style?: string };
}

const share = (x: unknown): [number, number] | undefined => {
  if (!Array.isArray(x)) return undefined;
  const a = num(x[0], 0, 0.95, 0);
  const b = num(x[1], 0.05, 1, 1);
  return b - a >= 0.05 ? [a, b] : undefined;
};

export function validFrame(raw: unknown): Frame {
  const f = (raw ?? {}) as Record<string, unknown>;
  const x = share(f.x);
  const y = share(f.y);
  return {
    ...(x ? { x } : {}),
    ...(y ? { y } : {}),
    cx: num(f.cx, 0, 1, 0.5),
    cy: num(f.cy, 0, 1, 0.4),
    z: num(f.z, 1, 3, 1),
    whole: f.whole === true,
  };
}

const colour = (x: unknown) =>
  Array.isArray(x) && x.length === 3 && x.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
    ? (x as number[])
    : undefined;

/** The looks draw.py has. */
const STYLES = ["night", "ink", "deep", "paper"];

/** What somebody said with a part of it marked, two things side by side, or
 *  dates in a row. */
export type Board =
  | { kind: "said"; text: string; mark: string; who: string }
  | { kind: "versus"; left: Side; right: Side }
  | {
      kind: "timeline";
      title: string;
      source: string;
      items: Array<{ when: string; text: string; hot?: boolean; at?: number }>;
    }
  | {
      kind: "split";
      thing: string;
      title: string;
      source: string;
      share: number;
      parts: Part[];
      items: Part[];
    }
  | {
      kind: "cross";
      thing: string;
      title: string;
      source: string;
      from: string;
      to: string;
      items: Part[];
    }
  | { kind: "fork"; title: string; source: string; middle: string; items: Part[] };
/** One part of a graphic, and when in his line it arrives. */
interface Part {
  label: string;
  text: string;
  hot?: boolean;
  at?: number;
}
interface Side {
  who: string;
  text: string;
}

const arrives = (x: Record<string, unknown>) =>
  typeof x.at === "number" && x.at >= 0 ? { at: num(x.at, 0, 600, 0) } : {};
const partsOf = (v: unknown, text: number): Part[] =>
  list(v)
    .slice(0, 2)
    .map((i) => ({
      label: words(i.label, 40),
      text: words(i.text, text),
      ...(i.hot === true ? { hot: true } : {}),
      ...arrives(i),
    }))
    .filter((i) => i.label);
/** The things draw.py can draw. */
const THINGS = ["car", "sum", "part", "goods"];

function boardOf(raw: unknown): Board | undefined {
  const b = (raw ?? {}) as Record<string, unknown>;
  if (b.kind === "said" && words(b.text, 300))
    return {
      kind: "said",
      text: words(b.text, 300),
      mark: words(b.mark, 300),
      who: words(b.who, 140),
    };
  if (b.kind === "versus") {
    const side = (x: unknown): Side => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { who: words(o.who, 60), text: words(o.text, 220) };
    };
    const [left, right] = [side(b.left), side(b.right)];
    return left.text && right.text ? { kind: "versus", left, right } : undefined;
  }
  const named = { title: words(b.title, 90), source: words(b.source, 80) };
  const thing = THINGS.includes(String(b.thing)) ? String(b.thing) : "";
  if (b.kind === "split") {
    const parts = partsOf(b.parts, 40);
    return parts.length === 2
      ? {
          kind: "split",
          thing: thing || "sum",
          ...named,
          share: num(b.share, 0.1, 0.9, 0.5),
          parts,
          items: partsOf(b.items, 16),
        }
      : undefined;
  }
  if (b.kind === "cross" || b.kind === "fork") {
    const items = partsOf(b.items, 70);
    if (items.length < 2) return undefined;
    return b.kind === "fork"
      ? { kind: "fork", ...named, middle: words(b.middle, 28), items }
      : {
          kind: "cross",
          thing: thing || "goods",
          ...named,
          from: words(b.from, 24),
          to: words(b.to, 24),
          items,
        };
  }
  if (b.kind !== "timeline") return undefined;
  const items = list(b.items)
    .filter((i) => words(i.when, 24) && words(i.text, 90))
    .slice(0, 5)
    .map((i) => ({
      when: words(i.when, 24),
      text: words(i.text, 90),
      ...(i.hot === true ? { hot: true } : {}),
      ...arrives(i),
    }));
  return items.length > 1
    ? { kind: "timeline", title: words(b.title, 90), source: words(b.source, 80), items }
    : undefined;
}

/** A chart or a document's words, in place of the picture. */
function shown(b: Record<string, unknown>): Pick<ShotRequest, "chart" | "quote" | "board"> {
  const board = boardOf(b.board);
  if (board) return { board };
  const c = b.chart as Record<string, unknown> | undefined;
  const items = list(c?.items)
    .filter((i) => words(i.text, 16) && Number(i.value) >= 0)
    .slice(0, 6)
    .map((i) => ({
      label: words(i.label, 40),
      value: Number(i.value),
      text: words(i.text, 16),
      ...(i.hot === true ? { hot: true } : {}),
      ...arrives(i),
    }));
  if (c && items.length)
    return { chart: { title: words(c.title, 90), source: words(c.source, 80), items } };
  const q = b.quote as Record<string, unknown> | undefined;
  return words(q?.text, 300)
    ? {
        quote: {
          text: words(q?.text, 300),
          who: words(q?.who, 140),
          ...(words(q?.before, 260) ? { before: words(q?.before, 260) } : {}),
          ...(words(q?.after, 260) ? { after: words(q?.after, 260) } : {}),
        },
      }
    : {};
}

export function validShot(body: unknown): ShotRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!https(b.url)) return "url must be https";
  const from = Number(b.from);
  const to = Number(b.to);
  if (!(from >= 0) || !(to >= from + 0.4)) return "a shot runs from its start to its end";
  if (to - from > MAX_SHOT_S) return `a shot is ${MAX_SHOT_S} seconds at most`;
  const s = to - from;
  const at = (x: Record<string, unknown>) => num(x.t, 0, s, 0);
  const line = b.line as Record<string, unknown> | undefined;
  const track = b.track as Record<string, unknown> | undefined;
  const now = track?.now as Record<string, unknown> | undefined;
  const card = b.card as Record<string, unknown> | undefined;
  const look = b.look as Record<string, unknown> | undefined;
  const accent = colour(look?.accent);
  const ground = colour(look?.ground);
  const count = b.count as Record<string, unknown> | undefined;
  const beat = b.beat as Record<string, unknown> | undefined;
  const me = b.me as Record<string, unknown> | undefined;
  const over = list(b.over)
    .filter((o) => https(o.url) && Number(o.from) >= 0 && Number(o.s) >= 0.1)
    .slice(0, 12)
    .map((o) => {
      const t = at(o);
      return {
        t,
        s: Math.min(s - t, Number(o.s)),
        url: o.url as string,
        from: Number(o.from),
        frame: validFrame(o.frame),
        ...(o.hold === true ? { hold: true } : {}),
        ...(Number(o.on) > 0 ? { on: num(o.on, 0, MAX_SHOT_S, 0) } : {}),
        ...(words(o.credit, 60) ? { credit: words(o.credit, 60) } : {}),
      };
    })
    .filter((o) => o.s >= 0.1);
  return {
    url: b.url,
    from,
    to,
    layout: b.layout === "vertical" ? "vertical" : "wide",
    frames: Math.round(s * FPS),
    tail: b.last === true ? TAIL_FRAMES : 0,
    ...(b.first === true ? { first: true } : {}),
    ...(b.join === true ? { join: true } : {}),
    frame: validFrame(b.frame),
    reframes: list(b.reframes)
      .slice(0, 12)
      .map((r) => ({ t: at(r), ...validFrame(r) })),
    date: words(b.date, 40),
    ...(line && Array.isArray(line.at) && line.at.length > 1
      ? {
          line: {
            at: line.at.slice(0, 40).map((x) => num(x, 0, 1, 0)),
            from: num(line.from, 0, 1, 0),
            to: num(line.to, 0, 1, 0),
          },
        }
      : {}),
    ...(track && words(track.ask, 60)
      ? {
          track: {
            ask: words(track.ask, 60),
            ...(now && words(now.value, 24)
              ? { now: { value: words(now.value, 24), label: words(now.label, 80) } }
              : {}),
            pops: list(track.pops)
              .filter((p) => words(p.value, 24))
              .slice(0, 6)
              .map((p) => ({ t: at(p), value: words(p.value, 24), label: words(p.label, 80) })),
          },
        }
      : {}),
    caps: list(b.caps)
      .slice(0, 40)
      .map((c) => ({ t: at(c), text: words(c.text, 220) })),
    who: list(b.who)
      .filter((w) => words(w.name, 80))
      .slice(0, 8)
      .map((w) => ({ t: at(w), name: words(w.name, 80), role: words(w.role, 120) })),
    ...(card && words(card.big, 60)
      ? {
          card: {
            big: words(card.big, 60),
            small: words(card.small, 200),
            ...(card.black === true ? { black: true } : {}),
          },
        }
      : {}),
    ...(over.length ? { over } : {}),
    ...(count && words(count.text, 30)
      ? { count: { text: words(count.text, 30), ...(count.new === true ? { new: true } : {}) } }
      : {}),
    ...(words(b.credit, 60) ? { credit: words(b.credit, 60) } : {}),
    ...(b.mine === true ? { mine: true } : {}),
    ...(me && https(me.url) && Number(me.from) >= 0
      ? {
          me: {
            url: me.url,
            from: Number(me.from),
            ...(me.in === true ? { in: true } : {}),
            ...(me.out === true ? { out: true } : {}),
          },
        }
      : {}),
    ...(b.holds === true ? { holds: true } : {}),
    ...(b.lit === true ? { lit: true } : {}),
    ...shown(b),
    ...(beat && Number(beat.of) > 0
      ? { beat: { at: num(beat.at, 0, 600, 0), of: num(beat.of, 0.1, 600, 1) } }
      : {}),
    ...(look
      ? {
          look: {
            ...(accent ? { accent } : {}),
            ...(ground ? { ground } : {}),
            ...(look.font === "geist" ? { font: "geist" } : {}),
            ...(look.film === true ? { film: true } : {}),
            ...(STYLES.includes(String(look.style)) ? { style: String(look.style) } : {}),
          },
        }
      : {}),
  };
}

export interface JoinRequest {
  shots: Array<{
    /** The drawn turn. None when only the sound is made. */
    url?: string;
    /** Its voice, cut by itself and a little longer than its picture, so it is
     *  not chopped at the join (2026-12-30). `lead` is how much of it is heard
     *  before the picture; `tight` when they talked straight on past the end. */
    voice?: {
      url: string;
      from: number;
      to: number;
      lead: number;
      up: number;
      down: number;
      tight?: boolean;
      /** His own voice, set a little over the clips. */
      his?: boolean;
    };
    frames: number;
    tail: number;
    card?: boolean;
    join?: boolean;
    chapter?: boolean;
    pops?: number[];
    alone?: number;
    /** What the score climbs to: it stops just before, and lands on it. */
    peak?: boolean;
    /** A place rather than a voice: its own sound, kept low. */
    scene?: boolean;
    /** The day has changed on the count. */
    tick?: boolean;
  }>;
  music: string;
  /** The same for two joins with the same sound (the tall and the wide). */
  mix?: string;
}

function validVoice(x: unknown): { voice?: NonNullable<JoinRequest["shots"][number]["voice"]> } {
  const v = (x ?? null) as Record<string, unknown> | null;
  if (!v || !https(v.url)) return {};
  const from = num(v.from, 0, 200_000, -1);
  const to = num(v.to, 0, 200_000, -1);
  if (from < 0 || to - from < 0.2 || to - from > MAX_SHOT_S + 6) return {};
  return {
    voice: {
      url: v.url,
      from,
      to,
      lead: num(v.lead, 0, 4, 0),
      up: num(v.up, 0, 2, 0.02),
      down: num(v.down, 0, 2, 0.05),
      ...(v.tight === true ? { tight: true } : {}),
      ...(v.his === true ? { his: true } : {}),
    },
  };
}

/** `only` is the sound by itself: a turn then needs no drawing. */
export function validJoin(body: unknown, only = false): JoinRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const shots = list(b.shots);
  if (!shots.length || shots.length > MAX_SHOTS) return `a montage has 1 to ${MAX_SHOTS} shots`;
  if (!only && !shots.every((s) => https(s.url))) return "a shot's url must be https";
  return {
    music: ["steady", "urgent", "calm", "dark", "none"].includes(String(b.music))
      ? String(b.music)
      : "steady",
    ...(/^[a-f0-9]{16,64}$/.test(String(b.mix)) ? { mix: String(b.mix) } : {}),
    shots: shots.map((s) => ({
      ...(https(s.url) ? { url: s.url } : {}),
      ...(s.card === true ? {} : validVoice(s.voice)),
      frames: Math.round(num(s.frames, 1, MAX_SHOT_S * FPS, 1)),
      tail: Math.round(num(s.tail, 0, 300, 0)),
      ...(s.card === true ? { card: true } : {}),
      ...(s.join === true ? { join: true } : {}),
      ...(s.chapter === true ? { chapter: true } : {}),
      ...(s.peak === true ? { peak: true } : {}),
      ...(s.scene === true ? { scene: true } : {}),
      ...(s.tick === true ? { tick: true } : {}),
      ...(Array.isArray(s.pops)
        ? { pops: s.pops.slice(0, 6).map((p) => num(p, 0, MAX_SHOT_S, 0)) }
        : {}),
      ...(typeof s.alone === "number" ? { alone: num(s.alone, 0, MAX_SHOT_S, 0) } : {}),
    })),
  };
}

/** The two programs, in the source beside dist (tsc copies only TypeScript). */
const program = (name: string) =>
  fileURLToPath(new URL(`../../src/montage/${name}.py`, import.meta.url));

const python = (name: string, args: string[]) => run("python3", [program(name), ...args]);

/** Files kept from earlier calls, cleared once nothing has read them lately. */
async function tidy(): Promise<void> {
  await mkdir(KEPT, { recursive: true });
  for (const f of await readdir(KEPT)) {
    const s = await stat(join(KEPT, f)).catch(() => null);
    if (s && Date.now() - s.mtimeMs > KEEP_MIN * 60_000)
      await rm(join(KEPT, f), { force: true }).catch(() => {});
  }
}

const making = new Map<string, Promise<string>>();

/** A file made once and kept: a second call for the same one waits for the
 *  first, and a half-written file never has the finished name. */
async function kept(
  key: string,
  ext: string,
  make: (out: string) => Promise<string | null>,
): Promise<string> {
  const name = `${createHash("sha256").update(key).digest("hex").slice(0, 24)}.${ext}`;
  const path = join(KEPT, name);
  await tidy();
  if (existsSync(path)) {
    await utimes(path, new Date(), new Date()).catch(() => {});
    return path;
  }
  const had = making.get(name);
  if (had) return had;
  const job = (async () => {
    const part = join(KEPT, `part-${name}`);
    const err = await make(part);
    if (err) throw new Error(err);
    await rename(part, path);
    return path;
  })().finally(() => making.delete(name));
  making.set(name, job);
  return job;
}

/** The stretch itself, near lossless, a little past its end. */
const segment = (url: string, from: number, to: number) =>
  kept(`${url.split("?")[0]}|${from.toFixed(3)}|${to.toFixed(3)}`, "mkv", (out) =>
    run("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", "-ss", from.toFixed(3), "-i", url],
      ...["-t", (to - from + 0.15).toFixed(3), "-map", "0:v:0", "-map", "0:a:0?"],
      ...["-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv420p"],
      ...["-c:a", "pcm_s16le", "-ar", "48000", out],
    ]),
  );

/** A tiny copy of every frame, 64 by 36, for telling one picture from the next. */
const THUMB = 64 * 36 * 3;
/** Every change of camera, as seconds from the start: a frame that differs from
 *  the last far more than its neighbours do from theirs, and stays different.
 *  ffmpeg's scene score misses a change between two dark pictures, and one mixed
 *  over two frames (2026-12-29: a news anchor left on the end of Trump). Pure. */
export function cutsIn(x: Uint8Array, fps = FPS): number[] {
  const n = Math.floor(x.length / THUMB);
  const apart = (a: number, b: number) => {
    let sum = 0;
    for (let i = 0, p = a * THUMB, q = b * THUMB; i < THUMB; i++)
      sum += Math.abs((x[p + i] as number) - (x[q + i] as number));
    return sum / THUMB;
  };
  const d = Array.from({ length: Math.max(0, n - 1) }, (_, k) => apart(k, k + 1));
  const out: number[] = [];
  d.forEach((v, k) => {
    if (v < 5) return;
    const near = [...d.slice(Math.max(0, k - 8), k), ...d.slice(k + 1, k + 9)].sort(
      (a, b) => a - b,
    );
    if (v < 5 * (near[Math.floor(near.length / 2)] ?? 0) + 1) return;
    if (apart(Math.max(0, k - 1), Math.min(n - 1, k + 3)) < 5) return;
    const t = Math.round(((k + 1) / fps) * 1000) / 1000;
    if (t - (out[out.length - 1] ?? -1) > 0.1) out.push(t);
  });
  return out;
}
/** Those far enough inside to be shots of their own. Pure. */
export function inner(cuts: number[], seconds: number): number[] {
  const out: number[] = [];
  for (const t of cuts)
    if (t > 0.5 && t < seconds - 0.5 && t - (out[out.length - 1] ?? -1) > 0.5) out.push(t);
  return out;
}
async function cutsOf(seg: string, dir: string): Promise<number[]> {
  const raw = join(dir, "thumbs.raw");
  const err = await run("ffmpeg", [
    ...["-hide_banner", "-loglevel", "error", "-y", "-i", seg, "-map", "0:v:0"],
    ...["-vf", `fps=${FPS},scale=64:36:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", raw],
  ]);
  if (err) throw new Error(err);
  return cutsIn(await readFile(raw));
}

export async function lookAt(
  b: unknown,
): Promise<
  | { ok: true; seconds: number; cuts: number[]; stills: Array<{ t: number; jpg: string }> }
  | { ok: false; error: string; bad?: boolean }
> {
  const v = validShot(b);
  if (typeof v === "string") return { ok: false, error: v, bad: true };
  try {
    const seg = await segment(v.url, v.from, v.to);
    const seconds = v.to - v.from;
    const dir = await mkdtemp(join(tmpdir(), "look-"));
    const cuts = inner(
      await cutsOf(seg, dir).finally(() => rm(dir, { recursive: true, force: true })),
      seconds,
    );
    const edges = [0, ...cuts, seconds];
    const stills: Array<{ t: number; jpg: string }> = [];
    for (let i = 0; i + 1 < edges.length && stills.length < 8; i++) {
      const a = edges[i] as number;
      const z = edges[i + 1] as number;
      // Two looks at a long take, one at a short one.
      for (const k of z - a > 4 ? [0.3, 0.7] : [0.5]) {
        const t = a + (z - a) * k;
        const jpg = await kept(`${seg}|${t.toFixed(2)}`, "jpg", (out) =>
          run("ffmpeg", [
            ...["-hide_banner", "-loglevel", "error", "-y", "-ss", t.toFixed(2), "-i", seg],
            ...["-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", out],
          ]),
        );
        stills.push({
          t: Math.round(t * 100) / 100,
          jpg: (await readFile(jpg)).toString("base64"),
        });
      }
    }
    return { ok: true, seconds, cuts, stills };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ---------------------------------------------------- where a turn ends
// A turn that ends a word early, or shows somebody else for half a second, is
// the plainest mistake an edit can make (2026-12-29, the author on the Cuba
// film: "it cuts off before she says the most important part"). So the sound
// is measured, a little before the turn to a little after it.

/** This much is read before a turn and after it. */
export const ROOM_S: [number, number] = [2, 4];
const RATE = 16_000;

/** Where it falls quiet between words, in seconds: under a fifth of how loud
 *  the talking is, for a sixth of a second or more. Pure. */
export function pausesIn(x: Float32Array, rate = RATE): Array<[number, number]> {
  const step = Math.round(rate / 50);
  const e: number[] = [];
  for (let i = 0; i + step <= x.length; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += (x[k] as number) ** 2;
    e.push(Math.sqrt(sum / step));
  }
  if (!e.length) return [];
  const by = [...e].sort((a, b) => a - b);
  const loud = by[Math.floor(by.length * 0.9)] as number;
  const floor = by[Math.floor(by.length * 0.05)] as number;
  const line = Math.max(loud * 0.2, Math.min(floor * 1.6, loud * 0.35));
  const out: Array<[number, number]> = [];
  let from = -1;
  for (let i = 0; i <= e.length; i++) {
    const quiet = i < e.length && (e[i] as number) < line;
    if (quiet && from < 0) from = i;
    if (!quiet && from >= 0) {
      if (i - from >= 8) out.push([from / 50, i / 50]);
      from = -1;
    }
  }
  return out;
}

export async function endsOf(b: unknown): Promise<
  | {
      ok: true;
      /** The second of the recording the sound starts at; the rest is from there. */
      at: number;
      seconds: number;
      cuts: number[];
      pauses: Array<[number, number]>;
      mp3: string;
    }
  | { ok: false; error: string; bad?: boolean }
> {
  const v = validShot(b);
  if (typeof v === "string") return { ok: false, error: v, bad: true };
  const at = Math.max(0, Math.round((v.from - ROOM_S[0]) * 1000) / 1000);
  const to = v.to + ROOM_S[1];
  const dir = await mkdtemp(join(tmpdir(), "ends-"));
  try {
    // Cut the same way a shot is, so a second here is a second there.
    const seg = await segment(v.url, at, to);
    const raw = join(dir, "sound.raw");
    const mp3 = join(dir, "sound.mp3");
    const err = await run("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", "-i", seg],
      ...["-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "f32le", raw],
      ...["-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-b:a", "64k", mp3],
    ]);
    if (err) throw new Error(err);
    const bytes = await readFile(raw);
    const x = new Float32Array(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.length & ~3)),
    );
    const cuts = await cutsOf(seg, dir);
    return {
      ok: true,
      at,
      seconds: x.length / RATE,
      cuts,
      pauses: pausesIn(x),
      mp3: (await readFile(mp3)).toString("base64"),
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message.slice(-300) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export interface Made {
  ok: true;
  path: string;
  bytes: number;
  ms: number;
  done: () => Promise<void>;
}

async function made(
  build: (dir: string) => Promise<string>,
): Promise<Made | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "montage-"));
  const done = () => rm(dir, { recursive: true, force: true }).catch(() => {});
  const started = Date.now();
  try {
    const path = await build(dir);
    return { ok: true, path, bytes: (await stat(path)).size, ms: Date.now() - started, done };
  } catch (e) {
    await done();
    return { ok: false, error: (e as Error).message.slice(-400) };
  }
}

export const drawShot = (req: ShotRequest) =>
  made(async (dir) => {
    const { url: _url, over, me, ...rest } = req;
    // Without his camera the shot is still his voice over the picture.
    const [seg, face] = await Promise.all([
      segment(req.url, req.from, req.to),
      me ? segment(me.url, me.from, me.from + req.to - req.from).catch(() => null) : null,
    ]);
    // Fetched with a second to spare: a third of a second on its own can come
    // back empty. One that cannot be fetched is left out, never the whole turn.
    const others = (
      await Promise.all(
        (over ?? []).map(async ({ url, ...o }) => {
          const file = await segment(url, o.from, o.from + o.s + 1).catch(() => null);
          return file ? [{ ...o, file }] : [];
        }),
      )
    ).flat();
    const spec = join(dir, "shot.json");
    await writeFile(
      spec,
      JSON.stringify({
        ...rest,
        ...(others.length ? { over: others } : {}),
        ...(me && face ? { me: { ...me, file: face } } : {}),
      }),
      "utf8",
    );
    const out = join(dir, "shot.mp4");
    const err = await python("draw", [spec, seg, out]);
    if (err) throw new Error(`drawing: ${err}`);
    return out;
  });

/** Fetched to disk without passing through memory whole. */
const fetched = (url: string) =>
  kept(url, "mp4", async (out) => {
    for (let k = 0; ; k++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
        if (!res.ok || !res.body) throw new Error(`a shot answered ${res.status}`);
        await pipeline(Readable.fromWeb(res.body as never), createWriteStream(out));
        return null;
      } catch (e) {
        if (k >= 2) return (e as Error).message;
        await new Promise((r) => setTimeout(r, 1500 * (k + 1)));
      }
    }
  });

/** A stretch of a recording's sound. */
const soundOf = (v: { url: string; from: number; to: number }) =>
  kept(`${v.url.split("?")[0]}|${v.from.toFixed(3)}|${v.to.toFixed(3)}|sound`, "wav", (out) =>
    run("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", "-ss", v.from.toFixed(3), "-i", v.url],
      ...["-t", (v.to - v.from).toFixed(3), "-map", "0:a:0", "-ac", "2", "-ar", "48000"],
      ...["-c:a", "pcm_s16le", out],
    ]),
  );

/** All the sound of a montage, from the voices' own stretches where they are
 *  given, else from the drawn turns. */
async function mixed(req: JoinRequest, files: Array<string | undefined>, dir: string, out: string) {
  const voices: Array<string | undefined> = [];
  for (let i = 0; i < req.shots.length; i += 6)
    voices.push(
      ...(await Promise.all(
        req.shots.slice(i, i + 6).map((s) => (s.voice ? soundOf(s.voice) : undefined)),
      )),
    );
  const spec = join(dir, "join.json");
  await writeFile(
    spec,
    JSON.stringify({
      music: req.music,
      shots: req.shots.map(({ url: _u, voice, ...s }, i) => ({
        ...s,
        file: voices[i] ?? files[i],
        ...(voice && voices[i]
          ? {
              voice: {
                seconds: voice.to - voice.from,
                lead: voice.lead,
                up: voice.up,
                down: voice.down,
                ...(voice.tight ? { tight: true } : {}),
                ...(voice.his ? { his: true } : {}),
              },
            }
          : {}),
      })),
    }),
    "utf8",
  );
  const loud = await python("sound", [spec, out]);
  if (loud) throw new Error(`sound: ${loud}`);
}

/** The sound of a montage and nothing else, to be heard before it is drawn. */
export const soundOnly = (req: JoinRequest) =>
  made(async (dir) => {
    const out = join(dir, "sound.mp3");
    await mixed(req, [], dir, out);
    return out;
  });

export const joinShots = (req: JoinRequest) =>
  made(async (dir) => {
    const files: string[] = [];
    for (let i = 0; i < req.shots.length; i += 6)
      files.push(
        ...(await Promise.all(req.shots.slice(i, i + 6).map((s) => fetched(s.url as string)))),
      );
    const mix = async (to: string) => {
      await mixed(req, files, dir, to);
      return null;
    };
    const wav = req.mix ? await kept(`mix|${req.mix}`, "wav", mix) : join(dir, "sound.wav");
    if (!req.mix) await mix(wav);
    const names = join(dir, "list.txt");
    await writeFile(names, files.map((f) => `file '${f}'`).join("\n"), "utf8");
    const out = join(dir, "montage.mp4");
    const err = await run("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", names],
      ...["-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k"],
      ...["-shortest", "-movflags", "+faststart", out],
    ]);
    if (err) throw new Error(`joining: ${err}`);
    return out;
  });

/** One at a time: the model takes a few gigabytes while it works. */
let speaking: Promise<unknown> = Promise.resolve();

/** A whole recording of his, as a studio would have heard it (montage/studio.py). */
export const studioVoice = async (url: string) => {
  /** Where he starts and stops talking, "0.84,9.10". */
  let ends = "";
  const got = await made(async (dir) => {
    const wav = join(dir, "his.wav");
    const out = join(dir, "studio.wav");
    const flac = join(dir, "studio.flac");
    const quiet = ["-hide_banner", "-loglevel", "error", "-y"];
    const got = await run("ffmpeg", [
      ...[...quiet, "-i", url, "-map", "0:a:0", "-ac", "1", "-ar", "48000"],
      ...["-c:a", "pcm_s16le", wav],
    ]);
    if (got) throw new Error(`his recording: ${got}`);
    const turn = speaking.then(() => python("studio", [wav, out, join(dir, "ends.txt")]));
    speaking = turn.catch(() => {});
    const err = (await turn) ?? (await run("ffmpeg", [...quiet, "-i", out, "-c:a", "flac", flac]));
    if (err) throw new Error(`studio: ${err}`);
    ends = await readFile(join(dir, "ends.txt"), "utf8").catch(() => "");
    return flac;
  });
  return { got, ends };
};

/** Whether the container has what the drawing needs, for the health check. */
export const montageReady = () =>
  new Promise<string>((done) => {
    const c = spawn("python3", ["-c", "import cv2, PIL, scipy; print(cv2.__version__)"]);
    let out = "";
    c.stdout.on("data", (d: Buffer) => {
      out += d.toString();
    });
    c.stderr.on("data", (d: Buffer) => {
      out += d.toString();
    });
    c.on("close", (code) => done(code === 0 ? `ready, OpenCV ${out.trim()}` : out.slice(-200)));
    c.on("error", (e) => done(e.message));
  });
