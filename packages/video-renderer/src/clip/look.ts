// The look of what a wide clip draws over the footage (2026-12-09, the author:
// "the graphs are what we brand… draw from some of the styles that we've done
// on the website"). The site's covers are a white card on a soft wash, soft
// grey marks on pale tracks, the point in cobalt, the logomark in the card's
// corner, all in Geist; so is everything here. The logo no longer sits over
// the whole clip: it is in the corner of each graphic and on the end card.
//
// Text is measured with Geist's own widths (geist-metrics.ts) so cards are
// sized to what they hold and lines wrap where they should.

import { assText, assTime, markGlyph, rrect } from "./ass.js";
import { GEIST_EXTRA, GEIST_W } from "./geist-metrics.js";

export type Weight = 500 | 600 | 700 | 900;

/** libass sizes a font so its Windows ascent and descent (976 + 262 units of
 *  Geist's 1000) fill the font size: the em is this share of it. */
const EM = 1000 / 1238;

export function textWidth(s: string, size: number, weight: Weight): number {
  const t = GEIST_W[weight];
  let u = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 63;
    if (c >= 32 && c <= 126) u += t[c - 32] ?? 600;
    else {
      const i = GEIST_EXTRA.indexOf(ch);
      u += i >= 0 ? (t[95 + i] ?? 600) : 600;
    }
  }
  return (u / 1000) * size * EM;
}

/** Words into lines no wider than max; a word longer than a line stands alone. */
export function wrapText(s: string, size: number, weight: Weight, max: number): string[] {
  const words = s.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && textWidth(next, size, weight) > max) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** At most n lines; the last ends with an ellipsis when words were left out. */
export function clampLines(lines: string[], n: number, size: number, weight: Weight, max: number) {
  if (lines.length <= n) return lines;
  const out = lines.slice(0, n);
  let last = `${out[n - 1]}…`;
  while (textWidth(last, size, weight) > max && last.includes(" "))
    last = `${last.slice(0, last.lastIndexOf(" "))}…`;
  out[n - 1] = last;
  return out;
}

/** A colour as ASS writes it (blue, green, red). */
const c = (hex: string) =>
  `&H${hex.slice(5, 7)}${hex.slice(3, 5)}${hex.slice(1, 3)}&`.toUpperCase();

/** The site's cover colours (api/src/site/pages/covers.ts). */
export const LOOK = {
  card: c("#ffffff"),
  ink: c("#1d2026"),
  muted: c("#5d6472"),
  soft: c("#c9cfdb"),
  pale: c("#eef0f4"),
  point: c("#2b50d6"),
  band: c("#e6ecff"),
  wash: c("#f1f5ff"),
  washEdge: c("#dbe5ff"),
};

/** The style every graphic is drawn in (no outline, no shadow, top left). */
export const LOOK_STYLE =
  "Style: Look,Geist,24,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1";

const line = (layer: number, t0: number, t1: number, tags: string, body: string) =>
  `Dialogue: ${layer},${assTime(t0)},${assTime(t1)},Look,,0,0,0,,{${tags}}${body}`;

/** Where a piece of a card sits: a slide of (dx, dy) over ms into place, or still. */
type Place = (x: number, y: number) => string;
const still: Place = (x, y) => `\\pos(${r(x)},${r(y)})`;
const sliding =
  (dx: number, dy: number, ms: number): Place =>
  (x, y) =>
    `\\move(${r(x + dx)},${r(y + dy)},${r(x)},${r(y)},0,${ms})`;
const r = (v: number) => Math.round(v * 10) / 10;

const shapeTags = (colour: string, alpha = "00") =>
  `\\bord0\\shad0\\1c${colour}\\1a&H${alpha}&\\p1`;
const textTags = (size: number, weight: Weight, colour: string) =>
  `\\fnGeist\\fs${size}\\b${weight}\\1c${colour}\\bord0\\shad0`;

/** A white card with a soft shadow under it and a thin wash around it, as the
 *  site's covers sit on their wash. x and y are the card's top left. */
