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
import { C_PATH, DOT, assDrawing, assText, assTime, circle } from "./ass.js";
import { type Fit, phraseCues, subtitleLines } from "./subtitles.js";

/** The captions' fit on each frame (Geist SemiBold, 44 wide, 60 tall). */
export const WIDE_FIT: Fit = { size: 44, weight: 600, px: 1040 };
export const TALL_FIT: Fit = { size: 60, weight: 600, px: 940 };
import {
  LOOK_STYLE,
  TALL,
  captionLines,
  captionTags,
  clampLines,
  endEvents,
  hookEvents,
  overlayEvents as lookOverlay,
  receiptEvents,
  washEvents,
} from "./look.js";

export { assDrawing, assTime };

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
  /** A shorter fade, when the next sentence comes soon after the last word. */
  fade_s?: number;
}

/** How long the end card holds (2026-12-09). */
export const END_CARD_S = 1.6;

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

/** A card's events from t (2026-12-09, the site's look): a white card on the
 *  wash with the kicker in cobalt, the words large and who under them, the
 *  mark in its corner. The wash itself is drawn once by buildAss. */
export function cardEvents(t: number, c: Card): string[] {
  return receiptEvents(t, c);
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
    ...(b.end_card === true ? { end_card: true } : {}),
    ...fadeOf(b.fade_s),
  };
}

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

/** One overlay's events: a white card on the right third (look.ts). */
export function overlayEvents(o: Overlay): string[] {
  return lookOverlay(o);
}

/** Caption lines tidied before they are drawn (2026-12-08, the author found
 *  lines starting with a comma and lines stacking): the on-screen speaker
 *  label and stray marks off the front, a leading comma or full stop gone,
 *  no space before punctuation, and each line ended before the next begins,
 *  so two never show at once. The words themselves are left as captioned. */
export function tidyCues(cues: Cue[]): Array<Cue & { brk?: boolean }> {
  const out = cues
    .map((c) => {
      let brk = c.text.includes(">>");
      const text = c.text
        // A label after a turn mark: ">> Rt. Hon. Mark Carney: Mr. Speaker…"
        .replace(/>>\s*([^:>]{2,120}):\s*/g, (_m, lab: string) =>
          isLabel(lab, true) ? " " : ` ${lab}: `,
        )
        .replace(/>>/g, " ")
        .replace(/^\s*([^:]{2,120}):\s*/, (m, lab: string) => {
          if (!isLabel(lab, false)) return m;
          brk = true;
          return "";
        })
        .replace(/^[\s,.;:—–-]+/, "")
        .replace(/\s+([,.;:?!])/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
      return { ...c, text, ...(brk ? { brk } : {}) };
    })
    .filter((c) => c.text && /[a-z0-9$]/i.test(c.text))
    .sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < out.length; i++) {
    const c = out[i] as Cue;
    const next = out[i + 1];
    if (next && c.t1 > next.t0 - 0.04) c.t1 = Math.max(c.t0 + 0.3, next.t0 - 0.04);
  }
  return out.filter((c) => c.t1 > c.t0);
}

/** Words a speaker's label opens with in the captions (the House, the
 *  Senate, the Fed's transcript and the UN's turns). */
const TITLES =
  /^(?:the\s+)?(?:rt\.?|right|hon\.?|honourable|senator|chairman|chair|speaker|president|representative|minister|mr\.?|mrs\.?|ms\.?|dr\.?|voice)\b/i;

/** Whether text before a colon is a speaker's label: a few words, each a
 *  name or title (capitalised, or "of", "the" and the like, or a role in
 *  brackets), opening with a title unless it follows a turn mark. */
