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
  /** Who the footage is from, shown small ("House of Commons"). */
  source?: string;
  /** The wide layout's end card (2026-12-09): the last frame held for
   *  END_CARD_S, darkened, with where to find the full exchange. */
  end_card?: boolean;
}

/** How long the end card holds (2026-12-09). */
export const END_CARD_S = 2.5;

/** A receipt card (2026-12-09): after the clip, the last frame held and
 *  darkened under what the record says, with who said it and when, so a
 *  clip can be set beside the statement it does not fit. Wide layout only. */
export interface Card {
  /** A short line above, "The record". */
  kicker?: string;
  /** What the record says, in a sentence; words quoted from it carry their
   *  own quotation marks. */
  quote: string;
  /** Who and when, "ISED, briefing for a Commons committee, December 2025". */
  who: string;
  seconds: number;
}

export const MAX_CARDS = 3;

/** Cards as a request carries them, checked; null when there are none. */
export function validCards(raw: unknown): Card[] | string | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.length > MAX_CARDS)
    return `cards must be a list of 1 to ${MAX_CARDS}`;
  const out: Card[] = [];
  for (const c of raw as Array<Partial<Card>>) {
    const quote = typeof c?.quote === "string" ? c.quote.trim() : "";
    const who = typeof c?.who === "string" ? c.who.trim() : "";
    const seconds = Number(c?.seconds);
    if (!quote || quote.length > 300) return "a card's quote must be 1 to 300 characters";
    if (!who || who.length > 140) return "a card's who must be 1 to 140 characters";
    if (!(seconds >= 3 && seconds <= 12)) return "a card holds for 3 to 12 seconds";
    const kicker = typeof c?.kicker === "string" ? c.kicker.trim().slice(0, 60) : "";
    out.push({ quote, who, seconds, ...(kicker ? { kicker } : {}) });
  }
  return out.length ? out : null;
}

/** How long the last frame is held past the cut: the cards, then the end card. */
export const heldFor = (r: { cards?: Card[]; end_card?: boolean }) =>
  (r.cards ?? []).reduce((n, c) => n + c.seconds, 0) + (r.end_card ? END_CARD_S : 0);

/** A card's events from t: a near-black panel over the held frame, the
 *  kicker, the words large and wrapped, who and when under them. */
