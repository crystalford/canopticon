// The brand book's styles (site/pages/brand.ts), apart so the stylesheet
// does not import the page (and with it layout.ts, a cycle).

/** The page's styles, in the site's stylesheet. */
export const BRAND_CSS = `
.br-now { display: grid; grid-template-columns: auto 1fr; gap: 20px 28px; align-items: start; }
.br-marks { display: flex; gap: 12px; }
.br-mk { margin: 0; display: grid; justify-items: center; gap: 8px; padding: 18px 22px; border-radius: 12px; border: 1px solid var(--hair); }
.br-mk.light { background: var(--cv-card); }
.br-mk.dark { background: var(--ink); }
.br-mk figcaption { font-size: var(--t-sm); color: var(--muted); }
.br-mk.dark figcaption { color: var(--on-ink); }
.br-type-a { margin: 0; font-size: var(--t-h2); font-weight: 700; letter-spacing: -0.02em; color: var(--ink); }
.br-type-b { margin: 4px 0; color: var(--ink-2); }
.br-pal { grid-column: 1 / -1; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
.br-now { margin-bottom: 26px; }
.br-pal li { display: grid; grid-template-columns: 28px 1fr; grid-template-rows: auto auto; column-gap: 10px; align-items: center; }
.br-pal b { font-weight: 500; font-size: var(--t-sm); color: var(--ink); }
.br-pal .adm-k { grid-column: 2; }
.br-sw { grid-row: 1 / 3; width: 28px; height: 28px; border-radius: 8px; border: 1px solid var(--hair); }
.br-group + .br-group { margin-top: 18px; }
.br-group h3, .br-group summary { margin: 0 0 8px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); cursor: default; }
.br-group summary { cursor: pointer; }
.br-lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.br-said { margin: 0; font-size: var(--t-md); font-weight: 600; letter-spacing: -0.01em; color: var(--ink); }
.br-line .adm-k { margin: 2px 0 0; }
.br-line.gone .br-said { color: var(--muted); font-weight: 500; }
.br-timeline { list-style: none; margin: 0; padding: 0; }
.br-entry { display: grid; grid-template-columns: 150px 1fr; gap: 20px; padding: 20px 0; border-top: 1px solid var(--hair); }
.br-when { display: grid; gap: 6px; align-content: start; font-size: var(--t-sm); color: var(--muted); }
.br-when .adm-tag { justify-self: start; }
.br-what h3 { margin: 0 0 6px; font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.br-what > p { margin: 0 0 12px; color: var(--ink-2); max-width: 70ch; }
.br-thumbs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
.br-thumbs li { display: grid; gap: 6px; }
.br-thumbs img { display: block; width: 100%; height: auto; max-height: 160px; object-fit: contain; border-radius: 10px; border: 1px solid var(--hair); background: var(--tint); }
.br-thumbs span { font-size: var(--t-sm); color: var(--ink-2); }
.br-dl { font-size: var(--t-sm); }
.br-live { margin-top: 12px; display: grid; gap: 8px; }
.br-how { margin-top: 24px; max-width: 70ch; }
@media (max-width: 720px) {
  .br-now { grid-template-columns: 1fr; }
  .br-entry { grid-template-columns: 1fr; gap: 8px; }
}
`;
