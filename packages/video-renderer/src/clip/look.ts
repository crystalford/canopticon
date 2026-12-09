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
function clampLines(lines: string[], n: number, size: number, weight: Weight, max: number) {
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
): string[] {
  const edge = 6;
  return [
    line(
      layer,
      t0,
      t1,
      `\\an7${at(x, y + 10)}${fade}\\blur14${shapeTags("&H000000&", "A8")}`,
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

/** The logomark in ink, its box of `size` with its top left at (x, y). */
function markLine(
  layer: number,
  t0: number,
  t1: number,
  at: Place,
  x: number,
  y: number,
  size: number,
  fade: string,
): string {
  return line(
    layer,
    t0,
    t1,
    `\\an7${at(x, y)}${fade}${shapeTags(LOOK.ink)}`,
    `${markGlyph(size)}{\\p0}`,
  );
}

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

/** The overlay card's place: the right third, under the source line. */
export const OVERLAY_CARD = { right: 1236, top: 84, w: 440, pad: 26 } as const;
const ROW = 60;
const IN_MS = 300;

/** One graphic: a white card that slides in from the right, its title, then
 *  bars that grow along pale tracks (the one being spoken about in cobalt,
 *  in a soft band) with their figures, or one figure large; the source and
 *  the mark at its foot. */
export function overlayEvents(o: OverlayLike): string[] {
  const { right, top, w, pad } = OVERLAY_CARD;
  const x = right - w;
  const y = top;
  const inner = w - pad * 2;
  const at = sliding(22, 0, IN_MS);
  const fade = `\\fad(${IN_MS},240)`;
  const body: string[] = [];
  const add = (layer: number, tags: string, text: string) =>
    body.push(line(layer, o.t0, o.t1, tags, text));
  let cy = pad - 2;
  if (o.title) {
    for (const t of clampLines(wrapText(o.title, 22, 600, inner), 2, 22, 600, inner)) {
      add(10, `\\an7${at(x + pad, y + cy)}${fade}${textTags(22, 600, LOOK.ink)}`, assText(t));
      cy += 28;
    }
    cy += 14;
  }
  if (o.kind === "number") {
    const it = o.items[0];
    if (it) {
      const size = textWidth(it.text, 76, 900) > inner ? 60 : 76;
      add(
        10,
        `\\an7${at(x + pad, y + cy)}\\fad(${IN_MS + 120},240)${textTags(size, 900, LOOK.point)}`,
        assText(it.text),
      );
      cy += Math.round(size * 1.02);
      for (const t of clampLines(wrapText(it.label, 21, 500, inner), 3, 21, 500, inner)) {
        add(10, `\\an7${at(x + pad, y + cy)}${fade}${textTags(21, 500, LOOK.ink)}`, assText(t));
        cy += 27;
      }
    }
  } else {
    const max = Math.max(...o.items.map((it) => it.value), 1);
    const valueW = Math.max(...o.items.map((it) => textWidth(it.text, 22, 700))) + 16;
    const trackW = inner - valueW;
    const grow = 560;
    o.items.forEach((it, i) => {
      const top0 = cy + i * ROW;
      const hot = !!it.hot;
      if (hot)
        add(
          9,
          `\\an7${at(x + pad - 12, y + top0 - 8)}${fade}${shapeTags(LOOK.band)}`,
          `${rrect(inner + 24, ROW - 6, 12)}{\\p0}`,
        );
      add(
        10,
        `\\an7${at(x + pad, y + top0)}${fade}${textTags(18, hot ? 600 : 500, hot ? LOOK.point : LOOK.muted)}`,
        assText(it.label),
      );
      const ty = top0 + 29;
      add(
        10,
        `\\an7${at(x + pad, y + ty)}${fade}${shapeTags(hot ? LOOK.card : LOOK.pale)}`,
        `${rrect(trackW, 12, 6)}{\\p0}`,
      );
      const bw = Math.max(12, (it.value / max) * trackW);
      const t1 = IN_MS + 60 + i * 120;
      // The bar grows by its clip, so its rounded ends stay round.
      const cx0 = Math.round(x + pad);
      const cl = (wd: number) =>
        `\\clip(${cx0},${Math.round(y + ty - 2)},${Math.round(cx0 + wd)},${Math.round(y + ty + 14)})`;
      add(
        11,
        `\\an7${at(x + pad, y + ty)}\\fad(0,240)${cl(0)}\\t(${t1},${t1 + grow},0.45,${cl(bw)})${shapeTags(hot ? LOOK.point : LOOK.soft)}`,
        `${rrect(bw, 12, 6)}{\\p0}`,
      );
      add(
        11,
        `\\an6${at(x + pad + inner, y + ty + 6)}\\fad(0,240)\\alpha&HFF&\\t(${t1 + grow - 160},${t1 + grow + 120},\\alpha&H00&)${textTags(22, 700, hot ? LOOK.point : LOOK.ink)}`,
        assText(it.text),
      );
    });
    cy += o.items.length * ROW - 4;
  }
  cy += 12;
  const markSize = 30;
  if (o.source) {
    const max = inner - markSize;
    let s = o.source;
    while (textWidth(s, 14, 500) > max && s.length > 8) s = `${s.slice(0, -2)}…`;
    add(10, `\\an7${at(x + pad, y + cy + 6)}${fade}${textTags(14, 500, LOOK.muted)}`, assText(s));
  }
  // The mark's c and full stop fill roughly the middle of its 64-unit box.
  body.push(
    markLine(10, o.t0, o.t1, at, x + w - pad - markSize * 0.82, y + cy - 2, markSize, fade),
  );
  cy += 26;
  const h = cy + pad - 4;
  return [...cardBase(at, x, y, w, h, 18, o.t0, o.t1, fade, 6), ...body];
}

// --- The held frame: the wash, the receipt cards, the end card -------------

/** The held last frame under a soft wash, from t0 to t1: what the receipt
 *  cards and the end card stand on. */
export function washEvents(t0: number, t1: number): string[] {
  return [
    line(
      4,
      t0,
      t1,
      `\\an7\\pos(0,0)\\fad(320,0)${shapeTags(LOOK.wash, "12")}`,
      "m 0 0 l 1280 0 l 1280 720 l 0 720{\\p0}",
    ),
  ];
}

/** A receipt card (see Card in cut.ts): what the record says, on a white
 *  card centred on the wash, rising into place. */
export function receiptEvents(
  t: number,
  card: { kicker?: string; quote: string; who: string; seconds: number },
): string[] {
  const t1 = t + card.seconds;
  const w = 1000;
  const pad = 56;
  const inner = w - pad * 2;
  let size = 40;
  let lines = wrapText(card.quote, size, 600, inner);
  if (lines.length > 5) {
    size = 33;
    lines = clampLines(wrapText(card.quote, size, 600, inner), 7, size, 600, inner);
  }
  const lh = Math.round(size * 1.28);
  const who = clampLines(wrapText(card.who, 22, 500, inner - 50), 2, 22, 500, inner - 50);
  let h = pad - 4;
  if (card.kicker) h += 40;
  h += lines.length * lh + 22 + who.length * 29 + pad - 8;
  const x = (1280 - w) / 2;
  const y = Math.round((720 - h) / 2);
  const at = sliding(0, 16, 320);
  const fade = "\\fad(320,180)";
  const out = cardBase(at, x, y, w, h, 22, t, t1, fade, 5);
  let cy = pad - 4;
  if (card.kicker) {
    out.push(
      line(
        8,
        t,
        t1,
        `\\an7${at(x + pad, y + cy)}${fade}${textTags(22, 600, LOOK.point)}`,
        assText(card.kicker),
      ),
    );
    cy += 40;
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
  cy += 22;
  for (const l of who) {
    out.push(
      line(
        8,
        t,
        t1,
        `\\an7${at(x + pad, y + cy)}${fade}${textTags(22, 500, LOOK.muted)}`,
        assText(l),
      ),
    );
    cy += 29;
  }
  out.push(markLine(8, t, t1, at, x + w - pad - 30, y + h - pad + 6, 38, fade));
  return out;
}

/** The end card from t, for `seconds`, on the wash: the logomark and the
 *  wordmark in ink, then where the full exchange is. The one place the logo
 *  appears in a clip. */
export function endEvents(t: number, seconds: number): string[] {
  const t1 = t + seconds;
  const fade = "\\fad(300,0)";
  const size = 84;
  const fs = Math.round(size * 0.62);
  const gap = Math.round(size * 0.92);
  const width = gap + textWidth("canopticon", fs, 700);
  const left = Math.round(640 - width / 2);
  const top = 248;
  const at = sliding(0, 12, 360);
  return [
    markLine(6, t, t1, at, left, top, size, fade),
    line(
      6,
      t,
      t1,
      `\\an7${at(left + gap, top + Math.round(size * 0.12))}${fade}${textTags(fs, 700, LOOK.ink)}\\fsp-0.5`,
      "canopticon",
    ),
    line(
      6,
      t,
      t1,
      `\\an8${at(640, 370)}${fade}${textTags(26, 500, LOOK.muted)}`,
      "The full exchange and its background",
    ),
    line(6, t, t1, `\\an8${at(640, 410)}${fade}${textTags(40, 700, LOOK.point)}`, "canopticon.com"),
  ];
}

// --- The headline at the start ---------------------------------------------

/** The headline over a wide clip's first seconds: ink on a white card top
 *  left, a cobalt rule at its edge, there from the first frame (X shows the
 *  first frame muted) and fading out at t1. */
export function hookEvents(title: string, t1: number): string[] {
  const size = 34;
  const max = 640;
  const lines = clampLines(wrapText(title, size, 700, max), 3, size, 700, max);
  const lh = 42;
  const padX = 24;
  const padY = 16;
  const rule = 5;
  const textW = Math.max(...lines.map((l) => textWidth(l, size, 700)));
  const w = Math.round(rule + 14 + textW + padX);
  const h = lines.length * lh + padY * 2 - 4;
  const x = 40;
  const y = 36;
  const fade = "\\fad(0,320)";
  const out = cardBase(still, x, y, w, h, 14, 0, t1, fade, 3);
  out.push(
    line(
      5,
      0,
      t1,
      `\\an7${still(x + 14, y + 14)}${fade}${shapeTags(LOOK.point)}`,
      `${rrect(rule, h - 28, rule / 2)}{\\p0}`,
    ),
  );
  lines.forEach((l, i) => {
    out.push(
      line(
        5,
        0,
        t1,
        `\\an7${still(x + 14 + rule + 14, y + padY + i * lh)}${fade}${textTags(size, 700, LOOK.ink)}`,
        assText(l),
      ),
    );
  });
  return out;
}