export function cardEvents(t: number, c: Card): string[] {
  const t1 = t + c.seconds;
  const on = (layer: number) => `Dialogue: ${layer},${assTime(t)},${assTime(t1)},Card,,0,0,0,,`;
  return [
    `${on(4)}{\\an7\\pos(0,0)\\fad(200,0)\\bord0\\shad0\\1c&H0B0C0F&\\1a&H18&\\p1}m 0 0 l 1280 0 l 1280 720 l 0 720{\\p0}`,
    ...(c.kicker
      ? [`${on(5)}{\\an8\\pos(640,150)\\fad(200,0)\\fs26\\b0\\c&HB8B0A8&}${assText(c.kicker)}`]
      : []),
    `${on(5)}{\\an5\\pos(640,340)\\fad(200,0)\\q0}${assText(c.quote)}`,
    `${on(5)}{\\an8\\pos(640,${c.quote.length > 150 ? 560 : 520})\\fad(200,0)\\fs26\\b0\\c&HD8D8D8&}${assText(c.who)}`,
  ];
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
  const source = typeof b.source === "string" ? b.source.trim().slice(0, 60) : "";
  return {
    url: b.url,
    start_s: start,
    duration_s: dur,
    cues,
    layout,
    ...(title ? { title } : {}),
    ...(source ? { source } : {}),
  };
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

/** An on-screen graphic while someone is speaking (2026-12-09, the author:
 *  "while the speaker's talking, a graph comes up"): a few bars or one big
 *  number, in a panel on the right third so the speaker stays in view, timed
 *  by the caller to the words it answers. Wide layout only. */
export interface Overlay {
  t0: number;
  t1: number;
  kind: "bars" | "number";
  title?: string;
  /** Bars: two to four, drawn to scale; number: the first only. */
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source?: string;
}

export function validOverlays(raw: unknown, total: number): Overlay[] {
  if (!Array.isArray(raw)) return [];
  const out: Overlay[] = [];
  for (const o of raw.slice(0, 4) as Array<Partial<Overlay>>) {
    const t0 = Number(o?.t0);
    const t1 = Math.min(total, Number(o?.t1));
    if (!(t0 >= 0) || !(t1 > t0 + 1)) continue;
    const kind = o?.kind === "number" ? "number" : "bars";
    const items = (Array.isArray(o?.items) ? o.items : [])
      .filter((x) => x && typeof x.text === "string" && Number.isFinite(Number(x.value)))
      .slice(0, 4)
      .map((x) => ({
        label: String(x.label ?? "").slice(0, 34),
        value: Math.max(0, Number(x.value)),
        text: String(x.text).slice(0, 18),
        ...(x.hot ? { hot: true } : {}),
      }));
    if (!items.length || (kind === "bars" && items.length < 2)) continue;
    out.push({
      t0,
      t1,
      kind,
      items,
      ...(o?.title ? { title: String(o.title).slice(0, 44) } : {}),
      ...(o?.source ? { source: String(o.source).slice(0, 70) } : {}),
    });
  }
  return out;
}

const OV = { x: 812, y: 96, w: 428 };
const ROW = 54;

/** One overlay's events: a dark panel, a title, then the bars growing from
 *  the left (the one being spoken about in blue) or the number large. */
export function overlayEvents(o: Overlay): string[] {
  const on = (layer: number, extra = "") =>
    `Dialogue: ${layer},${assTime(o.t0)},${assTime(o.t1)},Card,,0,0,0,,{\\fad(250,250)${extra}}`;
  const rect = (w: number, h: number) => `m 0 0 l ${w} 0 l ${w} ${h} l 0 ${h}`;
  const lines: string[] = [];
  const rows = o.kind === "bars" ? o.items.length : 1;
  const h = o.kind === "bars" ? 56 + rows * ROW + (o.source ? 26 : 0) : 190 + (o.source ? 26 : 0);
  lines.push(
    `${on(6, `\\an7\\pos(${OV.x},${OV.y})\\bord0\\shad0\\1c&H0B0C0F&\\1a&H30&\\p1`)}${rect(OV.w, h)}{\\p0}`,
  );
  if (o.title)
    lines.push(
      `${on(7, `\\an7\\pos(${OV.x + 24},${OV.y + 18})\\fs22\\b0\\c&HB8B0A8&`)}${assText(o.title)}`,
    );
  if (o.kind === "number") {
    const it = o.items[0];
    if (it) {
      lines.push(
        `${on(7, `\\an7\\pos(${OV.x + 24},${OV.y + 50})\\fs68\\b1\\c&HFFFFFF&`)}${assText(it.text)}`,
        `${on(7, `\\an7\\pos(${OV.x + 24},${OV.y + 130})\\fs24\\b0\\c&HE6E6E6&\\q0`)}${assText(it.label)}`,
      );
    }
  } else {
    const max = Math.max(...o.items.map((x) => x.value), 1);
    const barMax = OV.w - 48 - 128;
    o.items.forEach((it, i) => {
      const y = OV.y + 52 + i * ROW;
      const w = Math.max(4, Math.round((it.value / max) * barMax));
      const color = it.hot ? "&HFF7D4C&" : "&HA8A09A&";
      lines.push(
        `${on(7, `\\an7\\pos(${OV.x + 24},${y})\\fs20\\b0\\c&HD8D8D8&`)}${assText(it.label)}`,
        `${on(7, `\\an7\\pos(${OV.x + 24},${y + 25})\\bord0\\shad0\\1c${color}\\fscx0\\t(${120 + i * 90},${520 + i * 90},\\fscx100)\\p1`)}${rect(w, 18)}{\\p0}`,
        `${on(7, `\\an7\\pos(${OV.x + 24 + w + 12},${y + 19})\\fs24\\b1\\c&HFFFFFF&`)}${assText(it.text)}`,
      );
    });
  }
  if (o.source)
    lines.push(
      `${on(7, `\\an1\\pos(${OV.x + 24},${OV.y + h - 10})\\fs15\\b0\\c&H9A9490&`)}${assText(o.source)}`,
    );
  return lines;
}

/** Caption lines tidied before they are drawn (2026-12-08, the author found
 *  lines starting with a comma and lines stacking): the on-screen speaker
 *  label and stray marks off the front, a leading comma or full stop gone,
 *  no space before punctuation, and each line ended before the next begins,
 *  so two never show at once. The words themselves are left as captioned. */
export function tidyCues(cues: Cue[]): Cue[] {
  const out = cues
    .map((c) => ({
      ...c,
      text: c.text
        .replace(/>>/g, " ")
        .replace(
          /^\s*(?:(?:the\s+)?(?:right\s+)?(?:hon\.?|honourable)\s+[^:]{2,60}|voice of interpreter|the speaker|the chair):\s*/i,
          "",
        )
        .replace(/^[\s,.;:—–-]+/, "")
        .replace(/\s+([,.;:?!])/g, "$1")
        .replace(/\s+/g, " ")
        .trim(),
    }))
    .filter((c) => c.text && /[a-z0-9$]/i.test(c.text))
    .sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < out.length; i++) {
    const c = out[i] as Cue;
    const next = out[i + 1];
    if (next && c.t1 > next.t0 - 0.04) c.t1 = Math.max(c.t0 + 0.3, next.t0 - 0.04);
  }
  return out.filter((c) => c.t1 > c.t0);
}

