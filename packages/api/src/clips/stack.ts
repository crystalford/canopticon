// A video put together from parts (2026-12-26, the author: "it goes clip, then
// voiceover and or camera and speak", and "I want this to be like an AI
// editor"): clip, him, clip, him. A clip part is a stretch of a clip already
// cut; a part of his is what he says there and what is seen while he says it.
// He records every part in one go on any camera and uploads the one file
// (lines.ts cuts it up), or records on the page; a part said again in a later
// file replaces the one before. A video is a clip_commentaries row of kind
// 'stack', so the upload, the unlisted addresses and the renderer are the
// commentary's; its parts and recordings are in `plan`, where each part of his
// was found is in `takes`. What is made is a clip row of kind 'essay' (Video
// essay), off the site until he puts it on. A third kind of part, a turn
// (2026-12-28), is a few seconds of somebody straight from a recording: many of
// them in a row are a montage, drawn and joined by turns.ts, and he can talk
// between them.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { article } from "../site/content/store";
import type { Word } from "./align";
import {
  type CommentaryRow,
  SITE,
  clipCues,
  clipLength,
  commentaryById,
  hearRecording,
  wordCues,
} from "./commentary";
import { type ClipRow, clipById, clipHeadline } from "./data";
import { playable } from "./fed";
import { type Span, cutSpans, shareOut } from "./lines";
import {
  type FilmStyle,
  type Music,
  type Over,
  type Shot,
  cleanShots,
  keptFor,
  picKey,
  saidBy,
} from "./montage-make";
import { newId, ottawaDay, video } from "./watch";

import type { Show } from "./shows";

type Fetch = typeof fetch;

export interface ClipPart {
  id: string;
  kind: "clip";
  clip: string;
  /** Seconds into the clip as cut. */
  from: number;
  to: number;
  /** His camera while this played, when he recorded as he watched: which
   *  recording, and where it stood when the clip stood at `at`. */
  cam?: { rec: number; at: number; from: number };
  /** Whose words these are, from the writer, for a clip kept without a speaker. */
  who?: string;
  /** Why it is here, from the writer (writer.ts). */
  why?: string;
}

/** What a line rests on: words found in a source, and where. */
export interface Rest {
  quote: string;
  title: string;
  url: string;
  /** The words were not found on that page when it was looked at. */
  unread?: boolean;
}

/** What a line of his answers in somebody else's video (answer.ts). */
export const MARK_KINDS = ["claim", "leap", "fallacy", "loaded"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
export interface Mark {
  kind: MarkKind;
  /** What is wrong with it, as it stands on the screen while he talks. */
  name: string;
  /** Their words, from the transcript, and where they are in the clip. */
  quote: string;
  from: number;
  to: number;
  /** The strongest thing they could say back, for him alone. */
  back?: string;
}

/** The video being answered, and how far it has got. */
export interface Answering {
  source: string;
  link: string;
  who: string;
  state: "waiting" | "long" | "ready" | "failed";
  play: "answered" | "all";
  /** The whole of it as a clip, once it is ready. */
  clip?: string;
  /** Filmed upright. */
  tall?: boolean;
  /** Lines misheard and put right by hand, by their number from 1. */
  words?: Record<string, string>;
  /** Why it failed. */
  line?: string;
  /** For one over 20 minutes: how long, and the part chosen. */
  seconds?: number;
  from?: number;
  to?: number;
}

/** What is seen while he talks: the clip stopped, with him; him alone; other
 *  footage under his voice; or a chart, words or a picture (shows.ts). */
export type Look = "pause" | "full" | "over" | "show";
export const LOOKS: ReadonlyArray<Look> = ["pause", "full", "over", "show"];

export interface YouPart {
  id: string;
  kind: "you";
  /** What he says there; empty when he will just talk. */
  say: string;
  /** The line as it was written for him, kept when he changes it (talk.ts). */
  wrote?: string;
  /** Other ways of saying it, for him to pick from. */
  alts?: string[];
  /** The best comment somebody could leave under it, and whether it wins. */
  back?: { say: string; beaten?: true };
  look: Look;
  /** The footage under his voice, if chosen: a clip and where in it. */
  shots?: Array<{ clip: string; at: number }>;
  /** Footage under his voice at full light, in the line's own seconds (spoken.ts). */
  over?: Over[] | undefined;
  /** The chart, words or picture, for `show`. Kept when he looks at another
   *  way, so coming back brings it back. */
  show?: Show;
  rests?: Rest[];
  why?: string;
  mark?: Mark;
  /** His last word on it. */
  last?: boolean;
}

/** What the writer (writer.ts) was asked for, and what it said about it. */
export interface ScriptNote {
  /** The one thing the video says. */
  point: string;
  /** Facts that would make it stronger, and the search for each. */
  needs: Array<{ fact: string; search: string }>;
  /** What the writing has cost so far. */
  cents: number;
  take?: string;
  minutes?: number;
  tone?: string;
  on?: string;
  error?: string;
}

/** A few seconds of somebody, or a date over footage, straight from a
 *  recording (montage-make.ts). Its id is the shot's own. */
export interface TurnPart {
  id: string;
  kind: "turn";
  shot: Shot;
  why?: string;
}
/** What runs all the way through a video's turns. */
export interface Voices {
  /** The question they follow, kept in the corner. */
  ask: string;
  /** A line across the screen that moves through the dates. */
  line: boolean;
  music: Music;
  /** Looks and moves like a film, and counts down to a day. */
  film?: boolean;
  style?: FilmStyle;
  zero?: { day: string; what: string };
  accent?: [number, number, number];
  /** What the video shows, in a sentence; the caption; what is behind it. */
  dek?: string;
  post?: string;
  background?: string;
}

export type StackPart = ClipPart | YouPart | TurnPart;

export interface Recording {
  /** The line it is a take of, when each line is recorded by itself; how loud it
   *  was from start to end (a digit each), and what was wrong with its sound. */
  part?: string;
  wave?: string;
  flaw?: string;
  /** It has been through the studio (spoken.ts, studioVoices), by which version. */
  studio?: number;
  /** Where he starts and stops talking in it, in seconds, by its sound. */
  said?: [number, number];
  key: string;
  mime: string;
  seconds?: number;
  at: string;
  heard?: boolean;
  /** Recorded while watching: each take's place is known, not looked for. */
  watched?: boolean;
  /** The file belongs to an older video this one was opened from (older.ts), so
   *  deleting this one leaves it. */
  shared?: boolean;
}

export interface StackPlan {
  title: string;
  story: string;
  parts: StackPart[];
  recs: Recording[];
  /** The parts as they were before each of the last changes, newest last. */
  was?: StackPart[][];
  note?: ScriptNote;
  on?: Answering;
  /** The pieces and story files it draws on, by their slugs. */
  from?: string[];
  /** How a picture drawn for it should look. */
  style?: string;
  /** What it was opened from: "production:<slug>", or an older recording's id. */
  of?: string;
  /** The longer video this is the Short of (short-version.ts). */
  short_of?: string;
  mt?: Voices;
  /** Read line by line into a microphone and made as one film (spoken.ts). */
  spoken?: true;
  /** The finished video he has downloaded, so it is not offered first again. */
  got?: true;
}

/** Where a part of his was found: which recording, and the stretch. */
export interface StackTake extends Span {
  part: string;
  rec: number;
  /** Set by hand or by recording as he watched. */
  set?: boolean;
}

export const MAX_STACK_PARTS = 200;
/** Clips and lines of his; the rest are turns. */
export const MAX_LONG_PARTS = 60;
/** One picture under his voice runs about this long. */
export const SHOT_S = 5;

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? ((JSON.parse(s) as T) ?? d) : d;
  } catch {
    return d;
  }
};
const round = (n: number) => Math.round(n * 100) / 100;

export function planOf(r: Pick<CommentaryRow, "plan">): StackPlan {
  const p = parse<Partial<StackPlan>>(r.plan, {});
  return {
    title: p.title ?? "",
    story: p.story ?? "",
    parts: Array.isArray(p.parts) ? p.parts : [],
    recs: Array.isArray(p.recs) ? p.recs : [],
    ...(Array.isArray(p.was) && p.was.length ? { was: p.was } : {}),
    ...(p.note ? { note: p.note } : {}),
    ...(p.on ? { on: p.on } : {}),
    ...(Array.isArray(p.from) && p.from.length ? { from: p.from } : {}),
    ...(p.style ? { style: p.style } : {}),
    ...(p.of ? { of: p.of } : {}),
    ...(p.short_of ? { short_of: p.short_of } : {}),
    ...(p.mt ? { mt: p.mt } : {}),
    ...(p.spoken ? { spoken: true as const } : {}),
    ...(p.got ? { got: true as const } : {}),
  };
}
export const stackTakes = (r: Pick<CommentaryRow, "takes">): StackTake[] =>
  parse<StackTake[]>(r.takes, []).filter((t) => t && typeof t.part === "string");