export function isLabel(lab: string, afterTurn: boolean): boolean {
  const s = lab.trim();
  if (!afterTurn && !TITLES.test(s)) return false;
  const words = s
    .replace(/\([^)]*\)/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length || words.length > 8) return false;
  return words.every(
    (w) => /^[A-Z(]/.test(w) || /^(of|the|de|du|la|le|for|and|in|on|des|et|van|von)$/.test(w),
  );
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
/** How long a chapter's title stays at the start of its part. */
export const CHAPTER_S = 3.2;
/** A part of a long cut and its title, by its start on the joined time. */
export interface Chapter {
  t: number;
  title: string;
}

/** Chapters as sent: real titles inside the cut, in order, at most 16. */
export function validChapters(v: unknown, total: number): Chapter[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((c) => ({
      t: Number((c as Chapter)?.t),
      title: String((c as Chapter)?.title ?? "")
        .trim()
        .slice(0, 120),
    }))
    .filter((c) => Number.isFinite(c.t) && c.t >= 0 && c.t < total - 1 && c.title)
    .sort((a, b) => a.t - b.t)
    .slice(0, 16);
}

/** The end card on a 1280×720 frame from t: the logomark and canopticon.com
 *  on the wash over the held last frame (look.ts). The wash is drawn by
 *  buildAss, under the cards and the end card together. */
export function endCardEvents(t: number): string[] {
  return endEvents(t, END_CARD_S + 0.5);
}

/** A part named by its date ("Then: 1 March 2022", "Now: …"), which the
 *  source line carries while it plays; a story's heading (This week in
 *  Parliament) is only the card. */
export const datedPart = (c: Chapter) => /^(then|now)\b/i.test(c.title);

/** An ASS file for 1280×720 (2026-12-09, the site's look): the captions in
 *  white Geist with a dark outline, set above ParlVU's lower-third band; the
 *  source alone, small, top right (no logo over the footage: the author
 *  wanted it only at the end); the headline on a white card for the first
 *  seconds; graphics on white cards; and after the clip, on a soft wash over
 *  the held last frame, the receipt cards and the end card with the logo. */
export function buildAss(
  cues: Cue[],
  opts: {
    source?: string;
    duration?: number;
    title?: string;
    endCard?: boolean;
    cards?: Card[];
    overlays?: Overlay[];
    chapters?: Chapter[];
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
Style: Cap,Geist,44,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,60,60,205,1
Style: Src,Geist,16,&H30FFFFFF,&H00FFFFFF,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,0,1,9,44,44,32,1
${LOOK_STYLE}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const total = opts.duration ?? Math.max(0, ...cues.map((c) => c.t1));
  const cards = opts.cards ?? [];
  const held = opts.endCard || cards.length > 0;
  const end = Math.max(1, held ? total : total + 1);
  const lines = phraseCues(tidyCues(cues), WIDE_FIT).map(
    (c) =>
      `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,{${captionTags()}}${(subtitleLines(c.text, WIDE_FIT) ?? captionLines(c.text, 44, 600, 1040)).map(assText).join("\\N")}`,
  );
  // Top right: the House's crest sits top left in ParlVU's picture.
  // A cut with dated parts (said then, said now) names the part on screen
  // in the source line for as long as it plays.
  const parts = (opts.chapters ?? []).filter(datedPart).sort((a, b) => a.t - b.t);
  const src: string[] = [];
  if (opts.source) {
    const cuts = [0, ...parts.map((c) => c.t).filter((t) => t > 0.5 && t < end - 0.5), end];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const x = cuts[i] as number;
      const ch = [...parts].reverse().find((c) => c.t <= x + 0.5);
      const label = ch
        ? `${opts.source}, ${ch.title.charAt(0).toLowerCase()}${ch.title.slice(1)}`
        : opts.source;
      src.push(
        `Dialogue: 0,${assTime(x)},${assTime(cuts[i + 1] as number)},Src,,0,0,0,,Source: ${assText(label)}`,
      );
    }
  }
  // The headline over the first seconds (2026-12-09): X plays a clip muted,
  // and its first frame decides whether anyone stops.
  const hook = opts.title ? hookEvents(opts.title, Math.min(HOOK_S, Math.max(1, total - 0.5))) : [];
  // Chapters (2026-12-10): each part of a long cut opens on its own title,
  // the same card, after the headline's seconds when they would meet.
  for (const ch of opts.chapters ?? []) {
    const t0 = opts.title && ch.t < HOOK_S + 0.2 ? HOOK_S + 0.2 : ch.t;
    const t1 = Math.min(t0 + CHAPTER_S, total - 0.3);
    if (t1 > t0 + 1) hook.push(...hookEvents(ch.title, t1, t0));
  }
  // Receipt cards follow the clip, one after another, then the end card,
  // all on one wash over the held frame.
  const cardLines: string[] = [];
  let at = total;
  for (const c of cards) {
    cardLines.push(...cardEvents(at, c));
    at += c.seconds;
  }
  const endLines = opts.endCard ? endCardEvents(at) : [];
  const wash = held ? washEvents(total, at + (opts.endCard ? END_CARD_S + 0.5 : 0.5)) : [];
  const ovl = (opts.overlays ?? []).flatMap(overlayEvents);
  return `${head}${[...lines, ...src, ...hook, ...ovl, ...wash, ...cardLines, ...endLines].join("\n")}\n`;
}

/** The close-up's places (2026-12-16): the headline ends at headBottom, a
 *  graphic starts at graphY, the captions start at capTop (below a face
 *  framed in the upper middle, above TikTok's and Shorts' buttons). */
export const CLOSEUP = { headBottom: 470, graphY: 230, capTop: 1290 } as const;

/** Where the video sits in the vertical frame: 1080 wide, 608 tall. */
export const VERTICAL = { w: 1080, h: 1920, videoY: 600, videoH: 608 } as const;

/** The vertical layout's ASS (2026-12-09, the site's look): the source and
 *  the headline above the video, in Geist, resting on it; the captions large
 *  below it. A graphic takes the headline's place while it shows, as a white
 *  card resting on the video. After the clip, on a wash over the held frame,
 *  the receipt cards and the sign-off with the logo. No logo before that. */
export function buildVerticalAss(
  cues: Cue[],
  title: string,
  duration: number,
  source = "",
  opts: {
    endCard?: boolean;
    cards?: Card[];
    overlays?: Overlay[];
    chapters?: Chapter[];
    closeup?: boolean;
  } = {},
): string {
  const { w, videoY, videoH } = VERTICAL;
  // The close-up fills the frame: the captions sit below the face, clear
  // of the platforms' buttons, and the headline at the top.
  const capTop = opts.closeup ? CLOSEUP.capTop : videoY + videoH + 70;
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: ${w}
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Geist,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,8,60,60,${capTop},1
${LOOK_STYLE}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const cards = opts.cards ?? [];
  const overlays = (opts.overlays ?? []).filter((o) => o.t0 < duration);
  const ev: string[] = [];
  for (const c of phraseCues(tidyCues(cues), TALL_FIT))
    ev.push(
      `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,{${captionTags(1.36)}}${(subtitleLines(c.text, TALL_FIT) ?? captionLines(c.text, 60, 600, 940)).map(assText).join("\\N")}`,
    );
  // The headline and the source over the video, except while a graphic shows.
  const shown: Array<[number, number]> = [];
  let from = 0;
  for (const o of [...overlays].sort((a, b) => a.t0 - b.t0)) {
    if (o.t0 - 0.15 > from + 0.5) shown.push([from, o.t0 - 0.15]);
    from = Math.max(from, o.t1 + 0.1);
  }
  if (duration > from + 0.5) shown.push([from, duration]);
  // Chapters (2026-12-10, said then, said now): the small line over the
  // video names each part for as long as it plays ("House of Commons, then:
  // 1 March 2022"), so a viewer always knows which date is on screen.
  const chapters = (opts.chapters ?? []).filter(datedPart).sort((a, b) => a.t - b.t);
  const pieces: Array<[number, number, string]> = [];
  for (const [a, b] of shown) {
    const cuts = [a, ...chapters.map((c) => c.t).filter((t) => t > a + 0.5 && t < b - 0.5), b];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const x = cuts[i] as number;
      const ch = [...chapters].reverse().find((c) => c.t <= x + 0.5);
      const label = ch
        ? source
          ? `${source}, ${ch.title.charAt(0).toLowerCase()}${ch.title.slice(1)}`
          : ch.title
        : source;
      pieces.push([x, cuts[i + 1] as number, label]);
    }
  }
  for (const [a, b, label] of pieces)
    ev.push(
      ...verticalHeadEvents(
        title,
        label,
        a,
        b,
        a === 0,
        opts.closeup ? CLOSEUP.headBottom : videoY - 44,
        !!opts.closeup,
      ),
    );
  for (const o of overlays)
    ev.push(
      ...lookOverlay(o, {
        x: 54,
        // Resting on the video's top edge, overlapping it a little: the
        // card is drawn larger than on the wide frame so it reads on a phone.
        y: opts.closeup ? CLOSEUP.graphY : videoY + 40,
        w: w - 108,
        k: 1.65,
        bottom: true,
        from: "below",
      }),
    );
  // After the clip: the receipt cards, then the sign-off, on one wash.
  let at = duration;
  const held = opts.endCard || cards.length > 0;
  for (const c of cards) {
    ev.push(...receiptEvents(at, c, TALL));
    at += c.seconds;
  }
  if (opts.endCard) ev.push(...endEvents(at, END_CARD_S + 0.5, TALL));
  if (held) ev.push(...washEvents(duration, at + (opts.endCard ? END_CARD_S + 0.5 : 0.5), TALL));
  return `${head}${ev.join("\n")}\n`;
}