// The logomark's c, from the site's own drawing (api/src/site/mark.ts) on its
// 64-unit box: drawn as a vector so it needs no font and stays crisp.
const C_PATH =
  "M26.59 45.54Q22.37 45.54 19.23 43.86Q16.08 42.18 14.33 39.13Q12.58 36.08 12.58 32Q12.58 27.92 14.33 24.9Q16.08 21.87 19.23 20.17Q22.37 18.46 26.59 18.46Q30.34 18.46 33.31 19.78Q36.29 21.1 38.14 23.53Q39.99 25.95 40.32 29.36L30.77 29.74Q30.48 27.44 29.38 26.31Q28.27 25.18 26.59 25.18Q24.43 25.18 23.28 26.96Q22.13 28.74 22.13 32Q22.13 35.31 23.28 37.09Q24.43 38.86 26.59 38.86Q28.32 38.86 29.45 37.74Q30.58 36.61 30.77 34.16L40.32 34.45Q40.03 37.86 38.23 40.35Q36.43 42.85 33.46 44.19Q30.48 45.54 26.59 45.54Z";
const DOT = { cx: 46.62, cy: 40.45, r: 4.8 };

/** An SVG path of M, L, Q and Z, as an ASS drawing scaled by k (libass has
 *  cubic curves only, so each quadratic is raised to a cubic). */
export function assDrawing(d: string, k: number): string {
  const n = (v: number) => (Math.round(v * k * 100) / 100).toString();
  const toks = d.match(/[MLQZ]|-?\d*\.?\d+/g) ?? [];
  const out: string[] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  while (i < toks.length) {
    const c = toks[i++];
    if (c === "M" || c === "L") {
      x = Number(toks[i++]);
      y = Number(toks[i++]);
      if (c === "M") {
        sx = x;
        sy = y;
      }
      out.push(`${c === "M" ? "m" : "l"} ${n(x)} ${n(y)}`);
    } else if (c === "Q") {
      const qx = Number(toks[i++]);
      const qy = Number(toks[i++]);
      const ex = Number(toks[i++]);
      const ey = Number(toks[i++]);
      const c1x = x + (2 / 3) * (qx - x);
      const c1y = y + (2 / 3) * (qy - y);
      const c2x = ex + (2 / 3) * (qx - ex);
      const c2y = ey + (2 / 3) * (qy - ey);
      out.push(`b ${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(ex)} ${n(ey)}`);
      x = ex;
      y = ey;
    } else if (c === "Z") {
      out.push(`l ${n(sx)} ${n(sy)}`);
      x = sx;
      y = sy;
    }
  }
  return out.join(" ");
}

/** A circle as four cubic curves. */
function circle(cx: number, cy: number, r: number, k: number): string {
  const n = (v: number) => (Math.round(v * k * 100) / 100).toString();
  const m = r * 0.5523;
  return [
    `m ${n(cx + r)} ${n(cy)}`,
    `b ${n(cx + r)} ${n(cy + m)} ${n(cx + m)} ${n(cy + r)} ${n(cx)} ${n(cy + r)}`,
    `b ${n(cx - m)} ${n(cy + r)} ${n(cx - r)} ${n(cy + m)} ${n(cx - r)} ${n(cy)}`,
    `b ${n(cx - r)} ${n(cy - m)} ${n(cx - m)} ${n(cy - r)} ${n(cx)} ${n(cy - r)}`,
    `b ${n(cx + m)} ${n(cy - r)} ${n(cx + r)} ${n(cy - m)} ${n(cx + r)} ${n(cy)}`,
  ].join(" ");
}

