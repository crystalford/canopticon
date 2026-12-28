// POST /commentary (2026-12-09, the author: a clip that pauses while he talks
// to camera, "commentating"). The House footage comes from the clip as it was
// already cut (its captions, graphics and source line burned in), so nothing
// is re-cut from the source; between its pieces go his takes from the camera
// recording, cropped to the frame, with his own words as captions in the
// clip's style. It ends on the logo sign-off over the held last frame.

import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assText, assTime } from "./ass.js";
import { END_CARD_S, run } from "./cut.js";
import {
  type CardBox,
  LOOK_STYLE,
  TALL,
  WIDE,
  captionLines,
  captionTags,
  endEvents,
  overlayEvents,
  receiptEvents,
  textWidth,
  washEvents,
} from "./look.js";

export interface CommentaryPart {
  /** "clip": a stretch of the cut clip; "me": a take from the camera;
   *  "over": footage under his voice (2026-12-09, the news package): the
   *  picture from `url`, the sound from `voice`. */
  kind: "clip" | "me" | "over";
  url: string;
  from: number;
  to: number;
  /** A take's own captions, from its start. */
  cues?: Array<{ t0: number; t1: number; text: string }>;
  /** A clip piece: the camera at the same moment (the recording runs the
   *  whole session), shown in a corner box. */
  cam?: { url: string; from: number };
  /** A clip piece with a camera, on the vertical: he fills the top of the
   *  frame and the clip plays below him (2026-12-26). The wide frame keeps the
   *  corner box. */
  above?: boolean;
  /** A clip piece: stretches, in the clip's own seconds, with no corner box
   *  (the headline card on the wide frame, a graph on the vertical). */
  hide?: Array<[number, number]>;
  /** A take: the clip frozen where it stopped, beside him (split screen). */
  still?: { url: string; at: number; from_tall?: boolean; crop?: Crop };
  /** A split take: what is wrong with what was just said, in a word or two
   *  ("Slippery slope"), on the stopped clip for as long as he talks. */
  label?: string;
  /** A clip piece with him above it: where on its tall frame the picture that
   *  shows starts (600, a cut clip's, when left out). */
  clip_y?: number;
  /** A take recorded as sound only (2026-12-13): his voice over the clip
   *  frozen where it stopped, full frame, dimmed so his captions read. Needs
   *  `still`. */
  audio_only?: boolean;
  /** A split take that carries on from the one before (a pause in his talking
   *  was cut out): no pause sign again. */
  goes_on?: boolean;
  /** A split take right after a piece that had him above the clip: he grows
   *  from there. */
  was_above?: boolean;
  /** Footage under his voice: where his voice comes from. */
  voice?: { url: string; from: number };
  /** Footage taken from a clip's own tall version: its words are above and
   *  below the picture there, so the picture alone is taken, clean. */
  from_tall?: boolean;
  /** A take or footage: a receipt card on the wash over it, for its length. */
  card?: { kicker?: string; quote: string; who: string };
  /** A take (2026-12-10, the video essay): one of the piece's own charts,
   *  drawn large on the wash in the clip look while his voice carries on. */
  graph?: GraphPart;
  /** A take (2026-12-27, the one editor): a picture in his place, filling the
   *  frame while he talks, pushing in slowly. */
  picture?: string;
  /** How far into the picture's time this take starts, and how long the picture
   *  is up in all, when a pause was cut out of the middle of it. */
  held?: { at: number; of: number };
}

/** The part of a tall frame that is the picture. */
export interface Crop {
  y: number;
  h: number;
  /** A narrower part of it, from this far across: all of it when left out. */
  x?: number;
  w?: number;
}

export interface GraphPart {
  kind: "bars" | "number";
  title?: string;
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source?: string;
}

