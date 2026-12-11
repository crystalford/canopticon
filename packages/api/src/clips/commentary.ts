// Commentary on a clip (2026-12-09, the author: a clip that pauses while he
// talks to camera, "commentating", with "what I should say" shown to him at
// each pause).
//
// 1. Notes: one Claude call reads the clip (its captions, numbered, with who
//    spoke), its background, the story file it belongs to and the pieces it
//    bears on, and writes two to four beats: where the clip pauses, and what
//    he says there, plainly, from that material only. He can edit them.
// 2. Recording: Admin's recording page plays the clip muted and stops it at
//    each beat with the words large on screen; he can stop anywhere too. The
//    camera records the whole session; the page notes where the clip stood
//    and when each take began and ended, and uploads the recording to R2 in
//    5 MiB parts as it goes (R2 multipart wants equal parts but the last).
// 3. The video: his takes go through Whisper for captions, and the cutter
//    joins the clip's own cuts (wide and vertical, captions and graphics
//    already burned in) with his takes, then the logo sign-off. The result is
//    a clip row of kind "commentary", kept off the site until he puts it on.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { article, fileOfStory } from "../site/content/store";
import type { Word } from "./align";
import { type ClipRow, clipById } from "./data";
import { callClaude } from "./judge";
import { newId, ottawaDay, overlaysFor, spend, video, whisperWords } from "./watch";

type Fetch = typeof fetch;

export const SITE = "https://canopticon.com";

/** Where the clip pauses (seconds into it: 0 before it plays, its length
 *  after it ends) and what he says there. */
export interface Beat {
  at: number;
  say: string;
}

/** One take: where the clip stood, and when the take began and ended in the
 *  camera recording. */
export interface Take {
  clip_at: number;
  from: number;
  to: number;
}

export interface CommentaryRow {
  id: string;
  clip_id: string;
  status: string;
  beats: string | null;
  takes: string | null;
  token: string;
  rec_key: string | null;
  rec_mime: string | null;
  upload_id: string | null;
  parts: string | null;
  rec_bytes: number | null;
  out_id: string | null;
  error: string | null;
  cents: number;
  plays?: string | null;
  style?: string | null;
  /** "commentary", "package" (a news package, see package.ts), "essay"
   *  (a video essay from a piece, see essay.ts; its clip_id is "piece:<slug>")
   *  or "practice" (a speaking take, see practice/practice.ts). */
  kind?: string | null;
  script?: string | null;
  plan?: string | null;
  created_at: string;
  updated_at: string | null;
}

/** When the clip started playing: where it stood, and when, in the camera
 *  recording. The recording runs the whole session, so this places his face
 *  beside any stretch of the clip. */
export interface Play {
  clip_at: number;
  from: number;
}

/** The layout: while the clip plays, the clip alone or with the camera in a
 *  corner box; while he talks, him full screen or split beside the clip,
 *  frozen where it stopped. */
export interface Style {
  play: "clip" | "corner";
  talk: "full" | "split";
}

export const DEFAULT_STYLE: Style = { play: "clip", talk: "full" };

export function styleOf(raw: unknown): Style {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      v = null;
    }
  }
  const o = (v ?? {}) as Partial<Style>;
  return {
    play: o.play === "corner" ? "corner" : "clip",
    talk: o.talk === "split" ? "split" : "full",
  };
}

export const MAX_BEATS = 4;
/** R2's multipart parts: every part but the last this size exactly. */
export const PART_BYTES = 5 * 1024 * 1024;
/** A take shorter than this was a tap, not a take. */
export const MIN_TAKE_S = 0.8;
/** The longest take that is transcribed (the cutter's audio limit). */
export const MAX_TAKE_S = 180;

interface Cue {
  t0: number;
  t1: number;
  text: string;
}

const parse = <T>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const beatsOf = (r: Pick<CommentaryRow, "beats">): Beat[] => parse<Beat[]>(r.beats, []);
export const takesOf = (r: Pick<CommentaryRow, "takes">): Take[] => parse<Take[]>(r.takes, []);
export const playsOf = (r: Pick<CommentaryRow, "plays">): Play[] =>
  parse<Play[]>(r.plays ?? null, []);

/** The clip's length, as cut (its sign-off and cards come after this). */
export const clipLength = (c: Pick<ClipRow, "clip_start" | "clip_end">): number =>
  c.clip_start !== null && c.clip_end !== null ? Math.max(0, c.clip_end - c.clip_start) : 0;