/** The wordmark's width in Inter Bold, per unit of font size (measured). */
const WORD_W = 5.51;

/** The mark (2026-12-09, the author: "lets not make an outline just make it
 *  white"): the c and the full stop in white, drawn from the site's own
 *  outlines, then the wordmark in white, with no tile and no outline, only a
 *  soft shadow so it reads on a bright wall. `size` is the mark's box. With
 *  `anchor` "right", x is the right edge of the whole lockup. */
export function markEvents(
  x: number,
  y: number,
  size: number,
  t0: number,
  t1: number,
  style: string,
  anchor: "left" | "right" | "centre" = "left",
): string[] {
  const k = size / 64;
  const fs = Math.round(size * 0.62);
  const gap = Math.round(size * 0.92);
  const width = gap + WORD_W * fs;
  const left = Math.round(anchor === "right" ? x - width : anchor === "centre" ? x - width / 2 : x);
  // A drawing's box starts at its origin, so a zero-length line at (0, 0)
  // keeps the mark where its 64-unit box says.
  const glyph = `m 0 0 l 0 0 ${assDrawing(C_PATH, k)} ${circle(DOT.cx, DOT.cy, DOT.r, k)}`;
  const shadow = `\\bord0\\shad${Math.max(1, Math.round(size / 24))}\\4c&H000000&\\4a&H90&\\blur${(size / 24).toFixed(1)}`;
  const on = `Dialogue: 2,${assTime(t0)},${assTime(t1)},${style},,0,0,0,,`;
  return [
    `${on}{\\an7\\pos(${left},${y})${shadow}\\c&HFFFFFF&\\p1}${glyph}{\\p0}`,
    `${on}{\\an7\\pos(${left + gap},${y + Math.round(size * 0.16)})${shadow}\\fsp0\\fs${fs}\\c&HFFFFFF&}canopticon`,
  ];
}

/** How long the headline stays at the start of a wide clip. */
export const HOOK_S = 3.5;

/** The end card on a 1280×720 frame from t (the held last frame, darkened):
 *  the mark, then where the full exchange is. */
export function endCardEvents(t: number): string[] {
  const t1 = t + END_CARD_S + 0.5;
  const on = (layer: number, style: string) =>
    `Dialogue: ${layer},${assTime(t)},${assTime(t1)},${style},,0,0,0,,`;
  return [
    `${on(4, "End")}{\\an7\\pos(0,0)\\fad(250,0)\\bord0\\shad0\\1c&H0B0C0F&\\1a&H20&\\p1}m 0 0 l 1280 0 l 1280 720 l 0 720{\\p0}`,
    ...markEvents(640, 270, 52, t, t1, "End", "centre").map((e) =>
      e.replace("Dialogue: 2,", "Dialogue: 5,").replace("}", "\\fad(250,0)}"),
    ),
    `${on(5, "End")}{\\an5\\pos(640,388)\\fad(250,0)\\c&HE6E6E6&}The full exchange and its background`,
    `${on(5, "End")}{\\an5\\pos(640,440)\\fad(250,0)\\b1\\fs44}canopticon.com`,
  ];
}

/** An ASS file for 1280×720: white type with a dark outline, set above
 *  ParlVU's lower-third band (MarginV from the bottom); the mark, the
 *  wordmark and the source under them top right, small, the whole way. */