export const youParts = (p: StackPlan): YouPart[] =>
  p.parts.filter((x): x is YouPart => x.kind === "you");
export const turnParts = (p: Pick<StackPlan, "parts">): TurnPart[] =>
  p.parts.filter((x): x is TurnPart => x.kind === "turn");

export async function stackById(env: Env, id: string): Promise<CommentaryRow | null> {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  const r = await commentaryById(env, id);
  return r?.kind === "stack" ? r : null;
}

export async function stacks(env: Env): Promise<CommentaryRow[]> {
  return all<CommentaryRow>(
    env.DB,
    "SELECT * FROM clip_commentaries WHERE kind = 'stack' ORDER BY COALESCE(updated_at, created_at) DESC LIMIT 60",
  ).catch(() => []);
}

const camOf = (v: unknown): ClipPart["cam"] | null => {
  const o = (v ?? {}) as Record<string, unknown>;
  const [rec, at, from] = [Number(o.rec), Number(o.at), Number(o.from)];
  return v && rec >= 0 && at >= 0 && Number.isFinite(from)
    ? { rec, at: round(at), from: round(from) }
    : null;
};
const UNDOS = 12;
/** Only what is in the video, not what is typed in a part. */
const shapeOf = (parts: StackPart[]) =>
  JSON.stringify(
    parts.map((p) =>
      p.kind === "clip"
        ? [p.clip, p.from, p.to]
        : p.kind === "turn"
          ? [p.id, p.shot.from, p.shot.to]
          : [p.id, p.look],
    ),
  );

export const partId = () => newId().slice(0, 8);

/** Parts as sent, checked: real clips, stretches inside them, turns with a
 *  recording behind them, his words kept to a length. What is wrong with one
 *  is said, and it is left out. */
export async function cleanParts(
  env: Env,
  raw: unknown,
  /** The parts as they were: a turn sent by its id keeps what is not sent. */
  had: StackPart[] = [],
): Promise<{ parts: StackPart[]; wrong: string[] }> {
  const { cleanShow } = await import("./shows");
  const parts: StackPart[] = [];
  const wrong: string[] = [];
  const used = new Set<string>();
  const idOf = (v: unknown) => {
    const s = typeof v === "string" && /^[a-z0-9]{4,16}$/.test(v) && !used.has(v) ? v : partId();
    used.add(s);
    return s;
  };
  const given = (Array.isArray(raw) ? raw : [])
    .slice(0, MAX_STACK_PARTS)
    .map((x) => (x ?? {}) as Record<string, unknown>);
  const turns = given.flatMap((p, i) => (p.kind === "turn" ? [{ n: i + 1, p }] : []));
  let shots = new Map<number, Shot>();
  if (turns.length) {
    const { turnFrom } = await import("./turns");
    const c = await cleanShots(
      env,
      turns.map(({ n, p }) => ({ n, shot: turnFrom(p, turnIn(had, p.id)) })),
    );
    shots = c.shots;
    wrong.push(...c.wrong);
  }
  let long = 0;
  for (const [i, p] of given.entries()) {
    if (p.kind === "turn") {
      const shot = shots.get(i + 1);
      if (!shot) continue;
      const id = idOf(shot.id);
      parts.push({ id, kind: "turn", shot: { ...shot, id } });
      continue;
    }
    if (++long > MAX_LONG_PARTS) {
      wrong.push(`A video has ${MAX_LONG_PARTS} clips and lines at most.`);
      break;
    }
    if (p.kind === "clip") {
      const c = await clipById(env, String(p.clip ?? ""));
      if (!c?.clip_key) {
        wrong.push(`Part ${i + 1}: no such clip.`);
        continue;
      }
      const len = clipLength(c);
      const from = Math.max(0, Math.min(len - 1, Number(p.from) || 0));
      const asked = Number(p.to);
      const to = Math.min(len, asked > from + 0.5 ? asked : len);
      const cam = camOf(p.cam);
      parts.push({
        id: idOf(p.id),
        kind: "clip",
        clip: c.id,
        from: round(from),
        to: round(to),
        ...(cam ? { cam } : {}),
      });
    } else if (p.kind === "you") {
      const shots: Array<{ clip: string; at: number }> = [];
      for (const s of (Array.isArray(p.shots) ? p.shots : []).slice(0, 12)) {
        const o = (s ?? {}) as Record<string, unknown>;
        if (typeof o.clip === "string" && /^[a-f0-9]{16}$/.test(o.clip))
          shots.push({ clip: o.clip, at: Math.max(0, round(Number(o.at) || 0)) });
      }
      const show = cleanShow(p.show);
      parts.push({
        id: idOf(p.id),
        kind: "you",
        say: String(p.say ?? "")
          .trim()
          .slice(0, 1500),
        look: LOOKS.includes(p.look as Look) ? (p.look as Look) : "pause",
        ...(shots.length ? { shots } : {}),
        ...(show ? { show } : {}),
        // Only its name is his to change; the rest is kept by the part's id.
        ...(p.mark && typeof (p.mark as Mark).name === "string"
          ? { mark: { ...(p.mark as Mark), name: (p.mark as Mark).name.trim().slice(0, 40) } }
          : {}),
      });
    } else wrong.push(`Part ${i + 1}: a part is a clip, a turn or you.`);
  }
  return { parts, wrong };
}

const turnIn = (parts: StackPart[], id: unknown): Shot | undefined => {
  const p = parts.find((x) => x.id === id);
  return p?.kind === "turn" ? p.shot : undefined;
};

export async function newStack(
  env: Env,
  o: {
    title?: string;
    story?: string;
    parts?: unknown;
    /** What else the plan holds from the start: what it draws on, its point. */
    more?: Partial<
      Pick<StackPlan, "from" | "style" | "of" | "note" | "recs" | "mt" | "spoken" | "short_of">
    >;
  },
): Promise<{ id: string; wrong: string[] }> {
  const { parts, wrong } = await cleanParts(env, o.parts ?? []);
  const first = parts.find((p): p is ClipPart => p.kind === "clip");
  const c = first ? await clipById(env, first.clip) : null;
  const id = newId();
  const plan: StackPlan = {
    title: (o.title ?? "").trim().slice(0, 120) || (c ? clipHeadline(c) : "A new video"),
    story: (o.story ?? "").trim() || c?.story || "",
    parts,
    recs: [],
    ...o.more,
  };
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats, kind, plan, updated_at) VALUES (?, ?, 'draft', ?, '[]', 'stack', ?, CURRENT_TIMESTAMP)",
    [id, `stack:${id}`, crypto.randomUUID().replace(/-/g, "") + newId(), JSON.stringify(plan)],
  );
  return { id, wrong };
}

/** The whole plan, as it now is. */
export const writePlan = (env: Env, id: string, plan: StackPlan) =>
  run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), id],
  );

/** Change a video from what it is at that moment: when something else changed it
 *  in between, it is worked out again. He reads the next line while the one before
 *  is being heard and drawn, so the two would write over each other. */
export async function changeRow(
  env: Env,
  id: string,
  change: (r: CommentaryRow) => { plan: StackPlan; takes?: StackTake[] },
): Promise<CommentaryRow | null> {
  for (let k = 0; k < 8; k++) {
    const r = await stackById(env, id);
    if (!r) return null;
    const c = change(r);
    const plan = JSON.stringify(c.plan);
    const takes = c.takes ? JSON.stringify(c.takes) : r.takes;
    const got = await run(
      env.DB,
      `UPDATE clip_commentaries SET plan = ?, takes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND plan IS ? AND takes IS ?`,
      [plan, takes, id, r.plan, r.takes],
    );
    if ((got as { meta?: { changes?: number } }).meta?.changes) return { ...r, plan, takes };
  }
  throw new Error("The video kept being changed by something else. Try again.");
}

/** The parts of one opened from an older video (older.ts), as they were there,
 *  and where each was said in its recordings. */
