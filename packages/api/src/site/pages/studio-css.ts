// The studio's look (see studio.ts). Its own file: styles.ts imports it,
// and anything importing layout.ts here would make a cycle.

/** The studio's look, added to the site's stylesheet. */
export const STUDIO_CSS = `
.st-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.st-field { display: grid; gap: 6px; margin: 0 0 14px; }
.st-field > span { font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.st-field small { font-size: var(--t-sm); color: var(--ink-2); font-weight: 400; }
.st-input, .st-text { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-body, 16px); line-height: 1.5; color-scheme: inherit; }
.st-text { resize: vertical; min-height: 88px; field-sizing: content; max-height: 70vh; }
.st-input:focus, .st-text:focus { outline: var(--halo); outline-offset: 0; border-color: var(--cobalt-line); }
.st-result { display: grid; gap: 16px; }
@media (min-width: 900px) { .st-result { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); align-items: center; } }
.st-video { width: 100%; border-radius: 12px; background: #000; aspect-ratio: 16 / 9; }
.st-result-a p { margin: 0 0 12px; color: var(--ink-2); }
.st-shapes { display: grid; grid-template-columns: minmax(0, 16fr) minmax(0, 6fr); gap: 12px; align-items: start; }
.st-shapes figure { margin: 0; display: grid; gap: 6px; }
.st-shapes figcaption { font-size: var(--t-sm); color: var(--ink-2); }
.st-video.tall { aspect-ratio: 9 / 16; }
.st-empty { padding: 18px; border: 1px dashed var(--rule-2); border-radius: 12px; color: var(--ink-2); }
.st-empty p { margin: 0 0 10px; }
.st-empty p:last-child { margin: 0; }
.st-empty.busy { border-style: solid; border-color: var(--cobalt-line); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.st-empty.bad { border-style: solid; border-color: var(--brick, #b4412f); }
.rc-stage { position: relative; display: grid; gap: 10px; }
.rc-stage:not(.live) { max-width: 720px; }
.pk-cam { width: 100%; max-height: 60vh; object-fit: cover; border-radius: 12px; transform: scaleX(-1); background: #000; }
.rc-bar { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; color: var(--ink-2); }
.rc-state.on::before { content: ""; display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: #e0433c; margin-right: 6px; vertical-align: middle; }
.rc-ctl { display: flex; gap: 8px; flex-wrap: wrap; }
.rc-ctl .big { flex: 1 1 100%; min-height: 56px; font-size: 18px; }
.rc-msg { margin: 0; font-size: 14px; }
.rc-stage.live { position: fixed; inset: 0; z-index: 1600; background: #0b0c0f; color: #fff; padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)); grid-template-rows: auto 1fr auto auto auto; overflow: auto; }
.rc-stage.live .rc-bar { color: #c9cdd6; }
.pr-steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0 0 18px; }
.pr-step { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--rule-2); border-radius: 12px; text-decoration: none; color: var(--ink-2); background: var(--card, #fff); font-size: var(--t-sm); line-height: 1.3; }
.pr-step b { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--rule); color: var(--ink); font-size: 13px; }
.pr-step.on { border-color: var(--cobalt-line); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.pr-step.on b { background: var(--cobalt, #2f5bd3); color: #fff; }
.pr-step.none { opacity: .55; }
.pr-sec { margin: 0 0 26px; max-width: 820px; }
.pr-sec h2 { font-size: 18px; margin: 0 0 10px; }
.pr-note { margin: 0 0 12px; color: var(--ink-2); }
.pr-none { color: var(--ink-2); }
.pr-prompt { padding: 16px 18px; border-radius: 12px; background: var(--panel); color: #fff; font-size: 20px; line-height: 1.5; margin: 0 0 12px; max-height: 46vh; overflow: auto; }
.pr-prompt p { margin: 0 0 .7em; }
.pr-prompt p:last-child { margin: 0; }
.pr-clip { margin: 0 0 12px; }
.pr-clip video { width: 100%; border-radius: 12px; background: #000; aspect-ratio: 16/9; }
.pr-clip p { margin: 6px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.pr-stage .pk-cam { max-height: 34vh; }
.pr-stage [hidden] { display: none !important; }
.pr-takes { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.pr-take { padding: 14px 16px; border: 1px solid var(--rule-2); border-radius: 12px; background: var(--card, #fff); }
.pr-th { display: flex; gap: 10px; align-items: baseline; font-size: var(--t-sm); color: var(--ink-2); margin: 0 0 6px; }
.pr-th b { color: var(--ink); font-weight: 600; }
.pr-n { margin: 0 0 6px; font-variant-numeric: tabular-nums; }
.pr-n span { color: var(--ink-3, var(--ink-2)); margin: 0 4px; }
.pr-c { margin: 0 0 6px; color: var(--cobalt-ink); font-size: var(--t-sm); }
.pr-p, .pr-st { margin: 0 0 6px; font-size: var(--t-sm); color: var(--ink-2); }
.pr-l h4 { margin: 10px 0 4px; font-size: var(--t-sm); }
.pr-l ul { margin: 0; padding: 0 0 0 18px; font-size: var(--t-sm); color: var(--ink-2); }
.pr-pts { list-style: none; padding: 0 !important; }
.pr-pts li { display: flex; gap: 8px; margin: 0 0 4px; }
.pr-pts li > span:first-child { flex: none; width: 62px; font-weight: 600; }
.pr-pt small { color: var(--ink-3, var(--ink-2)); white-space: nowrap; }
.pr-pts li.y > span:first-child { color: var(--green, #2e7d4f); }
.pr-pts li.n > span:first-child { color: var(--brick, #b4412f); }
.pr-d summary { cursor: pointer; font-size: var(--t-sm); color: var(--cobalt-ink); margin: 8px 0 0; }
.pr-d video { width: 100%; max-width: 480px; border-radius: 10px; margin: 8px 0; background: #000; }
.pr-d p { font-size: var(--t-sm); color: var(--ink-2); line-height: 1.6; }
.pr-wrap { overflow-x: auto; }
.pr-t { border-collapse: collapse; font-size: var(--t-sm); font-variant-numeric: tabular-nums; min-width: 640px; }
.pr-t th, .pr-t td { text-align: left; padding: 6px 10px 6px 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
.pr-t th { font-weight: 600; color: var(--ink-2); }
.pr-ladder { margin: 0; padding: 0 0 0 20px; line-height: 1.55; color: var(--ink-2); }
.pr-ladder b { color: var(--ink); }
.pr-pieces { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.pr-pieces a { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; text-decoration: none; color: var(--ink); }
.pr-pieces a:hover { border-color: var(--cobalt-line); }
.pr-pieces span { flex: none; color: var(--ink-2); font-size: var(--t-sm); }
@media (max-width: 640px) {
  .pr-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pr-prompt { font-size: 18px; }
  .pr-pieces a { flex-direction: column; gap: 2px; }
}
/* Three ways to record a commentary (2026-12-13). */
.rc-ways { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0 0 16px; }
.rc-way { display: grid; gap: 3px; text-align: left; padding: 12px 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; cursor: pointer; }
.rc-way b { font-size: var(--t-ui); font-weight: 650; }
.rc-way span { font-size: var(--t-sm); color: var(--ink-2); line-height: 1.4; }
.rc-way:hover { border-color: var(--cobalt-line); }
.rc-way.on { background: var(--cobalt-soft); border-color: var(--cobalt-line); }
.rc-way.on b { color: var(--cobalt-ink); }
.rc-way:focus-visible { outline: var(--halo); }
@media (max-width: 640px) {
  .rc-ways { grid-template-columns: 1fr; }
}
/* The lines to read, on the phone beside the camera. */
.rd-page { background: var(--card); }
.rd { max-width: 720px; margin: 0 auto; padding: 20px 18px 80px; }
.rd-h { margin: 0 0 6px; font-size: var(--t-sm); }
.rd-h a { color: var(--ink-2); }
.rd-lines { margin: 0; padding: 0 0 0 1.4em; display: grid; gap: 40px; }
.rd-lines li::marker { color: var(--ink-2); font-size: 18px; font-weight: 600; }
.rd-lines p { margin: 0; font-size: clamp(26px, 6.4vw, 36px); line-height: 1.35; font-weight: 500; color: var(--ink); letter-spacing: -0.005em; }
`;
