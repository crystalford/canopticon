// A coined word's mark (2026-11-29): its two letters drawn like the logomark
// ("the full stop", site/mark.ts) — Geist Black on a rounded ink tile, then a
// round full stop, here in the word's family colour (the krasis words plum,
// the voice words indigo, the rest steel; the covers' colours). The author
// asked for "the element tile in the style of the logomark". The tile and the
// letters invert with dark mode, as the logomark's button does.
//
// Must not import layout.ts (styles.ts imports it; a cycle).

import { BLACK_CHARS, BLACK_WIDTHS } from "./pages/cover-metrics";
import { ACCENTS } from "./pages/covers";

const W = new Map<string, number>();
[...BLACK_CHARS].forEach((c, i) => W.set(c, BLACK_WIDTHS[i] ?? 600));
const TRACK = -0.04;
const width = (t: string, s: number) =>
  [...t].reduce((a, c) => a + ((W.get(c) ?? 600) / 1000) * s + TRACK * s, 0);

const FAMILY: Record<string, string> = { krasis: "plum", voice: "indigo" };
export const familyColour = (family?: string | null) =>
  ACCENTS[FAMILY[family ?? ""] ?? "steel"] ?? "#5b6f8c";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** The mark for a word with a symbol, as an inline SVG `size` pixels square;
 *  "" when it has none. */
export function termMark(
  t: { symbol?: string | undefined; family?: string | undefined },
  size = 44,
): string {
  const sym = t.symbol;
  if (!sym) return "";
  const r = 4.8;
  const gap = 1.6;
  // The largest size at which the letters and the stop fit 44 of the 64.
  let s = 32;
  while (s > 18 && width(sym, s) + gap + 2 * r > 44) s -= 0.5;
  const total = width(sym, s) + gap + 2 * r;
  const x0 = (64 - total) / 2;
  const base = 44.5;
  const cx = x0 + width(sym, s) + gap + r;
  return `<svg class="tm" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect class="tm-bg" width="64" height="64" rx="14.5" fill="#0b0c0f"/><text class="tm-fg" x="${x0.toFixed(1)}" y="${base}" font-size="${s}" font-weight="900" letter-spacing="${(TRACK * s).toFixed(2)}" fill="#ffffff" font-family="Geist,system-ui,sans-serif">${esc(sym)}</text><circle cx="${cx.toFixed(1)}" cy="${(base - r).toFixed(1)}" r="${r}" fill="${familyColour(t.family)}"/></svg>`;
}