export function buildAss(
  cues: Cue[],
  opts: {
    source?: string;
    duration?: number;
    title?: string;
    endCard?: boolean;
    cards?: Card[];
    overlays?: Overlay[];
  } = {},
): string {
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,46,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,1,0,0,0,100,100,0,0,1,3.2,0,2,90,90,205,1
Style: Brand,Inter,24,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,1,0,0,0,100,100,-0.5,0,1,0,0,7,0,0,0,1
Style: Src,Inter,15,&H40FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,1,0,1,9,40,40,70,1
Style: Hook,Inter,40,&H00FFFFFF,&H00FFFFFF,&H30101010,&H00000000,1,0,0,0,100,100,-0.4,0,3,14,0,7,54,420,44,1
Style: End,Inter,30,&H00FFFFFF,&H00FFFFFF,&H00101010,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1
Style: Card,Inter,42,&H00FFFFFF,&H00FFFFFF,&H00101010,&H00000000,1,0,0,0,100,100,-0.3,0,1,0,0,5,150,150,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const total = opts.duration ?? Math.max(0, ...cues.map((c) => c.t1));
  const cards = opts.cards ?? [];
  const end = Math.max(1, opts.endCard || cards.length ? total : total + 1);
  const lines = tidyCues(cues).map(
    (c) => `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,${assText(c.text)}`,
  );
  // Top right: the House's crest sits top left in ParlVU's picture.
  const brand = opts.duration ? markEvents(1240, 30, 34, 0, end, "Brand", "right") : [];
  const src = opts.source
    ? [`Dialogue: 0,${assTime(0)},${assTime(end)},Src,,0,0,0,,Source: ${assText(opts.source)}`]
    : [];
  // The headline over the first seconds (2026-12-09): X plays a clip muted,
  // and its first frame decides whether anyone stops.
  const hook = opts.title
    ? [
        `Dialogue: 3,${assTime(0)},${assTime(Math.min(HOOK_S, Math.max(1, total - 0.5)))},Hook,,0,0,0,,{\\fad(0,350)}${assText(opts.title)}`,
      ]
    : [];
  // Receipt cards follow the clip, one after another, then the end card.
  const cardLines: string[] = [];
  let at = total;
  for (const c of cards) {
    cardLines.push(...cardEvents(at, c));
    at += c.seconds;
  }
  const ovl = (opts.overlays ?? []).flatMap(overlayEvents);
  return `${head}${[...lines, ...brand, ...src, ...hook, ...ovl, ...cardLines, ...(opts.endCard ? endCardEvents(at) : [])].join("\n")}\n`;
}

/** Where the video sits in the vertical frame: 1080 wide, 608 tall. */
export const VERTICAL = { w: 1080, h: 1920, videoY: 600, videoH: 608 } as const;

/** The vertical layout's ASS: the headline above the video, the captions
 *  large below it, and the mark (the white "c." and the wordmark) at
 *  the foot. Drawn by libass, so the container needs only Inter. */
export function buildVerticalAss(
  cues: Cue[],
  title: string,
  duration: number,
  source = "",
): string {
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
Style: Src,Inter,30,&H40FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,9,60,60,${videoY + videoH + 16},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const end = assTime(duration + 1);
  const ev: string[] = [];
  if (title) ev.push(`Dialogue: 0,${assTime(0)},${end},Head,,0,0,0,,${assText(title)}`);
  for (const c of tidyCues(cues))
    ev.push(`Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,${assText(c.text)}`);
  if (source) ev.push(`Dialogue: 0,${assTime(0)},${end},Src,,0,0,0,,Source: ${assText(source)}`);
  // The mark and the wordmark, centred together above the headline (the
  // platforms put their own buttons and captions over the foot of the frame).
  ev.push(...markEvents(Math.round(w / 2), 220, 64, 0, duration + 1, "Mark", "centre"));
  return `${head}${ev.join("\n")}\n`;
}