export async function saveOpened(
  env: Env,
  id: string,
  parts: StackPart[],
  takes: StackTake[],
): Promise<void> {
  const r = await stackById(env, id);
  if (!r) return;
  await writePlan(env, id, { ...planOf(r), parts });
  await run(env.DB, "UPDATE clip_commentaries SET takes = ? WHERE id = ?", [
    JSON.stringify(takes),
    id,
  ]);
}

/** In a video that answers another (answer.ts), a line of theirs and his answer
 *  to it go together: take his out and theirs goes too, and move where theirs
 *  starts or stops and the answer is to the new words. */
async function inStep(env: Env, had: StackPart[], plan: StackPlan): Promise<StackPart[]> {
  const on = plan.on as Answering;
  const parts = plan.parts.map((p, i) => {
    const before = plan.parts[i - 1];
    if (p.kind !== "you" || !p.mark || before?.kind !== "clip" || before.clip !== on.clip) return p;
    const from = on.play === "answered" ? before.from : p.mark.from;
    return { ...p, mark: { ...p.mark, from: Math.min(from, before.to - 0.1), to: before.to } };
  });
  const answers = (list: StackPart[]) =>
    list.flatMap((p) => (p.kind === "you" && p.mark ? [p.id] : [])).sort();
  if (answers(had).join() === answers(parts).join()) return parts;
  const c = await clipById(env, on.clip ?? "");
  if (!c) return parts;
  const { partsFor } = await import("./answer");
  return partsFor(parts, c.id, clipLength(c), on.play);
}

/** Change the title, the story or the parts. The recordings stay. */
export async function saveStack(
  env: Env,
  id: string,
  o: { title?: unknown; story?: unknown; parts?: unknown },
): Promise<{ ok: boolean; wrong: string[] }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, wrong: ["No such video."] };
  const plan = planOf(r);
  let wrong: string[] = [];
  if (o.parts !== undefined) {
    const c = await cleanParts(env, o.parts, plan.parts);
    wrong = c.wrong;
    const had = plan.parts;
    // A clip kept by its id keeps his camera with it, and a line what it
    // rests on.
    plan.parts = c.parts.map((p) => {
      const before = had.find((x) => x.id === p.id);
      const why = {
        ...(before?.why ? { why: before.why } : {}),
        ...(p.kind === "clip" && before?.kind === "clip" && before.who ? { who: before.who } : {}),
      };
      if (p.kind === "you") {
        if (before?.kind !== "you") return { ...p, ...why };
        const mark = before.mark
          ? { mark: { ...before.mark, ...(p.mark ? { name: p.mark.name } : {}) } }
          : {};
        return {
          ...p,
          ...why,
          ...(before.rests ? { rests: before.rests } : {}),
          ...(before.wrote ? { wrote: before.wrote } : {}),
          ...(before.back ? { back: before.back } : {}),
          ...(before.alts ? { alts: before.alts } : {}),
          ...(!p.show && before.show ? { show: before.show } : {}),
          ...(before.over ? { over: before.over } : {}),
          ...(before.last ? { last: true } : {}),
          ...mark,
        };
      }
      if (p.kind === "turn") return { ...p, ...why };
      return !p.cam && before?.kind === "clip" && before.cam && before.clip === p.clip
        ? { ...p, ...why, cam: before.cam }
        : { ...p, ...why };
    });
    if (plan.on?.clip && plan.on.state === "ready") plan.parts = await inStep(env, had, plan);
    if (shapeOf(had) !== shapeOf(plan.parts)) plan.was = [...(plan.was ?? []), had].slice(-UNDOS);
  }
  if (typeof o.title === "string" && o.title.trim()) plan.title = o.title.trim().slice(0, 120);
  if (typeof o.story === "string") plan.story = o.story.trim().slice(0, 120);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), id],
  );
  return { ok: true, wrong };
}

/** The writer's parts (writer.ts), checked there, with what it said about them;
 *  null leaves the parts as they are. The parts before are kept for Undo. */
export async function writeParts(
  env: Env,
  id: string,
  parts: StackPart[] | null,
  note: ScriptNote,
  title?: string,
): Promise<void> {
  const r = await stackById(env, id);
  if (!r) return;
  const plan = planOf(r);
  if (parts) {
    if (plan.parts.length) plan.was = [...(plan.was ?? []), plan.parts].slice(-UNDOS);
    plan.parts = parts;
  }
  plan.note = note;
  if (title) plan.title = title;
  await run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), id],
  );
}

/** Where the video being answered stands, and with it the parts or the title. */
export async function setAnswering(
  env: Env,
  id: string,
  on: Answering,
  o: { parts?: StackPart[]; title?: string } = {},
): Promise<void> {
  const r = await stackById(env, id);
  if (!r) return;
  const plan = planOf(r);
  if (o.parts && plan.parts.length && shapeOf(plan.parts) !== shapeOf(o.parts))
    plan.was = [...(plan.was ?? []), plan.parts].slice(-UNDOS);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [
      JSON.stringify({
        ...plan,
        ...(o.parts ? { parts: o.parts } : {}),
        ...(o.title ? { title: o.title.slice(0, 120) } : {}),
        on,
      }),
      id,
    ],
  );
}

export interface PartChange {
  say?: string;
  /** A turn, as added or as changed (turns.ts). */
  shot?: Shot;
  /** What is wrong with the line he answers. */
  mark?: string;
  look?: Look;
  clip?: string;
  from?: number;
  to?: number;
}

/** Put the parts back as they were before the last change. */
export async function undoStack(env: Env, id: string): Promise<boolean> {
  const r = await stackById(env, id);
  if (!r) return false;
  const plan = planOf(r);
  const back = plan.was?.pop();
  if (!back) return false;
  // What he has typed since stays.
  plan.parts = back.map((p) => {
    const now = plan.parts.find((x) => x.id === p.id);
    if (p.kind === "turn" && now?.kind === "turn")
      return p.shot.from === now.shot.from && p.shot.to === now.shot.to ? now : p;
    return p.kind === "you" && now?.kind === "you" ? { ...p, say: now.say } : p;
  });
  await run(
    env.DB,
    "UPDATE clip_commentaries SET plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), id],
  );
  return true;
}

/** One change to one part, as the page's buttons make it. Pure. */
export function changeParts(
  parts: StackPart[],
  act: string,
  id: string,
  o: PartChange = {},
): StackPart[] {
  const at = parts.findIndex((p) => p.id === id);
  const p = parts[at];
  const out = [...parts];
  if (act === "add-you" || act === "add-clip" || (act === "add-turn" && o.shot)) {
    const made: StackPart =
      act === "add-turn" && o.shot
        ? { id: o.shot.id, kind: "turn", shot: o.shot }
        : act === "add-you"
          ? { id: partId(), kind: "you", say: o.say ?? "", look: "pause" }
          : { id: partId(), kind: "clip", clip: o.clip ?? "", from: o.from ?? 0, to: o.to ?? 0 };
    out.splice(at < 0 ? out.length : at + 1, 0, made);
    return out;
  }
  if (!p) return parts;
  if (act === "remove") return parts.filter((x) => x.id !== id);
  // A date over the start of the footage it introduces.
  if (act === "card" && o.shot) {
    out.splice(at, 0, { id: o.shot.id, kind: "turn", shot: o.shot });
    return out;
  }
  const to = act === "up" ? at - 1 : act === "down" ? at + 1 : at;
  if (to !== at && to >= 0 && to < out.length) {
    out.splice(at, 1);
    out.splice(to, 0, p);
    return out;
  }
  if (act === "save")
    out[at] =
      p.kind === "turn"
        ? { ...p, shot: o.shot ?? p.shot }
        : p.kind === "you"
          ? {
              ...p,
              say: o.say ?? p.say,
              look: o.look ?? p.look,
              ...(p.mark && o.mark !== undefined ? { mark: { ...p.mark, name: o.mark } } : {}),
            }
          : { ...p, from: o.from ?? p.from, to: o.to ?? p.to };
  return out;
}

// --- The recording -------------------------------------------------------------

/** A recording is whole: close the upload and add it to the video's. */
export async function finishStackFile(
  env: Env,
  id: string,
  seconds: unknown,
  watched?: unknown,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not uploading." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  const s = Number(seconds);
  await addRecording(env, r, {
    key: r.rec_key,
    mime: r.rec_mime ?? "video/mp4",
    at: new Date().toISOString(),
    ...(Number.isFinite(s) && s > 0 ? { seconds: Math.round(s * 10) / 10 } : {}),
    ...(Array.isArray(watched) ? { watched: true } : {}),
  });
  if (Array.isArray(watched)) await addWatched(env, id, watched);
  return { ok: true, line: "Uploaded." };
}

