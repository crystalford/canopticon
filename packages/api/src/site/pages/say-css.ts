// The look of Read it out (say.ts): a dark room with the clip and his words, in
// both of the site's themes, and the card at the top of the Studio.

export const SAY_CSS = `
.sy-page { max-width: none; margin: 0; padding: 0; }
.sy { position: fixed; inset: 0; z-index: 1500; display: flex; flex-direction: column; overflow: auto; background: #0a0c0f; color: #f3f4f6; --q: #a9b0bb; --l: rgba(255, 255, 255, .13); --red: #e83e3a; }
.sy [hidden] { display: none !important; }
.sy h1, .sy h2, .sy h3, .sy p { color: inherit; margin: 0; }
.sy a { color: inherit; }
.sy-top { flex: none; display: flex; align-items: center; gap: 10px; padding: max(12px, env(safe-area-inset-top)) 20px 10px; }
.sy-top h1 { flex: 1; min-width: 0; font-size: 16px; font-weight: 600; letter-spacing: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sy-x { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin-left: -12px; border-radius: 50%; }
.sy-x:hover, .sy-a:hover { background: rgba(255, 255, 255, .08); }
.sy-top .sy-a { flex: none; }
.sy :focus-visible { outline: 3px solid #8fb0ff; outline-offset: 3px; }
.sy-p { flex: 1; min-height: 0; }
.sy-k { font-size: 14px; line-height: 1.45; color: var(--q) !important; }
.sy-b { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 20px; border: 1px solid var(--l); border-radius: 12px; background: transparent; color: #f3f4f6; font: inherit; font-size: 16px; font-weight: 550; text-decoration: none; cursor: pointer; }
.sy .sy-b:focus-visible { border-radius: 12px; }
.sy-b:hover { background: rgba(255, 255, 255, .08); }
.sy .sy-b.go { background: #f3f4f6; border-color: #f3f4f6; color: #0a0c0f; }
.sy-b.go:hover { background: #fff; }
.sy .sy-a { display: inline-flex; align-items: center; min-height: 40px; box-sizing: border-box; padding: 0 14px; border: 1px solid var(--l); border-radius: 10px; background: none; color: #f3f4f6; font: inherit; font-size: 14px; font-weight: 500; line-height: 1.2; text-decoration: none; white-space: nowrap; cursor: pointer; }
.sy .sy-a:hover { background: rgba(255, 255, 255, .08); }
.sy-row { display: flex; flex-wrap: wrap; gap: 10px; }
.sy-wait, .sy-make { display: grid; place-items: center; padding: 20px; }
.sy-wait > div, .sy-make > div { width: min(520px, 100%); display: grid; gap: 14px; }
.sy-wait h2, .sy-make h2, .sy-done h2 { font-size: clamp(24px, 4vw, 32px); font-weight: 650; letter-spacing: -0.015em; }
.sy-wait p, .sy-make p { line-height: 1.5; }
.sy-bar { height: 6px; border-radius: 3px; background: var(--l); overflow: hidden; }
.sy-bar i { display: block; height: 100%; width: 3%; border-radius: 3px; background: #f3f4f6; transition: width .8s ease; }
.sy-snd { display: grid; gap: 10px; margin-top: 12px; padding-top: 18px; border-top: 1px solid var(--l); }
.sy audio { width: 100%; }

.sy-read { display: flex; flex-direction: column; gap: 14px; padding: 0 20px max(16px, env(safe-area-inset-bottom)); }
.sy-seg { flex: none; display: flex; gap: 5px; }
.sy-seg button { flex: 1; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
.sy-seg button::before { content: ""; display: block; height: 4px; border-radius: 2px; background: var(--l); }
.sy-seg .got::before { background: #8f97a3; }
.sy-seg .on::before { background: #f3f4f6; height: 6px; }
.sy-two { flex: 1 0 auto; display: grid; gap: 18px; align-content: start; width: 100%; max-width: 1240px; margin: 0 auto; }
.sy-v { position: relative; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; background: #15181d; }
.sy-v video { width: 100%; height: 100%; object-fit: cover; display: block; }
.sy-nov { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; text-align: center; background: #15181d; color: var(--q); font-size: 15px; line-height: 1.45; }
.sy-big { position: absolute; inset: 0; margin: auto; width: 76px; height: 76px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(10, 12, 15, .74); color: #fff; cursor: pointer; }
.sy-who { margin-top: 10px !important; font-size: 14px; line-height: 1.5; color: var(--q) !important; }
.sy-who b { color: #f3f4f6; font-weight: 600; margin-right: 8px; }
.sy-say { display: block; width: calc(100% + 24px); box-sizing: border-box; margin: 4px -12px 0; padding: 6px 12px; border: 1px solid transparent; border-radius: 12px; background: none; color: #f3f4f6; font: inherit; font-size: clamp(22px, 5.6vw, 27px); line-height: 1.42; font-weight: 500; letter-spacing: -0.005em; resize: none; overflow: hidden; }
.sy-say:hover { border-color: var(--l); }
.sy-say:focus { border-color: #8fb0ff; outline: none; background: #12151a; }
.sy-br { cursor: text; line-height: 1.34; }
.sy-br span { display: block; }
.sy-br .end:not(:last-child) { margin-bottom: .34em; }
.sy-rest { display: grid; gap: 12px; padding: 12px 0; }
.sy-rest:empty { display: none; }
.sy-rest button { display: block; width: 100%; padding: 2px 0; border: 0; background: none; color: #a9b0bb; font: inherit; font-size: 17px; line-height: 1.45; text-align: left; cursor: pointer; }
.sy-rest button:hover { color: #f3f4f6; }
.sy-rest .sy-c { padding-left: 14px; border-left: 2px solid var(--l); font-size: 14px; line-height: 1.45; color: #8b93a0 !important; }
.sy.rolling .sy-rest, .sy.rolling .sy-more { opacity: .45; }
.sy-note { margin-top: 10px !important; font-size: 14px; line-height: 1.45; color: #b9c7ff !important; }
.sy-takes { display: flex; gap: 8px; max-width: 100%; overflow-x: auto; padding: 4px; }
.sy-t { flex: none; display: grid; gap: 3px; min-width: 124px; min-height: 52px; padding: 7px 12px; border: 1px solid var(--l); border-radius: 12px; background: none; color: var(--q); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.sy-t svg { display: block; width: 100%; height: 20px; fill: currentColor; }
.sy-t:hover { background: rgba(255, 255, 255, .06); }
.sy-t[aria-pressed="true"] { border-color: #f3f4f6; color: #f3f4f6; }
.sy-thru { flex: none; }
.sy-v video { transition: filter .25s; }
.sy.his .sy-v video { filter: brightness(.38) saturate(.4); }
.sy.thru .sy-ctl .sy-rec, .sy.thru .sy-alt, .sy.thru .sy-mic, .sy.thru .sy-rl { visibility: hidden; }
.sy.thru:not(.his) .sy-br { opacity: .45; }
.sy kbd { display: inline-block; min-width: 20px; margin: 0 3px 0 14px; padding: 1px 5px; border: 1px solid var(--l); border-radius: 5px; font: inherit; font-size: 12px; text-align: center; color: #f3f4f6; }
.sy kbd + kbd, .sy kbd:first-child { margin-left: 0; }
.sy-try { position: fixed; inset: 0; z-index: 5; display: grid; place-items: center; padding: 20px; background: rgba(5, 6, 8, .82); overflow: auto; }
.sy-try > div { width: min(500px, 100%); box-sizing: border-box; display: grid; gap: 16px; padding: 26px; border: 1px solid var(--l); border-radius: 18px; background: #12151a; }
.sy-try h2 { font-size: 24px; font-weight: 650; letter-spacing: -0.015em; }
.sy-try p { line-height: 1.5; }
.sy-try .sy-say { width: auto; margin: 0; padding: 0; font-size: 22px; }
.sy-try .sy-say:hover { border-color: transparent; }
.sy-vu { height: 10px; border-radius: 5px; background: var(--l); overflow: hidden; }
.sy-vu i { display: block; width: 0; height: 100%; background: #f3f4f6; }
.sy-find { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; line-height: 1.45; }
.sy-find li::before, .sy-steps li::before { display: inline-block; width: 1.5em; font-weight: 700; }
.sy-find .ok::before, .sy-steps .ok::before { content: "✓"; color: #6fd19a; }
.sy-find .bad::before { content: "!"; color: #ffb4a8; }
.sy-steps { list-style: none; display: grid; gap: 6px; margin: 4px 0; padding: 0; color: #767e8a; }
.sy-steps li::before { content: "•"; }
.sy-steps .ok { color: var(--q); }
.sy-steps .now { color: #f3f4f6; font-weight: 600; }
.sy-eta { display: flex; flex-wrap: wrap; gap: 4px 10px; justify-content: space-between; }
.sy-back { margin-top: 10px !important; }
.sy .sy-back.sy-warn { color: #ffb4a8 !important; }
.sy-warn { margin-top: 8px !important; font-size: 14px; line-height: 1.45; color: #ffb4a8 !important; }
.sy-line .sy-k + .sy-k { margin-top: 4px; }
.sy-alt[hidden] { display: none; }
.sy-alt:not([hidden]) { display: flex; align-items: center; gap: 8px; margin-top: 14px !important; flex-wrap: wrap; }
.sy-ctl { flex: none; position: sticky; bottom: 0; display: grid; justify-items: center; gap: 6px; padding: 10px 0 4px; background: #0a0c0f; }
.sy-msg { min-height: 21px; font-size: 15px; text-align: center; }
.sy-more summary { cursor: pointer; font-size: 14px; color: #a9adb5; padding: 10px 0; }
.sy-keys { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 18px; width: min(460px, 100%); }
.sy-keys [data-hear], .sy-keys [data-redo] { grid-column: 1; grid-row: 1; justify-self: end; }
.sy-keys .sy-rec, .sy-keys [data-next] { grid-row: 1; }
.sy-keys .sy-rec { grid-column: 2; }
.sy-keys [data-next] { grid-column: 3; justify-self: start; }
.sy-rec { position: relative; width: 88px; height: 88px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
.sy-rec svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.sy-rec circle { fill: none; stroke: #59616d; stroke-width: 3; }
.sy-rec .sy-lvl { stroke: var(--red); stroke-width: 6; stroke-dasharray: 0 252; stroke-linecap: butt; }
.sy-rec i { position: absolute; inset: 0; margin: auto; width: 64px; height: 64px; border-radius: 32px; background: var(--red); transition: width .16s, height .16s, border-radius .16s; }
.sy-rec.on i { width: 32px; height: 32px; border-radius: 7px; }
.sy-rec:hover i { background: #f2524e; }
.sy-kbd { display: none; }
.sy-mic { flex: none; display: flex; flex-wrap: wrap; gap: 4px 12px; justify-content: center; align-items: center; }
.sy select { max-width: 100%; min-height: 44px; padding: 0 12px; border: 1px solid var(--l); border-radius: 10px; background: #15181d; color: #f3f4f6; font: inherit; font-size: 14px; }
.sy.rolling .sy-seg, .sy.rolling .sy-top, .sy.rolling .sy-alt, .sy.rolling .sy-mic, .sy.rolling .sy-takes, .sy.rolling .sy-note { opacity: .3; pointer-events: none; }

.sy-done { display: grid; gap: 24px; align-content: start; padding: 8px 20px 40px; width: 100%; max-width: 1100px; box-sizing: border-box; margin: 0 auto; }
.sy-out { display: grid; justify-items: center; align-content: start; }
.sy-out video { max-width: 100%; max-height: 54vh; border-radius: 14px; background: #000; }
.sy-act { display: grid; gap: 18px; align-content: start; }
.sy-shape .sy-b { min-height: 44px; font-size: 14px; padding: 0 14px; }
.sy-shape [aria-pressed="true"] { background: rgba(255, 255, 255, .14); }
.sy-post { display: grid; gap: 8px; justify-items: start; padding: 16px 0; border-top: 1px solid var(--l); border-bottom: 1px solid var(--l); line-height: 1.5; }
.sy-strip { position: relative; width: 100%; height: 44px; margin-top: 10px; }
.sy-strip::before { content: ""; position: absolute; inset: 18px 0; border-radius: 4px; background: var(--l); }
.sy-strip button { position: absolute; top: 0; height: 44px; min-width: 10px; padding: 0; border: 0; background: none; cursor: pointer; }
.sy-strip button::before { content: ""; position: absolute; inset: 14px 0; border-radius: 4px; background: #8b93a0; }
.sy-strip button:hover::before { background: #c6ccd6; }
.sy-strip [aria-pressed="true"]::before { inset: 11px 0; background: #f3f4f6; }
.sy-now { position: absolute; top: 6px; bottom: 6px; left: 0; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--red); pointer-events: none; }
.sy-at { width: 100%; display: grid; gap: 8px; padding-top: 8px; }
.sy-at-say { font-size: 18px; line-height: 1.4; max-height: 7em; overflow: auto; }
.sy-open { display: grid; gap: 10px; justify-items: start; margin: 0 0 18px; padding: 14px 16px; border: 1px solid var(--l); border-radius: 12px; line-height: 1.45; }
.sy-done .sy-open { margin: 0; }
.sy-open[hidden] { display: none; }
.sy-ways { display: grid; gap: 8px; margin-top: 18px; }
.sy-ways[hidden] { display: none; }
.sy-ways button { padding: 11px 14px; border: 1px solid var(--l); border-radius: 12px; background: none; color: #f3f4f6; font: inherit; font-size: 17px; line-height: 1.4; text-align: left; cursor: pointer; }
.sy-ways button:hover { background: rgba(255, 255, 255, .08); }
.sy.rolling .sy-ways, .sy.rolling .sy-open { opacity: .3; pointer-events: none; }
.sy.thru .sy-ways, .sy.thru .sy-open { visibility: hidden; }
.sy-fix > summary { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--l); border-radius: 12px; font-weight: 550; list-style: none; cursor: pointer; }
.sy-fix > summary::-webkit-details-marker { display: none; }
.sy-fix > summary:hover { background: rgba(255, 255, 255, .08); }
.sy-fix > div { display: grid; gap: 16px; padding-top: 16px; }
.sy-looks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; border: 0; min-width: 0; }
.sy-looks legend { padding: 0 0 8px; font-size: 14px; color: var(--q); }
.sy-lk { position: relative; display: grid; gap: 2px; align-content: start; cursor: pointer; }
.sy-lk input { position: absolute; opacity: 0; }
.sy-lk span { display: grid; place-items: center start; height: 58px; padding: 0 12px; margin-bottom: 4px; border: 2px solid var(--l); border-radius: 12px; color: #fff; }
.sy-lk i { font-style: normal; font-size: 22px; font-weight: 600; line-height: 1.25; border-bottom: 4px solid; }
.sy-lk b { font-size: 14px; font-weight: 600; }
.sy-lk small { font-size: 12px; line-height: 1.35; color: var(--q); }
.sy-lk.night span { background: linear-gradient(120deg, #1d2a2c, #3a2c24); } .sy-lk.night i { border-color: #e83e3a; }
.sy-lk.ink span { background: linear-gradient(120deg, #0b0b0b, #4a4a4a); } .sy-lk.ink i { border-color: #68d696; }
.sy-lk.paper span { background: linear-gradient(120deg, #24272c, #6d737b); } .sy-lk.paper i { border-color: #d4302c; font-family: Georgia, serif; }
.sy-lk.deep span { background: linear-gradient(120deg, #040b18, #1c4560); } .sy-lk.deep i { border-color: #5ccee6; }
.sy-lk:has(input:checked) span { border-color: #f3f4f6; }
.sy-lk:has(input:focus-visible) span { outline: 3px solid #8fb0ff; outline-offset: 3px; }
.sy-mus { display: flex; align-items: center; gap: 12px; }
@media (min-width: 900px) {
  .sy-top { padding: 14px 32px 8px; }
  .sy-read { padding: 0 32px 18px; }
  .sy-two { flex: 1; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 48px; align-content: center; align-items: center; }
  .sy-say { font-size: clamp(24px, 2.1vw, 31px); }
  .sy-kbd { display: block; }
  .sy-mic { position: absolute; right: 32px; bottom: 62px; flex-direction: column; align-items: flex-end; }
  .sy select { max-width: 200px; }
  .sy-done { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 56px; padding: 20px 32px 60px; }
  .sy-two { min-height: 0; }
  .sy-line { box-sizing: border-box; max-height: calc(100vh - 290px); overflow-y: auto; overflow-x: hidden; padding: 0 20px 40px 14px; scrollbar-width: thin; scrollbar-color: #3a4049 transparent; }
}
@media (max-width: 899px) { .sy [data-before] { display: none; } .sy.rolling .sy-clip { display: none; } .sy-top .sy-e { display: none; } .sy-said-long { display: none; } .sy-who span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } }
@media (prefers-reduced-motion: reduce) { .sy * { transition: none !important; } }

.td-w { margin: 0 0 34px; }
.td { display: grid; gap: 18px; padding: 0 0 22px; }
.td img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 14px; }
.td h3 { margin: 0 0 8px; font-size: clamp(22px, 2.6vw, 28px); font-weight: 680; letter-spacing: -0.015em; line-height: 1.2; color: var(--ink); }
.td p { margin: 0 0 10px; max-width: 56ch; line-height: 1.5; color: var(--body); }
.td .adm-k { color: var(--ink-2); }
.td .btn { margin-top: 6px; }
.td.small { padding: 16px 0; border-top: 1px solid var(--hair); grid-template-columns: 116px minmax(0, 1fr); align-items: start; }
.td.small h3 { font-size: var(--t-md); margin-bottom: 4px; }
.td.small p:not(.adm-k) { display: none; }
.td.small p { margin-bottom: 4px; }
.td-in { margin: 0 0 16px; max-width: 60ch; line-height: 1.5; color: var(--body); }
.td-more > summary { display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font-weight: 550; list-style: none; cursor: pointer; }
.td-more > summary::-webkit-details-marker { display: none; }
.td-more > summary:hover { background: var(--tint); }
.td-more[open] > summary { margin-bottom: 18px; }
.td-f { display: grid; gap: 18px; }
.td-f fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.td-f legend, .td-t label { padding: 0; margin: 0 0 8px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); display: block; }
.td-ss { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); }
.td-s { position: relative; display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; align-items: center; min-height: 72px; padding: 8px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); cursor: pointer; }
.td-s.own { grid-template-columns: minmax(0, 1fr); padding: 8px 14px; }
.td-s input { position: absolute; opacity: 0; }
.td-s:has(input:checked) { border-color: var(--cobalt); background: var(--cobalt-soft); }
.td-s:has(input:focus-visible) { outline: 3px solid var(--cobalt); outline-offset: 2px; }
.td-s img { width: 96px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 7px; }
.td-s b { display: block; font-size: var(--t-ui); font-weight: 600; line-height: 1.3; color: var(--ink); }
.td-s span span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 2px; font-size: var(--t-sm); line-height: 1.35; color: var(--ink-2); }
.td-t textarea { width: 100%; box-sizing: border-box; }
.td-go { display: flex; flex-wrap: wrap; gap: 14px 20px; align-items: center; justify-content: space-between; }
.td-l { display: flex; flex-wrap: wrap; gap: 8px; }
.td-f > .adm-k { margin: -6px 0 0; }
@media (min-width: 760px) { .td:not(.small) { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 28px; align-items: center; } .td.small { grid-template-columns: 170px minmax(0, 1fr); } }
`;
