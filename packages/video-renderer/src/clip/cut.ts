// POST /clip — cut one moment out of a long recording (2026-12-08, the
// clipper). The source is an HLS playlist (ParlVU) or a plain MP4 address
// (a CPAC video Apify downloaded). ffmpeg seeks to the moment, re-encodes to
// H.264 + AAC at 720p (what X accepts, and small to upload), and, when the
// caller sends caption cues, burns them in from an ASS file.
//
// The cues are the source's own closed captions, word for word: the Speaker's
// permission to reproduce House proceedings asks that a reproduction be
// accurate, so nothing here rewrites them.

import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface Cue {
  /** Seconds from the start of the clip. */
  t0: number;
  t1: number;
  text: string;
}

export interface ClipRequest {
  url: string;
  /** Seconds into the source where the clip starts. */
  start_s: number;
  duration_s: number;
  cues?: Cue[];
}

export const MAX_CLIP_S = 140; // X's limit for an ordinary account.

export function validClip(body: unknown): ClipRequest | string {
  const b = body as Partial<ClipRequest> | null;
  if (!b || typeof b.url !== "string" || !/^https:\/\//.test(b.url)) return "url must be https";
  const start = Number(b.start_s);
  const dur = Number(b.duration_s);
  if (!Number.isFinite(start) || start < 0) return "start_s must be a number of seconds";
  if (!Number.isFinite(dur) || dur < 3 || dur > MAX_CLIP_S)
    return `duration_s must be between 3 and ${MAX_CLIP_S}`;
  const cues = Array.isArray(b.cues)
    ? b.cues
        .filter(
          (c) => c && typeof c.text === "string" && Number.isFinite(c.t0) && Number.isFinite(c.t1),
        )
        .map((c) => ({ t0: Math.max(0, c.t0), t1: Math.min(dur, c.t1), text: c.text }))
        .filter((c) => c.t1 > c.t0)
    : [];
  return { url: b.url, start_s: start, duration_s: dur, cues };
}

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, "0");
/** ASS time: h:mm:ss.cc */
export function assTime(s: number): string {
  const cs = Math.round(Math.max(0, s) * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const sec = Math.floor((cs % 6000) / 100);
  return `${h}:${pad(m)}:${pad(sec)}.${pad(cs % 100)}`;
}

const assText = (t: string) =>
  t.replace(/\s+/g, " ").trim().replace(/\\/g, "\\\\").replace(/[{}]/g, "");

/** An ASS file for 1280×720: white type with a dark outline, set above
 *  ParlVU's lower-third band (MarginV from the bottom). */
export function buildAss(cues: Cue[]): string {
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,46,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,1,0,0,0,100,100,0,0,1,3.2,0,2,90,90,205,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const lines = cues
    .map((c) => `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,${assText(c.text)}`)
    .join("\n");
  return `${head}${lines}\n`;
}

export function ffmpegArgs(req: ClipRequest, out: string, assPath: string | null): string[] {
  const vf = ["scale=-2:720", "setsar=1"];
  if (assPath) vf.push(`subtitles=${assPath}`);
  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-ss",
    req.start_s.toFixed(2),
    "-i",
    req.url,
    "-t",
    req.duration_s.toFixed(2),
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-vf",
    vf.join(","),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-profile:v",
    "high",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-ar",
    "44100",
    "-movflags",
    "+faststart",
    out,
  ];
}

export async function cutClip(
  req: ClipRequest,
): Promise<{ ok: true; mp4: Buffer; ms: number } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "clip-"));
  const started = Date.now();
  try {
    let assPath: string | null = null;
    if (req.cues?.length) {
      assPath = join(dir, "c.ass");
      await writeFile(assPath, buildAss(req.cues), "utf8");
    }
    const out = join(dir, "clip.mp4");
    const err = await run("ffmpeg", ffmpegArgs(req, out, assPath));
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, mp4: await readFile(out), ms: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

function run(cmd: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("close", (code) => resolve(code === 0 ? null : stderr.slice(-400) || `exit ${code}`));
    child.on("error", (e: Error) => resolve(e.message));
  });
}

/** A stretch of a recording's sound as a small mono MP3, for Whisper to time
 *  the words (the caption lag, measured by the caller). */
export async function cutAudio(
  url: string,
  start_s: number,
  duration_s: number,
): Promise<{ ok: true; mp3: Buffer } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "aud-"));
  try {
    const out = join(dir, "a.mp3");
    const err = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-ss",
      Math.max(0, start_s).toFixed(2),
      "-i",
      url,
      "-t",
      Math.min(180, Math.max(3, duration_s)).toFixed(2),
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "32k",
      out,
    ]);
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, mp3: await readFile(out) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** One frame of a recording as a JPEG, for a clip's poster picture. */
export async function grabFrame(
  url: string,
  at_s: number,
): Promise<{ ok: true; jpg: Buffer } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "frm-"));
  try {
    const out = join(dir, "f.jpg");
    const err = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-ss",
      Math.max(0, at_s).toFixed(2),
      "-i",
      url,
      "-frames:v",
      "1",
      "-vf",
      "scale=-2:720",
      "-q:v",
      "3",
      out,
    ]);
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, jpg: await readFile(out) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