/** Put what he recorded as he watched, the last recording, into the parts. */
export async function addWatched(env: Env, id: string, watched: unknown[]): Promise<void> {
  const now = await stackById(env, id);
  if (!now) return;
  const plan = planOf(now);
  const w = fromWatching(plan.parts, watched, plan.recs.length - 1);
  const said = new Set(w.takes.map((t) => t.part));
  plan.was = [...(plan.was ?? []), plan.parts].slice(-UNDOS);
  plan.parts = w.parts;
  await run(env.DB, "UPDATE clip_commentaries SET plan = ?, takes = ? WHERE id = ?", [
    JSON.stringify(plan),
    JSON.stringify([...stackTakes(now).filter((t) => !said.has(t.part)), ...w.takes]),
    id,
  ]);
}

/** The parts after he recorded as he watched: the clip cut wherever he stopped
 *  it to talk, his camera kept beside what played, and each thing he said in
 *  its place. What he did not get to stays as it was. Pure. */
export function fromWatching(
  parts: StackPart[],
  raw: unknown[],
  rec: number,
): { parts: StackPart[]; takes: StackTake[] } {
  const out: StackPart[] = [];
  const takes: StackTake[] = [];
  const used = new Set<string>();
  const reached = new Map<string, number>();
  let furthest = -1;
  const num = (v: unknown) => round(Number(v));
  for (const x of raw.slice(0, 200)) {
    const o = (x ?? {}) as Record<string, unknown>;
    const at = parts.findIndex((p) => p.id === o.part);
    const from = num(o.from);
    const to = num(o.to);
    if (!(to > from)) continue;
    if (o.kind === "clip") {
      const p = parts[at];
      if (!p || p.kind === "you" || to - from < 0.3) continue;
      // His own parts passed over without a word stay where they were.
      for (let i = furthest + 1; i < at; i++) {
        const q = parts[i];
        if (q && !used.has(q.id)) {
          used.add(q.id);
          out.push(q);
        }
      }
      furthest = Math.max(furthest, at);
      // A turn is played whole, with nothing kept of him watching it.
      if (p.kind === "turn") {
        if (!used.has(p.id)) out.push(p);
        used.add(p.id);
        continue;
      }
      reached.set(p.id, Math.max(reached.get(p.id) ?? 0, to));
      const cam = { rec, at: from, from: num(o.t) };
      const last = out[out.length - 1];
      // A moment's stall is one stretch, while his camera is still in step.
      if (
        last?.kind === "clip" &&
        last.clip === p.clip &&
        Math.abs(last.to - from) < 0.5 &&
        last.cam &&
        Math.abs(last.cam.from + (from - last.cam.at) - cam.from) < 0.6
      ) {
        last.to = Math.min(to, p.to);
        continue;
      }
      out.push({
        id: used.has(p.id) ? partId() : p.id,
        kind: "clip",
        clip: p.clip,
        from: Math.max(from, 0),
        to: Math.min(to, p.to),
        cam,
      });
      used.add(p.id);
    } else if (o.kind === "you") {
      if (to - from < 0.8) continue;
      const p = parts[at];
      const mine = p?.kind === "you" && !used.has(p.id) ? p : null;
      const id = mine?.id ?? partId();
      used.add(id);
      if (mine) furthest = Math.max(furthest, at);
      out.push(mine ?? { id, kind: "you", say: "", look: "pause" });
      takes.push({ part: id, rec, from, to, set: true });
    }
  }
  // The rest of the clip he was in, then every part after it.
  const here = parts[furthest];
  const got = here?.kind === "clip" ? (reached.get(here.id) ?? 0) : 0;
  if (here?.kind === "clip" && here.to - got > 1)
    out.push({ id: partId(), kind: "clip", clip: here.clip, from: got, to: here.to });
  for (const p of parts) if (!used.has(p.id)) out.push(p);
  return { parts: out.slice(0, MAX_STACK_PARTS * 2), takes };
}

/** Where one of his parts starts and stops in its recording, set by hand. */
export async function setTake(
  env: Env,
  id: string,
  part: string,
  from: number,
  to: number,
): Promise<boolean> {
  const r = await stackById(env, id);
  if (!r || !(from >= 0) || !(to > from + 0.3)) return false;
  const takes = stackTakes(r);
  const t = takes.find((x) => x.part === part);
  if (!t) return false;
  Object.assign(t, { from: round(from), to: round(to), set: true });
  await run(
    env.DB,
    "UPDATE clip_commentaries SET takes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(takes), id],
  );
  return true;
}

export async function addRecording(env: Env, r: CommentaryRow, rec: Recording): Promise<void> {
  const plan = planOf(r);
  plan.recs.push(rec);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', plan = ?, rec_key = ?, rec_mime = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), rec.key, rec.mime, r.id],
  );
}

/** A recording of one line by itself (spoken.ts): where the line is in it is
 *  known, and it takes the place of any before. */
export async function addRecordingOf(
  env: Env,
  id: string,
  rec: Recording,
  part: string,
  /** Off when an earlier take of the line stays the one in the video. */
  use = true,
): Promise<number> {
  let n = -1;
  await changeRow(env, id, (r) => {
    const plan = planOf(r);
    plan.recs.push(rec);
    n = plan.recs.length - 1;
    const had = stackTakes(r);
    const takes = [
      ...had.filter((t) => t.part !== part || !use),
      ...(use || !had.some((t) => t.part === part)
        ? [{ part, rec: n, from: 0, to: rec.seconds ?? 0, set: true }]
        : []),
    ];
    return { plan, takes };
  });
  return n;
}

/** Another take of a line put in the video. */
export async function pickTake(
  env: Env,
  id: string,
  part: string,
  rec: number,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  const plan = r ? planOf(r) : null;
  const x = plan?.recs[rec];
  if (!r || !x || x.part !== part) return { ok: false, line: "That take is gone." };
  // One heard before starts and ends at its words; one not heard is heard later.
  const words = x.heard ? await heardWords(env, id, rec) : [];
  const [a, z] = [words[0], words[words.length - 1]];
  const take: StackTake = {
    part,
    rec,
    from: a?.start ?? 0,
    to: z?.end ?? x.seconds ?? 0,
    set: true,
  };
  await run(
    env.DB,
    "UPDATE clip_commentaries SET takes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify([...stackTakes(r).filter((t) => t.part !== part), take]), id],
  );
  return { ok: true, line: "That take is in the video now." };
}

const heardKey = (id: string, n: number) => `commentary/${id}/heard-${n}.json`;
export async function heardWords(env: Env, id: string, n: number): Promise<Word[]> {
  const o = await env.FILES.get(heardKey(id, n));
  return o ? parse<Word[]>(await o.text(), []) : [];
}

export const recUrl = (r: CommentaryRow, n: number) =>
  `${SITE}/clips/rec/${r.token}/rec/${n}.${/webm/.test(planOf(r).recs[n]?.mime ?? "") ? "webm" : "mp4"}`;

/** A recording of his as a studio would have heard it: where it is kept, and the
 *  address it is fetched from. Raised when montage/studio.py makes it differently. */
export const STUDIO = 1;
export const studioKey = (key: string) => `${key}.studio${STUDIO}.flac`;
export const studioUrl = (r: CommentaryRow, n: number) =>
  `${SITE}/clips/rec/${r.token}/rec/${n}.flac`;

/** Hear each recording not heard yet and find the parts in it. A part found
 *  in a later recording replaces where it was found before. */
