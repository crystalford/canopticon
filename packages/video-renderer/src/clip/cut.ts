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
  /** "vertical" (2026-12-08): 1080×1920 for TikTok, Shorts and Reels: the
   *  video across the middle on a blurred copy of itself, the headline
   *  above, the captions large below, the mark at the foot. */
  layout?: "wide" | "vertical";
  /** The headline shown above the video in the vertical layout. */
  title?: string;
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
  const layout = b.layout === "vertical" ? "vertical" : "wide";
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 140) : "";
  return { url: b.url, start_s: start, duration_s: dur, cues, layout, ...(title ? { title } : {}) };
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

/** Where the video sits in the vertical frame: 1080 wide, 608 tall. */
export const VERTICAL = { w: 1080, h: 1920, videoY: 600, videoH: 608 } as const;

/** The vertical layout's ASS: the headline above the video, the captions
 *  large below it, and the mark (a white tile with "c." and the wordmark) at
 *  the foot. Drawn by libass, so the container needs only Inter. */
export function buildVerticalAss(cues: Cue[], title: string, duration: number): string {
  const { w, videoY, videoH } = VERTICAL;
  const capTop = videoY + videoH + 70;
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: ${w}
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Head,Inter,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,-1,0,1,0,0,8,90,90,${videoY - 236},1
Style: Cap,Inter,62,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,0,3,8,80,80,${capTop},1
Style: Mark,Inter,44,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,-1,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const end = assTime(duration + 1);
  const ev: string[] = [];
  if (title) ev.push(`Dialogue: 0,${assTime(0)},${end},Head,,0,0,0,,${assText(title)}`);
  for (const c of cues)
    ev.push(`Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,${assText(c.text)}`);
  // The mark: a 64px white tile with rounded corners, "c." on it, then the
  // wordmark, centred together above the headline (the platforms put their
  // own buttons and captions over the foot of the frame).
  const tile = 64;
  const r = 14;
  const markW = tile + 16 + 236;
  const x = Math.round((w - markW) / 2);
  const y = 220;
  const k = r * 0.45;
  const path = `m ${r} 0 l ${tile - r} 0 b ${tile - k} 0 ${tile} ${k} ${tile} ${r} l ${tile} ${tile - r} b ${tile} ${tile - k} ${tile - k} ${tile} ${tile - r} ${tile} l ${r} ${tile} b ${k} ${tile} 0 ${tile - k} 0 ${tile - r} l 0 ${r} b 0 ${k} ${k} 0 ${r} 0`;
  ev.push(
    `Dialogue: 1,${assTime(0)},${end},Mark,,0,0,0,,{\\pos(${x},${y})\\p1\\c&HFFFFFF&}${path}{\\p0}`,
  );
  ev.push(
    `Dialogue: 2,${assTime(0)},${end},Mark,,0,0,0,,{\\pos(${x + 9},${y - 2})\\fnInter Black\\fs52\\c&H0F0C0B&}c.`,
  );
  ev.push(
    `Dialogue: 2,${assTime(0)},${end},Mark,,0,0,0,,{\\pos(${x + tile + 16},${y + 4})\\fs46}canopticon`,
  );
  return `${head}${ev.join("\n")}\n`;
}

export function ffmpegArgs(req: ClipRequest, out: string, assPath: string | null): string[] {
  if (req.layout === "vertical") return verticalArgs(req, out, assPath);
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

const ENCODE = [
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
];

/** The vertical frame: a blurred, darkened copy of the video fills it, the
 *  video itself crosses the middle, and the ASS draws the rest. */
export function verticalArgs(req: ClipRequest, out: string, assPath: string | null): string[] {
  const { w, h, videoY } = VERTICAL;
  const graph = [
    `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=36:2,eq=brightness=-0.32:saturation=0.75[bg]`,
    `[0:v]scale=${w}:-2,setsar=1[fg]`,
    `[bg][fg]overlay=0:${videoY}${assPath ? `,subtitles=${assPath}` : ""},setsar=1[v]`,
  ].join(";");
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
    "-filter_complex",
    graph,
    "-map",
    "[v]",
    "-map",
    "0:a:0?",
    ...ENCODE,
    out,
  ];
}

/** A supercut (2026-12-08): several stretches of one recording, back to
 *  back, cut and joined in one encode, with one caption file on the joined
 *  timeline. */