export function ffmpegArgs(req: ClipRequest, out: string, assPath: string | null): string[] {
  if (req.layout === "vertical") return verticalArgs(req, out, assPath);
  const vf = ["scale=-2:720", "setsar=1"];
  // The end card holds the last frame (and silence) past the cut.
  if (req.end_card) vf.push(`tpad=stop_mode=clone:stop_duration=${END_CARD_S}`);
  if (assPath) vf.push(`subtitles=${assPath}`);
  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-ss",
    req.start_s.toFixed(2),
    // The length limits what is read, so the held frame can run past it.
    "-t",
    req.duration_s.toFixed(2),
    "-i",
    req.url,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-vf",
    vf.join(","),
    ...(req.end_card ? ["-af", `apad=pad_dur=${END_CARD_S}`] : []),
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

/** A supercut (2026-12-08): several stretches, back to back, cut and joined
 *  in one encode, with one caption file on the joined timeline. A stretch may
 *  name its own recording (`url`), so one cut can join the House and the
 *  Senate; without one it is cut from `url`. */
export interface MultiRequest {
  url: string;
  segments: Array<{ start_s: number; duration_s: number; url?: string }>;
  cues: Cue[];
  layout: "wide" | "vertical";
  title?: string;
  source?: string;
  end_card?: boolean;
  cards?: Card[];
  overlays?: Overlay[];
}

export const MAX_MULTI_S = 900;
export const MAX_SEGMENTS = 16;

export function validMulti(body: unknown): MultiRequest | string {
  const b = body as Partial<MultiRequest> | null;
  if (!b || typeof b.url !== "string" || !/^https:\/\//.test(b.url)) return "url must be https";
  const segs = Array.isArray(b.segments) ? b.segments : [];
  if (!segs.length || segs.length > MAX_SEGMENTS)
    return `segments must hold 1 to ${MAX_SEGMENTS} stretches`;
  if (segs.some((x) => x?.url !== undefined && !/^https:\/\//.test(String(x.url))))
    return "a stretch's url must be https";
  const segments = segs.map((x) => ({
    start_s: Number(x?.start_s),
    duration_s: Number(x?.duration_s),
    ...(typeof x?.url === "string" && x.url !== b.url ? { url: x.url } : {}),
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
  const source = typeof b.source === "string" ? b.source.trim().slice(0, 60) : "";
  const cards = validCards(b.cards);
  if (typeof cards === "string") return cards;
  const overlays = b.layout === "vertical" ? [] : validOverlays(b.overlays, total);
  return {
    url: b.url,
    ...(cards && b.layout !== "vertical" ? { cards } : {}),
    ...(overlays.length ? { overlays } : {}),
    segments,
    cues,
    layout: b.layout === "vertical" ? "vertical" : "wide",
    ...(title ? { title } : {}),
    ...(source ? { source } : {}),
    ...(b.end_card === true && b.layout !== "vertical" ? { end_card: true } : {}),
  };
}

export function multiArgs(req: MultiRequest, out: string, assPath: string | null): string[] {
  const inputs = req.segments.flatMap((x) => [
    "-ss",
    x.start_s.toFixed(2),
    "-t",
    x.duration_s.toFixed(2),
    "-i",
    x.url ?? req.url,
  ]);
  const n = req.segments.length;
  // Every stretch is fitted to 1280×720, so recordings of different sizes
  // can be joined.
  const each = req.segments
    .map(
      (_, i) =>
        `[${i}:v:0]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${i}];[${i}:a:0]aresample=44100,aformat=channel_layouts=stereo[a${i}]`,
    )
    .join(";");
  const joined = `${req.segments.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[cv][ca]`;
  const subs = assPath ? `,subtitles=${assPath}` : "";
  const { w, h, videoY } = VERTICAL;
  const out_ =
    req.layout === "vertical"
      ? `[cv]split[c1][c2];[c1]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=36:2,eq=brightness=-0.32:saturation=0.75[bg];[c2]scale=${w}:-2,setsar=1[fg];[bg][fg]overlay=0:${videoY}${subs},setsar=1[v]`
      : `[cv]${heldFor(req) ? `tpad=stop_mode=clone:stop_duration=${heldFor(req)}` : "null"}${subs}[v]`;
  const audio =
    heldFor(req) && req.layout !== "vertical" ? `;[ca]apad=pad_dur=${heldFor(req)}[ca2]` : "";
  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    `${each};${joined};${out_}${audio}`,
    "-map",
    "[v]",
    "-map",
    audio ? "[ca2]" : "[ca]",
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
        ? buildVerticalAss(req.cues, req.title ?? "", total, req.source ?? "")
        : buildAss(req.cues, {
            duration: total,
            ...(req.source ? { source: req.source } : {}),
            ...(req.title ? { title: req.title } : {}),
            ...(req.end_card ? { endCard: true } : {}),
            ...(req.cards ? { cards: req.cards } : {}),
            ...(req.overlays ? { overlays: req.overlays } : {}),
          }),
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
        buildVerticalAss(req.cues ?? [], req.title ?? "", req.duration_s, req.source ?? ""),
        "utf8",
      );
    } else {
      assPath = join(dir, "c.ass");
      await writeFile(
        assPath,
        buildAss(req.cues ?? [], {
          duration: req.duration_s,
          ...(req.source ? { source: req.source } : {}),
          ...(req.title ? { title: req.title } : {}),
          ...(req.end_card ? { endCard: true } : {}),
        }),
        "utf8",
      );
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
