// The styles of /videos#sources (clip-sources.ts), kept apart so the
// stylesheet imports nothing that draws.
export const SOURCES_CSS = `
.vsrcs { margin-top: 56px; padding-top: 8px; border-top: 1px solid var(--rule); }
.vsrcs-d { color: var(--muted); font-size: var(--t-sm); margin: 4px 0 8px; max-width: 62ch; }
.vsrcs-g { font-size: var(--t-md); font-weight: 650; margin: 28px 0 12px; }
.vsrc-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
.vsrc { background: var(--card); border: 1px solid var(--rule); border-radius: 14px; padding: 16px 16px 14px; display: flex; flex-direction: column; gap: 8px; }
.vsrc-h { display: flex; align-items: center; gap: 12px; }
.vsrc-h h3 { font-size: var(--t-ui); font-weight: 650; line-height: 1.25; margin: 0; }
.vsrc p { margin: 0; font-size: var(--t-sm); line-height: 1.5; }
.vsrc .vsrc-t { color: var(--muted); }
.vsrc .vsrc-l { margin-top: auto; padding-top: 4px; display: flex; flex-wrap: wrap; gap: 4px 14px; }
.vsrc .vsrc-l a { color: var(--cobalt-ink); }
`;

export const SOURCES_ADMIN_CSS = `
.src-logo { display: block; flex: none; border-radius: 10px; border: 1px solid var(--hair); background: #fff; object-fit: contain; }
.sx-hours { display: flex; gap: 24px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-top: 16px; }
.sx-hours h2 { font-size: var(--t-md); margin: 0 0 4px; }
.sx-hours > div { flex: 1 1 320px; }
.sx-seg { display: flex; gap: 8px; flex-wrap: wrap; }
.sx-opt { display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 10px 14px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; cursor: pointer; }
.sx-opt b { font-size: var(--t-sm); font-weight: 650; }
.sx-opt span { font-size: var(--t-sm); color: var(--muted); }
.sx-opt.on { border-color: var(--cobalt); outline: 1px solid var(--cobalt); }
.sx-cost { margin: 14px 0 0; }
.sx-group { margin-top: 28px; }
.sx-list { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 12px; }
.sx-row { border: 1px solid var(--hair); border-radius: 14px; background: var(--card); padding: 16px 18px; }
.sx-row.is-off { background: var(--ground); }
.sx-row.is-off .sx-nums, .sx-row.is-off .src-logo, .sx-row.is-off .tm { opacity: .55; }
.sx-top { display: flex; align-items: center; gap: 14px; }
.sx-name { flex: 1; min-width: 0; }
.sx-name h3 { margin: 0; font-size: var(--t-ui); font-weight: 650; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.sx-seen { margin: 2px 0 0; font-size: var(--t-sm); color: var(--muted); }
.sx-on { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t-sm); font-weight: 500; color: var(--green-ink); }
.sx-on i { width: 8px; height: 8px; border-radius: 50%; background: var(--green); }
.sx-on.off { color: var(--muted); }
.sx-on.off i { background: var(--hint); }
.sx-act { display: flex; align-items: center; gap: 10px; flex: none; }
.sx-act form { margin: 0; }
.sx-sw { position: relative; width: 44px; height: 26px; border-radius: 13px; border: 0; padding: 0; background: var(--hair); cursor: pointer; }
.sx-sw i { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: left .15s ease; }
.sx-sw.on { background: var(--cobalt); }
.sx-sw.on i { left: 21px; }
.sx-sw:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.ed-list { list-style: none; margin: 12px 0 0; padding: 0; }
.ed-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 12px 0; border-top: 1px solid var(--hair); }
.ed-row p { margin: 4px 0 0; }
.ed-row form { margin: 0; flex: none; }
@media (prefers-reduced-motion: reduce) { .sx-sw i { transition: none; } }
.sx-nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 8px 16px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--hair); }
.sx-m { display: flex; flex-direction: column; min-width: 0; }
.sx-mv { font-size: var(--t-lg); font-weight: 650; line-height: 1.2; font-variant-numeric: tabular-nums; }
.sx-mk { font-size: var(--t-sm); color: var(--muted); }
.sx-ms { font-size: var(--t-sm); color: var(--muted); }
.sx-sp { min-width: 110px; }
.sx-spark { display: flex; align-items: flex-end; gap: 3px; height: 30px; }
.sx-spark i { flex: 1; max-width: 14px; background: var(--cobalt); border-radius: 3px 3px 0 0; }
.sx-spark i.z { background: var(--hair); }
.sx-fail { margin: 10px 0 0; font-size: var(--t-sm); color: var(--red-ink); }
.sx-how { margin-top: 10px; font-size: var(--t-sm); }
.sx-how summary { cursor: pointer; color: var(--cobalt-ink); }
.sx-how p { margin: 6px 0 0; line-height: 1.5; max-width: 72ch; }
.sx-dl { margin-top: 10px; font-size: var(--t-sm); }
.sx-dlh { margin: 0; color: var(--muted); }
.sx-dl ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 4px; }
.sx-ds { display: inline-block; min-width: 86px; font-weight: 600; }
.sx-ds.done { color: var(--green-ink); }
.sx-ds.failed { color: var(--red-ink); }
.sx-ds.queued, .sx-ds.claimed { color: var(--cobalt-ink); }
.sx-dt { color: var(--muted); }
.sx-de { display: block; color: var(--red-ink); margin-left: 90px; }
.sx-lim { margin-top: 10px; font-size: var(--t-sm); }
.sx-lim summary { cursor: pointer; color: var(--body); }
.sx-edit { color: var(--cobalt-ink); margin-left: 6px; }
.sx-lf { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 14px; margin-top: 8px; }
.sx-lf label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
.sx-lf input { width: 96px; }
.sx-radar { margin-top: 16px; }
.sx-radar h2, .sx-rank h2 { font-size: var(--t-md); margin: 0 0 4px; }
.sx-rl { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
.sx-rl li { display: flex; align-items: center; gap: 14px; padding: 10px 12px; border: 1px solid var(--hair); border-radius: 12px; }
.sx-rs { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.sx-rs b { font-size: var(--t-ui); font-weight: 650; }
.sx-rlogos { display: flex; gap: 4px; flex: none; }
.sx-rank { margin-top: 28px; }
.sx-tw { overflow-x: auto; margin-top: 10px; }
.sx-t { width: 100%; border-collapse: collapse; font-size: var(--t-sm); }
.sx-t th, .sx-t td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--hair); vertical-align: top; white-space: nowrap; }
.sx-t th { color: var(--muted); font-weight: 500; }
.sx-t td.sx-adv { white-space: normal; min-width: 220px; color: var(--body); }
@media (max-width: 640px) {
  .sx-rl li { flex-wrap: wrap; }
  .sx-top { flex-wrap: wrap; }
  .sx-act { width: 100%; justify-content: space-between; }
  .sx-sp { grid-column: 1 / -1; }
}
`;