export const clipCues = (c: Pick<ClipRow, "burn_cues">): Cue[] =>
  parse<Cue[]>(c.burn_cues, []).filter(
    (x) => x && typeof x.text === "string" && Number.isFinite(x.t0) && Number.isFinite(x.t1),
  );

export async function commentaryById(env: Env, id: string): Promise<CommentaryRow | null> {
  return one<CommentaryRow>(env.DB, "SELECT * FROM clip_commentaries WHERE id = ?", [id]);
}

export async function commentariesOf(env: Env, clipId: string): Promise<CommentaryRow[]> {
  return all<CommentaryRow>(
    env.DB,
    "SELECT * FROM clip_commentaries WHERE clip_id = ? ORDER BY created_at DESC",
    [clipId],
  ).catch(() => []);
}

// --- 1. Notes -----------------------------------------------------------------

export const NOTES_SYSTEM = `You write the notes Chris Telford reads aloud, to camera, when he pauses a clip from Parliament or another public body to comment on it. He is an independent researcher. The notes are what he says, in his own voice, in the first person.

Rules:
- Two to four beats. A beat is a place the clip pauses and what he says there: before it starts ("0"), after a numbered caption line, or after it ends ("end").
- Each beat is one to three sentences, 45 words at most, every sentence under 20 words. He reads it word for word.
- Say the specific thing: names, numbers, dates. One fact per sentence. Name the source in words when giving a figure ("The federal Public Accounts show...").
- Use only the material given here. Never add a fact, figure, quotation or motive that is not in it.
- No hooks, no questions to the viewer, no asking anyone to follow or subscribe, no social-media phrasing. No slogans, and never "it's not X, it's Y". Plain spoken sentences.
- Do not give him opinions he has not stated. Set what the record shows next to what was said: a figure that differs, a date, what was left out. Let the facts make the point.
- A first beat at "0" sets up what the viewer is about to see (who, where, what it is about) only if the headline does not already do it.
- Pause right after the line where a point lands, never in the middle of a thought.

Call write_notes with the beats.`;

export const NOTES_TOOL = {
  name: "write_notes",
  description: "The places the clip pauses and what Chris says at each.",
  input_schema: {
    type: "object",
    properties: {
      beats: {
        type: "array",
        items: {
          type: "object",
          properties: {
            after: {
              type: "string",
              description: '"0" before the clip, a caption line number, or "end" after it',
            },
            say: { type: "string", description: "What he says, word for word" },
          },
          required: ["after", "say"],
        },
      },
    },
    required: ["beats"],
  },
};

/** The material the notes may draw on, as one message. */
export function notesPrompt(c: ClipRow, cues: Cue[]): string {
  const turns = parse<Array<{ name?: string; role?: string; party?: string }>>(c.turns, []);
  const who = [
    ...new Set(
      turns
        .map((t) => [t.name, t.role, t.party].filter(Boolean).join(", "))
        .filter((s) => s.length > 0),
    ),
  ];
  const lines = cues.map((q, i) => `[${i + 1}] (${q.t0.toFixed(1)} s) ${q.text}`);
  const out: string[] = [
    `HEADLINE: ${c.headline ?? ""}`,
    c.dek ? `DEK: ${c.dek}` : "",
    c.background ? `BACKGROUND: ${c.background}` : "",
    who.length ? `WHO SPEAKS: ${who.join("; ")}` : "",
    `THE CLIP'S CAPTIONS (${clipLength(c).toFixed(0)} seconds):\n${lines.join("\n")}`,
  ];
  const file = fileOfStory(c.story);
  if (file) {
    out.push(
      `THE STORY FILE "${file.title}":`,
      `Figures:\n${file.figures.map((f) => `- ${f.figure}: ${f.what} (${f.sources[0] ?? f.pieceTitle ?? ""})`).join("\n")}`,
      `Statements:\n${file.statements
        .slice(0, 20)
        .map((s) => `- ${s.who}${s.role ? `, ${s.role}` : ""}, ${s.when}: "${s.said}"`)
        .join("\n")}`,
      `Dates:\n${file.timeline.map((t) => `- ${t.when}: ${t.what}`).join("\n")}`,
    );
    const shown = file.contradictions.filter((x) => x.status === "shown");
    if (shown.length)
      out.push(`Where the record does not fit:\n${shown.map((x) => `- ${x.title}`).join("\n")}`);
  }
  const related = parse<string[]>(c.related, [])
    .map((r) => /^\/articles\/([a-z0-9-]+)$/.exec(r)?.[1])
    .map((slug) => (slug ? article(slug) : null))
    .filter((a): a is NonNullable<typeof a> => !!a);
  if (related.length)
    out.push(
      `PIECES ON THIS SITE:\n${related.map((a) => `- ${a.headline ?? a.title}: ${a.dek}`).join("\n")}`,
    );
  return out.filter(Boolean).join("\n\n");
}

