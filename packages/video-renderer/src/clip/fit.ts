// POST /fit (2026-12-27): somebody else's video, whole, made ready for him to
// answer in the Studio. Any shape goes into both frames and nothing of it is
// cropped away: a phone video stands in the middle of the wide frame over a
// blurred copy of itself, and a wide one sits on the tall frame exactly where a
// cut clip's picture does (cut.ts VERTICAL), so everything that already works
// on a cut clip works on it. Its name is on it throughout; a video with no
// captions of its own is given them.

import { execFile } from "node:child_process";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assText, assTime } from "./ass.js";
import { VERTICAL, run } from "./cut.js";
import { captionLines, captionTags } from "./look.js";

/** The longest video taken whole. */
export const MAX_FIT_S = 1200;

export interface FitRequest {
  url: string;
  from: number;
  to: number;
  layout: "wide" | "vertical";
  /** Its captions, from the stretch's own start. */
  cues: Array<{ t0: number; t1: number; text: string }>;
  /** Whose it is ("Rachel Gilmore, TikTok"). */
  credit: string;
}

export function validFit(body: unknown): FitRequest | string {
  const b = (body ?? {}) as Partial<FitRequest>;
  if (typeof b.url !== "string" || !/^https:\/\//.test(b.url)) return "url must be https";
  const from = Number(b.from) || 0;
  const to = Number(b.to);
  if (!(from >= 0) || !(to > from + 0.5) || to - from > MAX_FIT_S)
    return `from and to must span ${MAX_FIT_S} seconds at most`;
  return {
    url: b.url,
    from,
    to,
    layout: b.layout === "vertical" ? "vertical" : "wide",
    cues: (Array.isArray(b.cues) ? b.cues : [])
      .filter((c) => c && typeof c.text === "string" && Number(c.t1) > Number(c.t0))
      .map((c) => ({
        t0: Math.max(0, Number(c.t0)),
        t1: Math.min(to - from, Number(c.t1)),
        text: String(c.text).slice(0, 240),
      }))
      .filter((c) => c.t1 > c.t0),
    credit: typeof b.credit === "string" ? b.credit.trim().slice(0, 80) : "",
  };
}

/** Whether a picture is taller than it is wide, as it is shown. */
export const isTall = (w: number, h: number): boolean => h > w;

export function fitAss(req: FitRequest, tallSource: boolean): string {
  const tall = req.layout === "vertical";
  const [W, H] = tall ? [1080, 1920] : [1280, 720];
  const size = tall ? 54 : 38;
  const ev: string[] = [];
  // Under a wide picture on the tall frame; low on the picture everywhere else,
  // above what the platforms put over the bottom.
  const [an, y] =
    tall && !tallSource
      ? [8, VERTICAL.videoY + VERTICAL.videoH + 56]
      : tall
        ? [2, H - 430]
        : [2, H - 46];
  for (const c of req.cues)
    ev.push(
      `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,{\\an${an}\\pos(${W / 2},${y})${captionTags(tall ? 1.3 : 1)}}${captionLines(assText(c.text), size, 600, tall ? 920 : 1000).join("\\N")}`,
    );
  if (req.credit) {
    // Never above 280 on the tall frame, where TikTok keeps its search box.
    const [cx, cy, ca, cs] = tall
      ? tallSource
        ? [44, 300, 7, 30]
        : [44, VERTICAL.videoY - 22, 1, 30]
      : tallSource
        ? [34, H - 34, 1, 21]
        : [W - 30, 26, 9, 21];
    ev.push(
      `Dialogue: 1,0:00:00.00,${assTime(req.to - req.from + 1)},Cap,,0,0,0,,{\\an${ca}\\pos(${cx},${cy})\\fs${cs}\\b600\\bord2\\3c&H000000&\\3a&H50&\\blur4\\shad0}${assText(req.credit)}`,
    );
  }
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Geist,${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.join("\n")}
`;
}

/** The picture fitted whole, over a small blurred copy of itself. The copy is
 *  blurred at a quarter of the size, which looks the same and is quick. */
export function fitFilter(req: FitRequest, w: number, h: number, ass: string): string {
  const tall = req.layout === "vertical";
  const [W, H] = tall ? [1080, 1920] : [1280, 720];
  const end = `subtitles=${ass},setsar=1,fps=30,format=yuv420p[v]`;
  const shape = w / h;
  // As good as the frame's own shape: no ground to see.
  if (Math.abs(shape - W / H) / (W / H) < 0.02) return `[0:v:0]scale=${W}:${H},${end}`;
  const at = tall && !isTall(w, h) && shape > 1.7 ? VERTICAL.videoY : "(H-h)/2";
  return (
    `[0:v:0]split[a][b];[a]scale=${W / 4}:${H / 4}:force_original_aspect_ratio=increase,crop=${W / 4}:${H / 4},boxblur=9:2,eq=brightness=-0.28:saturation=0.75,scale=${W}:${H}[g];` +
    `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2[f];[g][f]overlay=(W-w)/2:${at},${end}`
  );
}

/** The picture's size as it is shown, after any turn a phone wrote into it. */
export async function shownSize(url: string): Promise<{ w: number; h: number } | null> {
  const text = await new Promise<string>((done) =>
    execFile(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height:stream_side_data=rotation:stream_tags=rotate",
        "-of",
        "json",
        url,
      ],
      { timeout: 60_000 },
      (_e, out) => done(String(out ?? "")),
    ),
  );
  try {
    const s = JSON.parse(text).streams?.[0];
    const turn = Math.abs(
      Number(s.side_data_list?.find((d: { rotation?: number }) => d.rotation)?.rotation) ||
        Number(s.tags?.rotate) ||
        0,
    );
    const [w, h] = [Number(s.width), Number(s.height)];
    if (!(w > 0) || !(h > 0)) return null;
    return turn % 180 === 90 ? { w: h, h: w } : { w, h };
  } catch {
    return null;
  }
}

export async function fitVideo(
  req: FitRequest,
): Promise<
  | { ok: true; path: string; bytes: number; ms: number; tall: boolean; done: () => Promise<void> }
  | { ok: false; error: string }
> {
  const dir = await mkdtemp(join(tmpdir(), "fit-"));
  const done = () => rm(dir, { recursive: true, force: true }).catch(() => {});
  const started = Date.now();
  try {
    const size = await shownSize(req.url);
    if (!size) throw new Error("that video could not be opened");
    const ass = join(dir, "f.ass");
    await writeFile(ass, fitAss(req, isTall(size.w, size.h)), "utf8");
    const path = join(dir, "fit.mp4");
    const err = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-ss",
      req.from.toFixed(2),
      "-t",
      (req.to - req.from).toFixed(2),
      "-i",
      req.url,
      "-filter_complex",
      fitFilter(req, size.w, size.h, ass),
      "-map",
      "[v]",
      "-map",
      "0:a:0?",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-profile:v",
      "high",
      // A key frame every second, so a cut into it starts at once.
      "-g",
      "30",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "44100",
      "-ac",
      "2",
      "-movflags",
      "+faststart",
      path,
    ]);
    if (err) throw new Error(`ffmpeg: ${err}`);
    return {
      ok: true,
      path,
      bytes: (await stat(path)).size,
      ms: Date.now() - started,
      tall: isTall(size.w, size.h),
      done,
    };
  } catch (e) {
    await done();
    return { ok: false, error: (e as Error).message };
  }
}
