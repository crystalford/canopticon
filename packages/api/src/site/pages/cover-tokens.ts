// The covers' colours, light and dark (2026-12-02). A cover is drawn with
// fixed colours so the same SVG can be made into a picture (the share
// cards, scripts/covers-sheet.mts). On the site those colours follow the
// theme: each colour a cover uses is a token here with its dark value, and
// coverRules() repaints by matching the colour written in the SVG, so the
// drawing code names no token and a cover outside the site keeps its light
// colours. The author found dark mode "mostly white rectangles" before this.
//
// No imports: styles.ts and covers.ts both read it.

/** name → [the colour covers.ts draws with, its dark counterpart]. */
export const COVER_TOKENS = {
  // The plates (2026-12-22) stand on their own deep colours in either theme,
  // so each token's dark value is its light one.
  card: ["#ffffff", "#ffffff"],
  shade: ["#000000", "#000000"],
  "navy-a": ["#1b2550", "#1b2550"],
  "navy-b": ["#0e1430", "#0e1430"],
  "navy-t": ["#6f80c8", "#6f80c8"],
  "cobalt-a": ["#2a52db", "#2a52db"],
  "cobalt-b": ["#1836a6", "#1836a6"],
  "cobalt-t": ["#a3b7fc", "#a3b7fc"],
  "ocean-a": ["#0d6078", "#0d6078"],
  "ocean-b": ["#07404f", "#07404f"],
  "ocean-t": ["#62b6cc", "#62b6cc"],
  "plum-a": ["#52308a", "#52308a"],
  "plum-b": ["#371f62", "#371f62"],
  "plum-t": ["#a58ad6", "#a58ad6"],
  "slate-a": ["#343d4b", "#343d4b"],
  "slate-b": ["#1f252f", "#1f252f"],
  "slate-t": ["#8e98a8", "#8e98a8"],
  "ink-a": ["#22252c", "#22252c"],
  "ink-b": ["#101216", "#101216"],
  "ink-t": ["#8b919c", "#8b919c"],
  // The mark is a white tile with a dark letter on every plate.
  "mark-bg": ["#0b0c0f", "#0b0c0f"],
  "mark-fg": ["#ffffff", "#ffffff"],
} as const satisfies Record<string, readonly [string, string]>;

export type CoverToken = keyof typeof COVER_TOKENS;

/** The colour covers.ts draws a token with. */
export const coverHex = (k: CoverToken): string => COVER_TOKENS[k][0];

/** The tokens as CSS custom properties: 0 the light values, 1 the dark. */
export function coverTokens(mode: 0 | 1): string {
  return Object.entries(COVER_TOKENS)
    .map(([k, v]) => `  --cv-${k}: ${v[mode]};`)
    .join("\n");
}

/** The rules that repaint a cover on the site: every place a token's colour
 *  is written in the SVG takes the token instead. The mark's two colours are
 *  matched only inside the mark (.cv-mk), where white means the letter. */
export function coverRules(): string {
  const out: string[] = [];
  for (const [k, [hex]] of Object.entries(COVER_TOKENS)) {
    const mark = k.startsWith("mark-");
    const scope = mark ? ".cv-svg .cv-mk" : ".cv-svg";
    out.push(`${scope} [fill="${hex}"] { fill: var(--cv-${k}); }`);
    if (!mark) {
      out.push(`${scope} [stroke="${hex}"] { stroke: var(--cv-${k}); }`);
      out.push(`${scope} [stop-color="${hex}"] { stop-color: var(--cv-${k}); }`);
    }
  }
  return out.join("\n");
}