export async function findParts(
  env: Env,
  r: CommentaryRow,
  f: Fetch,
  afresh = false,
): Promise<{ takes: StackTake[]; missing: number[]; silent: boolean }> {
  const plan = planOf(r);
  const mine = youParts(plan);
  const ids = new Set(mine.map((p) => p.id));
  const takes = new Map<string, StackTake>();
  // Those of a part taken out are kept, so putting it back brings them back.
  const others = stackTakes(r).filter((t) => !ids.has(t.part));
  for (const t of stackTakes(r)) if (ids.has(t.part) && (!afresh || t.set)) takes.set(t.part, t);
  let any = false;
  for (const [n, rec] of plan.recs.entries()) {
    // A take of a line that is not the one used: nobody will hear it.
    if (rec.part && ![...takes.values()].some((t) => t.rec === n)) continue;
    const fresh = afresh || !rec.heard;
    let words: Word[];
    if (rec.heard) {
      // Heard already: looked at again only for parts with nowhere yet.
      words = await heardWords(env, r.id, n);
      if (words.length) any = true;
      if (!afresh && mine.every((p) => takes.has(p.id))) continue;
    } else {
      words = await hearRecording(env, recUrl(r, n), rec.seconds, f);
      await env.FILES.put(heardKey(r.id, n), JSON.stringify(words), {
        httpMetadata: { contentType: "application/json" },
      });
      rec.heard = true;
      if (words.length) any = true;
      if (rec.watched)
        // From his first word to his last, wherever he pressed the button.
        for (const t of [...takes.values()].filter((x) => x.rec === n)) {
          const inside = words.filter((w) => w.end > t.from + 0.05 && w.start < t.to - 0.05);
          const [a, z] = [inside[0], inside[inside.length - 1]];
          if (a && z) takes.set(t.part, { ...t, from: Math.max(t.from, a.start), to: z.end });
          else takes.delete(t.part);
        }
    }
    if (rec.watched) continue;
    shareOut(
      mine.map((p) => p.say),
      words,
    ).forEach((s, i) => {
      const p = mine[i];
      if (!s || !p) return;
      const had = takes.get(p.id);
      if (!had || (fresh && !(afresh && had.set))) takes.set(p.id, { part: p.id, rec: n, ...s });
    });
  }
  const list = mine.flatMap((p) => takes.get(p.id) ?? []);
  // He may have changed a part, or read another line, while this was listening:
  // only what was learnt is written, over whatever is there now.
  const before = new Map(stackTakes(r).map((t) => [t.part, t]));
  await changeRow(env, r.id, (now) => {
    const plan2 = planOf(now);
    plan2.recs = plan2.recs.map((x, n) => (plan.recs[n]?.heard ? { ...x, heard: true } : x));
    const newer = stackTakes(now).filter((t) => {
      const b = before.get(t.part);
      return !b || b.rec !== t.rec || b.from !== t.from || b.to !== t.to;
    });
    const done = new Set(newer.map((t) => t.part));
    return {
      plan: plan2,
      takes: [...[...list, ...others].filter((t) => !done.has(t.part)), ...newer],
    };
  });
  return {
    takes: list,
    missing: mine.flatMap((p, i) => (takes.has(p.id) ? [] : [i + 1])),
    silent: plan.recs.length > 0 && !any,
  };
}

// --- The video -----------------------------------------------------------------

/** A picture that may run under his voice. */
export interface Under {
  clip: string;
  media: string;
  /** Where the clip starts in its own recording, and how long it runs. */
  start: number;
  seconds: number;
  /** From our own tall cut of it, the picture alone: its recording is gone. */
  ours?: boolean;
}

/** Whether a clip's tall version runs second for second with the wide one (one
 *  made shorter to fit a Short does not). */
export const tallMatches = (c: ClipRow | null | undefined): boolean =>
  !!c?.vertical_key && (c.vertical_s == null || Math.abs(c.vertical_s - clipLength(c)) < 3);

/** Whether a recording still opens (CPAC and others take theirs down). */
async function opens(url: string, f: Fetch): Promise<boolean> {
  const stop = AbortSignal.timeout(8000);
  const res = await f(url, { headers: { range: "bytes=0-99" }, signal: stop }).catch(() => null);
  await res?.body?.cancel().catch(() => {});
  return !!res?.ok;
}

/** The pictures under a stretch of his voice: those he chose, else the other
 *  footage in turn, about five seconds each, moving on through a clip when it
 *  comes round again. */
export function underShots(
  seconds: number,
  pool: Under[],
  chosen: Array<{ clip: string; at: number }> = [],
  turn = 0,
): Array<{ media: string; from: number; seconds: number; ours?: boolean }> {
  const picks = chosen.flatMap((s) => {
    const u = pool.find((x) => x.clip === s.clip);
    return u ? [{ u, at: s.at }] : [];
  });
  if (!picks.length && !pool.length) return [];
  const n = Math.max(1, picks.length || Math.round(seconds / SHOT_S));
  const each = seconds / n;
  return Array.from({ length: n }, (_, i) => {
    const k = turn + i;
    const u = picks[i]?.u ?? (pool[k % pool.length] as Under);
    const room = Math.max(0, u.seconds - each);
    const at =
      picks[i]?.at ?? (room > 0 ? (3 + Math.floor(k / pool.length) * 7) % (room + 0.01) : 0);
    return {
      media: u.media,
      from: u.start + Math.min(at, room),
      seconds: each,
      ...(u.ours ? { ours: true } : {}),
    };
  });
}

export interface RenderPart {
  kind: "clip" | "me" | "over";
  url: string;
  from: number;
  to: number;
  cues?: Array<{ t0: number; t1: number; text: string }>;
  voice?: { url: string; from: number };
  still?: {
    url: string;
    at: number;
    from_tall?: boolean;
    crop?: { y: number; h: number; x?: number; w?: number };
  };
  label?: string;
  clip_y?: number;
  audio_only?: boolean;
  goes_on?: boolean;
  was_above?: boolean;
  from_tall?: boolean;
  cam?: { url: string; from: number };
  above?: boolean;
  hide?: Array<[number, number]>;
  graph?: { kind: "bars" | "number"; title: string; items: unknown[]; source?: string };
  card?: { quote: string; who: string };
  picture?: string;
  held?: { at: number; of: number };
}

/** The part of an upright video that shows: stopped below him on the tall
 *  frame, stopped beside him on the wide one, and playing below him. A face
 *  sits a little above the middle of one. */
const UPRIGHT = { tall: { y: 370, h: 800 }, wide: { y: 350, h: 1080 }, playing: 330 } as const;

/** A run of turns joined: both shapes, and how long it is. */
export interface TurnFilm {
  wide: string;
  tall: string;
  seconds: number;
}
/** The part of a turn's tall frame that is the picture, above its name: all of
 *  it below him, and the middle of it, the shape of the space, beside him. */
const TURN_PICTURE = {
  tall: { y: 488, h: 800 },
  wide: { y: 488, h: 800, x: 150, w: 778 },
} as const;
/** The renderer takes a stretch of this many seconds at most. */
const LONGEST_PIECE = 290;

/** Which part, by its place, begins each run of turns, with the turns' ids
 *  together. Pure. */
export function runsIn(parts: StackPart[]): Map<number, string> {
  const out = new Map<number, string>();
  parts.forEach((p, i) => {
    if (p.kind !== "turn" || parts[i - 1]?.kind === "turn") return;
    const end = parts.findIndex((x, j) => j > i && x.kind !== "turn");
    out.set(
      i,
      parts
        .slice(i, end < 0 ? undefined : end)
        .map((x) => x.id)
        .join(),
    );
  });
  return out;
}

/** The parts as the renderer takes them, in order. A part of his with nothing
 *  recorded yet is left out, so the video can be seen as far as it goes. */