function cardBase(
  at: Place,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  t0: number,
  t1: number,
  fade: string,
  layer: number,
  k = 1,
): string[] {
  const edge = Math.round(6 * k);
  return [
    line(
      layer,
      t0,
      t1,
      `\\an7${at(x, y + 10 * k)}${fade}\\blur${Math.round(14 * k)}${shapeTags("&H000000&", "A8")}`,
      `${rrect(w, h, radius)}{\\p0}`,
    ),
    line(
      layer,
      t0,
      t1,
      `\\an7${at(x - edge, y - edge)}${fade}${shapeTags(LOOK.washEdge)}`,
      `${rrect(w + edge * 2, h + edge * 2, radius + edge)}{\\p0}`,
    ),
    line(
      layer + 1,
      t0,
      t1,
      `\\an7${at(x, y)}${fade}${shapeTags(LOOK.card)}`,
      `${rrect(w, h, radius)}{\\p0}`,
    ),
  ];
}

/** The logo: the mark and the wordmark side by side in one colour, the mark's
 *  box `m` tall. x is its left edge, or its right edge with anchor "right",
 *  or its centre with "centre"; y is the top of the mark's box. */
export function lockupWidth(m: number): number {
  return Math.round(m * 0.92 + textWidth("canopticon", Math.round(m * 0.62), 700) - m * 0.19);
}
function lockup(
  layer: number,
  t0: number,
  t1: number,
  at: Place,
  x: number,
  y: number,
  m: number,
  colour: string,
  fade: string,
  anchor: "left" | "right" | "centre" = "left",
): string[] {
  const fs = Math.round(m * 0.62);
  const width = lockupWidth(m);
  // The c starts a fifth of the way into its box.
  const visLeft = anchor === "right" ? x - width : anchor === "centre" ? x - width / 2 : x;
  const box = visLeft - m * 0.19;
  return [
    line(layer, t0, t1, `\\an7${at(box, y)}${fade}${shapeTags(colour)}`, `${markGlyph(m)}{\\p0}`),
    line(
      layer,
      t0,
      t1,
      `\\an7${at(box + m * 0.92, y + m * 0.15)}${fade}${textTags(fs, 700, colour)}\\fsp${(-m / 120).toFixed(2)}`,
      "canopticon",
    ),
  ];
}

/** A frame to draw on: its size, and k, how much larger than the wide frame's
 *  sizes everything is drawn (1 on 1280×720). */
export interface Frame {
  W: number;
  H: number;
  k: number;
}
export const WIDE: Frame = { W: 1280, H: 720, k: 1 };
export const TALL: Frame = { W: 1080, H: 1920, k: 1.5 };

// --- The graphic while someone speaks --------------------------------------

/** An on-screen graphic (see Overlay in cut.ts). */
export interface OverlayLike {
  t0: number;
  t1: number;
  kind: "bars" | "number";
  title?: string;
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source?: string;
}

/** Where a graphic's card goes: its top left (or bottom, with `bottom`),
 *  its width, and the scale. */
export interface CardBox {
  x: number;
  y: number;
  w: number;
  k: number;
  /** y is the card's bottom edge, so a card of any height rests on it. */
  bottom?: boolean;
  /** Which way it slides in. */
  from?: "right" | "below";
}

/** The wide frame's graphic: the right third, under the source line. */
export const OVERLAY_CARD = { right: 1236, top: 84, w: 440, pad: 26 } as const;
const WIDE_BOX: CardBox = {
  x: OVERLAY_CARD.right - OVERLAY_CARD.w,
  y: OVERLAY_CARD.top,
  w: OVERLAY_CARD.w,
  k: 1,
};
const IN_MS = 300;

/** One graphic: a white card that slides in, its title, then bars that grow
 *  along pale tracks (the one being spoken about in cobalt, in a soft band)
 *  with their figures, or one figure large; the source and the logo at its
 *  foot, as a news graphic is signed. */