/** A chart part as sent, checked: one to six bars (or one figure). */
export function validGraph(raw: unknown): GraphPart | null {
  const g = raw as Partial<GraphPart> | null;
  if (!g || !Array.isArray(g.items)) return null;
  const items = g.items
    .filter((x) => x && typeof x.text === "string" && Number.isFinite(Number(x.value)))
    .slice(0, 6)
    .map((x) => ({
      label: String(x.label ?? "").slice(0, 34),
      value: Number(x.value),
      text: String(x.text).slice(0, 16),
      ...(x.hot ? { hot: true } : {}),
    }));
  if (!items.length) return null;
  return {
    kind: g.kind === "number" ? "number" : "bars",
    items,
    ...(typeof g.title === "string" && g.title.trim()
      ? { title: g.title.trim().slice(0, 90) }
      : {}),
    ...(typeof g.source === "string" && g.source.trim()
      ? { source: g.source.trim().slice(0, 80) }
      : {}),
  };
}

const validCrop = (c: unknown): boolean => {
  const { y, h } = (c ?? {}) as Partial<Crop>;
  return Number(y) >= 0 && Number(h) >= 200 && Number(y) + Number(h) <= 1920;
};

const cropOf = (c: Crop): Crop => {
  const [x, w] = [Number(c.x), Number(c.w)];
  return {
    y: Number(c.y),
    h: Number(c.h),
    ...(x >= 0 && w >= 200 && x + w <= 1080 ? { x, w } : {}),
  };
};

export interface CommentaryRequest {
  layout: "wide" | "vertical";
  parts: CommentaryPart[];
  end_card?: boolean;
}

export const MAX_COMMENTARY_S = 1200;
export const MAX_PARTS = 90;

