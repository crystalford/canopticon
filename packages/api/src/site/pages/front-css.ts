// The front page's styles (site/pages/front.ts, rebuilt 2026-12-22), apart so
// the stylesheet does not import the page.

/** The page's styles, in the site's stylesheet. */
export const FRONT_CSS = `
html:has(.fp-mast), body:has(.fp-mast) { background: var(--ground); }
body:has(.fp-mast) .hd { background: var(--ground-header); }
body:has(.fp-mast) .hd-in { border-bottom-color: transparent; }
.fp-mast { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 24px 56px; align-items: end; padding: 40px 0 0; }
.fp-h { margin: 0; max-width: 24ch; font-size: clamp(27px, 3.1vw, 40px); line-height: 1.08; font-weight: 700; letter-spacing: -.035em; color: var(--ink); text-wrap: balance; }
.fp-sub { margin: 14px 0 0; max-width: 60ch; font-size: var(--t-body); line-height: 1.5; color: var(--ink-2); }
.fp-follow { display: flex; flex-direction: column; gap: 12px; padding: 20px 22px 18px; border-radius: 18px; background: var(--panel); }
.fp-follow b { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; color: var(--on-panel); }
.fp-follow .fl-f { flex: 0 0 auto; flex-wrap: nowrap; }
.fp-follow .fl-f input { flex: 1 1 auto; padding: 10px 12px; }
.fp-follow .fl-f button { padding: 10px 16px; white-space: nowrap; }
.fp-follow-k { font-size: var(--t-sm); line-height: 1.5; color: var(--on-panel-2); }
.fp-follow-k a { color: var(--on-panel); text-decoration: underline; text-decoration-color: var(--on-panel-line); text-underline-offset: 3px; }
.fp-follow-k a:hover { text-decoration-color: var(--on-panel); }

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
  .fp-mast { grid-template-columns: minmax(0, 1fr); align-items: start; padding-top: 26px; gap: 18px; }
  .fp-top { grid-template-columns: minmax(0, 1fr); gap: 36px; margin-top: 28px; padding-top: 22px; }
  .fp-top.solo a.fp-lead { flex-direction: column; align-items: stretch; gap: 18px; }
  .fp-rows { grid-template-columns: minmax(0, 1fr); padding: 2px 16px; }
  .fp-rows a.fp-r:nth-child(odd), .fp-rows a.fp-r:nth-child(even) { padding-left: 0; padding-right: 0; border-left: 0; }
  .fp-rows a.fp-r:nth-last-child(2) { border-bottom: 1px solid var(--hair); }
}
@media (max-width: 640px) {
  .fp-sub { margin-top: 10px; font-size: var(--t-md); }
  .fp-follow { padding: 16px 16px 14px; border-radius: 16px; }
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