/** The beats Claude wrote, placed on the clip: after a caption line means
 *  just after that line ends. Checked: real lines, at most four, at least a
 *  second apart, each said in 400 characters or fewer. */
export function parseBeats(input: unknown, cues: Cue[], length: number): Beat[] {
  const raw = (input as { beats?: Array<{ after?: unknown; say?: unknown }> } | null)?.beats;
  if (!Array.isArray(raw)) return [];
  const out: Beat[] = [];
  for (const b of raw) {
    const say = typeof b?.say === "string" ? b.say.replace(/\s+/g, " ").trim().slice(0, 400) : "";
    if (!say) continue;
    const after = String(b?.after ?? "")
      .trim()
      .toLowerCase();
    let at: number | null = null;
    if (after === "0" || after === "start" || after === "before") at = 0;
    else if (after === "end" || after === "after") at = length;
    else {
      const n = Number.parseInt(after, 10);
      const cue = Number.isFinite(n) ? cues[n - 1] : undefined;
      if (cue) at = Math.min(length, cue.t1 + 0.15);
    }
    if (at === null) continue;
    out.push({ at: Math.round(at * 100) / 100, say });
  }
  out.sort((a, b) => a.at - b.at);
  return out.filter((b, i) => i === 0 || b.at - (out[i - 1]?.at ?? -9) >= 1).slice(0, MAX_BEATS);
}

/** A new commentary on a clip, with its notes written. */
export async function startCommentary(
  env: Env,
  clipId: string,
  f: Fetch = fetch,
): Promise<{ ok: true; id: string; line: string } | { ok: false; line: string }> {
  const c = await clipById(env, clipId);
  if (!c?.clip_key) return { ok: false, line: "That clip has no video yet." };
  const cues = clipCues(c);
  if (!cues.length) return { ok: false, line: "That clip has no captions stored to pause on." };
  const id = newId();
  const token = crypto.randomUUID().replace(/-/g, "") + newId();
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats) VALUES (?, ?, 'draft', ?, '[]')",
    [id, clipId, token],
  );
  const notes = await writeNotes(env, id, f);
  return { ok: true, id, line: notes.line };
}

/** Write (or write again) a commentary's notes. */
export async function writeNotes(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such commentary." };
  const c = await clipById(env, r.clip_id);
  if (!c) return { ok: false, line: "Its clip is gone." };
  const cues = clipCues(c);
  const res = await callClaude(
    env,
    { system: NOTES_SYSTEM, tool: NOTES_TOOL, user: notesPrompt(c, cues), maxTokens: 2000 },
    f,
  );
  if ("error" in res) return { ok: false, line: `No notes: ${res.error}` };
  await spend(env, "claude-notes", res.cents);
  const beats = parseBeats(res.input, cues, clipLength(c));
  await run(
    env.DB,
    "UPDATE clip_commentaries SET beats = ?, cents = cents + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(beats), res.cents, id],
  );
  return {
    ok: beats.length > 0,
    line: beats.length
      ? `Notes written: ${beats.length} pauses (${res.cents.toFixed(1)} cents).`
      : "Claude wrote no usable notes. Write your own, or try again.",
  };
}

/** His own edits to the notes: each beat's time and words. */
export async function saveNotes(env: Env, id: string, beats: Beat[]): Promise<void> {
  const clean = beats
    .filter((b) => Number.isFinite(b.at) && b.at >= 0 && b.say.trim())
    .map((b) => ({ at: Math.round(b.at * 100) / 100, say: b.say.trim().slice(0, 600) }))
    .sort((a, b) => a.at - b.at)
    .slice(0, 8);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET beats = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(clean), id],
  );
}

// --- 2. Recording -------------------------------------------------------------

const extOf = (mime: string) => (/webm/.test(mime) ? "webm" : "mp4");

