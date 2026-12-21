// The studio's look (see studio.ts). Its own file: styles.ts imports it,
// and anything importing layout.ts here would make a cycle.

/** The studio's look, added to the site's stylesheet. */
export const STUDIO_CSS = `
.st-head { margin: 0 0 18px; }
.st-panel [hidden], .st-head [hidden] { display: none !important; }
.st-crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: var(--t-sm); color: var(--ink-3, var(--ink-2)); margin: 0 0 10px; }
.st-crumbs a { color: var(--ink-2); text-decoration: none; }
.st-crumbs a:hover { color: var(--cobalt-ink); text-decoration: underline; }
.st-crumbs > span:last-child { color: var(--ink); font-weight: 500; }
.st-title { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px 20px; }
.st-title h1 { margin: 0; font-size: clamp(22px, 2.4vw, 28px); font-weight: 700; letter-spacing: -0.01em; line-height: 1.2; color: var(--ink); max-width: 40ch; }
.st-status { display: inline-flex; align-items: center; gap: 7px; margin: 8px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.st-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--rule-2); }
.st-status.ok .st-dot { background: #1f9d55; }
.st-status.busy .st-dot { background: var(--cobalt); animation: st-pulse 1.4s ease-in-out infinite; }
.st-status.bad .st-dot { background: var(--brick, #b4412f); }
@keyframes st-pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .st-status.busy .st-dot { animation: none; } }
.st-act { display: flex; gap: 8px; flex-wrap: wrap; }
.st-steps { list-style: none; display: flex; gap: 6px; margin: 18px 0 0; padding: 4px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); overflow-x: auto; }
.st-step { flex: 1 1 0; min-width: max-content; }
.st-step a { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 9px; color: var(--ink-2); text-decoration: none; font-size: var(--t-ui); font-weight: 500; }
.st-step a:hover { background: var(--tint); color: var(--ink); }
.st-n { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--rule); font-size: 12px; font-weight: 600; color: var(--ink-2); background: var(--card); }
.st-step.done .st-n { background: var(--tint); border-color: var(--rule); color: var(--ink); }
.st-step.now a { background: var(--cobalt-soft); color: var(--cobalt-ink); }
.st-step.now .st-n { background: var(--cobalt); border-color: var(--cobalt); color: #fff; }
.st-panel { border: 1px solid var(--hair); border-radius: 14px; background: var(--card); margin: 0 0 16px; scroll-margin-top: 80px; }
.st-ph { display: flex; gap: 12px; align-items: flex-start; padding: 18px 22px 0; }
.st-pn { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--tint); font-weight: 700; font-size: 14px; color: var(--ink); }
.st-ph h2 { margin: 2px 0 0; font-size: var(--t-md); font-weight: 650; color: var(--ink); }
.st-ph p { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); max-width: 70ch; }
.st-pb { padding: 16px 22px 22px; }
.st-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.st-field { display: grid; gap: 6px; margin: 0 0 14px; }
.st-field > span { font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.st-field small { font-size: var(--t-sm); color: var(--ink-2); font-weight: 400; }
.st-input, .st-text { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-body, 16px); line-height: 1.5; color-scheme: inherit; }
.st-text { resize: vertical; min-height: 88px; field-sizing: content; max-height: 70vh; }
.st-input:focus, .st-text:focus, .st-sec input:focus { outline: var(--halo); outline-offset: 0; border-color: var(--cobalt-line); }
.st-edit { display: grid; gap: 20px; }
@media (min-width: 960px) { .st-edit { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); align-items: start; } .st-player { position: sticky; top: 76px; } }
.st-player video { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; background: #000; }
.st-tl { position: relative; height: 34px; margin: 12px 2px 0; }
.st-tl::before { content: ""; position: absolute; left: 0; right: 0; top: 15px; height: 4px; border-radius: 2px; background: var(--tint); }
.st-head-pos { position: absolute; top: 9px; width: 2px; height: 16px; background: var(--ink); border-radius: 1px; transform: translateX(-1px); pointer-events: none; }
.st-mk { position: absolute; top: 8px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; border: 2px solid var(--card); background: var(--cobalt); outline: 1px solid var(--cobalt-line); padding: 0; cursor: pointer; }
.st-mk:focus-visible { outline: var(--halo); }
.st-tl-ends { display: flex; justify-content: space-between; font-size: 12px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.st-beats { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 12px; }
.st-beat { border: 1px solid var(--hair); border-radius: 12px; padding: 12px; background: var(--paper); }
.st-beat.on { border-color: var(--cobalt-line); background: var(--cobalt-soft); }
.st-beat-h { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 8px; }
.st-beat-a { display: flex; gap: 4px; margin-left: auto; }
.st-beat-a .btn { height: 26px; padding: 0 8px; font-size: var(--t-sm); }
.st-when { font-weight: 600; font-size: var(--t-ui); color: var(--ink); min-width: 9ch; font-variant-numeric: tabular-nums; }
.st-sec { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t-sm); color: var(--ink-2); }
.st-sec input { width: 76px; padding: 4px 8px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-sm); font-variant-numeric: tabular-nums; }
.st-beat .st-text { min-height: 72px; background: var(--card); }
.st-opts { display: grid; gap: 18px; }
@media (min-width: 760px) { .st-opts { grid-template-columns: 1fr 1fr; } }
.st-opts fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }
.st-opts legend { font-weight: 600; font-size: var(--t-ui); color: var(--ink); margin: 0 0 8px; }
.st-opt { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: center; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 12px; cursor: pointer; background: var(--card); }
.st-opt:has(input:checked) { border-color: var(--cobalt); background: var(--cobalt-soft); }
.st-opt input { position: absolute; opacity: 0; pointer-events: none; }
.st-opt:has(input:focus-visible) { outline: var(--halo); }
.st-opt svg { width: 64px; height: 40px; display: block; }
.st-opt b { display: block; font-size: var(--t-ui); color: var(--ink); }
.st-opt span span { display: block; font-size: var(--t-sm); color: var(--ink-2); }
.st-sk-frame { fill: var(--tint); stroke: var(--rule-2); }
.st-sk-clip { fill: var(--rule-2); }
.st-sk-me { fill: var(--cobalt); }
.st-result { display: grid; gap: 16px; }
@media (min-width: 900px) { .st-result { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); align-items: center; } }
.st-video { width: 100%; border-radius: 12px; background: #000; aspect-ratio: 16 / 9; }
.st-result-a p { margin: 0 0 12px; color: var(--ink-2); }
.st-shapes { display: grid; grid-template-columns: minmax(0, 16fr) minmax(0, 6fr); gap: 12px; align-items: start; }
.st-shapes figure { margin: 0; display: grid; gap: 6px; }
.st-shapes figcaption { font-size: var(--t-sm); color: var(--ink-2); }
.st-video.tall { aspect-ratio: 9 / 16; }
.st-angle { border: 0; margin: 0 0 12px; padding: 0; display: grid; gap: 6px; }
.st-angle legend { font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 6px; padding: 0; }
.st-ang { display: flex; gap: 8px; align-items: baseline; font-size: var(--t-sm); color: var(--ink-2); cursor: pointer; }
.st-ang b { color: var(--ink); font-weight: 600; }
.st-about { margin: 0 0 14px; padding: 12px 14px; border: 1px solid var(--hair); border-radius: 12px; background: var(--tint); font-size: var(--t-sm); line-height: 1.5; }
.st-about p { margin: 0 0 6px; color: var(--ink); }
.st-about ul { margin: 8px 0 0; padding-left: 1.2em; display: grid; gap: 4px; color: var(--ink-2); }
.st-others { margin-top: 10px; }
.st-others ul { list-style: none; padding: 0; }
.st-others li { display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 6px 0; border-top: 1px solid var(--hair); color: var(--ink); }
.st-research { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--hair); }
.st-research p { margin: 0 0 6px; }
.st-sks { display: flex; gap: 6px; flex: none; align-items: center; }
.st-sks svg.tall { width: 24px; height: 40px; }
.st-empty { padding: 18px; border: 1px dashed var(--rule-2); border-radius: 12px; color: var(--ink-2); }
.st-empty p { margin: 0 0 10px; }
.st-empty p:last-child { margin: 0; }
.st-empty.busy { border-style: solid; border-color: var(--cobalt-line); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.st-empty.bad { border-style: solid; border-color: var(--brick, #b4412f); }
.st-count { font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.st-tips { margin: 0 0 14px; padding: 0 0 0 18px; color: var(--ink-2); font-size: var(--t-sm); line-height: 1.6; }
.st-save { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 4px 0 0; }
.rc-stage { position: relative; display: grid; gap: 10px; }
.rc-stage:not(.live) { max-width: 720px; }
.rc-clip { width: 100%; border-radius: 12px; background: #000; aspect-ratio: 16/9; }
.rc-cam { position: absolute; right: 10px; bottom: 118px; width: 28%; max-width: 180px; border-radius: 10px; transform: scaleX(-1); border: 2px solid #fff; background: #000; }
.pk-cam { width: 100%; max-height: 60vh; object-fit: cover; border-radius: 12px; transform: scaleX(-1); background: #000; }
.rc-prompt { font-size: 22px; line-height: 1.4; font-weight: 600; padding: 14px 16px; border-radius: 12px; background: var(--panel); color: #fff; cursor: pointer; }
.rc-prompt .rc-p-k { display: block; font-size: 13px; font-weight: 500; opacity: .7; margin-bottom: 6px; }
.rc-bar { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; color: var(--ink-2); }
.rc-state.on::before { content: ""; display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: #e0433c; margin-right: 6px; vertical-align: middle; }
.rc-ctl { display: flex; gap: 8px; flex-wrap: wrap; }
.rc-ctl .big { flex: 1 1 100%; min-height: 56px; font-size: 18px; }
.rc-msg { margin: 0; font-size: 14px; }
.rc-stage.live { position: fixed; inset: 0; z-index: 1000; background: #0b0c0f; color: #fff; padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)); grid-template-rows: auto 1fr auto auto auto; overflow: auto; }
.rc-stage.live .rc-prompt { font-size: 26px; min-height: 3em; }
.rc-stage.live .rc-clip { align-self: center; }
.rc-stage.live .rc-cam { bottom: 140px; }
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
.rc-how { margin: 0 0 16px; padding-left: 1.3em; display: grid; gap: 10px; max-width: 66ch; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.rc-how b { color: var(--ink); font-weight: 600; }
.rc-pick { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.rc-pick label.btn { cursor: pointer; }
.rc-name { font-size: var(--t-sm); color: var(--ink-2); overflow-wrap: anywhere; }
.rc-go { display: grid; gap: 10px; margin-top: 14px; max-width: 560px; }
.rc-go progress { width: 100%; height: 8px; border-radius: 4px; overflow: hidden; appearance: none; border: 0; background: var(--tint); }
.rc-go progress::-webkit-progress-bar { background: var(--tint); }
.rc-go progress::-webkit-progress-value { background: var(--cobalt); }
.rc-go progress::-moz-progress-bar { background: var(--cobalt); }
.rc-file .rc-msg, .rc-voice .rc-msg { margin-top: 10px; }
.rc-note { margin: 0 0 12px; font-size: var(--t-sm); color: var(--ink-2); max-width: 66ch; line-height: 1.5; }
.rc-lines { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 8px; max-width: 720px; }
.rc-lines li { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 12px 14px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); cursor: pointer; }
.rc-vw { grid-column: 1; font-size: 12px; color: var(--ink-2); }
.rc-vt { grid-column: 1; font-size: var(--t-ui); line-height: 1.5; color: var(--ink); }
.rc-vs { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-size: 12px; color: var(--ink-2); white-space: nowrap; }
.rc-lines li.now { border-color: var(--cobalt-line); background: var(--cobalt-soft); }
.rc-lines li.now .rc-vt { font-size: clamp(18px, 2.2vw, 22px); font-weight: 500; }
.rc-lines li.done .rc-vs { color: var(--green, #2f7d4f); }
.rc-stop { background: var(--brick, #b4412f) !important; border-color: var(--brick, #b4412f) !important; color: #fff !important; }
.rc-found { margin: 0 0 14px; font-size: var(--t-sm); color: var(--ink-2); }
@media (max-width: 640px) {
  .rc-ways { grid-template-columns: 1fr; }
}
/* The lines to read, on the phone beside the camera. */
.rd-page { background: var(--card); }
.rd { max-width: 720px; margin: 0 auto; padding: 20px 18px 80px; }
.rd-h { margin: 0 0 6px; font-size: var(--t-sm); }
.rd-h a { color: var(--ink-2); }
.rd-how { margin: 0 0 28px; font-size: var(--t-sm); color: var(--ink-2); line-height: 1.5; }
.rd-lines { margin: 0; padding: 0 0 0 1.4em; display: grid; gap: 40px; }
.rd-lines li::marker { color: var(--ink-2); font-size: 18px; font-weight: 600; }
.rd-w { display: block; font-size: 13px; color: var(--ink-2); margin-bottom: 6px; }
.rd-lines p { margin: 0; font-size: clamp(26px, 6.4vw, 36px); line-height: 1.35; font-weight: 500; color: var(--ink); letter-spacing: -0.005em; }
.pd-list { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
.pd-card { display: grid; gap: 6px; padding: 14px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); color: var(--ink); text-decoration: none; }
.pd-card:hover { border-color: var(--cobalt-line); }
.pd-film { display: flex; gap: 4px; height: 120px; overflow: hidden; border-radius: 10px; background: #0b0c0f; margin-bottom: 6px; }
.pd-film img { height: 100%; flex: 1 1 0; min-width: 0; object-fit: cover; }
.pd-cut { display: grid; gap: 18px; }
@media (min-width: 720px) { .pd-cut { grid-template-columns: 270px 1fr; align-items: center; } }
.pd-screen { position: relative; width: 100%; max-width: 270px; aspect-ratio: 9 / 16; border-radius: 14px; overflow: hidden; background: #0b0c0f; margin: 0 auto; }
.pd-screen img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pd-screen p { position: absolute; left: 0; right: 0; bottom: 0; margin: 0; padding: 48px 14px 20px; color: #fff; font-weight: 600; font-size: var(--t-sm); line-height: 1.4; text-align: center; background: linear-gradient(transparent, rgba(0, 0, 0, .78)); }
.pd-facts { display: grid; gap: 0; margin: 0 0 16px; }
.pd-facts div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--hair); font-size: var(--t-ui); }
.pd-facts dt { color: var(--ink-2); }
.pd-facts dd { margin: 0; color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.pd-count { margin: 0; font-size: var(--t-sm); color: var(--ink-2); }
.pd-read { margin: 8px 0 18px; font-size: clamp(22px, 5vw, 30px); line-height: 1.35; font-weight: 500; color: var(--ink); max-width: 32ch; min-height: 4em; }
.pd-shots { list-style: none; margin: 0; padding: 0; display: grid; }
.pd-shot { display: grid; grid-template-columns: minmax(96px, 170px) minmax(0, 1fr); gap: 18px; padding: 20px 0; border-top: 1px solid var(--hair); scroll-margin-top: 80px; }
.pd-shot:first-child { border-top: 0; padding-top: 0; }
.pd-pic img, .pd-none { width: 100%; aspect-ratio: 9 / 16; border-radius: 12px; object-fit: cover; display: grid; place-items: center; background: #0b0c0f; color: #c9ced8; font-size: var(--t-sm); text-align: center; }
.pd-top { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0 0 8px; font-size: var(--t-sm); color: var(--ink-2); }
.pd-top b { color: var(--ink); }
.pd-line { margin: 0 0 6px; font-size: var(--t-md); line-height: 1.45; font-weight: 500; color: var(--ink); max-width: 58ch; }
.pd-todo { margin: 10px 0 12px; padding-left: 1.2em; font-size: var(--t-sm); color: var(--ink-2); }
.pd-ok { margin: 10px 0 12px; font-size: var(--t-sm); font-weight: 600; color: #1f9d55; }
.pd-thumbs { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.pd-thumbs img { width: 56px; aspect-ratio: 9 / 16; object-fit: cover; border-radius: 8px; display: block; }
.pd-thumbs .on img { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.pd-thumbs button { padding: 0; border: 0; background: none; cursor: pointer; border-radius: 8px; }
.pd-thumbs button:focus-visible { outline: var(--halo); }
.pd-change { display: flex; gap: 8px; margin: 12px 0 0; max-width: 480px; }
.pd-change .st-input { padding: 6px 10px; font-size: var(--t-ui); }
.pd-change .btn { flex: none; }
.pd-more { margin-top: 12px; font-size: var(--t-ui); }
.pd-more summary { cursor: pointer; color: var(--ink-2); }
.pd-more form { margin-top: 12px; }
@media (max-width: 560px) { .pd-shot { grid-template-columns: 1fr; gap: 12px; } .pd-pic { max-width: 210px; } }
.pd-notes p { margin: 0 0 8px; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); max-width: 75ch; }
.rd-end { margin: 48px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
`;