/** The source, small, then the headline in white, the block resting just
 *  above the video, from a to b. */
function verticalHeadEvents(
  title: string,
  source: string,
  a: number,
  b: number,
  first: boolean,
  bottom: number = VERTICAL.videoY - 44,
  glow = false,
): string[] {
  const { w } = VERTICAL;
  const fade = `\\fad(${first ? 0 : 260},220)`;
  const size = 60;
  const lh = 70;
  const max = w - 140;
  const lines = title ? clampLines(captionLines(title, size, 700, max), 4, size, 700, max) : [];
  const out: string[] = [];
  // Over the footage itself (the close-up) the words carry the captions'
  // soft glow so they read on a white shirt or a bright wall.
  const shadow = glow ? "\\bord5\\3c&H000000&\\3a&H50&\\blur12\\shad0" : "\\bord0\\shad0\\blur0";
  let y = bottom - lines.length * lh;
  if (source) {
    out.push(
      `Dialogue: 1,${assTime(a)},${assTime(b)},Look,,0,0,0,,{\\an1\\pos(70,${y - 14})${fade}\\fnGeist\\fs30\\b500\\1c&HFFFFFF&\\1a&H50&${shadow}}${assText(source)}`,
    );
  }
  for (const l of lines) {
    out.push(
      `Dialogue: 1,${assTime(a)},${assTime(b)},Look,,0,0,0,,{\\an7\\pos(70,${y})${fade}\\fnGeist\\fs${size}\\b700\\1c&HFFFFFF&${shadow}\\fsp-0.6}${assText(l)}`,
    );
    y += lh;
  }
  return out;
}

