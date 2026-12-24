// The front page's styles (site/pages/front.ts, rebuilt 2026-12-22), apart so
// the stylesheet does not import the page.

/** The page's styles, in the site's stylesheet. */
export const FRONT_CSS = `
html:has(.hero), body:has(.hero) { background: var(--ground); }
/* The bar is black over the hero in either theme: the dark theme's colours. */
body:has(.hero) .hd { --ink: #eef0f3; --ink-2: #a6abb6; --muted: #b6bac4; --card: #17191f; --paper: #0b0c0f; --tint: #1b1e25; --rule: #272b33; --rule-2: #3b4049; --hair: #23262e; --cobalt: #8aa6ff; --cobalt-line: #2e3a63; color: var(--ink); background: #05070c; backdrop-filter: none; -webkit-backdrop-filter: none; }
body:has(.hero) .hd-in { border-bottom-color: transparent; }
/* Quiet, so the sentence is the brightest thing on the screen. */
body:has(.hero) .hd .wm, body:has(.hero) .hd .hd-follow { background: var(--card); color: var(--ink); }
body:has(.hero) .hd .mk .mk-bg { fill: var(--ink); }
body:has(.hero) .hd .mk .mk-fg { fill: var(--card); }
body:has(.hero) .hd .hd-follow:hover { background: var(--rule); }
body:has(.hero) .main { padding-top: 0; }
.hero { position: relative; display: flex; flex-direction: column; justify-content: center; box-sizing: border-box; width: 100vw; min-height: clamp(440px, 40vw, 600px); margin: 0 calc(50% - 50vw); padding: 64px max(32px, calc(50vw - var(--frame) / 2 + 32px)); overflow: hidden; background: #05070c; }
.hero img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
.hero::before { content: ""; position: absolute; z-index: 1; inset: 0; background: linear-gradient(180deg, rgba(5, 7, 12, .72), rgba(5, 7, 12, .62)); }
.hero-h { position: relative; z-index: 2; margin: 0; max-width: 13em; font-size: clamp(56px, 7.2vw, 100px); line-height: .98; font-weight: 700; letter-spacing: -.055em; color: #fff; text-wrap: balance; }
.hero-h span { color: rgba(255, 255, 255, .56); }
.hero-h .nb { white-space: nowrap; }
a.hero-c { position: absolute; z-index: 2; right: 20px; bottom: 12px; font-size: 11px; line-height: 1.4; color: rgba(255, 255, 255, .72); text-decoration: none; text-shadow: 0 1px 5px #000; }
a.hero-c:hover { color: #fff; text-decoration: underline; }
.hero-n { position: absolute; z-index: 3; left: max(32px, calc(50vw - var(--frame) / 2 + 32px)); bottom: 26px; display: flex; gap: 10px; }
.hero-n a { display: grid; place-items: center; width: 46px; height: 46px; box-sizing: border-box; border: 1.5px solid rgba(255, 255, 255, .5); border-radius: 50%; background: rgba(5, 7, 12, .35); color: #fff; }
.hero-n a:hover { background: #fff; border-color: #fff; color: #05070c; }
.hero-n a:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.hero img, .hero-h { transition: opacity .22s ease; }
.hero.going img, .hero.going .hero-h { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .hero img, .hero-h { transition: none; } }
@media (max-width: 700px) {
  .hero { justify-content: flex-end; min-height: 536px; padding: 250px 16px 84px; touch-action: pan-y; }
  .hero img { inset: 0 0 auto; height: 350px; }
  .hero::before { background: linear-gradient(180deg, rgba(5, 7, 12, .3), rgba(5, 7, 12, .12) 80px, rgba(5, 7, 12, .3) 190px, #05070c 348px); }
  .hero-h { font-size: clamp(38px, 11.8vw, 52px); }
  a.hero-c { left: 16px; right: 132px; bottom: 18px; }
  .hero-n { left: auto; right: 16px; bottom: 16px; }
}

.fp-top { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: 28px 44px; align-items: start; margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--rule-2); }
.fp-top.solo { grid-template-columns: minmax(0, 1fr); }
.fp-col { min-width: 0; display: flex; flex-direction: column; }
.sec-h.fp-sh { margin-bottom: 14px; }
.sec-h.fp-sh h2 { font-size: var(--t-lg); line-height: 1.2; font-weight: 700; letter-spacing: -.02em; }
.sec-h.fp-sh .sec-a { height: 30px; padding: 0 12px; font-size: var(--t-sm); }

a.fp-lead { display: flex; flex-direction: column; gap: 18px; color: inherit; text-decoration: none; }
.fp-lead-c { display: block; aspect-ratio: 16 / 10; border-radius: 16px; overflow: hidden; outline: 1px solid var(--hair); outline-offset: -1px; }
.fp-lead-c svg { display: block; width: 100%; height: 100%; }
.fp-lead-b { display: flex; flex-direction: column; gap: 8px; }
.fp-lead-t { font-size: clamp(24px, 2.6vw, 34px); line-height: 1.1; font-weight: 700; letter-spacing: -.03em; color: var(--ink); text-wrap: balance; }
.fp-lead-s { max-width: 62ch; font-size: var(--t-body); line-height: 1.5; color: var(--body); text-wrap: pretty; }
a.fp-lead:hover .fp-lead-t { color: var(--cobalt-ink); }
.fp-top.solo a.fp-lead { flex-direction: row; align-items: center; gap: 32px; }
.fp-top.solo .fp-lead-c { flex: 1 1 52%; }
.fp-top.solo .fp-lead-b { flex: 1 1 48%; }
.fp-alsos { margin-top: 20px; border-top: 1px solid var(--rule); }
a.fp-also { display: flex; align-items: baseline; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.fp-also-t { flex: 1 1 auto; font-size: var(--t-md); line-height: 1.35; font-weight: 600; letter-spacing: -.01em; }
.fp-also-d { flex: none; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
a.fp-also:hover .fp-also-t { color: var(--cobalt-ink); }

a.clip-fp { display: flex; color: var(--ink); text-decoration: none; }
a.clip-fp.big { flex-direction: column; gap: 12px; }
a.clip-fp.big .clip-thumb { border-radius: 16px; }
a.clip-fp.big .clip-thumb::after { content: ""; position: absolute; left: 14px; bottom: 14px; width: 44px; height: 44px; border-radius: 50%; background: rgba(11, 12, 15, .78) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9.2 6.6v10.8L18 12z' fill='%23fff'/%3E%3C/svg%3E") center / 24px no-repeat; }
.clip-fp-b { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
a.clip-fp.big .clip-t { font-size: var(--t-lg); line-height: 1.2; font-weight: 700; letter-spacing: -.02em; text-wrap: balance; }
a.clip-fp .clip-m { margin-top: 0; font-size: var(--t-sm); }
a.clip-fp.sm { gap: 14px; align-items: flex-start; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--hair); }
a.clip-fp.sm .clip-thumb { flex: 0 0 132px; border-radius: 10px; }
a.clip-fp.sm .clip-t { font-size: var(--t-md); line-height: 1.3; }
a.clip-fp.sm .clip-dur { right: 5px; bottom: 5px; }
a.clip-fp:hover .clip-t { color: var(--cobalt-ink); }

.sec.fp-latest { margin-top: 72px; }
.fp-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 0; padding: 4px 22px; border: 1px solid var(--hair); border-radius: 16px; background: var(--card); }
.fp-rows a.fp-r:nth-child(odd) { padding-right: 22px; }
.fp-rows a.fp-r:nth-child(even) { padding-left: 22px; border-left: 1px solid var(--hair); }
.fp-rows a.fp-r:nth-last-child(-n+2) { border-bottom: 0; }
a.fp-r { display: grid; grid-template-columns: 58px 76px minmax(0, 1fr); gap: 0 12px; align-items: baseline; padding: 13px 0; border-bottom: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.fp-r-d { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.fp-r-k { font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
.fp-r-t { font-size: var(--t-md); line-height: 1.35; font-weight: 600; letter-spacing: -.01em; }
a.fp-r:hover .fp-r-t { color: var(--cobalt-ink); }

.fp-dir .lad { margin-top: 0; }
.fp-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 18px; font-size: var(--t-ui); }
.fp-fields span { margin-right: 6px; font-weight: 600; color: var(--ink); }
.fp-fields a { display: inline-flex; align-items: center; height: 34px; padding: 0 14px; border: 1px solid var(--hair); border-radius: 999px; background: var(--card); color: var(--ink); }
.fp-fields a:hover { border-color: var(--rule-2); }

@media (max-width: 900px) {
  .fp-top { grid-template-columns: minmax(0, 1fr); gap: 36px; margin-top: 28px; padding-top: 22px; }
  .fp-top.solo a.fp-lead { flex-direction: column; align-items: stretch; gap: 18px; }
  .fp-rows { grid-template-columns: minmax(0, 1fr); padding: 2px 16px; }
  .fp-rows a.fp-r:nth-child(odd), .fp-rows a.fp-r:nth-child(even) { padding-left: 0; padding-right: 0; border-left: 0; }
  .fp-rows a.fp-r:nth-last-child(2) { border-bottom: 1px solid var(--hair); }
}
@media (max-width: 640px) {
  .fp-lead-c { border-radius: 14px; }
  a.fp-r { grid-template-columns: 52px minmax(0, 1fr); }
  .fp-r-k { grid-column: 2; grid-row: 1; }
  .fp-r-t { grid-column: 2; }
  .fp-r-d { grid-row: 1 / span 2; }
  .sec.fp-latest { margin-top: 48px; }
  .fp-dir .lad-d { display: none; }
  .fp-dir a.lad-s, .fp-dir a.lad-s:first-child { flex-direction: row; align-items: center; gap: 10px; padding: 12px 14px; }
}
`;