/** Admin's YouTube page (clips-youtube.ts, 2026-12-15). */
export const YT_INSIGHTS_CSS = `
.yt-last { margin: -8px 0 16px; }
.yt-card { margin-top: 16px; }
.yt-card h2 { font-size: var(--t-md); margin: 0 0 4px; }
.yt-card h3 { font-size: var(--t-sm); font-weight: 650; margin: 14px 0 8px; color: var(--muted); }
.yt-cols { display: grid; gap: 8px 24px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
.yt-rl { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.yt-ri { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "h c" "m c" "o c"; gap: 2px 14px; align-items: center; padding: 10px 12px; border: 1px solid var(--hair); border-radius: 12px; }
.yt-rh { grid-area: h; font-weight: 600; color: var(--ink); text-decoration: none; line-height: 1.3; }
.yt-rh:hover { color: var(--cobalt-ink); }
.yt-rm { grid-area: m; font-size: var(--t-sm); color: var(--muted); }
.yt-rm b { color: var(--ink); font-variant-numeric: tabular-nums; }
.yt-ro { grid-area: o; font-size: var(--t-sm); color: var(--muted); font-style: italic; }
.yt-curve { grid-area: c; display: block; }
.yt-t td:first-child { width: 1%; }
.yt-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin: 10px 0 12px; }
.yt-two h3 { margin: 0 0 6px; font-size: var(--t-sm); font-weight: 650; color: var(--muted); }
.yt-tl { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: var(--t-sm); }
.yt-tl li { overflow-wrap: anywhere; }
.yt-tr { display: inline-block; min-width: 1.6em; color: var(--muted); font-variant-numeric: tabular-nums; }
@media (max-width: 640px) { .yt-two { grid-template-columns: 1fr; } }
.yt-x { display: inline-block; font-weight: 650; font-variant-numeric: tabular-nums; color: var(--cobalt-ink); }
.cu-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 12px 0 6px; }
.cu-row figure { margin: 0; }
.cu-row video { width: 100%; aspect-ratio: 9 / 16; background: #000; border-radius: 12px; display: block; }
.cu-row figcaption { margin-top: 6px; font-size: var(--t-sm); color: var(--muted); }
.cu-row figcaption strong { color: var(--ink); font-weight: 600; display: block; }
@media (max-width: 640px) { .cu-row { grid-template-columns: repeat(3, 72%); overflow-x: auto; scroll-snap-type: x mandatory; } .cu-row figure { scroll-snap-align: start; } }
.yt-rules { list-style: none; padding: 0; margin: 8px 0 14px; display: grid; gap: 10px; }
.yt-rule { padding: 12px 14px; border: 1px solid var(--hair); border-radius: 12px; }
.yt-rule p { margin: 0 0 6px; }
.yt-rb { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
.yt-rf { margin: 0; }
.yt-chs { margin-top: 14px; }
.yt-chs summary { cursor: pointer; font-weight: 600; }
.yt-chl { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
.yt-ch { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 10px; border: 1px solid var(--hair); border-radius: 10px; }
.yt-ch.miss { border-style: dashed; }
.yt-add { display: grid; gap: 8px; margin-top: 12px; max-width: 560px; }
.yt-add label { font-size: var(--t-sm); color: var(--muted); }
.yt-add textarea { font: inherit; padding: 8px 10px; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); color: var(--ink); }
.yt-add button { justify-self: start; }
.yt-cg { display: grid; gap: 4px 24px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
.yt-cl { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.yt-cl li { padding: 10px 12px; border: 1px solid var(--hair); border-radius: 12px; }
.yt-cl li.q { border-color: var(--cobalt-line); }
.yt-cl p { margin: 0 0 4px; font-size: var(--t-sm); line-height: 1.5; }
@media (max-width: 640px) {
  .yt-ri { grid-template-columns: 1fr; grid-template-areas: "h" "m" "o" "c"; }
}
`;

