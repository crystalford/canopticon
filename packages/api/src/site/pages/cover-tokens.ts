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
  card: ["#ffffff", "#15171c"],
  ink: ["#1d2026", "#eceef2"],
  muted: ["#5d6472", "#9aa0ad"],
  neutral: ["#8f97a6", "#7a8191"],
  soft: ["#c9cfdb", "#454b58"],
  pale: ["#eef0f4", "#242830"],
  grid: ["#e6e9ee", "#2a2e37"],
  point: ["#2b50d6", "#86a2ff"],
  band: ["#e6ecff", "#1e2a52"],
  "blue-a": ["#f1f5ff", "#141929"],
  "blue-b": ["#dbe5ff", "#1e2848"],
  "violet-a": ["#f6f2ff", "#1a1729"],
  "violet-b": ["#e4dafd", "#2a234c"],
  "teal-a": ["#ecfaf5", "#11201c"],
  "teal-b": ["#cfeee2", "#183730"],
  "rose-a": ["#fff3ef", "#261815"],
  "rose-b": ["#fbdcd2", "#41251e"],
  // The mark in the corner inverts, as the header's button does.
  "mark-bg": ["#0b0c0f", "#eef0f3"],
  "mark-fg": ["#ffffff", "#0b0c0f"],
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