export function overlayEvents(o: OverlayLike, box: CardBox = WIDE_BOX): string[] {
  const { k, w } = box;
  const S = (v: number) => Math.round(v * k);
  const pad = S(26);
  const inner = w - pad * 2;
  const fade = `\\fad(${IN_MS},240)`;
  // Laid out first at (0, 0), then placed once the height is known.
  type Item = { layer: number; dx: number; dy: number; tags: string; body: string };
  const items: Item[] = [];
  const put = (layer: number, dx: number, dy: number, tags: string, body: string) =>
    items.push({ layer, dx, dy, tags, body });
  let cy = pad - S(2);
  if (o.title) {
    const ts = S(22);
    for (const t of clampLines(wrapText(o.title, ts, 600, inner), 2, ts, 600, inner)) {
      put(10, pad, cy, `${fade}${textTags(ts, 600, LOOK.ink)}`, assText(t));
      cy += S(28);
    }
    cy += S(14);
  }
  if (o.kind === "number") {
    const it = o.items[0];
    if (it) {
      const size = textWidth(it.text, S(76), 900) > inner ? S(60) : S(76);
      put(
        10,
        pad,
        cy,
        `\\fad(${IN_MS + 120},240)${textTags(size, 900, LOOK.point)}`,
        assText(it.text),
      );
      cy += Math.round(size * 1.02);
      const ls = S(21);
      for (const t of clampLines(wrapText(it.label, ls, 500, inner), 3, ls, 500, inner)) {
        put(10, pad, cy, `${fade}${textTags(ls, 500, LOOK.ink)}`, assText(t));
        cy += S(27);
      }
    }
  } else {
    const ROW = S(60);
    const max = Math.max(...o.items.map((it) => it.value), 1);
    const vs = S(22);
    const valueW = Math.max(...o.items.map((it) => textWidth(it.text, vs, 700))) + S(16);
    const trackW = inner - valueW;
    const th = S(12);
    const grow = 560;
    o.items.forEach((it, i) => {
      const top0 = cy + i * ROW;
      const hot = !!it.hot;
      if (hot)
        put(
          9,
          pad - S(12),
          top0 - S(8),
          `${fade}${shapeTags(LOOK.band)}`,
          `${rrect(inner + S(24), ROW - S(6), S(12))}{\\p0}`,
        );
      put(
        10,
        pad,
        top0,
        `${fade}${textTags(S(18), hot ? 600 : 500, hot ? LOOK.point : LOOK.muted)}`,
        assText(it.label),
      );
      const ty = top0 + S(29);
      put(
        10,
        pad,
        ty,
        `${fade}${shapeTags(hot ? LOOK.card : LOOK.pale)}`,
        `${rrect(trackW, th, th / 2)}{\\p0}`,
      );
      const bw = Math.max(th, (it.value / max) * trackW);
      const t1 = IN_MS + 60 + i * 120;
      put(
        11,
        pad,
        ty,
        `\\fad(0,240)CLIP${t1},${t1 + grow},${bw}CLIP${shapeTags(hot ? LOOK.point : LOOK.soft)}`,
        `${rrect(bw, th, th / 2)}{\\p0}`,
      );
      put(
        11,
        pad + inner,
        ty + th / 2,
        `\\fad(0,240)\\alpha&HFF&\\t(${t1 + grow - 160},${t1 + grow + 120},\\alpha&H00&)${textTags(vs, 700, hot ? LOOK.point : LOOK.ink)}`,
        `AN6${assText(it.text)}`,
      );
    });
    cy += o.items.length * ROW - S(4);
  }
  cy += S(14);
  // The foot: the source on the left, the logo on the right.
  const m = S(24);
  const logoW = lockupWidth(m);
  if (o.source) {
    const ss = S(14);
    const max = inner - logoW - S(16);
    let src = o.source;
    while (textWidth(src, ss, 500) > max && src.length > 8) src = `${src.slice(0, -2)}…`;
    put(10, pad, cy + S(5), `${fade}${textTags(ss, 500, LOOK.muted)}`, assText(src));
  }
  const footY = cy;
  cy += S(24);
  const h = cy + pad - S(6);
  const x = box.x;
  const y = box.bottom ? box.y - h : box.y;
  const at = box.from === "below" ? sliding(0, S(24), IN_MS) : sliding(S(22), 0, IN_MS);
  const out = cardBase(at, x, y, w, h, S(18), o.t0, o.t1, fade, 6, k);
  for (const it of items) {
    let tags = it.tags;
    let body = it.body;
    let an = "\\an7";
    if (body.startsWith("AN6")) {
      body = body.slice(3);
      an = "\\an6";
    }
    // The bar grows by its clip, so its rounded ends stay round.
    tags = tags.replace(/CLIP(\d+),(\d+),([\d.]+)CLIP/, (_m, a, b, bw) => {
      const cx0 = Math.round(x + it.dx);
      const cl = (wd: number) =>
        `\\clip(${cx0},${Math.round(y + it.dy - 2)},${Math.round(cx0 + wd)},${Math.round(y + it.dy + S(14))})`;
      return `${cl(0)}\\t(${a},${b},0.45,${cl(Number(bw))})`;
    });
    out.push(line(it.layer, o.t0, o.t1, `${an}${at(x + it.dx, y + it.dy)}${tags}`, body));
  }
  out.push(
    ...lockup(10, o.t0, o.t1, at, x + w - pad, y + footY - S(1), m, LOOK.ink, fade, "right"),
  );
  return out;
}

