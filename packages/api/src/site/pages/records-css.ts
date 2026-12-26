// The Records desk's styles (2026-12-22, pages/records.ts).

export const RECORDS_CSS = `
/* Admin's Records desk (2026-12-22, pages/records.ts). */
.rc-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.rc-ask { display: grid; gap: 14px; }
.rc-q { display: flex; gap: 8px; }
.rc-q input { flex: 1 1 auto; min-width: 0; height: 40px; padding: 0 14px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-md); }
.rc-q input:focus-visible, .rc-f select:focus-visible, .rc-f input:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 1px; border-color: var(--cobalt); }
.rc-f { display: grid; grid-template-columns: repeat(auto-fit, minmax(168px, 1fr)); gap: 10px 12px; }
.rc-f label { display: grid; gap: 5px; min-width: 0; }
.rc-f label > span { font-size: var(--t-xs); font-weight: 500; color: var(--muted); }
.rc-f select, .rc-f input { width: 100%; min-width: 0; height: 36px; padding: 0 10px; border: 1px solid var(--rule); border-radius: 9px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-ui); }
.rc-d summary { cursor: pointer; width: fit-content; font-size: var(--t-sm); font-weight: 500; color: var(--cobalt-ink); }
.rc-d[open] summary { margin-bottom: 10px; }
.rc-d p { margin: 8px 0 0; font-size: var(--t-xs); color: var(--muted); }
.rc-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 14px 0 0; }
.rc-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 10px 4px 12px; border-radius: 999px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-sm); font-weight: 500; text-decoration: none; }
.rc-chip:hover { background: var(--cobalt-hover); }
.rc-chip span[aria-hidden] { font-size: 1.1em; line-height: 1; opacity: .7; }
.rc-clear { margin-left: 4px; font-size: var(--t-sm); color: var(--muted); }
.rc-res { margin-top: 28px; }
.rc-sum { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; margin-bottom: 12px; }
.rc-sum h2 { margin: 0; font-size: var(--t-lg, 1.25rem); font-weight: 650; letter-spacing: -.02em; color: var(--ink); }
.rc-sum p { margin: 0; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.rc-send { margin: 18px 0 0; padding-top: 16px; border-top: 1px solid var(--hair); }
.rc-send h3, .rc-make > h3 { margin: 0 0 6px; font-size: var(--t-md); font-weight: 600; }
.rc-make > h3 { margin: 22px 0 10px; padding-top: 16px; border-top: 1px solid var(--hair); }
.rc-send textarea { display: block; width: 100%; box-sizing: border-box; margin: 10px 0 12px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; font: inherit; font-size: var(--t-ui); line-height: 1.5; color: var(--ink); background: var(--paper); }
.rc-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; }
.rc-list.in { border-radius: 10px; margin-bottom: 14px; }
.rc-list li + li { border-top: 1px solid var(--hair); }
.rc-row { display: grid; grid-template-columns: 148px minmax(0, 1fr); gap: 2px 20px; padding: 14px 20px; color: inherit; text-decoration: none; }
.rc-row:hover { background: var(--tint-3); }
.rc-row:focus-visible { outline: 2px solid var(--cobalt); outline-offset: -2px; }
.rc-amt { grid-row: 1 / span 3; align-self: start; font-size: 1.125rem; font-weight: 650; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1.3; }
.rc-amt.none, .rc-big.none { color: var(--hint); font-weight: 500; font-size: var(--t-ui); }
.rc-who { font-size: var(--t-md); font-weight: 600; color: var(--ink); line-height: 1.35; overflow-wrap: anywhere; }
.rc-what { font-size: var(--t-ui); color: var(--body); line-height: 1.45; overflow-wrap: anywhere; }
.rc-meta { display: flex; flex-wrap: wrap; gap: 0 14px; margin-top: 3px; font-size: var(--t-xs); color: var(--muted); line-height: 1.6; }
.rc-pg { display: flex; justify-content: space-between; gap: 8px; margin-top: 16px; }
.rc-none h2 { margin-bottom: 8px; }
.rc-none p { margin: 0 0 12px; max-width: 64ch; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.rc-none p:last-child { margin-bottom: 0; }
.rc-err { font-size: var(--t-sm) !important; color: var(--clay-ink) !important; overflow-wrap: anywhere; }
.rc-back { margin: 0 0 18px; font-size: var(--t-sm); }
.rc-back a { color: var(--muted); text-decoration: none; }
.rc-back a:hover { color: var(--ink); }
.rc-top { margin-bottom: 24px; }
.rc-kind { margin: 0 0 10px; font-size: var(--t-sm); font-weight: 500; color: var(--muted); }
.rc-big { margin: 0; font-size: clamp(2.25rem, 6vw, 3.25rem); font-weight: 700; letter-spacing: -.045em; line-height: 1.05; color: var(--ink); font-variant-numeric: tabular-nums; }
.rc-exact { margin: 6px 0 0; font-size: var(--t-ui); color: var(--muted); font-variant-numeric: tabular-nums; }
.rc-top h1 { margin: 18px 0 0; font-size: var(--t-h3, 1.5rem); font-weight: 650; letter-spacing: -.025em; line-height: 1.2; color: var(--ink); overflow-wrap: anywhere; }
.rc-title { margin: 6px 0 0; max-width: 64ch; font-size: var(--t-md); line-height: 1.45; color: var(--body); }
.rc-acts { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 0; }
.rc-dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px 28px; margin: 0; }
.rc-dl dt { font-size: var(--t-xs); font-weight: 500; color: var(--muted); }
.rc-dl dd { margin: 3px 0 0; font-size: var(--t-ui); line-height: 1.45; color: var(--ink); overflow-wrap: anywhere; }
.rc-says h3 { margin: 18px 0 6px; font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.rc-says h2 + h3 { margin-top: 0; }
.rc-says p { margin: 0; max-width: 72ch; font-size: var(--t-ui); line-height: 1.6; color: var(--body); overflow-wrap: anywhere; }
.rc-quiet { margin: 12px 0 0 !important; font-size: var(--t-sm) !important; color: var(--muted) !important; }
.rc-says h2 + .rc-quiet { margin-top: 0 !important; }
.rc-t { width: 100%; border-collapse: collapse; font-size: var(--t-ui); }
.rc-t th { padding: 0 12px 8px 0; text-align: left; font-size: var(--t-xs); font-weight: 500; color: var(--muted); }
.rc-t td { padding: 9px 12px 9px 0; border-top: 1px solid var(--hair); color: var(--ink); font-variant-numeric: tabular-nums; }
.rc-t th:last-child, .rc-t td:last-child { padding-right: 0; text-align: right; }
.rc-make { margin-bottom: 16px; }
.rc-quiet.first { margin: 0 0 16px !important; max-width: 64ch; }
.rc-card { margin: 0 0 18px; }
.rc-card img, .rc-cards img { display: block; width: 100%; max-width: 640px; height: auto; border-radius: 12px; border: 1px solid var(--hair); }
.rc-card figcaption { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.rc-cf { display: grid; gap: 12px; max-width: 640px; }
.rc-cf label { display: grid; gap: 5px; }
.rc-cf label > span { font-size: var(--t-xs); font-weight: 500; color: var(--muted); }
.rc-cf textarea, .rc-cf input[type="text"] { width: 100%; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-md); line-height: 1.45; resize: vertical; }
.rc-cf textarea:focus-visible, .rc-cf input:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 1px; border-color: var(--cobalt); }
.rc-cf .rc-acts { margin: 2px 0 0; }
.rc-rm { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--hair); }
.rc-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px 20px; }
.rc-cards img { max-width: none; }
.rc-cw { margin: 10px 0 0; font-size: var(--t-md); font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.rc-cm { margin: 2px 0 0; font-size: var(--t-xs); color: var(--muted); }
.rc-cards .rc-acts { margin-top: 10px; }
@media (max-width: 640px) {
  .rc-q { flex-wrap: wrap; }
  .rc-q .btn { flex: 1 1 100%; }
  .rc-f { grid-template-columns: 1fr 1fr; }
  .rc-row { grid-template-columns: minmax(0, 1fr); padding: 14px 16px; }
  .rc-amt { grid-row: auto; }
}
`;
