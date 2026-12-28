// His recordings (2026-12-09, for a clip that pauses while he talks to camera;
// since 2026-12-28 every such video is made in the one editor, stack.ts). A row
// of clip_commentaries is a video of the editor (kind 'stack'), a practice take,
// or an older commentary, news package or essay, which older.ts opens in the
// editor. Here: reading a row, taking a recording in parts of 5 MiB (R2 wants
// equal parts but the last), and hearing it.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";

import type { Word } from "./align";
import type { ClipRow } from "./data";

import { video, whisperWords } from "./watch";

type Fetch = typeof fetch;

export const SITE = "https://canopticon.com";

/** Where the clip pauses (seconds into it: 0 before it plays, its length
 *  after it ends) and what he says there. */
interface Beat {
  at: number;
  say: string;
}

/** One take: where the clip stood, and when the take began and ended in the
 *  camera recording. */
interface Take {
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
  notes_meta?: string | null;
  /** "commentary", "package" (a news package, see package.ts), "essay"
   *  (a video essay from a piece, see essay.ts; its clip_id is "piece:<slug>")
   *  or "practice" (a speaking take, see practice/practice.ts). */
  kind?: string | null;
  script?: string | null;
  plan?: string | null;
  created_at: string;
  updated_at: string | null;
}

/** The layout: while the clip plays, the clip alone or with the camera in a
 *  corner box; while he talks, him full screen or split beside the clip,
 *  frozen where it stopped. */
interface Style {
  play: "clip" | "corner";
  talk: "full" | "split";
}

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
/** R2's multipart parts: every part but the last this size exactly. */
export const PART_BYTES = 5 * 1024 * 1024;
/** An uploaded file's parts (2026-12-13): larger, so a long recording from
 *  the camera goes up in fewer requests (a Worker takes 100 MB at most). */
export const FILE_PART_BYTES = 20 * 1024 * 1024;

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

// --- 2. Recording -------------------------------------------------------------

const extOf = (mime: string) => (/webm/.test(mime) ? "webm" : "mp4");

/** What a recording may be (2026-12-13): the page's own camera or
 *  microphone recording, a file from a camera (a DJI Pocket's MP4, a
 *  phone's MOV) or a voice memo. Anything else is taken as MP4. */
function recordingType(mime: string): string {
  const t = (mime.split(";")[0] ?? "").trim().toLowerCase();
  if (/^video\/(mp4|webm|quicktime)$/.test(t)) return t;
  if (/^audio\/(webm|mp4|mpeg|ogg|wav|x-wav|x-m4a|m4a|aac)$/.test(t)) return t;
  return "video/mp4";
}

/** Begin the upload of a recording (a fresh one each time he records). */
export async function beginUpload(
  env: Env,
  id: string,
  mime: string,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such commentary." };
  const type = recordingType(mime);
  const key = `commentary/${id}/rec-${Date.now()}.${extOf(type)}`;
  const up = await env.FILES.createMultipartUpload(key, {
    httpMetadata: { contentType: type },
  });
  await run(
    env.DB,
    `UPDATE clip_commentaries SET status = 'recording', rec_key = ?, rec_mime = ?, upload_id = ?, parts = '[]',
     rec_bytes = 0, takes = CASE WHEN kind = 'stack' THEN takes END, plan = CASE WHEN kind = 'stack' THEN plan END, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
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

// --- Finding the lines in a recording ----------------------------------------

/** Words as compared: lower case, letters and digits, apostrophes dropped. */
export const lineWords = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export interface SpokenWord {
  tok: string;
  t0: number;
  t1: number;
}

/** Where a line could begin among the spoken words: its first words in
 *  order, three in five (a word heard wrong, or a word added or dropped, is
 *  forgiven), starting on its first or second word. */
export function startsOf(line: string[], S: SpokenWord[]): number[] {
  const k = Math.min(5, line.length);
  if (!k) return [];
  const need = k < 3 ? k : Math.ceil(k * 0.6);
  const out: number[] = [];
  for (let j = 0; j < S.length; j++) {
    const tok = S[j]?.tok;
    // On its second word only when its first was not heard.
    const o = tok === line[0] ? 0 : k > 2 && tok === line[1] && S[j - 1]?.tok !== line[0] ? 1 : -1;
    if (o < 0) continue;
    const base = j - o;
    let hit = 0;
    for (let m = 0; m < k; m++) if (near(line[m], base + m, S)) hit++;
    if (hit >= need && (!out.length || j - (out[out.length - 1] ?? 0) > 3)) out.push(j);
  }
  return out;
}

function near(tok: string | undefined, j: number, S: SpokenWord[]): boolean {
  if (!tok) return false;
  return S[j - 1]?.tok === tok || S[j]?.tok === tok || S[j + 1]?.tok === tok;
}

/** Quiet kept after the last word of a video (2026-12-26): the closing card
 *  used to give it that. */
export const CLOSING_AIR_S = 1.2;

/** The whole of an uploaded recording heard, in stretches under three
 *  minutes, until it ends. */
export async function hearRecording(
  env: Env,
  url: string,
  seconds: number | undefined,
  f: Fetch,
): Promise<Word[]> {
  const out: Word[] = [];
  const STEP = 170;
  const until = Math.min(seconds ?? FILE_MAX_S, FILE_MAX_S);
  for (let from = 0; from < until; from += STEP) {
    const dur = Math.min(STEP, until - from);
    if (dur < 1) break;
    const aud = await video(env, "/clip/audio", { url, start_s: from, duration_s: dur }, f).catch(
      () => null,
    );
    if (!aud?.ok) {
      if (seconds === undefined) break;
      continue;
    }
    const buf = await aud.arrayBuffer();
    // Past the end of a file whose length the page could not read.
    if (seconds === undefined && buf.byteLength < 4000) break;
    const ws = await whisperWords(env, buf).catch(() => [] as Word[]);
    for (const w of ws)
      if (w.start < dur) out.push({ ...w, start: w.start + from, end: w.end + from });
  }
  return out;
}

/** The longest recording read through for its lines. */
const FILE_MAX_S = 1800;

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

/** Make what was recorded: a video of the editor, or a practice take heard. */
export async function renderCommentary(
  env: Env,
  id: string,
  f: Fetch = fetch,
  stage?: (s: string, pct: number) => Promise<unknown>,
): Promise<{ ok: boolean; line: string; out?: string; more?: boolean }> {
  const r = await commentaryById(env, id);
  if (r?.kind === "stack") {
    const { renderStack } = await import("./stack");
    return renderStack(env, id, f, stage);
  }
  if (!r?.rec_key) return { ok: false, line: "Nothing recorded." };
  if (r.status === "draft" || r.status === "recording")
    return { ok: false, line: "It has not been recorded yet." };
  if (r.kind === "practice") {
    const { scoreTake } = await import("../practice/practice");
    return scoreTake(env, id, f);
  }
  // A commentary, a news package or a video essay from before the one editor
  // is opened there (older.ts) and made from it.
  const line = "Open it in the Studio and make it there.";
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [line, id],
  );
  return { ok: false, line };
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