export function validCommentary(body: unknown): CommentaryRequest | string {
  const b = body as Partial<CommentaryRequest> | null;
  const parts = Array.isArray(b?.parts) ? b.parts : [];
  if (!parts.length || parts.length > MAX_PARTS) return `parts must hold 1 to ${MAX_PARTS} pieces`;
  const out: CommentaryPart[] = [];
  let total = 0;
  for (const p of parts as Array<Partial<CommentaryPart>>) {
    if (p?.kind !== "clip" && p?.kind !== "me" && p?.kind !== "over")
      return "a part is a clip, a take or footage under his voice";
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
    const cam =
      p.kind === "clip" &&
      p.cam &&
      typeof p.cam.url === "string" &&
      /^https:\/\//.test(p.cam.url) &&
      Number(p.cam.from) >= 0
        ? { url: p.cam.url, from: Number(p.cam.from) }
        : null;
    const hide = Array.isArray(p.hide)
      ? p.hide
          .filter((h) => Array.isArray(h) && Number(h[1]) > Number(h[0]))
          .map((h) => [Number(h[0]), Number(h[1])] as [number, number])
          .slice(0, 12)
      : [];
    const still =
      p.kind === "me" &&
      p.still &&
      typeof p.still.url === "string" &&
      /^https:\/\//.test(p.still.url) &&
      Number(p.still.at) >= 0
        ? {
            url: p.still.url,
            at: Number(p.still.at),
            ...(p.still.from_tall === true ? { from_tall: true } : {}),
            ...(p.still.from_tall === true && validCrop(p.still.crop)
              ? { crop: cropOf(p.still.crop as Crop) }
              : {}),
          }
        : null;
    const voice =
      p.kind === "over" &&
      p.voice &&
      typeof p.voice.url === "string" &&
      /^https:\/\//.test(p.voice.url) &&
      Number(p.voice.from) >= 0
        ? { url: p.voice.url, from: Number(p.voice.from) }
        : null;
    if (p.kind === "over" && !voice) return "footage under his voice needs the voice";
    const card =
      p.kind !== "clip" &&
      p.card &&
      typeof p.card.quote === "string" &&
      p.card.quote.trim() &&
      typeof p.card.who === "string"
        ? {
            quote: p.card.quote.trim().slice(0, 300),
            who: p.card.who.trim().slice(0, 140),
            ...(typeof p.card.kicker === "string" && p.card.kicker.trim()
              ? { kicker: p.card.kicker.trim().slice(0, 60) }
              : {}),
          }
        : null;
    const graph = p.kind === "me" && !card ? validGraph(p.graph) : null;
    const audioOnly = p.kind === "me" && p.audio_only === true;
    const picture =
      p.kind === "me" &&
      !card &&
      !graph &&
      typeof p.picture === "string" &&
      /^https:\/\//.test(p.picture)
        ? p.picture
        : null;
    out.push({
      kind: p.kind,
      url: p.url,
      from,
      to,
      ...(voice ? { voice } : {}),
      ...(voice && p.from_tall === true ? { from_tall: true } : {}),
      ...(card ? { card } : {}),
      ...(graph ? { graph } : {}),
      ...(cues.length ? { cues } : {}),
      ...(cam ? { cam } : {}),
      ...(cam && p.above === true ? { above: true } : {}),
      ...(cam && p.above === true && Number(p.clip_y) >= 0 && Number(p.clip_y) <= 760
        ? { clip_y: Math.round(Number(p.clip_y) / 2) * 2 }
        : {}),
      ...(cam && hide.length ? { hide } : {}),
      ...(picture ? { picture } : still ? { still } : {}),
      ...(audioOnly ? { audio_only: true } : {}),
      ...(picture && Number(p.held?.at) >= 0 && Number(p.held?.of) > 0
        ? { held: { at: Number(p.held?.at), of: Number(p.held?.of) } }
        : {}),
      ...((still || picture || card || graph) && p.goes_on === true ? { goes_on: true } : {}),
      ...(still && !picture && !audioOnly && typeof p.label === "string" && p.label.trim()
        ? { label: p.label.trim().slice(0, 40) }
        : {}),
      ...(still && !picture && p.was_above === true ? { was_above: true } : {}),
    });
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
Style: CapT,Geist,${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,110,110,${TALL.H - SPLIT_TALL.me + 34},1
Style: CapR,Geist,${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,${SPLIT_W + 30},30,${marginV},1
${LOOK_STYLE}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const ev: string[] = [];
  let at = 0;
  for (const [i, p] of req.parts.entries()) {
    const dur = p.to - p.from;
    // A card or a chart stays up through a pause cut out of his talking, and
    // comes in once.
    let up = dur;
    for (const q of req.parts.slice(i + 1)) {
      if (!q.goes_on || !(q.card || q.graph)) break;
      up += q.to - q.from;
    }
    // Split on the wide frame: his captions on his half, the right.
    const split = p.kind === "me" && !!p.still && !p.audio_only;
    const right = split && !tall;
    if (split && p.label && !p.card && !p.graph)
      ev.push(...labelEvents(at, dur, p.label, tall, !!p.goes_on));
    if (split && !p.card && !p.graph && !p.goes_on)
      ev.push(...pauseMark(at, Math.min(1.3, dur), tall));
    if (p.card && !p.goes_on) {
      ev.push(...washEvents(at, at + up, f));
      ev.push(...receiptEvents(at, { ...p.card, seconds: up }, f));
    }
    if (p.graph && !p.goes_on) {
      ev.push(...washEvents(at, at + up, f));
      ev.push(
        ...overlayEvents({ ...p.graph, t0: at, t1: at + up }, graphBox(tall, p.graph.items.length)),
      );
    }
    if (p.kind !== "clip" && !p.card && !p.graph)
      for (const c of p.cues ?? [])
        ev.push(
          `Dialogue: 0,${assTime(at + c.t0)},${assTime(at + Math.min(c.t1, dur))},${right ? "CapR" : split ? "CapT" : "Cap"},,0,0,0,,{${captionTags(tall ? 1.36 : 1)}}${captionLines(assText(c.text), size, 600, tall ? (split ? 860 : 940) : right ? 510 : 1040).join("\\N")}`,
        );
    at += dur;
  }
  if (req.end_card) {
    ev.push(...washEvents(at, at + END_CARD_S + 0.5, f));
    ev.push(...endEvents(at, END_CARD_S + 0.5, f));
  }
  return `${head}${ev.join("\n")}\n`;
}

/** Where a full-frame chart sits: the middle of the frame, as large as its
 *  number of bars lets it be on the wide frame's 720 lines. */
export function graphBox(tall: boolean, bars = 4): CardBox {
  if (tall) return { x: 90, y: 560, w: 900, k: 2 };
  const k = bars <= 2 ? 1.6 : bars <= 3 ? 1.45 : bars <= 4 ? 1.2 : 1.0;
  const w = Math.round(460 * k);
  return { x: Math.round((1280 - w) / 2), y: bars <= 3 ? 110 : 60, w, k };
}

/** The stopped clip's width on the wide frame; he has the rest. */
export const SPLIT_W = 700;
/** How long the picture takes to move over and let him in. */
export const SLIDE_S = 0.34;
const TO_SDR =
  "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.7:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,";

/** The tall frame split (2026-12-26, the author: "vertical where I'm above and
 *  then it's below"): while the clip is stopped he has the larger part, on top,
 *  and the stopped clip the rest; while it plays (`above`), the clip has the
 *  larger part, cut from its own tall version from where its picture starts, so
 *  its captions come with it. The seams are placed so nothing that matters sits
 *  under the platforms' own words at the bottom. */
export const SPLIT_TALL = { me: 1120, playing: 760, clipY: 600 } as const;

/** The picture alone, out of a clip's tall version (cut.ts VERTICAL); a phone
 *  video fills the frame, so its own part of it is named. */
const TALL_PICTURE = "crop=1080:608:0:600,";
const pictureOf = (s: CommentaryPart["still"]) =>
  !s?.from_tall
    ? ""
    : s.crop
      ? `crop=${s.crop.w ?? 1080}:${s.crop.h}:${s.crop.x ?? 0}:${s.crop.y},`
      : TALL_PICTURE;

/** The name of what is wrong with a line, white on black, at the top left of
 *  the stopped clip: it comes in once the clip has moved over and stays. */
export function labelEvents(
  t: number,
  seconds: number,
  text: string,
  tall: boolean,
  goesOn = false,
): string[] {
  const size = tall ? 50 : 30;
  const [px, py] = tall ? [26, 14] : [16, 9];
  const [x, y] = tall ? [48, SPLIT_TALL.me + 40] : [28, 30];
  const w = Math.ceil(textWidth(text, size, 600)) + 2 * px;
  const h = size + 2 * py;
  const from = t + (goesOn ? 0 : Math.min(SLIDE_S + 0.1, seconds / 3));
  const at = (layer: number, tags: string, dx: number, dy: number, body: string) =>
    `Dialogue: ${layer},${assTime(from)},${assTime(t + seconds)},Cap,,0,0,0,,{\\an7\\pos(${x + dx},${y + dy})${goesOn ? "" : "\\fad(140,0)"}\\bord0\\shad0${tags}}${body}`;
  return [
    at(4, "\\1c&H0F0C0B&\\1a&H18&\\p1", 0, 0, `m 0 0 l ${w} 0 l ${w} ${h} l 0 ${h}{\\p0}`),
    at(
      5,
      `\\fnGeist\\b600\\fs${size}\\1c&HFFFFFF&`,
      px,
      py - Math.round(size * 0.12),
      assText(text),
    ),
  ];
}

/** A pause sign on the stopped clip, for its first moment. */
export function pauseMark(t: number, seconds: number, tall: boolean): string[] {
  const [x, y, r] = tall ? [540, SPLIT_TALL.me + 304, 74] : [SPLIT_W / 2, 360, 46];
  const c = Math.round(r * 0.5523);
  const ring = `m ${r} 0 b ${r + c} 0 ${2 * r} ${r - c} ${2 * r} ${r} b ${2 * r} ${r + c} ${r + c} ${2 * r} ${r} ${2 * r} b ${r - c} ${2 * r} 0 ${r + c} 0 ${r} b 0 ${r - c} ${r - c} 0 ${r} 0`;
  const bw = Math.round(r * 0.24);
  const bh = Math.round(r * 0.84);
  const gap = Math.round(r * 0.2);
  const bar = (dx: number) => `m ${dx} 0 l ${dx + bw} 0 l ${dx + bw} ${bh} l ${dx} ${bh}`;
  const at = (layer: number, tags: string, px: number, py: number, path: string) =>
    `Dialogue: ${layer},${assTime(t)},${assTime(t + seconds)},Cap,,0,0,0,,{\\an7\\pos(${Math.round(px)},${Math.round(py)})\\fad(90,320)\\bord0\\shad0${tags}\\p1}${path}{\\p0}`;
  return [
    at(2, "\\1c&H0F0C0B&\\1a&H48&", x - r, y - r, ring),
    at(3, "\\1c&HFFFFFF&", x - gap / 2 - bw, y - bh / 2, `${bar(0)} ${bar(bw + gap)}`),
  ];
}

/** The corner box: where it sits and how big, by frame. On the wide frame,
 *  top left (the source line is top right, the graphs on the right, the
 *  captions low); on the vertical, inside the video's top right corner,
 *  over the room behind the speaker (the headline sits above the video and
 *  the captions below it; a graph card hides it). */
export const PIP = {
  wide: { x: 28, y: 28, w: 192, h: 240, border: 4, r: 16 },
  vertical: { x: 1080 - 36 - 184, y: 600 + 24, w: 184, h: 230, border: 5, r: 18 },
} as const;

/** Crop to a w:h frame around the face (a little above the middle). */
const faceCrop = (w: number, h: number) =>
  `crop='if(gt(a,${w}/${h}),ih*${w}/${h},iw)':'if(gt(a,${w}/${h}),ih,iw*${h}/${w})':(iw-ow)/2:(ih-oh)*0.35`;

/** Rounded corners as an alpha mask, for geq on a yuva frame. */
const roundMask = (r: number) =>
  `if(gt(abs(X-W/2),W/2-${r})*gt(abs(Y-H/2),H/2-${r})*gt(hypot(abs(X-W/2)-(W/2-${r}),abs(Y-H/2)-(H/2-${r})),${r}),0,255)`;

/** The windows, in the piece's own seconds, as an overlay enable. */
export function shownExpr(p: CommentaryPart): string | null {
  const ws = (p.hide ?? [])
    .map(([a, b]) => [Math.max(0, a - p.from), Math.min(p.to - p.from, b - p.from)] as const)
    .filter(([a, b]) => b > a + 0.05);
  if (!ws.length) return null;
  return `not(${ws.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join("+")})`;
}

/** The ffmpeg inputs for the pieces, and for each piece the index of its own
 *  input and of its camera box or frozen clip, if it has one. */
export function commentaryInputs(req: CommentaryRequest): {
  args: string[];
  idx: Array<{ main: number; extra: number | null }>;
} {
  const args: string[] = [];
  const idx: Array<{ main: number; extra: number | null }> = [];
  let n = 0;
  const add = (ss: number, t: number, url: string) => {
    args.push("-ss", ss.toFixed(2), "-t", t.toFixed(2), "-i", url);
    return n++;
  };
  // One frame, held by the filter: a picture has no place to seek to.
  const addPicture = (url: string) => {
    args.push("-i", url);
    return n++;
  };
  for (const p of req.parts) {
    const dur = p.to - p.from;
    const main = add(p.from, dur, p.url);
    const extra = p.voice
      ? add(p.voice.from, dur, p.voice.url)
      : p.cam
        ? add(p.cam.from, dur, p.cam.url)
        : p.picture
          ? addPicture(p.picture)
          : p.still
            ? add(p.still.at, 1, p.still.url)
            : null;
    idx.push({ main, extra });
  }
  return { args, idx };
}

/** Each piece fitted to the frame: the clip's own cut scaled, with the
 *  camera in a corner box if asked; a take cropped around the face to fill
 *  it, or, split, beside the clip frozen where it stopped. */
export function partVideo(
  p: CommentaryPart,
  i: number,
  tall: boolean,
  main: number,
  extra: number | null,
  /** His camera records in HDR, as phones do unless told not to: brought to
   *  the range every screen shows, or it looks washed out. */
  hdr = false,
): string {
  const tone = hdr ? TO_SDR : "";
  const [w, h] = tall ? [1080, 1920] : [1280, 720];
  const dur = (p.to - p.from).toFixed(2);
  const tail = "setsar=1,fps=30,format=yuv420p";
  if (p.kind === "over") {
    // Footage under his voice: fitted on the wide frame; on the vertical,
    // across the middle over a blurred, darkened copy of itself.
    const pick = p.from_tall ? TALL_PICTURE : "";
    if (!tall)
      return `[${main}:v:0]${pick}scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,${tail}[v${i}]`;
    return (
      `[${main}:v:0]${pick}split[o${i}a][o${i}b];` +
      `[o${i}a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:2,eq=brightness=-0.3:saturation=0.7[ob${i}];` +
      `[o${i}b]scale=${w}:-2[of${i}];` +
      `[ob${i}][of${i}]overlay=0:(H-h)/2,${tail}[v${i}]`
    );
  }
  if (p.kind === "clip") {
    const fit = `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`;
    if (extra === null) return `[${main}:v:0]${fit},${tail}[v${i}]`;
    if (p.above && tall) {
      const top = SPLIT_TALL.playing;
      return (
        `[${main}:v:0]${fit},crop=${w}:${h - top}:0:${p.clip_y ?? SPLIT_TALL.clipY},${tail}[b${i}];` +
        `[${extra}:v:0]${faceCrop(w, top)},scale=${w}:${top},${tone}${tail},tpad=stop_mode=clone:stop_duration=2,trim=duration=${dur},setpts=PTS-STARTPTS[p${i}];` +
        `[p${i}][b${i}]vstack=inputs=2,trim=duration=${dur},setpts=PTS-STARTPTS,${tail}[v${i}]`
      );
    }
    const b = tall ? PIP.vertical : PIP.wide;
    const shown = shownExpr(p);
    return (
      `[${main}:v:0]${fit},${tail}[b${i}];` +
      `[${extra}:v:0]${faceCrop(b.w, b.h)},scale=${b.w}:${b.h},${tone}setsar=1,fps=30,` +
      `pad=${b.w + 2 * b.border}:${b.h + 2 * b.border}:${b.border}:${b.border}:white,format=yuva420p,` +
      `geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='${roundMask(b.r)}'[p${i}];` +
      `[b${i}][p${i}]overlay=${b.x}:${b.y}:eof_action=repeat${shown ? `:enable='${shown}'` : ""},trim=duration=${dur},setpts=PTS-STARTPTS,format=yuv420p[v${i}]`
    );
  }
  // A picture: whole, over a blurred copy of itself where its shape is not the
  // frame's, drawn half as large again so the slow push in does not shake.
  if (p.picture && extra !== null) {
    const frames = Math.max(1, Math.round((p.to - p.from) * 30));
    const [at, of] = [p.held?.at ?? 0, p.held?.of ?? p.to - p.from];
    const [w2, h2] = [w * 1.5, h * 1.5];
    return (
      `[${extra}:v:0]trim=end_frame=1,setpts=PTS-STARTPTS,format=yuv420p,split[s${i}a][s${i}b];` +
      `[s${i}a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:2,eq=brightness=-0.3:saturation=0.7,scale=${w2}:${h2}[sb${i}];` +
      `[s${i}b]scale=${w2}:${h2}:force_original_aspect_ratio=decrease[sf${i}];` +
      `[sb${i}][sf${i}]overlay=(W-w)/2:(H-h)/2,setsar=1,zoompan=z='1+0.05*(on+${Math.round(at * 30)})/${Math.max(1, Math.round(of * 30))}':d=${frames}:x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':s=${w}x${h}:fps=30,trim=duration=${dur},setpts=PTS-STARTPTS,${tail}[v${i}]`
    );
  }
  // His voice alone with nothing behind it: a dark ground, for a card, a chart
  // or his words.
  if (p.audio_only && extra === null)
    return `color=c=0x0f1216:s=${w}x${h}:r=30:d=${dur},${tail}[v${i}]`;
  if (extra === null) return `[${main}:v:0]${faceCrop(w, h)},scale=${w}:${h},${tone}${tail}[v${i}]`;
  // Voice only: the clip frozen where it stopped, fitted over a blurred copy
  // and dimmed, for as long as he speaks (the sound is his take's).
  if (p.audio_only)
    return (
      `[${extra}:v:0]${pictureOf(p.still)}trim=end_frame=1,setpts=PTS-STARTPTS,split[s${i}a][s${i}b];` +
      `[s${i}a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:2,eq=brightness=-0.3:saturation=0.7[sb${i}];` +
      `[s${i}b]scale=${w}:${h}:force_original_aspect_ratio=decrease,eq=brightness=-0.22:saturation=0.8[sf${i}];` +
      `[sb${i}][sf${i}]overlay=(W-w)/2:(H-h)/2,setsar=1,loop=loop=-1:size=1,setpts=N/30/TB,trim=duration=${dur},format=yuv420p[v${i}]`
    );
  // Split: the clip stopped on one side (fitted over a blurred copy of
  // itself, a little dimmed), him on the other: beside it on the wide frame,
  // above it on the vertical. Where the clip has just stopped, its picture
  // moves from where it was playing to its place and he comes in with it
  // (SLIDE_S); a take that goes on from the one before starts in place.
  const e = p.goes_on ? "1" : `(1-pow(1-min(t/${SLIDE_S},1),3))`;
  const ground =
    `[${extra}:v:0]${pictureOf(p.still)}trim=end_frame=1,setpts=PTS-STARTPTS,split[s${i}a][s${i}b];` +
    `[s${i}a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:2,eq=brightness=-0.3:saturation=0.7,setsar=1,loop=loop=-1:size=1,setpts=N/30/TB,trim=duration=${dur},format=yuv420p[sb${i}];`;
  const still = "eq=brightness=-0.08:saturation=0.85,setsar=1,loop=loop=-1:size=1,setpts=N/30/TB";
  if (tall) {
    const y = p.was_above ? SPLIT_TALL.playing : SPLIT_TALL.clipY;
    const rise = p.was_above ? SPLIT_TALL.me - SPLIT_TALL.playing : SPLIT_TALL.me;
    return `${ground}[s${i}b]scale=${w}:-2,${still}[sf${i}];[sb${i}][sf${i}]overlay=0:'${y}+${SPLIT_TALL.me - y}*${e}':shortest=1[st${i}];[${main}:v:0]${faceCrop(w, SPLIT_TALL.me)},scale=${w}:${SPLIT_TALL.me},${tone}${tail}[me${i}];[st${i}][me${i}]overlay=0:'${rise}*(${e}-1)':eof_action=repeat,${tail}[v${i}]`;
  }
  const mw = w - SPLIT_W;
  return `${ground}[s${i}b]${still},scale=w='trunc((${w}-${mw}*${e})/2)*2':h=-2:eval=frame[sf${i}];[sb${i}][sf${i}]overlay=0:(H-h)/2:shortest=1[st${i}];[${main}:v:0]${faceCrop(mw, h)},scale=${mw}:${h},${tone}${tail}[me${i}];[st${i}][me${i}]overlay='${w}-${mw}*${e}':0:eof_action=repeat,${tail}[v${i}]`;
}

/** Each piece's sound at one loudness, with a short fade at each cut. */
function partAudio(p: CommentaryPart, i: number, main: number, extra: number | null): string {
  const dur = p.to - p.from;
  const voice = p.kind === "clip" ? "" : "highpass=f=80,";
  const from = p.kind === "over" && extra !== null ? extra : main;
  return `[${from}:a:0]${voice}loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo,afade=t=in:d=0.06,afade=t=out:st=${Math.max(0, dur - 0.08).toFixed(2)}:d=0.08[a${i}]`;
}

export function commentaryArgs(
  req: CommentaryRequest,
  out: string,
  assPath: string,
  hdr: ReadonlySet<string> = new Set(),
): string[] {
  const tall = req.layout === "vertical";
  const { args: inputs, idx } = commentaryInputs(req);
  const n = req.parts.length;
  const each = req.parts
    .map((p, i) => {
      const at = idx[i] ?? { main: i, extra: null };
      const his = p.cam?.url ?? (p.kind === "me" ? p.url : "");
      return `${partVideo(p, i, tall, at.main, at.extra, hdr.has(his))};${partAudio(p, i, at.main, at.extra)}`;
    })
    .join(";");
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

/** Which of his recordings are in HDR. */
export async function hdrOf(urls: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const url of new Set(urls)) {
    const got = await new Promise<string>((done) =>
      execFile(
        "ffprobe",
        [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=color_transfer",
          "-of",
          "csv=p=0",
          url,
        ],
        { timeout: 60_000 },
        (_e, text) => done(String(text ?? "")),
      ),
    );
    if (/arib-std-b67|smpte2084/.test(got)) out.add(url);
  }
  return out;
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
    const his = req.parts.flatMap((p) =>
      p.cam ? [p.cam.url] : p.kind === "me" && !p.audio_only ? [p.url] : [],
    );
    const err = await run("ffmpeg", commentaryArgs(req, out, assPath, await hdrOf(his)));
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, mp4: await readFile(out), ms: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