export function renderParts(
  plan: StackPlan,
  takes: StackTake[],
  o: {
    tall: boolean;
    clipUrl: (id: string, tall: boolean) => string;
    recUrl: (n: number) => string;
    voiceOnly: (n: number) => boolean;
    words: (n: number) => Word[];
    pool: Under[];
    /** Whether a clip has a tall version to take its picture from. */
    clean?: (id: string) => boolean;
    /** Whether a clip was filmed upright, so it fills the tall frame. */
    upright?: (id: string) => boolean;
    /** Where a line's own picture is. */
    pictureUrl?: (part: string) => string;
    /** The joined film of a run of turns, by the turns in it (turns.ts). */
    film?: (turns: string) => TurnFilm | undefined;
  },
): RenderPart[] {
  const out: RenderPart[] = [];
  const lastYou = youParts(plan)
    .filter((p) => takes.some((t) => t.part === p.id))
    .pop();
  let turn = 0;
  const runs = runsIn(plan.parts);
  const filmAt = (i: number) => o.film?.(runs.get(i) ?? "");
  plan.parts.forEach((p, i) => {
    if (p.kind === "turn") {
      if (!runs.has(i)) return;
      const film = filmAt(i);
      if (!film) throw new Error("It was changed while it was being made. Make it again.");
      const n = Math.ceil(film.seconds / LONGEST_PIECE);
      for (let k = 0; k < n; k++)
        out.push({
          kind: "clip",
          url: o.tall ? film.tall : film.wide,
          from: round((film.seconds * k) / n),
          to: round((film.seconds * (k + 1)) / n),
        });
      return;
    }
    if (p.kind === "clip") {
      const cam = p.cam && !o.voiceOnly(p.cam.rec) ? p.cam : null;
      out.push({
        kind: "clip",
        url: o.clipUrl(p.clip, o.tall),
        from: p.from,
        to: p.to,
        // He was watching: above the clip on the tall frame, in the corner of
        // the wide one once its headline has gone.
        ...(cam
          ? {
              cam: { url: o.recUrl(cam.rec), from: Math.max(0, cam.from + p.from - cam.at) },
              above: true,
              // A cut clip's headline card sits where he does; theirs has none.
              ...(o.upright?.(p.clip)
                ? { clip_y: UPRIGHT.playing }
                : { hide: [[0, 3.8] as [number, number]] }),
            }
          : {}),
      });
      return;
    }
    const t = takes.find((x) => x.part === p.id);
    if (!t) return;
    const words = o.words(t.rec);
    const url = o.recUrl(t.rec);
    const sound = o.voiceOnly(t.rec);
    const last = p === lastYou && i === plan.parts.length - 1;
    // The clip he stopped: the one before, or the first frame of the next.
    const seen = (from: number, to: number) =>
      plan.parts.slice(from, to).filter((x): x is ClipPart | TurnPart => x.kind !== "you");
    const before = seen(0, i).pop();
    const after = seen(i, plan.parts.length)[0];
    const stopped = before ?? after;
    const film =
      stopped?.kind === "turn"
        ? filmAt([...runs.keys()].filter((k) => (before ? k < i : k > i)).at(before ? -1 : 0) ?? -1)
        : undefined;
    const still = film
      ? {
          url: film.tall,
          at: before ? Math.max(0, film.seconds - 0.1) : 0.1,
          from_tall: true,
          crop: o.tall ? TURN_PICTURE.tall : TURN_PICTURE.wide,
        }
      : stopped?.kind === "clip"
        ? {
            url: o.clipUrl(stopped.clip, !!o.clean?.(stopped.clip)),
            at: before ? Math.max(0, stopped.to - 0.08) : stopped.from,
            ...(o.clean?.(stopped.clip) ? { from_tall: true } : {}),
            ...(o.clean?.(stopped.clip) && o.upright?.(stopped.clip)
              ? { crop: o.tall ? UPRIGHT.tall : UPRIGHT.wide }
              : {}),
          }
        : null;
    // With only his voice there is no face to show: footage, or the clip.
    const over = p.look === "over" || (sound && p.look === "full");
    const spans = cutSpans(t, words, last);
    const all = spans.reduce((sum, s) => sum + (s.to - s.from), 0);
    let done = 0;
    spans.forEach((s, n) => {
      const cuesFrom = (a: number, b: number) =>
        wordCues(
          words
            .filter((w) => w.start >= a - 0.02 && w.start < b)
            .map((w) => ({ ...w, start: w.start - a, end: w.end - a })),
        );
      if (over) {
        const shots = underShots(s.to - s.from, o.pool, n === 0 ? p.shots : [], turn);
        turn += shots.length;
        let at = s.from;
        for (const x of shots) {
          out.push({
            kind: "over",
            url: x.media,
            from: x.from,
            to: x.from + x.seconds,
            voice: { url, from: at },
            cues: cuesFrom(at, at + x.seconds),
            ...(x.ours ? { from_tall: true } : {}),
          });
          at += x.seconds;
        }
        if (shots.length) return;
      }
      const show = p.look === "show" ? p.show : undefined;
      if (show) {
        const pic = show.kind === "picture" ? o.pictureUrl?.(p.id) : undefined;
        out.push({
          kind: "me",
          url,
          from: s.from,
          to: s.to,
          cues: cuesFrom(s.from, s.to),
          ...(sound ? { audio_only: true } : {}),
          ...(show.kind === "chart"
            ? {
                graph: {
                  kind: show.items.length === 1 ? "number" : "bars",
                  title: show.title,
                  items: show.items,
                  ...(show.source ? { source: show.source } : {}),
                },
              }
            : show.kind === "quote" || show.kind === "said"
              ? { card: { quote: show.quote, who: show.who } }
              : show.kind === "versus"
                ? { card: { quote: show.right.text, who: show.right.who } }
                : show.kind === "timeline"
                  ? {
                      card: {
                        quote: show.items.map((i) => `${i.when}: ${i.text}`).join(". "),
                        who: show.source ?? show.title,
                      },
                    }
                  : show.kind !== "picture"
                    ? {
                        card: {
                          quote: show.items.map((i) => `${i.label}: ${i.text}`).join(". "),
                          who: show.source ?? show.title,
                        },
                      }
                    : {}),
          ...(pic ? { picture: pic, held: { at: round(done), of: round(all) } } : {}),
          ...(n > 0 ? { goes_on: true } : {}),
        });
        done += s.to - s.from;
        return;
      }
      out.push({
        kind: "me",
        url,
        from: s.from,
        to: s.to,
        cues: cuesFrom(s.from, s.to),
        ...(still && (p.look === "pause" || sound) ? { still } : {}),
        ...(sound ? { audio_only: true } : {}),
        ...(still && !sound && p.look === "pause" && p.mark?.name ? { label: p.mark.name } : {}),
        ...(n > 0 ? { goes_on: true } : {}),
        ...(n === 0 && out[out.length - 1]?.above ? { was_above: true } : {}),
      });
    });
  });
  return out;
}

const lengthOf = (parts: Array<{ from: number; to: number }>) =>
  parts.reduce((n, p) => n + (p.to - p.from), 0);

/** The other footage of the story that can run under his voice: never a clip
 *  still to come in the video, so nothing is given away. */
async function poolFor(
  env: Env,
  plan: StackPlan,
  clipUrl: (id: string) => string,
  f: Fetch,
): Promise<Under[]> {
  const used = new Set(plan.parts.flatMap((p) => (p.kind === "clip" ? [p.clip] : [])));
  const chosen = youParts(plan).flatMap((p) => (p.shots ?? []).map((s) => s.clip));
  const ids = [...new Set(chosen)];
  if (plan.story)
    for (const x of await all<{ id: string }>(
      env.DB,
      `SELECT id FROM clip_moments WHERE story = ? AND status = 'cut' AND clip_key IS NOT NULL
       AND COALESCE(kind, 'clip') IN ('clip', 'exchange') ORDER BY post_score DESC, day DESC LIMIT 14`,
      [plan.story],
    ).catch(() => []))
      if (!used.has(x.id) && !ids.includes(x.id)) ids.push(x.id);
  const out: Under[] = [];
  for (const id of ids) {
    if (out.length >= Math.max(6, chosen.length)) break;
    const c = await clipById(env, id);
    const media = c?.media_url ? await playable(c.media_url, f).catch(() => null) : null;
    if (!c?.clip_key) continue;
    const seconds = clipLength(c);
    const live = !!media && (await opens(media, f));
    if (!live && !tallMatches(c)) continue;
    out.push(
      live && media
        ? { clip: c.id, media, start: c.clip_start ?? 0, seconds }
        : { clip: c.id, media: clipUrl(c.id), start: 0, seconds, ours: true },
    );
  }
  return out;
}

/** The source of a video that has no clip in it. */
export const OWN_SOURCE = "own:studio";
const ownSource = (env: Env) =>
  run(
    env.DB,
    "INSERT OR IGNORE INTO clip_sources (id, source, title, day, status, note) VALUES (?, 'own', 'Made by Chris Telford', ?, 'read', 'Videos with no clip in them')",
    [OWN_SOURCE, ottawaDay()],
  );
/** A frame of the finished video, for the picture of one with no clip. */
async function ownFrame(env: Env, token: string, out: string, f: Fetch): Promise<void> {
  const url = `${SITE}/clips/rec/${token}/out.mp4`;
  const res = await video(env, "/clip/frame", { url, at_s: 1 }, f).catch(() => null);
  if (res?.ok)
    await env.FILES.put(`clips/${out}.jpg`, await res.arrayBuffer(), {
      httpMetadata: { contentType: "image/jpeg" },
    });
}