// --- The held frame: the wash, the receipt cards, the sign-off -------------

/** The held last frame under a soft wash, from t0 to t1: what the receipt
 *  cards and the sign-off stand on. */
export function washEvents(t0: number, t1: number, f: Frame = WIDE): string[] {
  return [
    line(
      4,
      t0,
      t1,
      `\\an7\\pos(0,0)\\fad(320,0)${shapeTags(LOOK.wash, "12")}`,
      `m 0 0 l ${f.W} 0 l ${f.W} ${f.H} l 0 ${f.H}{\\p0}`,
    ),
  ];
}

/** A receipt card (see Card in cut.ts): what the record says, on a white
 *  card centred on the wash, rising into place, signed with the logo. */
export function receiptEvents(
  t: number,
  card: { kicker?: string; quote: string; who: string; seconds: number },
  f: Frame = WIDE,
): string[] {
  const { k } = f;
  const S = (v: number) => Math.round(v * k);
  const t1 = t + card.seconds;
  const w = f.W === 1280 ? 1000 : f.W - S(56);
  const pad = S(52);
  const inner = w - pad * 2;
  let size = S(40);
  let lines = wrapText(card.quote, size, 600, inner);
  if (lines.length > (f.H > f.W ? 8 : 5)) {
    size = S(33);
    lines = clampLines(
      wrapText(card.quote, size, 600, inner),
      f.H > f.W ? 11 : 7,
      size,
      600,
      inner,
    );
  }
  const lh = Math.round(size * 1.28);
  const ws = S(21);
  const who = clampLines(wrapText(card.who, ws, 500, inner), 3, ws, 500, inner);
  const m = S(26);
  let h = pad - S(4);
  if (card.kicker) h += S(40);
  h += lines.length * lh + S(20) + who.length * S(28) + S(26) + m + pad - S(20);
  const x = (f.W - w) / 2;
  const y = Math.round((f.H - h) / 2);
  const at = sliding(0, S(16), 320);
  const fade = "\\fad(320,180)";
  const out = cardBase(at, x, y, w, h, S(22), t, t1, fade, 5, k);
  let cy = pad - S(4);
  if (card.kicker) {
    out.push(
      line(
        8,
        t,
        t1,
        `\\an7${at(x + pad, y + cy)}${fade}${textTags(S(22), 600, LOOK.point)}`,
        assText(card.kicker),
      ),
    );
    cy += S(40);
  }
  for (const l of lines) {
    out.push(
      line(
        8,
        t,
        t1,
        `\\an7${at(x + pad, y + cy)}${fade}${textTags(size, 600, LOOK.ink)}`,
        assText(l),
      ),
    );
    cy += lh;
  }
  cy += S(20);
  for (const l of who) {
    out.push(
      line(
        8,
        t,
        t1,
        `\\an7${at(x + pad, y + cy)}${fade}${textTags(ws, 500, LOOK.muted)}`,
        assText(l),
      ),
    );
    cy += S(28);
  }
  cy += S(26);
  // A hairline, then the logo, as the foot of the card.
  out.push(
    line(
      8,
      t,
      t1,
      `\\an7${at(x + pad, y + cy - S(14))}${fade}${shapeTags(LOOK.pale)}`,
      `m 0 0 l ${inner} 0 l ${inner} ${Math.max(1, S(1.5))} l 0 ${Math.max(1, S(1.5))}{\\p0}`,
    ),
  );
  out.push(...lockup(8, t, t1, at, x + pad, y + cy, m, LOOK.ink, fade));
  return out;
}

