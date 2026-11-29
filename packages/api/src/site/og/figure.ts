// A theory's picture to share (2026-11-29): its emblem, its name and its few
// words, composed as one image. Square (1080 × 1080) to download and post;
// wide (1200 × 630) as the theory's share card, so a pasted link shows the
// drawing. Pure: theory → SVG. render.ts makes the PNG, routes.ts serves and
// keeps it, exactly as for the share cards.
//
// The emblem is the site's own drawing, nested whole; its rules come inline
// with the light values (resvg reads a <style> block but not var()).

import { emblem, emblemRules } from "../pages/emblems";
import { measure, wrap } from "./card";

const INK = "#0b0c0f";
const MUTED = "#5d6472";
const PAPER = "#fafbfc";
const PILL_BG = "#e8e7fb";
const PILL_FG = "#3b30a0";

export interface FigureTheory {
  slug: string;
  title: string;
  glance_words?: string | undefined;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function textLines(
  lines: string[],
  x: number,
  y: number,
  size: number,
  lead: number,
  weight: number,
  fill: string,
  tracking = 0,
): string {
  return lines
    .map(
      (l, i) =>
        `<text x="${x}" y="${Math.round(y + i * lead)}" font-family="Geist" font-weight="${weight}" font-size="${size}" letter-spacing="${tracking}" fill="${fill}">${esc(l)}</text>`,
    )
    .join("");
}

function pill(x: number, y: number, label: string, size: number): string {
  const w = Math.ceil(measure(label, size, "Medium")) + size * 1.4;
  const h = Math.round(size * 1.8);
  return `<rect x="${Math.round(x - w)}" y="${y}" width="${Math.round(w)}" height="${h}" rx="${h / 2}" fill="${PILL_BG}"/><text x="${Math.round(x - w / 2)}" y="${Math.round(y + h * 0.68)}" text-anchor="middle" font-family="Geist" font-weight="500" font-size="${size}" fill="${PILL_FG}">${esc(label)}</text>`;
}

/** The emblem placed in a rounded box. */
function placed(slug: string, x: number, y: number, w: number, h: number, r: number): string {
  const inner = emblem(slug).replace(
    /^<svg class="([^"]+)" viewBox="0 0 360 200"/,
    `<svg class="$1" x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 360 200"`,
  );
  return `<clipPath id="fig-clip"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#fig-clip)">${inner}</g><rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#dfe3ea"/>`;
}

function shell(w: number, h: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${emblemRules("light")}</style><rect width="${w}" height="${h}" fill="${PAPER}"/>${body}</svg>`;
}

/** Square, to download and post: the name, its few words, the drawing. */
export function figureSquare(t: FigureTheory): string {
  const S = 1080;
  const P = 72;
  const parts: string[] = [];
  parts.push(
    `<text x="${P}" y="104" font-family="Geist" font-weight="600" font-size="30" letter-spacing="-0.9" fill="${INK}">canopticon</text>`,
  );
  parts.push(pill(S - P, 74, "Theory", 24));
  const title = wrap(t.title, 76, "SemiBold", S - 2 * P, 2, -2.4);
  parts.push(textLines(title, P, 236, 76, 84, 600, INK, -2.4));
  let y = 236 + 84 * (title.length - 1) + 64;
  if (t.glance_words) {
    const words = wrap(t.glance_words, 36, "Regular", S - 2 * P, 2);
    parts.push(textLines(words, P, y, 36, 48, 400, MUTED));
    y += 48 * (words.length - 1);
  }
  const fw = S - 2 * P;
  const fh = Math.round((fw * 200) / 360);
  parts.push(placed(t.slug, P, S - P - 36 - fh, fw, fh, 28));
  parts.push(
    `<text x="${P}" y="${S - P + 4}" font-family="Geist" font-size="24" fill="${MUTED}">canopticon.com/theories/${esc(t.slug)}</text>`,
    `<text x="${S - P}" y="${S - P + 4}" text-anchor="end" font-family="Geist" font-weight="500" font-size="24" fill="${MUTED}">Chris Telford</text>`,
  );
  return shell(S, S, parts.join(""));
}

/** Wide, as the theory's share card: the words on the left, the drawing on
 *  the right. */
export function figureWide(t: FigureTheory): string {
  const Wd = 1200;
  const Hd = 630;
  const P = 64;
  const fw = 560;
  const fh = Math.round((fw * 200) / 360);
  const col = Wd - P - fw - 48 - P;
  const parts: string[] = [];
  parts.push(
    `<text x="${P}" y="100" font-family="Geist" font-weight="600" font-size="28" letter-spacing="-0.8" fill="${INK}">canopticon</text>`,
  );
  const title = wrap(t.title, 54, "SemiBold", col, 3, -1.6);
  parts.push(textLines(title, P, 214, 54, 60, 600, INK, -1.6));
  if (t.glance_words) {
    const words = wrap(t.glance_words, 26, "Regular", col, 3);
    parts.push(textLines(words, P, 214 + 60 * (title.length - 1) + 52, 26, 36, 400, MUTED));
  }
  parts.push(
    `<text x="${P}" y="${Hd - P + 6}" font-family="Geist" font-size="22" fill="${MUTED}">A theory by Chris Telford</text>`,
  );
  parts.push(placed(t.slug, Wd - P - fw, Math.round((Hd - fh) / 2), fw, fh, 22));
  return shell(Wd, Hd, parts.join(""));
}
