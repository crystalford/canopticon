// A piece's own drawing (2026-11-29): where an essay or brief has one made
// for it, it leads the short version at the top of its page. Drawn with the
// emblems' classes and tokens, so dark mode follows. A piece without one
// shows its formula there instead.

const T = (x: number, y: number, s: string, cls: string, anchor = "start") =>
  `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;

/** Fluoride in water as a scale: tap water at 0.7 mg/L, the 1.5 line above
 *  which it is linked with lower IQ, and the stretch between, not known. */
function fluorideScale(): string {
  return `<svg class="em pf" viewBox="0 0 380 176" role="img" aria-label="A scale of fluoride in water, in milligrams per litre. Tap water is set at 0.7. Above 1.5, fluoride is linked with lower IQ. Between the two, the effect is not known.">${[
    '<rect class="pf-track" x="16" y="70" width="348" height="14" rx="7"/>',
    '<rect class="pf-hot" x="16" y="70" width="112" height="14" rx="7"/>',
    '<rect class="pf-bad" x="254" y="70" width="110" height="14" rx="7"/>',
    '<rect class="pf-open" x="132" y="71" width="118" height="12" rx="6"/>',
    '<circle class="em-dot" cx="128" cy="77" r="9"/>',
    '<path class="em-l bad" d="M254 58v38"/>',
    T(128, 36, "0.7", "pf-n", "middle"),
    T(128, 53, "tap water", "em-t", "middle"),
    T(254, 36, "1.5", "pf-n bad", "middle"),
    T(16, 114, "Less decay", "em-t hot"),
    T(16, 130, "17.4% against 21.4%", "em-t"),
    T(191, 114, "Not known", "em-k", "middle"),
    T(364, 114, "Lower IQ", "em-t bad", "end"),
    T(364, 130, "moderate confidence", "em-t", "end"),
    T(16, 164, "0 mg/L", "em-t"),
    T(364, 164, "2 and above", "em-t", "end"),
  ].join("")}</svg>`;
}

const FIGURES: Record<string, () => string> = {
  "fluoride-in-tap-water": fluorideScale,
};

/** The drawing made for a piece, or "" when it has none. */
export function pieceFigure(slug: string): string {
  return FIGURES[slug]?.() ?? "";
}