/** The sign-off from t, for `seconds`, on the wash: the logo alone, in ink,
 *  settling into place. A signature at the end, the way a news clip ends,
 *  with nothing asked of the viewer. */
export function endEvents(t: number, seconds: number, f: Frame = WIDE): string[] {
  const t1 = t + seconds;
  const m = Math.round(84 * f.k);
  const fade = "\\fad(280,0)";
  const at = sliding(0, Math.round(10 * f.k), 420);
  return lockup(6, t, t1, at, f.W / 2, Math.round(f.H / 2 - m / 2), m, LOOK.ink, fade, "centre");
}

// --- The headline at the start ---------------------------------------------

/** The headline over a wide clip's first seconds: ink on a white card top
 *  left, a cobalt rule at its edge, there from the first frame (X shows the
 *  first frame muted) and fading out at t1. From t0 when given: a chapter's
 *  title at the start of its part of a longer cut (2026-12-10). */
export function hookEvents(title: string, t1: number, t0 = 0): string[] {
  const size = 34;
  const max = 640;
  const lines = clampLines(captionLines(title, size, 700, max), 3, size, 700, max);
  const lh = 42;
  const padX = 24;
  const padY = 17;
  const rule = 5;
  const textW = Math.max(...lines.map((l) => textWidth(l, size, 700)));
  const w = Math.round(rule + 16 + textW + padX);
  const h = lines.length * lh + padY * 2 - 4;
  const x = 40;
  const y = 36;
  const fade = "\\fad(0,320)";
  const out = cardBase(still, x, y, w, h, 14, t0, t1, fade, 3);
  out.push(
    line(
      5,
      t0,
      t1,
      `\\an7${still(x + 16, y + 16)}${fade}${shapeTags(LOOK.point)}`,
      `${rrect(rule, h - 32, rule / 2)}{\\p0}`,
    ),
  );
  lines.forEach((l, i) => {
    out.push(
      line(
        5,
        t0,
        t1,
        `\\an7${still(x + 16 + rule + 16, y + padY + i * lh)}${fade}${textTags(size, 700, LOOK.ink)}`,
        assText(l),
      ),
    );
  });
  return out;
}

// --- Captions ----------------------------------------------------------------

/** A caption line set for the screen (2026-12-09, the author: plain white,
 *  no black outline, the site's face): one line when it fits, else two
 *  lines of about equal width, so a caption never ends in one stray word. */
export function captionLines(text: string, size: number, weight: Weight, max: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return [];
  const width = (a: number, b: number) => textWidth(words.slice(a, b).join(" "), size, weight);
  const n = words.length;
  if (width(0, n) <= max) return [words.join(" ")];
  // Two lines, then three, each split where the widest line is narrowest.
  let best: number[] | null = null;
  let bestW = Number.POSITIVE_INFINITY;
  for (let i = 1; i < n; i++) {
    const w = Math.max(width(0, i), width(i, n));
    if (w < bestW) {
      bestW = w;
      best = [i];
    }
  }
  if (bestW > max) {
    bestW = Number.POSITIVE_INFINITY;
    for (let i = 1; i < n - 1; i++)
      for (let j = i + 1; j < n; j++) {
        const w = Math.max(width(0, i), width(i, j), width(j, n));
        if (w < bestW) {
          bestW = w;
          best = [i, j];
        }
      }
  }
  if (!best || bestW > max) return wrapText(text, size, weight, max);
  const cuts = [0, ...best, n];
  return cuts.slice(1).map((c, k) => words.slice(cuts[k], c).join(" "));
}

/** The tags a caption line opens with: Geist SemiBold in white, a quick fade
 *  in, and a faint soft glow behind the letters (the author's choice over a
 *  black outline: it keeps a word readable over a white shirt without an
 *  edge you can see). k scales it with the type. */
export const captionTags = (k = 1, fadeMs = 90) =>
  `\\fad(${fadeMs},0)\\fnGeist\\b600\\bord${Math.round(6 * k)}\\3c&H000000&\\3a&H40&\\blur${Math.round(14 * k)}\\shad0`;
