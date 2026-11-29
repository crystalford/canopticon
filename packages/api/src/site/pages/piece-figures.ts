// A piece's own drawing (2026-11-29): where an essay or brief has one made
// for it, it leads the short version at the top of its page. Drawn with the
// emblems' classes and tokens, so dark mode follows. A piece without one
// shows its formula there instead.

const T = (x: number, y: number, s: string, cls: string, anchor = "start") =>
  `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;

/** Fluoride in water as a scale: tap water at 0.7 mg/L, the 1.5 line above
 *  which it is linked with lower IQ, and the stretch between, not known. */
function fluorideScale(): string {
  return `<svg class="em pf" viewBox="0 0 520 190" role="img" aria-label="A scale of fluoride in water, in milligrams per litre. Tap water is set at 0.7. Above 1.5, fluoride is linked with lower IQ. Between the two, the effect is not known.">${[
    '<rect class="pf-track" x="24" y="86" width="472" height="14" rx="7"/>',
    '<rect class="pf-hot" x="24" y="86" width="150" height="14" rx="7"/>',
    '<rect class="pf-bad" x="346" y="86" width="150" height="14" rx="7"/>',
    '<rect class="pf-open" x="178" y="87" width="164" height="12" rx="6"/>',
    '<circle class="em-dot" cx="174" cy="93" r="9"/>',
    '<path class="em-l bad" d="M346 74v38"/>',
    T(174, 52, "0.7", "pf-n", "middle"),
    T(174, 70, "tap water", "em-t", "middle"),
    T(346, 52, "1.5", "pf-n bad", "middle"),
    T(24, 130, "A little less decay", "em-t hot"),
    T(24, 147, "17.4% against 21.4% of five-year-olds", "em-t"),
    T(260, 130, "Not known", "em-k", "middle"),
    T(496, 130, "Linked with lower IQ", "em-t bad", "end"),
    T(496, 147, "moderate confidence", "em-t", "end"),
    T(24, 180, "0 mg/L", "em-t"),
    T(496, 180, "2 and above", "em-t", "end"),
  ].join("")}</svg>`;
}

const FIGURES: Record<string, () => string> = {
  "fluoride-in-tap-water": fluorideScale,
};

/** The drawing made for a piece, or "" when it has none. */
export function pieceFigure(slug: string): string {
  return FIGURES[slug]?.() ?? "";
}
