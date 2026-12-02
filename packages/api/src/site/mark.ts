// The logomark (chosen 2026-11-29, "the full stop"): a Geist Black c and a
// round full stop of the same weight, in one colour, on a rounded tile.
// Black and white only. Drawn as outlines so it needs no font. The one place
// the drawing lives: the favicon, the header and footer button, and the stamp
// on every cover all come from here (docs/blackbox/BUILD-PLAN.md section 9;
// the source is docs/blackbox/prototypes/mark.py).
//
// No imports: layout.ts, the covers and the old public routes all use it.

const C_PATH =
  "M26.59 45.54Q22.37 45.54 19.23 43.86Q16.08 42.18 14.33 39.13Q12.58 36.08 12.58 32Q12.58 27.92 14.33 24.9Q16.08 21.87 19.23 20.17Q22.37 18.46 26.59 18.46Q30.34 18.46 33.31 19.78Q36.29 21.1 38.14 23.53Q39.99 25.95 40.32 29.36L30.77 29.74Q30.48 27.44 29.38 26.31Q28.27 25.18 26.59 25.18Q24.43 25.18 23.28 26.96Q22.13 28.74 22.13 32Q22.13 35.31 23.28 37.09Q24.43 38.86 26.59 38.86Q28.32 38.86 29.45 37.74Q30.58 36.61 30.77 34.16L40.32 34.45Q40.03 37.86 38.23 40.35Q36.43 42.85 33.46 44.19Q30.48 45.54 26.59 45.54Z";
const DOT = { cx: 46.62, cy: 40.45, r: 4.8 };
const INK = "#0b0c0f";
const PAPER = "#ffffff";

/** The tile on a 64-unit box. `dark`: a black tile with a white c and full
 *  stop; otherwise a white tile with black. */
export function markTile(dark = true, rx = 14.5): string {
  const [bg, fg] = dark ? [INK, PAPER] : [PAPER, INK];
  return `<rect width="64" height="64" rx="${rx}" fill="${bg}"/><path d="${C_PATH}" fill="${fg}"/><circle cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${fg}"/>`;
}

/** The mark placed inside another drawing (a cover's corner). */
export function markAt(x: number, y: number, size: number, dark = true): string {
  // The class lets the site repaint the mark with the theme (cover-tokens.ts).
  return `<g class="cv-mk" transform="translate(${x} ${y}) scale(${(size / 64).toFixed(4)})">${markTile(dark)}</g>`;
}

/** The mark as its own small picture, for HTML. Decorative: it sits beside
 *  the wordmark, which carries the name. */
export function markSvg(size: number, dark = true, cls = "mk"): string {
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${markTile(dark)}</svg>`;
}

/** The mark as a file (the favicon). */
export function markFile(dark = true): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${markTile(dark)}</svg>`;
}

/** The button: the mark and the wordmark together in one rounded shape. The
 *  dark button carries a white tile; the light one a black tile. */
export function markButton(opts: { href?: string; dark?: boolean; cls?: string } = {}): string {
  const dark = opts.dark ?? true;
  const cls = `mkb${dark ? "" : " light"}${opts.cls ? ` ${opts.cls}` : ""}`;
  const inner = `${markSvg(24, !dark)}<span class="mkb-w">canopticon</span>`;
  return opts.href
    ? `<a href="${opts.href}" class="${cls}">${inner}</a>`
    : `<span class="${cls}">${inner}</span>`;
}

/** The mark for the site's own chrome, coloured by the theme: the tile and
 *  the c take the page's colours (classes mk-bg, mk-fg), so the button
 *  inverts with dark mode. The fills given are the light theme's. */
export function markThemed(size: number): string {
  return `<svg class="mk" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect class="mk-bg" width="64" height="64" rx="14.5" fill="${PAPER}"/><path class="mk-fg" d="${C_PATH}" fill="${INK}"/><circle class="mk-fg" cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${INK}"/></svg>`;
}