export interface MultiRequest {
  url: string;
  segments: Array<{ start_s: number; duration_s: number }>;
  cues: Cue[];
  layout: "wide" | "vertical";
  title?: string;
}

export const MAX_MULTI_S = 900;
export const MAX_SEGMENTS = 16;

export function validMulti(body: unknown): MultiRequest | string {
  const b = body as Partial<MultiRequest> | null;
  if (!b || typeof b.url !== "string" || !/^https:\/\//.test(b.url)) return "url must be https";
  const segs = Array.isArray(b.segments) ? b.segments : [];
  if (!segs.length || segs.length > MAX_SEGMENTS)
    return `segments must hold 1 to ${MAX_SEGMENTS} stretches`;
  const segments = segs.map((x) => ({
    start_s: Number(x?.start_s),
    duration_s: Number(x?.duration_s),
  }));
  if (segments.some((x) => !(x.start_s >= 0) || !(x.duration_s >= 2) || x.duration_s > 300))
    return "each stretch needs a start and a length of 2 to 300 seconds";
  const total = segments.reduce((n, x) => n + x.duration_s, 0);
  if (total > MAX_MULTI_S) return `the stretches add up to more than ${MAX_MULTI_S} seconds`;
  const cues = Array.isArray(b.cues)
    ? b.cues
        .filter(
          (c) => c && typeof c.text === "string" && Number.isFinite(c.t0) && Number.isFinite(c.t1),
        )
        .map((c) => ({ t0: Math.max(0, c.t0), t1: Math.min(total, c.t1), text: c.text }))
        .filter((c) => c.t1 > c.t0)
    : [];
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 140) : "";
  return {
    url: b.url,
    segments,
    cues,
    layout: b.layout === "vertical" ? "vertical" : "wide",
    ...(title ? { title } : {}),
  };
}

export function multiArgs(req: MultiRequest, out: string, assPath: string | null): string[] {
  const inputs = req.segments.flatMap((x) => [
    "-ss",
    x.start_s.toFixed(2),
    "-t",
    x.duration_s.toFixed(2),
    "-i",
    req.url,
  ]);
  const n = req.segments.length;
  const each = req.segments
    .map(
      (_, i) =>
        `[${i}:v:0]scale=-2:720,setsar=1,fps=30,format=yuv420p[v${i}];[${i}:a:0]aresample=44100,aformat=channel_layouts=stereo[a${i}]`,
    )
    .join(";");
  const joined = `${req.segments.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[cv][ca]`;
  const subs = assPath ? `,subtitles=${assPath}` : "";
  const { w, h, videoY } = VERTICAL;
  const out_ =
    req.layout === "vertical"
      ? `[cv]split[c1][c2];[c1]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=36:2,eq=brightness=-0.32:saturation=0.75[bg];[c2]scale=${w}:-2,setsar=1[fg];[bg][fg]overlay=0:${videoY}${subs},setsar=1[v]`
      : `[cv]null${subs}[v]`;
  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    `${each};${joined};${out_}`,
    "-map",
    "[v]",
    "-map",
    "[ca]",
    ...ENCODE,
    out,
  ];
}

export async function cutMulti(
  req: MultiRequest,
): Promise<{ ok: true; mp4: Buffer; ms: number } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "multi-"));
  const started = Date.now();
  try {
    const total = req.segments.reduce((n, x) => n + x.duration_s, 0);
    const assPath = join(dir, "c.ass");
    await writeFile(
      assPath,
      req.layout === "vertical"
        ? buildVerticalAss(req.cues, req.title ?? "", total)
        : buildAss(req.cues),
      "utf8",
    );
    const out = join(dir, "multi.mp4");
    const err = await run("ffmpeg", multiArgs(req, out, assPath));
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, mp4: await readFile(out), ms: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function cutClip(
  req: ClipRequest,
): Promise<{ ok: true; mp4: Buffer; ms: number } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "clip-"));
  const started = Date.now();
  try {
    let assPath: string | null = null;
    if (req.layout === "vertical") {
      assPath = join(dir, "c.ass");
      await writeFile(
        assPath,
        buildVerticalAss(req.cues ?? [], req.title ?? "", req.duration_s),
        "utf8",
      );
    } else if (req.cues?.length) {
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