/** Seconds the sound fades out over at the end of the speech (2026-12-18,
 *  the author: clips stopped dead and jumped to the logo; "let it breathe"). */
export const FADE_OUT_S = 0.7;

/** A fade asked for, kept between a click-free 0.1 s and the usual. */
export const fadeOf = (x: unknown): { fade_s?: number } =>
  typeof x === "number" && Number.isFinite(x) && x < FADE_OUT_S ? { fade_s: Math.max(0.1, x) } : {};

/** Every clip at one loudness (2026-12-28): a quiet room had come out 14 LU
 *  under a news studio, so its clip could hardly be heard on a phone. The
 *  layout is named because the container's ffmpeg (5.1) cannot carry one from
 *  the resampler to the fade, and every cut fails; newer ones can. */
export const EVEN_SOUND =
  "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo";

/** The sound's filter: a fade over the speech's last FADE_OUT_S seconds,
 *  then silence for whatever is held after it. `speech` is the cut's length
 *  before anything is held. */
export function endAudio(speech: number, held: number, fadeS = FADE_OUT_S): string {
  const st = Math.max(0, speech - fadeS);
  const fade = `${EVEN_SOUND},afade=t=out:st=${st.toFixed(2)}:d=${fadeS}`;
  return held ? `${fade},apad=pad_dur=${held}` : fade;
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
    "-af",
    endAudio(req.duration_s, req.end_card ? END_CARD_S : 0, req.fade_s),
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
  const held = req.end_card ? END_CARD_S : 0;
  const graph = [
    `[0:v]${held ? `tpad=stop_mode=clone:stop_duration=${held}` : "null"},split[s1][s2]`,
    `[s1]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=36:2,eq=brightness=-0.32:saturation=0.75[bg]`,
    `[s2]scale=${w}:-2,setsar=1[fg]`,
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
    "-af",
    endAudio(req.duration_s, held, req.fade_s),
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
  /** `keep` is filled in by the cutter when `tighten` is set: the parts of
   *  the stretch kept, in its own seconds, its long pauses shortened. */
  segments: Array<{
    start_s: number;
    duration_s: number;
    url?: string;
    keep?: Array<[number, number]>;
  }>;
  cues: Cue[];
  /** "closeup" (2026-12-16): a true 9:16 crop on the speaker, filling the
   *  frame, the headline at the top and the captions below the face. */
  layout: "wide" | "vertical" | "closeup";
  /** Where the speaker stands across the frame, 0 (left) to 1 (right). */
  focus_x?: number;
  /** Shorten pauses over PAUSE_MIN_S to PAUSE_KEEP_S (2026-12-16). Only
   *  silence is taken out; every word stays, at its own speed. */
  tighten?: boolean;
  title?: string;
  source?: string;
  end_card?: boolean;
  fade_s?: number;
  cards?: Card[];
  overlays?: Overlay[];
  chapters?: Chapter[];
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
  const overlays = validOverlays(b.overlays, total);
  const chapters = validChapters(b.chapters, total);
  return {
    url: b.url,
    ...(chapters.length ? { chapters } : {}),
    ...(cards ? { cards } : {}),
    ...(overlays.length ? { overlays } : {}),
    segments,
    cues,
    layout: b.layout === "vertical" || b.layout === "closeup" ? b.layout : "wide",
    ...(b.layout === "closeup"
      ? { focus_x: Math.min(1, Math.max(0, Number.isFinite(b.focus_x) ? Number(b.focus_x) : 0.5)) }
      : {}),
    ...(b.tighten === true ? { tighten: true } : {}),
    ...(title ? { title } : {}),
    ...(source ? { source } : {}),
    ...(b.end_card === true ? { end_card: true } : {}),
    ...fadeOf(b.fade_s),
  };
}

/** Pauses (2026-12-16): a silence of PAUSE_MIN_S or more inside a stretch is
 *  cut down to PAUSE_KEEP_S, half left after the last word and half before
 *  the next, so no word is touched and the speech keeps its breath. */
export const PAUSE_MIN_S = 0.7;
export const PAUSE_KEEP_S = 0.3;
/** Quieter than this counts as silence: the room's hum, not a voice. */
export const SILENCE_DB = -32;

/** ffmpeg's silencedetect lines, as [start, end] in the stretch's seconds. */
export function parseSilences(stderr: string, duration: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let open: number | null = null;
  for (const line of stderr.split("\n")) {
    const a = /silence_start: (-?[\d.]+)/.exec(line);
    if (a) open = Math.max(0, Number(a[1]));
    const b = /silence_end: ([\d.]+)/.exec(line);
    if (b && open !== null) {
      out.push([open, Number(b[1])]);
      open = null;
    }
  }
  if (open !== null) out.push([open, duration]);
  return out;
}

/** The parts of a stretch to keep: everything but the middle of each long
 *  pause. A pause at either end is left as cut (the cut already chose its
 *  first and last words). */
export function keepParts(
  silences: Array<[number, number]>,
  duration: number,
): Array<[number, number]> {
  const keep: Array<[number, number]> = [];
  let from = 0;
  for (const [a, b] of silences) {
    if (a < 0.2 || b > duration - 0.2 || b - a < PAUSE_MIN_S) continue;
    const cutFrom = a + PAUSE_KEEP_S / 2;
    const cutTo = b - PAUSE_KEEP_S / 2;
    if (cutFrom <= from) continue;
    keep.push([from, cutFrom]);
    from = cutTo;
  }
  keep.push([from, duration]);
  return keep.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
}

/** What was taken out, on the joined timeline, in order. */
export function removedSpans(segments: MultiRequest["segments"]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let at = 0;
  for (const g of segments) {
    let prev = 0;
    for (const [a, b] of g.keep ?? [[0, g.duration_s]]) {
      if (a > prev) out.push([at + prev, at + a]);
      prev = b;
    }
    at += g.duration_s;
  }
  return out;
}

/** A moment on the joined timeline, moved to where it falls once the pauses
 *  are shortened; a moment inside a removed span goes to its start. */
export function remapTime(t: number, removed: Array<[number, number]>): number {
  let less = 0;
  for (const [a, b] of removed) {
    if (t >= b) less += b - a;
    else if (t > a) less += t - a;
  }
  return Math.round((t - less) * 1000) / 1000;
}

/** The request on the shortened timeline: captions, graphics and chapters
 *  moved, and the total. */
export function tightened(req: MultiRequest): {
  req: MultiRequest;
  total: number;
  removed: number;
} {
  const spans = removedSpans(req.segments);
  const full = req.segments.reduce((n, x) => n + x.duration_s, 0);
  const removed = spans.reduce((n, [a, b]) => n + (b - a), 0);
  if (!spans.length) return { req, total: full, removed: 0 };
  const m = (t: number) => remapTime(t, spans);
  return {
    req: {
      ...req,
      cues: req.cues.map((c) => ({ ...c, t0: m(c.t0), t1: m(c.t1) })).filter((c) => c.t1 > c.t0),
      ...(req.overlays
        ? { overlays: req.overlays.map((o) => ({ ...o, t0: m(o.t0), t1: m(o.t1) })) }
        : {}),
      ...(req.chapters ? { chapters: req.chapters.map((c) => ({ ...c, t: m(c.t) })) } : {}),
    },
    total: Math.round((full - removed) * 1000) / 1000,
    removed: Math.round(removed * 1000) / 1000,
  };
}

/** The close-up's frame: a 9:16 window 608 wide on the 1920×1080 joined
 *  picture, centred on the speaker and kept inside it. */
export function closeupX(focus = 0.5): number {
  const x = Math.round(focus * 1920 - 304);
  return Math.min(1920 - 608, Math.max(0, x - (x % 2)));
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
  // can be joined; a close-up to 1920×1080, so its crop keeps what a
  // 1080p recording has.
  const [fw, fh] = req.layout === "closeup" ? [1920, 1080] : [1280, 720];
  const each = req.segments
    .map((g, i) => {
      const parts = g.keep && g.keep.length > 1 ? g.keep : null;
      const sel = parts
        ? parts.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join("+")
        : "";
      const vsel = sel ? `,select='${sel}',setpts=N/30/TB` : "";
      const asel = sel ? `aselect='${sel}',asetpts=N/SR/TB,` : "";
      return `[${i}:v:0]fps=30${vsel},scale=${fw}:${fh}:force_original_aspect_ratio=decrease,pad=${fw}:${fh}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v${i}];[${i}:a:0]${asel}aresample=44100,aformat=channel_layouts=stereo[a${i}]`;
    })
    .join(";");
  const joined = `${req.segments.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[cv][ca]`;
  const subs = assPath ? `,subtitles=${assPath}` : "";
  const { w, h, videoY } = VERTICAL;
  const hold = heldFor(req) ? `tpad=stop_mode=clone:stop_duration=${heldFor(req)}` : "null";
  const out_ =
    req.layout === "closeup"
      ? `[cv]${hold},crop=608:1080:${closeupX(req.focus_x)}:0,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5,setsar=1${subs}[v]`
      : req.layout === "vertical"
        ? `[cv]${hold},split[c1][c2];[c1]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=36:2,eq=brightness=-0.32:saturation=0.75[bg];[c2]scale=${w}:-2,setsar=1[fg];[bg][fg]overlay=0:${videoY}${subs},setsar=1[v]`
        : `[cv]${hold}${subs}[v]`;
  // The joined length once pauses are taken out (each stretch's kept parts).
  const speech = req.segments.reduce(
    (n, g) => n + (g.keep?.length ? g.keep.reduce((m, [x, y]) => m + (y - x), 0) : g.duration_s),
    0,
  );
  const audio = `;[ca]${endAudio(speech, heldFor(req), req.fade_s)}[ca2]`;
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
    "[ca2]",
    ...ENCODE,
    out,
  ];
}