/** Admin's Events tab (clips-events.ts, 2026-12-16). */
export const EVENTS_CSS = `
.ev-h { font-size: var(--t-md); margin: 26px 0 10px; }
.ev-card { margin-bottom: 14px; }
.ev-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
.ev-top h2 { margin: 0; font-size: var(--t-md); }
.ev-when { margin: 2px 0 0; color: var(--muted); font-size: var(--t-sm); }
.ev-chip { flex: none; font-size: var(--t-sm); font-weight: 600; padding: 3px 10px; border-radius: 999px; background: var(--ground); color: var(--ink); white-space: nowrap; }
.ev-chip.ev-on { background: var(--cobalt); color: var(--on-ink); }
.ev-chip.ev-soon { color: var(--cobalt-ink); }
.ev-card .ev-why { margin: 10px 0 0; padding: 0; border: 0; background: none; line-height: 1.5; }
.ev-stat { margin: 8px 0 0; font-size: var(--t-sm); color: var(--muted); }
.ev-cols { display: grid; gap: 4px 24px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.ev-card .ev-sec { margin: 0; }
.ev-sec h3 { font-size: var(--t-sm); color: var(--muted); font-weight: 650; margin: 14px 0 6px; }
.ev-sec ul { margin: 0; padding-left: 18px; font-size: var(--t-sm); line-height: 1.5; }
.ev-src { font-size: var(--t-sm); margin: 12px 0 0; }
.ev-off { color: var(--muted); text-decoration: line-through; }
.ev-act { display: flex; align-items: center; gap: 14px; margin-top: 12px; flex-wrap: wrap; }
.ev-rates { list-style: none; margin: 10px 0 0; padding: 0; }
.ev-rates li { display: grid; grid-template-columns: 190px minmax(0, 1fr) auto; gap: 2px 14px; padding: 10px 0; border-top: 1px solid var(--hair); font-size: var(--t-sm); }
.ev-rates b { font-weight: 600; }
@media (max-width: 640px) { .ev-rates li { grid-template-columns: minmax(0, 1fr) auto; } .ev-rates li span:nth-child(2) { grid-row: 2; grid-column: 1 / -1; color: var(--body); } }
.ev-past { margin-top: 22px; }
.ev-past summary { cursor: pointer; font-weight: 600; margin-bottom: 12px; }
`;

export const PIPELINE_CSS = `
.pl { margin-bottom: 16px; }
.pl-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; }
.pl-top h2 { margin: 0; font-size: var(--t-md); }
.pl-status { margin: 0; font-size: var(--t-sm); color: var(--body); }
.pl-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--green); margin-right: 6px; vertical-align: 1px; }
.pl-dot.run { background: var(--cobalt); animation: pl-pulse 1.2s ease-in-out infinite; }
@keyframes pl-pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .pl-dot.run { animation: none; } }
.pl-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.pl-stage { border: 1px solid var(--hair); border-radius: 12px; padding: 12px 14px; min-width: 0; }
.pl-stage.pl-on { border-color: var(--cobalt-line); background: var(--blue-wash); }
.pl-h { display: flex; align-items: center; gap: 8px; }
.pl-h b { font-size: var(--t-sm); font-weight: 650; }
.pl-n { font-size: var(--t-lg); font-weight: 700; font-variant-numeric: tabular-nums; min-width: 1ch; }
.pl-hint, .pl-empty { margin: 6px 0 0; font-size: var(--t-sm); color: var(--muted); }
.pl-stage ul { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; }
.pl-stage li { font-size: var(--t-sm); line-height: 1.35; display: flex; flex-direction: column; }
.pl-src { color: var(--muted); }
.pl-more { color: var(--muted); }
.pl-jobs { margin: 12px 0 0; font-size: var(--t-sm); color: var(--body); }
.pl-said { margin-top: 10px; font-size: var(--t-sm); }
.pl-said summary { cursor: pointer; color: var(--cobalt-ink); }
.pl-said ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 3px; color: var(--body); }
.pl-err { color: var(--red-ink); margin: 6px 0 0; }
@media (max-width: 900px) { .pl-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 520px) { .pl-row { grid-template-columns: 1fr; } }
`;