/** Make the video, wide and tall, from what has been recorded so far. */
export async function renderStack(
  env: Env,
  id: string,
  f: Fetch = fetch,
  stage: (s: string, pct: number) => Promise<unknown> = async () => {},
  /** How long to go on before leaving the rest for the next run. */
  workMs?: number,
): Promise<{ ok: boolean; line: string; out?: string; more?: boolean }> {
  let r = await stackById(env, id);
  if (!r) return { ok: false, line: "No such video." };
  const fail = async (line: string) => {
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [line, id],
    );
    return { ok: false, line };
  };
  if (!planOf(r).parts.length) return { ok: false, line: "It has no parts yet." };
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'rendering', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  try {
    // Read into a microphone: his voice, the clips and the music are one film.
    const { isSpoken, spokenFilm } = await import("./spoken");
    if (isSpoken(planOf(r))) {
      const t = await spokenFilm(env, r, stage, f, workMs);
      return t.ok ? t : fail(t.line);
    }
    // Turns are drawn one at a time first, over as many runs as it takes.
    let films = new Map<string, TurnFilm>();
    if (turnParts(planOf(r)).length) {
      const { makeTurns } = await import("./turns");
      const t = await makeTurns(env, r, stage, f, workMs);
      if ("line" in t) return t;
      films = t.films;
      r = (await stackById(env, id)) ?? r;
      await stage("Putting the video together", 90);
    }
    const found = await findParts(env, r, f);
    r = (await stackById(env, id)) ?? r;
    const plan = planOf(r);
    if (found.silent) return fail("Nothing could be heard in the recording.");
    const mine = youParts(plan);
    if (plan.recs.length && mine.length && !found.takes.length)
      return fail(
        "None of your parts was found in what you said. Change the words of each part to be nearer what you said, then make it again.",
      );
    const rows = new Map<string, ClipRow>();
    for (const p of plan.parts)
      if (p.kind === "clip" && !rows.has(p.clip)) {
        const c = await clipById(env, p.clip);
        if (!c?.clip_key) return fail("One of its clips has no video any more.");
        rows.set(p.clip, c);
      }
    const words: Word[][] = [];
    for (let n = 0; n < plan.recs.length; n++) words.push(await heardWords(env, id, n));
    const voiceOnly = (n: number) => /^audio\//.test(plan.recs[n]?.mime ?? "");
    const needs = mine.some((p) => {
      const t = found.takes.find((x) => x.part === p.id);
      return t && (p.look === "over" || (p.look === "full" && voiceOnly(t.rec)));
    });
    const token = r.token;
    const pool = needs
      ? await poolFor(env, plan, (cid) => `${SITE}/clips/rec/${token}/clip/${cid}-v.mp4`, f)
      : [];
    const row = r;
    const build = (tall: boolean) =>
      renderParts(plan, found.takes, {
        tall,
        clipUrl: (cid, t) =>
          `${SITE}/clips/rec/${token}/clip/${cid}${t && tallMatches(rows.get(cid)) ? "-v" : ""}.mp4`,
        clean: (cid) => tallMatches(rows.get(cid)),
        upright: (cid) => !!plan.on?.tall && cid === plan.on.clip,
        recUrl: (n) => recUrl(row, n),
        voiceOnly,
        words: (n) => words[n] ?? [],
        pool,
        pictureUrl: (part) => `${SITE}/clips/rec/${token}/pic/${part}`,
        film: (turns) => films.get(turns),
      });
    const wide = build(false);
    if (!wide.length) return fail("There is nothing to show yet: add a clip or record a part.");
    const total = lengthOf(wide);
    const res = await video(env, "/clip/commentary", { layout: "wide", parts: wide }, f);
    if (!res.ok) {
      const why = (await res.text()).slice(0, 200);
      return fail(
        res.status === 503
          ? "The video maker is busy or restarting. Your recording is safe: make it again in a few minutes."
          : `The video could not be put together (${res.status}: ${why}). Your recording is safe.`,
      );
    }
    const out = r.out_id ?? newId();
    const keep = async (key: string, x: Response): Promise<number> => {
      // One with a montage in it is long: never held whole.
      if (films.size) return (await import("./montage-make")).streamToR2(env, key, x);
      const mp4 = await x.arrayBuffer();
      await env.FILES.put(key, mp4, { httpMetadata: { contentType: "video/mp4" } });
      return mp4.byteLength;
    };
    const bytes = await keep(`clips/${out}.mp4`, res);
    let verticalKey: string | null = null;
    const v = await video(env, "/clip/commentary", { layout: "vertical", parts: build(true) }, f);
    if (v.ok) {
      verticalKey = `clips/${out}-v.mp4`;
      await keep(verticalKey, v);
    }
    // A video with no clip in it takes its picture from itself, and its place
    // in the list from a source of its own.
    const lead =
      [...rows.values()][0] ??
      (pool[0] && youParts(plan).some((p) => p.look === "over")
        ? await clipById(env, pool[0].clip)
        : null);
    const face = turnParts(plan).find((p) => p.shot.kind === "said");
    const poster =
      (lead ? await env.FILES.get(`clips/${lead.id}.jpg`) : null) ??
      (face ? await env.FILES.get(picKey(id, face.id)) : null);
    if (!lead) await ownSource(env);
    if (poster)
      await env.FILES.put(`clips/${out}.jpg`, await poster.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const said = plan.parts.flatMap((p) => {
      if (p.kind === "turn") return saidBy(p.shot).map((x) => ({ name: x.speaker, text: x.text }));
      if (p.kind === "clip") {
        const c = rows.get(p.clip);
        const text = c
          ? clipCues(c)
              .filter((q) => q.t1 > p.from && q.t0 < p.to)
              .map((q) => q.text)
              .join(" ")
          : "";
        return text ? [{ name: c?.speaker || (c ? clipHeadline(c) : ""), text }] : [];
      }
      const t = found.takes.find((x) => x.part === p.id);
      if (!t) return [];
      const text = (words[t.rec] ?? [])
        .filter((w) => w.start >= t.from - 0.02 && w.end <= t.to + 0.02)
        .map((w) => w.word.trim())
        .join(" ");
      return text ? [{ name: "Chris Telford", text }] : [];
    });
    const turns = JSON.stringify(said);
    if (films.size) {
      const { keepWithTurns } = await import("./turns");
      await keepWithTurns(env, r, plan, { out, bytes, seconds: total, tall: !!verticalKey, said });
    } else if (r.out_id)
      await run(
        env.DB,
        // One that had turns and has none now is no longer several recordings.
        `UPDATE clip_moments SET clip_key = ?, clip_bytes = ?, clip_start = 0, clip_end = ?, vertical_key = ?, vertical_s = NULL, turns = ?, headline = ?,
         segments = CASE WHEN source_id LIKE 'montage:%' THEN NULL ELSE segments END,
         source_id = CASE WHEN source_id LIKE 'montage:%' THEN ? ELSE source_id END, kind = 'essay',
         status = 'cut', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [
          `clips/${out}.mp4`,
          bytes,
          total,
          verticalKey,
          turns,
          plan.title,
          lead?.source_id ?? OWN_SOURCE,
          out,
        ],
      );
    else
      await run(
        env.DB,
        `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
         status, public, kind, clip_key, clip_bytes, clip_start, clip_end, vertical_key, headline, turns, story, updated_at)
         VALUES (?, ?, ?, 0, 0, 'Chris Telford', NULL, ?, NULL, 0, '[]', ?, '[]', 'cut', 0, 'essay', ?, ?, 0, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          out,
          lead?.source_id ?? OWN_SOURCE,
          ottawaDay(),
          mine.map((p) => p.say).join(" "),
          JSON.stringify((plan.from ?? []).filter((s) => article(s)).map((s) => `/articles/${s}`)),
          `clips/${out}.mp4`,
          bytes,
          total,
          verticalKey,
          plan.title,
          turns,
          plan.story || null,
        ],
      );
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'done', out_id = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [out, id],
    );
    if (!poster && !lead) await ownFrame(env, token, out, f);
    const left = found.missing.length;
    return {
      ok: true,
      out,
      line: `Made: ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, "0")}, ${found.takes.length} of your ${mine.length} ${mine.length === 1 ? "part" : "parts"}${verticalKey ? ", wide and tall" : ", wide only (the tall version could not be made)"}.${left ? ` Not recorded yet: ${left === 1 ? "part" : "parts"} ${found.missing.join(", ")}.` : ""} It is off the site until you put it on.`,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

/** Clips to add: those of the story, or any whose words or headline have what
 *  was typed, best first. */
export async function clipsToAdd(env: Env, plan: StackPlan, q: string): Promise<ClipRow[]> {
  const used = new Set(plan.parts.flatMap((p) => (p.kind === "clip" ? [p.clip] : [])));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length && !plan.story) return [];
  const where = words.length
    ? words
        .map(
          () =>
            "(instr(lower(COALESCE(m.headline, '')), ?) > 0 OR instr(lower(COALESCE(m.text, '')), ?) > 0)",
        )
        .join(" AND ")
    : "m.story = ?";
  const rows = await all<ClipRow>(
    env.DB,
    `SELECT m.* FROM clip_moments m WHERE ${where} AND m.status = 'cut' AND m.clip_key IS NOT NULL
     AND COALESCE(m.kind, 'clip') IN ('clip', 'exchange') ORDER BY m.day DESC, m.post_score DESC LIMIT 40`,
    words.length ? words.flatMap((w) => [w, w]) : [plan.story],
  ).catch(() => []);
  return rows.filter((c) => !used.has(c.id)).slice(0, 24);
}