/** A stretch's silences, from its sound alone (fast: no picture is decoded). */
export async function findSilences(
  url: string,
  start: number,
  duration: number,
): Promise<Array<[number, number]>> {
  const err = await runStderr("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-ss",
    start.toFixed(2),
    "-t",
    duration.toFixed(2),
    "-i",
    url,
    "-map",
    "0:a:0",
    "-vn",
    "-af",
    `silencedetect=noise=${SILENCE_DB}dB:d=${PAUSE_MIN_S}`,
    "-f",
    "null",
    "-",
  ]);
  return parseSilences(err, duration);
}

export async function cutMulti(
  input: MultiRequest,
): Promise<
  | { ok: true; mp4: Buffer; ms: number; seconds: number; removed: number }
  | { ok: false; error: string }
> {
  let req = input;
  const dir = await mkdtemp(join(tmpdir(), "multi-"));
  const started = Date.now();
  try {
    let removed = 0;
    let total = req.segments.reduce((n, x) => n + x.duration_s, 0);
    if (req.tighten) {
      const segments = [];
      for (const g of req.segments) {
        const silences = await findSilences(g.url ?? req.url, g.start_s, g.duration_s);
        segments.push({ ...g, keep: keepParts(silences, g.duration_s) });
      }
      const t = tightened({ ...req, segments });
      req = t.req;
      total = t.total;
      removed = t.removed;
    }
    const assPath = join(dir, "c.ass");
    await writeFile(
      assPath,
      req.layout !== "wide"
        ? buildVerticalAss(req.cues, req.title ?? "", total, req.source ?? "", {
            ...(req.layout === "closeup" ? { closeup: true } : {}),
            ...(req.end_card ? { endCard: true } : {}),
            ...(req.cards ? { cards: req.cards } : {}),
            ...(req.overlays ? { overlays: req.overlays } : {}),
            ...(req.chapters ? { chapters: req.chapters } : {}),
          })
        : buildAss(req.cues, {
            duration: total,
            ...(req.source ? { source: req.source } : {}),
            ...(req.title ? { title: req.title } : {}),
            ...(req.end_card ? { endCard: true } : {}),
            ...(req.cards ? { cards: req.cards } : {}),
            ...(req.overlays ? { overlays: req.overlays } : {}),
            ...(req.chapters ? { chapters: req.chapters } : {}),
          }),
      "utf8",
    );
    const out = join(dir, "multi.mp4");
    const err = await run("ffmpeg", multiArgs(req, out, assPath));
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return {
      ok: true,
      mp4: await readFile(out),
      ms: Date.now() - started,
      seconds: total,
      removed,
    };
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
        buildVerticalAss(req.cues ?? [], req.title ?? "", req.duration_s, req.source ?? "", {
          ...(req.end_card ? { endCard: true } : {}),
        }),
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

export function run(cmd: string, args: string[]): Promise<string | null> {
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

/** Like run, but hands back everything ffmpeg wrote to stderr. */
export function runStderr(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("close", () => resolve(stderr));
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
/** The seconds asked for on a sheet: numbers in order, SHEET_MOST at most. Pure. */
export const SHEET_MOST = 40;
export function sheetTimes(raw: unknown): number[] {
  return (Array.isArray(raw) ? raw : [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0)
    .slice(0, SHEET_MOST);
}

/** Small pictures of a recording at the seconds asked for, on one sheet, in
 *  order, `across` to a row. One that cannot be read is left dark, so the
 *  others keep their places. */
export async function sheetOf(
  url: string,
  ats: number[],
  across = 6,
): Promise<{ ok: true; jpg: Buffer } | { ok: false; error: string }> {
  const dir = await mkdtemp(join(tmpdir(), "sht-"));
  const name = (i: number) => join(dir, `f${String(i).padStart(3, "0")}.jpg`);
  const fit = "scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2";
  const quiet = ["-hide_banner", "-loglevel", "error", "-y"];
  try {
    let last: string | null = null;
    let read = 0;
    const one = async (i: number) => {
      const err = await run("ffmpeg", [
        ...quiet,
        ...["-ss", (ats[i] ?? 0).toFixed(2), "-i", url, "-frames:v", "1"],
        ...["-vf", `${fit},format=yuvj420p`, "-q:v", "5", name(i)],
      ]);
      const there = await readFile(name(i)).then(
        (b) => b.length > 0,
        () => false,
      );
      if (there) read += 1;
      else {
        last = err || "no picture there";
        await run("ffmpeg", [
          ...quiet,
          ...["-f", "lavfi", "-i", "color=c=black:s=320x180", "-frames:v", "1"],
          ...["-vf", "format=yuvj420p", name(i)],
        ]);
      }
    };
    let next = 0;
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (next < ats.length) await one(next++);
      }),
    );
    if (!read) return { ok: false, error: `ffmpeg: ${last ?? "nothing read"}` };
    const out = join(dir, "sheet.jpg");
    const err = await run("ffmpeg", [
      ...quiet,
      ...["-i", join(dir, "f%03d.jpg"), "-frames:v", "1"],
      ...["-vf", `tile=${across}x${Math.ceil(ats.length / across)}:padding=4`, "-q:v", "6", out],
    ]);
    if (err) return { ok: false, error: `ffmpeg: ${err}` };
    return { ok: true, jpg: await readFile(out) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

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
