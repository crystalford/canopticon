// POST /commentary (2026-12-09, the author: a clip that pauses while he talks
// to camera, "commentating"). The House footage comes from the clip as it was
// already cut (its captions, graphics and source line burned in), so nothing
// is re-cut from the source; between its pieces go his takes from the camera
// recording, cropped to the frame, with his own words as captions in the
// clip's style. It ends on the logo sign-off over the held last frame.

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assText, assTime } from "./ass.js";
import { END_CARD_S, run } from "./cut.js";
import {
  LOOK_STYLE,
  TALL,
  WIDE,
  captionLines,
  captionTags,
  endEvents,
  washEvents,
} from "./look.js";

export interface CommentaryPart {
  /** "clip": a stretch of the cut clip; "me": a take from the camera. */
  kind: "clip" | "me";
  url: string;
  from: number;
  to: number;
  /** A take's own captions, from its start. */
  cues?: Array<{ t0: number; t1: number; text: string }>;
}

export interface CommentaryRequest {
  layout: "wide" | "vertical";
  parts: CommentaryPart[];
  end_card?: boolean;
}

export const MAX_COMMENTARY_S = 600;

export function validCommentary(body: unknown): CommentaryRequest | string {
  const b = body as Partial<CommentaryRequest> | null;
  const parts = Array.isArray(b?.parts) ? b.parts : [];
  if (!parts.length || parts.length > 24) return "parts must hold 1 to 24 pieces";
  const out: CommentaryPart[] = [];
  let total = 0;
  for (const p of parts as Array<Partial<CommentaryPart>>) {
    if (p?.kind !== "clip" && p?.kind !== "me") return "a part is a clip or a take";
    if (typeof p.url !== "string" || !/^https:\/\//.test(p.url))
      return "a part's url must be https";
    const from = Number(p.from);
    const to = Number(p.to);
    if (!(from >= 0) || !(to > from + 0.2) || to - from > 300)
      return "a part runs from its start to its end, 300 seconds at most";
    total += to - from;
    const cues = Array.isArray(p.cues)
      ? p.cues
          .filter((c) => c && typeof c.text === "string" && Number.isFinite(c.t0))
          .map((c) => ({
            t0: Math.max(0, Number(c.t0)),
            t1: Math.min(to - from, Number(c.t1)),
            text: String(c.text).slice(0, 200),
          }))
          .filter((c) => c.t1 > c.t0)
      : [];
    out.push({ kind: p.kind, url: p.url, from, to, ...(cues.length ? { cues } : {}) });
  }
  if (total > MAX_COMMENTARY_S) return `the parts add up to more than ${MAX_COMMENTARY_S} seconds`;
  return {
    layout: b?.layout === "vertical" ? "vertical" : "wide",
    parts: out,
    ...(b?.end_card === true ? { end_card: true } : {}),
  };
}

/** The captions of the takes on the joined timeline, and the sign-off. */
export function commentaryAss(req: CommentaryRequest): string {
  const tall = req.layout === "vertical";
  const f = tall ? TALL : WIDE;
  // His footage has no lower third, so his captions sit lower than the
  // clip's; on the vertical, above the platforms' buttons and text.
  const size = tall ? 60 : 44;
  const marginV = tall ? 460 : 70;
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: ${f.W}
PlayResY: ${f.H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Geist,${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,60,60,${marginV},1
${LOOK_STYLE}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const ev: string[] = [];
  let at = 0;
  for (const p of req.parts) {
    const dur = p.to - p.from;
    if (p.kind === "me")
      for (const c of p.cues ?? [])
        ev.push(
          `Dialogue: 0,${assTime(at + c.t0)},${assTime(at + Math.min(c.t1, dur))},Cap,,0,0,0,,{${captionTags(tall ? 1.36 : 1)}}${captionLines(assText(c.text), size, 600, tall ? 940 : 1040).join("\\N")}`,
        );
    at += dur;
  }
  if (req.end_card) {
    ev.push(...washEvents(at, at + END_CARD_S + 0.5, f));
    ev.push(...endEvents(at, END_CARD_S + 0.5, f));
  }
  return `${head}${ev.join("\n")}\n`;
}

/** Each piece fitted to the frame: the clip's own cut scaled; a take cropped
 *  around the face (a little above the middle) to fill it. */
function partVideo(p: CommentaryPart, i: number, tall: boolean): string {
  const [w, h] = tall ? [1080, 1920] : [1280, 720];
  const fit =
    p.kind === "clip"
      ? `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`
      : `crop='if(gt(a,${w}/${h}),ih*${w}/${h},iw)':'if(gt(a,${w}/${h}),ih,iw*${h}/${w})':(iw-ow)/2:(ih-oh)*0.35,scale=${w}:${h}`;
  return `[${i}:v:0]${fit},setsar=1,fps=30,format=yuv420p[v${i}]`;
}

/** Each piece's sound at one loudness, with a short fade at each cut. */
function partAudio(p: CommentaryPart, i: number): string {
  const dur = p.to - p.from;
  const voice = p.kind === "me" ? "highpass=f=80," : "";
  return `[${i}:a:0]${voice}loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo,afade=t=in:d=0.06,afade=t=out:st=${Math.max(0, dur - 0.08).toFixed(2)}:d=0.08[a${i}]`;
}

export function commentaryArgs(req: CommentaryRequest, out: string, assPath: string): string[] {
  const tall = req.layout === "vertical";
  const inputs = req.parts.flatMap((p) => [
    "-ss",
    p.from.toFixed(2),
    "-t",
    (p.to - p.from).toFixed(2),
    "-i",
    p.url,
  ]);
  const n = req.parts.length;
  const each = req.parts.map((p, i) => `${partVideo(p, i, tall)};${partAudio(p, i)}`).join(";");
  const joined = `${req.parts.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[cv][ca]`;
  const held = req.end_card ? END_CARD_S : 0;
  const video = `[cv]${held ? `tpad=stop_mode=clone:stop_duration=${held},` : ""}subtitles=${assPath}[v]`;
  const audio = held ? `;[ca]apad=pad_dur=${held}[ca2]` : "";
  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    `${each};${joined};${video}${audio}`,
    "-map",
    "[v]",
    "-map",
    held ? "[ca2]" : "[ca]",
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

export async function cutCommentary(
  req: CommentaryRequest,
): Promise<{ ok: true; mp4: Buffer; ms: number } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "comm-"));
  const started = Date.now();
  try {
    const assPath = join(dir, "c.ass");
    await writeFile(assPath, commentaryAss(req), "utf8");
    const out = join(dir, "commentary.mp4");
    const err = await run("ffmpeg", commentaryArgs(req, out, assPath));
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, mp4: await readFile(out), ms: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