/** Stories with clips from the last weeks, to start a video from, each with its
 *  best clip for a picture. */
export async function storiesToMake(
  env: Env,
): Promise<Array<{ story: string; n: number; clip: string | null }>> {
  return all<{ story: string; n: number; clip: string | null }>(
    env.DB,
    `SELECT story, COUNT(*) AS n,
       (SELECT id FROM clip_moments b WHERE b.story = clip_moments.story AND b.status = 'cut' AND b.clip_key IS NOT NULL
         AND COALESCE(b.kind, 'clip') IN ('clip', 'exchange') ORDER BY b.post_score DESC, b.day DESC LIMIT 1) AS clip
     FROM clip_moments WHERE story IS NOT NULL AND story != '' AND status = 'cut' AND clip_key IS NOT NULL
     AND COALESCE(kind, 'clip') IN ('clip', 'exchange') AND day >= date('now', '-30 days')
     GROUP BY story HAVING n >= 2 ORDER BY MAX(day) DESC, n DESC LIMIT 24`,
  ).catch(() => []);
}

/** One of its recordings, for the cutter. */
export async function recordingAt(
  env: Env,
  token: string,
  n: number,
): Promise<{ key: string; mime: string } | null> {
  const r = await one<{ plan: string | null; kind: string }>(
    env.DB,
    "SELECT plan, kind FROM clip_commentaries WHERE token = ?",
    [token],
  ).catch(() => null);
  if (r?.kind !== "stack") return null;
  const rec = planOf(r).recs[n];
  return rec ? { key: rec.key, mime: rec.mime } : null;
}

/** What he said in each part he has recorded, as it was heard. */
export async function heardAll(env: Env, r: CommentaryRow): Promise<Map<string, string>> {
  const recs = new Map<number, Word[]>();
  const out = new Map<string, string>();
  for (const t of stackTakes(r)) {
    if (!recs.has(t.rec)) recs.set(t.rec, await heardWords(env, r.id, t.rec));
    out.set(
      t.part,
      (recs.get(t.rec) ?? [])
        .filter((w) => w.start >= t.from - 0.02 && w.end <= t.to + 0.02)
        .map((w) => w.word.trim())
        .join(" "),
    );
  }
  return out;
}

/** Videos of the last two weeks with parts he has still to record. */
export async function toRecord(
  env: Env,
): Promise<Array<{ id: string; title: string; left: number }>> {
  const rows = await all<CommentaryRow>(
    env.DB,
    "SELECT * FROM clip_commentaries WHERE kind = 'stack' AND COALESCE(updated_at, created_at) > datetime('now', '-14 days') ORDER BY COALESCE(updated_at, created_at) DESC LIMIT 10",
  ).catch(() => []);
  return rows.flatMap((r) => {
    const plan = planOf(r);
    const got = new Set(stackTakes(r).map((t) => t.part));
    const left = youParts(plan).filter((p) => !got.has(p.id)).length;
    return left && plan.parts.length > 1 ? [{ id: r.id, title: plan.title, left }] : [];
  });
}

/** The clips a video uses, by id. */
export async function clipsIn(env: Env, plan: StackPlan): Promise<Map<string, ClipRow>> {
  const out = new Map<string, ClipRow>();
  for (const p of plan.parts)
    if (p.kind === "clip" && !out.has(p.clip)) {
      const c = await clipById(env, p.clip);
      if (c) out.set(c.id, c);
    }
  return out;
}

/** What has been looked up behind a clip, as facts he can use (record.ts). */
export async function factsFor(
  env: Env,
  clip: ClipPart | null,
): Promise<Array<{ text: string; source: string; url: string }>> {
  if (!clip) return [];
  const { recordOf } = await import("./record");
  const k = await recordOf(env, clip.clip).catch(() => null);
  if (!k) return [];
  return [
    ...k.record.claims
      .filter((c) => c.says)
      .map((c) => ({
        text: c.says,
        source: c.passages[0]?.title || "Source",
        url: c.passages[0]?.url ?? "",
      })),
    ...k.record.background.map((b) => ({
      text: b.text,
      source: b.passage?.title || "Source",
      url: b.passage?.url ?? "",
    })),
  ].slice(0, 7);
}

/** A video begun from a story: its best clips in the order they happened, each
 *  exchange once, with a place for him after each. */
export async function startFromStory(env: Env, story: string): Promise<{ id: string }> {
  const rows = await all<ClipRow>(
    env.DB,
    `SELECT * FROM clip_moments WHERE story = ? AND status = 'cut' AND clip_key IS NOT NULL
     AND COALESCE(kind, 'clip') IN ('clip', 'exchange') ORDER BY post_score DESC, day DESC LIMIT 20`,
    [story],
  ).catch(() => []);
  const picked: ClipRow[] = [];
  for (const c of rows) {
    if (picked.length >= 4) break;
    // The same stretch of the same recording cut twice is one clip here.
    if (picked.some((x) => x.source_id === c.source_id && Math.abs(x.start_s - c.start_s) < 60))
      continue;
    picked.push(c);
  }
  picked.sort((a, b) => a.day.localeCompare(b.day) || a.start_s - b.start_s);
  return newStack(env, {
    title: story,
    story,
    parts: picked.flatMap((c) => [
      { kind: "clip", clip: c.id },
      { kind: "you", say: "", look: "pause" },
    ]),
  });
}

/** Delete a video for good: its parts, its recordings, and what was made from
 *  it unless that is on the site or has gone out. */
export async function removeStack(env: Env, id: string): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "No such video." };
  if (r.status === "recorded" || r.status === "rendering")
    return { ok: false, line: "It is being made. Delete it when that has finished." };
  const plan = planOf(r);
  const keys = [
    `commentary/${id}/trial`,
    ...plan.recs.flatMap((x, n) => [...(x.shared ? [] : [x.key]), heardKey(id, n)]),
  ];
  const { picturePrefix } = await import("./shows");
  const pics = await env.FILES.list({ prefix: picturePrefix(id) }).catch(() => null);
  keys.push(...(pics?.objects ?? []).map((x) => x.key));
  if (turnParts(plan).length) keys.push(...(await keptFor(env, id)));
  const out = r.out_id
    ? await one<{ public: number; buffer_sent: string | null; x_posted_at: string | null }>(
        env.DB,
        "SELECT public, buffer_sent, x_posted_at FROM clip_moments WHERE id = ? AND kind = 'essay'",
        [r.out_id],
      )
    : null;
  // The copy of the video it answers goes with it; no other video uses it.
  const whole = plan.on?.clip;
  if (whole && /^[a-f0-9]{16}$/.test(whole)) {
    keys.push(`clips/${whole}.mp4`, `clips/${whole}-v.mp4`, `clips/${whole}.jpg`);
    await run(env.DB, "DELETE FROM clip_moments WHERE id = ? AND status = 'whole'", [whole]);
  }
  const drop = !!out && !out.public && !out.buffer_sent && !out.x_posted_at;
  if (drop) {
    keys.push(`clips/${r.out_id}.mp4`, `clips/${r.out_id}-v.mp4`, `clips/${r.out_id}.jpg`);
    await run(env.DB, "DELETE FROM clip_moments WHERE id = ?", [r.out_id]);
    // One with turns had a recording of its own (montage.ts).
    await run(env.DB, "DELETE FROM clip_sources WHERE id = ?", [`montage:${r.out_id}`]);
  }
  await run(env.DB, "DELETE FROM clip_commentaries WHERE id = ? AND kind = 'stack'", [id]);
  for (let i = 0; i < keys.length; i += 900) await env.FILES.delete(keys.slice(i, i + 900));
  // An idea it was made from is an idea again.
  await run(
    env.DB,
    "UPDATE essay_ideas SET status = 'kept', commentary_id = NULL WHERE commentary_id = ?",
    [id],
  ).catch(() => null);
  return {
    ok: true,
    line: `Deleted ${plan.title || "the video"}.${out && !drop ? " The finished video stays in Videos, since it is out." : r.out_id && !out ? " The finished video stays in Videos." : ""}`,
  };
}