/** Begin the upload of a recording (a fresh one each time he records). */
export async function beginUpload(
  env: Env,
  id: string,
  mime: string,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such commentary." };
  const type = /^video\/(mp4|webm)/.test(mime) ? mime.split(";")[0] : "video/mp4";
  const key = `commentary/${id}/rec-${Date.now()}.${extOf(type ?? "")}`;
  const up = await env.FILES.createMultipartUpload(key, {
    httpMetadata: { contentType: type ?? "video/mp4" },
  });
  await run(
    env.DB,
    `UPDATE clip_commentaries SET status = 'recording', rec_key = ?, rec_mime = ?, upload_id = ?, parts = '[]',
     rec_bytes = 0, takes = NULL, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [key, type, up.uploadId, id],
  );
  return { ok: true, line: "Recording." };
}

/** One part of the recording, in order from 1. */
export async function putPart(
  env: Env,
  id: string,
  n: number,
  body: ArrayBuffer,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (n !== parts.length + 1) return { ok: false, line: `Expected part ${parts.length + 1}.` };
  const up = env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id);
  const part = await up.uploadPart(n, body);
  parts.push({ partNumber: part.partNumber, etag: part.etag });
  await run(
    env.DB,
    "UPDATE clip_commentaries SET parts = ?, rec_bytes = rec_bytes + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(parts), body.byteLength, id],
  );
  return { ok: true, line: `Part ${n} kept.` };
}

/** The takes, as the page noted them, checked and in order. */
export function cleanTakes(raw: unknown, length: number): Take[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<Take>>)
    .map((t) => ({
      clip_at: Math.max(0, Math.min(length, Number(t?.clip_at))),
      from: Math.max(0, Number(t?.from)),
      to: Number(t?.to),
    }))
    .filter(
      (t) =>
        Number.isFinite(t.clip_at) &&
        Number.isFinite(t.from) &&
        Number.isFinite(t.to) &&
        t.to - t.from >= MIN_TAKE_S,
    )
    .map((t) => ({ ...t, to: Math.min(t.to, t.from + MAX_TAKE_S) }))
    .sort((a, b) => a.from - b.from)
    .slice(0, 12);
}

/** The plays, as the page noted them, checked and in order. */
export function cleanPlays(raw: unknown, length: number): Play[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<Play>>)
    .map((p) => ({
      clip_at: Math.max(0, Math.min(length, Number(p?.clip_at))),
      from: Math.max(0, Number(p?.from)),
    }))
    .filter((p) => Number.isFinite(p.clip_at) && Number.isFinite(p.from))
    .sort((a, b) => a.from - b.from)
    .slice(0, 40);
}

/** Where the camera recording stood at a moment of the clip: from the last
 *  time the clip started playing at or before it. */
export function camAt(plays: Play[], at: number): number | null {
  let best: Play | null = null;
  for (const p of plays) if (p.clip_at <= at + 0.25 && (!best || p.from > best.from)) best = p;
  return best ? Math.max(0, best.from + (at - best.clip_at)) : null;
}

/** Keep a layout for the next time the video is made. */
export async function saveStyle(env: Env, id: string, style: Style): Promise<void> {
  await run(
    env.DB,
    "UPDATE clip_commentaries SET style = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(style), id],
  );
}

/** The recording is whole: close the upload and keep the takes. */
export async function finishUpload(
  env: Env,
  id: string,
  takesRaw: unknown,
  playsRaw: unknown = [],
  styleRaw: unknown = null,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  const c = await clipById(env, r.clip_id);
  if (!c) return { ok: false, line: "Its clip is gone." };
  const takes = cleanTakes(takesRaw, clipLength(c));
  if (!takes.length) return { ok: false, line: "No takes: pause the clip and talk, then finish." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', takes = ?, plays = ?, style = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [
      JSON.stringify(takes),
      JSON.stringify(cleanPlays(playsRaw, clipLength(c))),
      JSON.stringify(styleOf(styleRaw)),
      id,
    ],
  );
  return { ok: true, line: `Recorded ${takes.length} ${takes.length === 1 ? "take" : "takes"}.` };
}

// --- 3. The video -------------------------------------------------------------

/** His words as caption lines: a line ends at a pause, at the end of a
 *  sentence once it has a few words, or at about 42 characters. */
export function wordCues(words: Word[]): Cue[] {
  const out: Cue[] = [];
  let cur: Word[] = [];
  const flush = () => {
    const first = cur[0];
    const last = cur[cur.length - 1];
    if (first && last)
      out.push({
        t0: first.start,
        t1: last.end + 0.25,
        text: cur
          .map((w) => w.word.trim())
          .join(" ")
          .replace(/\s+([,.;:?!])/g, "$1"),
      });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && w.start - prev.end > 0.6) flush();
    cur.push(w);
    const text = cur.map((x) => x.word.trim()).join(" ");
    if (text.length >= 42 || (/[.?!]$/.test(w.word.trim()) && cur.length >= 4)) flush();
  }
  flush();
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i];
    const b = out[i + 1];
    if (a && b && a.t1 > b.t0 - 0.04) a.t1 = Math.max(a.t0 + 0.3, b.t0 - 0.04);
  }
  return out;
}

export interface Part {
  kind: "clip" | "me";
  url: string;
  from: number;
  to: number;
  cues?: Cue[];
  cam?: { url: string; from: number };
  hide?: Array<[number, number]>;
  still?: { url: string; at: number };
}

/** How a layout dresses the pieces: the plays (for the camera box), the
 *  stretches of the clip the box keeps clear of, and the clip to freeze. */
export interface Dress {
  style: Style;
  plays: Play[];
  hide: Array<[number, number]>;
  stillUrl: string;
}

/** The clip cut at each take, his takes between, in clip order. */
export function partsFor(
  takes: Take[],
  length: number,
  clipUrl: string,
  recUrl: string,
  cuesOf: (i: number) => Cue[],
  dress?: Dress,
): Part[] {
  const sorted = takes
    .map((t, i) => ({ ...t, i }))
    .sort((a, b) => a.clip_at - b.clip_at || a.from - b.from);
  const parts: Part[] = [];
  let at = 0;
  for (const t of sorted) {
    const cut = Math.max(at, Math.min(t.clip_at, length));
    if (cut > at + 0.3) parts.push(clipPart(at, cut));
    at = cut;
    const cues = cuesOf(t.i);
    const still =
      dress?.style.talk === "split"
        ? { url: dress.stillUrl, at: Math.max(0, Math.min(cut, length) - 0.05) }
        : null;
    parts.push({
      kind: "me",
      url: recUrl,
      from: t.from,
      to: t.to,
      ...(cues.length ? { cues } : {}),
      ...(still ? { still } : {}),
    });
  }
  if (length > at + 0.3) parts.push(clipPart(at, length));
  return parts;

  function clipPart(from: number, to: number): Part {
    const camFrom = dress?.style.play === "corner" ? camAt(dress.plays, from) : null;
    if (!dress || camFrom === null) return { kind: "clip", url: clipUrl, from, to };
    const hide = dress.hide.filter(([a, b]) => b > from && a < to);
    return {
      kind: "clip",
      url: clipUrl,
      from,
      to,
      cam: { url: recUrl, from: camFrom },
      ...(hide.length ? { hide } : {}),
    };
  }
}

const partsLength = (parts: Part[]) => parts.reduce((n, p) => n + (p.to - p.from), 0);

/** Make the video from a recorded commentary: transcribe the takes, cut wide
 *  and vertical, keep them as a clip row off the site. */
export async function renderCommentary(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; out?: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key) return { ok: false, line: "Nothing recorded." };
  if (r.status === "draft" || r.status === "recording")
    return { ok: false, line: "It has not been recorded yet." };
  if (r.kind === "package" || r.kind === "essay") {
    const { renderPackage } = await import("./package");
    return renderPackage(env, id, f);
  }
  if (r.kind === "practice") {
    const { scoreTake } = await import("../practice/practice");
    return scoreTake(env, id, f);
  }
  const c = await clipById(env, r.clip_id);
  if (!c?.clip_key) return { ok: false, line: "Its clip has no video." };
  const fail = async (line: string) => {
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [line, id],
    );
    return { ok: false, line };
  };
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'rendering', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  try {
    const takes = takesOf(r);
    const recUrl = `${SITE}/clips/rec/${r.token}.${extOf(r.rec_mime ?? "")}`;
    // His words, take by take.
    const cues: Cue[][] = [];
    for (const t of takes) {
      const aud = await video(
        env,
        "/clip/audio",
        { url: recUrl, start_s: t.from, duration_s: t.to - t.from },
        f,
      );
      const words = aud.ok
        ? await whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[])
        : [];
      cues.push(wordCues(words.filter((w) => w.start < t.to - t.from)));
    }
    const length = clipLength(c);
    const wideUrl = `${SITE}/clips/rec/${r.token}/wide.mp4`;
    const style = styleOf(r.style);
    const plays = playsOf(r);
    // The corner box keeps clear of the headline card on the wide frame and
    // of the graphs on the vertical.
    const dress = (hide: Array<[number, number]>): Dress => ({
      style,
      plays,
      hide,
      stillUrl: wideUrl,
    });
    let graphs: Array<[number, number]> = [];
    try {
      graphs = overlaysFor(JSON.parse(c.segments || "[]"), clipCues(c)).map(
        (o) => [o.t0 - 0.2, o.t1 + 0.3] as [number, number],
      );
    } catch {}
    const wide = partsFor(takes, length, wideUrl, recUrl, (i) => cues[i] ?? [], dress([[0, 3.8]]));
    const res = await video(
      env,
      "/clip/commentary",
      { layout: "wide", parts: wide, end_card: true },
      f,
    );
    if (!res.ok)
      return fail(`the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const out = r.out_id ?? newId();
    const mp4 = await res.arrayBuffer();
    await env.FILES.put(`clips/${out}.mp4`, mp4, { httpMetadata: { contentType: "video/mp4" } });
    let verticalKey: string | null = null;
    if (c.vertical_key) {
      const tall = partsFor(
        takes,
        length,
        `${SITE}/clips/rec/${r.token}/tall.mp4`,
        recUrl,
        (i) => cues[i] ?? [],
        dress(graphs),
      );
      const v = await video(
        env,
        "/clip/commentary",
        { layout: "vertical", parts: tall, end_card: true },
        f,
      );
      if (v.ok) {
        verticalKey = `clips/${out}-v.mp4`;
        await env.FILES.put(verticalKey, await v.arrayBuffer(), {
          httpMetadata: { contentType: "video/mp4" },
        });
      }
    }
    // The clip's own poster picture.
    const poster = await env.FILES.get(c.clip_key.replace(/\.mp4$/, ".jpg"));
    if (poster)
      await env.FILES.put(`clips/${out}.jpg`, await poster.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const total = partsLength(wide);
    const start = c.clip_start ?? 0;
    const headline = `Commentary: ${c.headline?.trim() || "a clip from Parliament"}`.slice(0, 200);
    if (r.out_id) {
      await run(
        env.DB,
        `UPDATE clip_moments SET clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?, vertical_key = ?,
         status = 'cut', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [`clips/${out}.mp4`, mp4.byteLength, start, start + total, verticalKey, out],
      );
    } else {
      await run(
        env.DB,
        `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
         status, public, kind, clip_key, clip_bytes, clip_start, clip_end, vertical_key, headline, dek, background, post, turns, story, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, '[]', 'cut', 0, 'commentary', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          out,
          c.source_id,
          ottawaDay(),
          c.start_s,
          c.end_s,
          c.speaker,
          c.party,
          c.text,
          c.quote,
          c.score,
          c.related,
          `clips/${out}.mp4`,
          mp4.byteLength,
          start,
          start + total,
          verticalKey,
          headline,
          c.dek ?? null,
          c.background ?? null,
          c.post ?? null,
          c.turns ?? null,
          c.story ?? null,
        ],
      );
    }
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'done', out_id = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [out, id],
    );
    return {
      ok: true,
      out,
      line: `Made: ${Math.round(total)} seconds, ${takes.length} ${takes.length === 1 ? "take" : "takes"}${verticalKey ? ", wide and vertical" : ""}. It is off the site until you put it on.`,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

/** The half-hourly check makes any recorded commentary the page left (the
 *  phone may have slept before the video was made, or the connection that
 *  was making it dropped). */
export async function renderWaiting(env: Env): Promise<string | null> {
  const r = await one<{ id: string }>(
    env.DB,
    `SELECT id FROM clip_commentaries WHERE (status = 'recorded' AND updated_at < datetime('now', '-3 minutes'))
     OR (status = 'rendering' AND updated_at < datetime('now', '-25 minutes')) ORDER BY updated_at LIMIT 1`,
  ).catch(() => null);
  if (!r) return null;
  return (await renderCommentary(env, r.id)).line;
}
