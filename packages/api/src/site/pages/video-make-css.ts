// The look of Make a video (video-make.ts), added to the site's stylesheet.

export const VIDEO_MAKE_CSS = `
.vm-cards { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
.vm-card { display: grid; gap: 10px; color: var(--ink); text-decoration: none; }
.vm-card img, .vm-card .vm-you { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; }
.vm-card:hover b { text-decoration: underline; text-underline-offset: 3px; }
.vm-ct { display: grid; gap: 2px; }
.vm-ct span { font-size: var(--t-sm); color: var(--ink-2); }
.vm-you { display: grid; place-items: center; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 650; }
.vm-h { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; margin: 0 0 18px; }
.vm-ht { flex: 1 1 340px; min-width: 0; }
.vm-ht .adm-k { margin: 2px 0 0; }
.vm-title input { width: 100%; box-sizing: border-box; margin-left: -8px; padding: 4px 8px; border: 1px solid transparent; border-radius: 10px; background: none; color: var(--ink); font: inherit; font-size: clamp(21px, 2.4vw, 27px); font-weight: 700; letter-spacing: -0.01em; }
.vm-title input:hover { border-color: var(--rule); }
.vm-title input:focus { border-color: var(--cobalt-line); outline: var(--halo); background: var(--card); }
.vm-ha { display: flex; gap: 8px; }
.vm-s { flex: none; font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.vm-s.ok { color: var(--green); font-weight: 550; }
.vm-facts { margin: 0; padding: 0; list-style: none; }
.vm-facts li { padding: 9px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.vm-trim { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.vm-trim div { display: grid; gap: 6px; justify-items: start; }
.vm-trim label { font-size: var(--t-sm); font-weight: 600; }
.vm-trim .st-input { width: 88px; }
.vm-more { margin: 44px 0 0; scroll-margin-top: 80px; }
.vm-more h2 { margin: 0 0 10px; font-size: var(--t-md); font-weight: 650; }
.vm-more ul { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 18px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); }
.vm-more li { display: grid; align-content: start; gap: 8px; }
.vm-more img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; }
.vm-more b { display: block; font-size: var(--t-sm); font-weight: 550; line-height: 1.35; }
.vm-more li span { font-size: var(--t-sm); color: var(--ink-2); }
.vm-more li form { margin: 6px 0 0; }
.vm-find { display: flex; gap: 8px; max-width: 460px; }
.vm-find .st-input { flex: 1; min-width: 0; }
.vm-del { margin: 36px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.vm-del summary { cursor: pointer; }
.vm-del form { margin: 10px 0 0; }
.vm-rd { padding-bottom: 60px; }
.vm-rh { margin: 0 0 16px; font-size: 26px; font-weight: 700; letter-spacing: -0.01em; }
.vm-steps { margin: 0 0 18px; padding-left: 1.3em; display: grid; gap: 8px; line-height: 1.5; color: var(--ink-2); }
.vm-go { margin: 0 0 34px; }
.vm-rd .btn.big { min-height: 54px; padding: 0 22px; font-size: 17px; width: 100%; justify-content: center; }
.vm-go progress { width: 100%; height: 8px; margin: 12px 0 0; }
.vm-go .rc-msg { margin: 10px 0 0; }
.vm-after { display: flex; align-items: center; gap: 12px; margin: 0 0 12px; font-size: 15px; line-height: 1.4; color: var(--ink-2); }
.vm-after img { flex: none; width: 92px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 7px; }
.vm-lines .vm-s { display: inline-block; margin: 8px 0 0; }
.vm-live { position: fixed; inset: 0; z-index: 1600; display: flex; flex-direction: column; gap: 14px; padding: max(18px, env(safe-area-inset-top)) 18px max(22px, env(safe-area-inset-bottom)); background: #0b0c0f; color: #fff; }
.vm-live[hidden] { display: none; }
.vm-live .vm-now { flex: 1; min-height: 0; overflow: auto; }
.vm-live .vm-k { margin: 0 0 10px; font-size: 15px; line-height: 1.4; color: #c9cdd5; }
.vm-live .vm-say-now { margin: 0; font-size: clamp(25px, 6.6vw, 36px); line-height: 1.34; font-weight: 550; }
.vm-live .pk-cam { order: 2; flex: none; width: auto; max-width: 100%; height: 24vh; max-height: 24vh; border-radius: 14px; align-self: center; }
.vm-live .rc-bar { order: 3; color: #c9cdd5; }
.vm-live .vm-btns { order: 4; display: grid; gap: 8px; }
.vm-live .vm-btns .btn { width: 100%; min-height: 48px; justify-content: center; }
body.vm-on { overflow: hidden; }
.vm-ha { flex-wrap: wrap; }
.vm-take > div { padding: 4px 0 10px; }
.vm-take .st-video { max-height: 46vh; object-fit: contain; }
.vm-take audio { width: 100%; }
.vm-take blockquote { margin: 12px 0; padding: 0; line-height: 1.5; color: var(--ink-2); }
/* Somebody else's video, to answer: what they said, and the lines answered. */
.an-w > p { margin: 8px 0 14px; line-height: 1.5; }
.an-w .vs-steps { margin: 16px 0; }
.an-w .vs-steps .on .vs-dot { border-color: var(--cobalt); }
.an-w .vs-steps li:not(.on):not(.done) b { color: var(--ink-2); font-weight: 550; }
.an-st { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
.an-st .st-input { display: block; width: 110px; margin: 4px 0 0; }
.an { margin: 0 0 22px; scroll-margin: 80px; }
.an-h { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; }
.an-h .sec-h { margin: 0; font-size: var(--t-md); font-weight: 650; }
.an-p { display: flex; border: 1px solid var(--rule); border-radius: 10px; overflow: hidden; }
.an-p button { min-height: 38px; padding: 0 13px; border: 0; background: var(--card); color: var(--ink-2); font: inherit; font-size: var(--t-sm); font-weight: 550; cursor: pointer; }
.an-p button + button { border-left: 1px solid var(--rule); }
.an-p .on { background: var(--cobalt-soft); color: var(--cobalt-ink); }
.an-d > summary { min-height: 40px; display: flex; align-items: center; color: var(--cobalt-ink); font-weight: 550; font-size: var(--t-ui); cursor: pointer; }
.an-l { max-width: 74ch; font-size: 17px; line-height: 1.75; }
.an-l p { position: relative; margin: 0 0 14px; padding-left: 52px; }
.an-t { position: absolute; left: 0; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.an-l [data-l] { padding: 2px 3px; margin: 0 -3px; border-radius: 5px; -webkit-box-decoration-break: clone; box-decoration-break: clone; cursor: pointer; }
.an-l [data-l]:hover { background: var(--tint); }
.an-l [data-l]:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.an-l .m { background: var(--cobalt-soft); }
.an-l [data-l][aria-pressed="true"] { background: var(--cobalt); color: #fff; }
.an-g { display: inline-block; margin: 0 4px; padding: 0 9px; border-radius: 99px; background: var(--ink); color: var(--card); font-size: 13px; font-weight: 600; line-height: 1.7; text-decoration: none; }
.an-bar { position: sticky; z-index: 6; bottom: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 12px 0 0; padding: 10px 12px; border: 1px solid var(--rule-2); border-radius: 14px; background: var(--card); }
.an-bar[hidden] { display: none; }
.an-fix { flex: 1 1 100%; display: grid; gap: 8px; justify-items: start; }
.an-fix[hidden], .an-bar [hidden] { display: none; }
.an-fix label { font-size: var(--t-sm); font-weight: 600; }
.an-fix textarea { width: 100%; }
.an-bar span { flex: 1 1 200px; font-size: var(--t-sm); line-height: 1.4; color: var(--ink-2); }
.an-go { margin: 18px 0 0; padding: 18px 0 0; border-top: 1px solid var(--hair); }
.an-h + .an-go { margin: 10px 0 0; padding: 0; border: 0; }
.an-or { margin: 20px 0 0; padding: 16px 0 0; border-top: 1px solid var(--hair); }
.an-go label { display: block; margin: 0 0 8px; font-size: var(--t-ui); font-weight: 650; }
.an-mk { display: flex; align-items: center; gap: 10px; margin: 0 0 8px; }
.an-mk label, .an-mk span { flex: none; font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
.an-mk .st-input { flex: 1; min-width: 0; max-width: 340px; min-height: 40px; font-weight: 600; }
.an-b { margin: 0 0 8px; max-width: 68ch; font-size: var(--t-ui); line-height: 1.55; color: var(--ink); }
.an-u { display: block; margin: 3px 0 0; color: var(--brick); font-size: var(--t-sm); }
.sth-or { margin: 16px 0 0; }
@media (max-width: 860px) { .an-bar { bottom: calc(76px + env(safe-area-inset-bottom)); } .an-l p { padding-left: 0; } .an-t { position: static; display: block; line-height: 1.5; } }
/* The whole script: the picture, and beside it what is said. */
.vs-pt { margin: 4px 0 6px; max-width: 68ch; font-size: 17px; line-height: 1.45; color: var(--body); }
.vs-w { margin: 0 0 20px; }
.vs-w .jrow { margin: 10px 0 8px; }
.vs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; align-items: start; }
.vs-list { list-style: none; margin: 0; padding: 0; }
.vs-r { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 18px 0; border-top: 1px solid var(--hair); scroll-margin: 90px; }
.vs-r:first-child { border-top: 0; }
.vs-r.on { background: var(--cobalt-soft); }
.vs-t { font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.vs-p { position: relative; display: block; width: 100%; aspect-ratio: 16 / 9; padding: 0; border: 0; border-radius: 12px; overflow: hidden; background: var(--cobalt-soft); font: inherit; cursor: pointer; }
.vs-p img { width: 100%; height: 100%; object-fit: cover; display: block; }
.vs-p:focus-visible { outline: 3px solid var(--cobalt); outline-offset: 2px; }
.vs-len { position: absolute; right: 8px; bottom: 8px; padding: 2px 7px; border-radius: 6px; background: rgba(11, 12, 15, .78); color: #fff; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
.vs-me { display: grid; place-items: center; width: 100%; height: 100%; background: var(--cobalt); color: #fff; font-weight: 650; }
.sw { display: flex; flex-direction: column; gap: 5px; box-sizing: border-box; width: 100%; height: 100%; padding: 10px; overflow: hidden; background: #fff; color: #0b0c0f; text-align: left; font-size: 11.5px; line-height: 1.3; }
.sw > b { font-weight: 650; }
.vs-p:has(.sw) { border: 1px solid var(--rule); }
.vs-p .sw-q { padding: 16px; font-size: 14px; }
.sw-q { justify-content: center; }
.sw-q > b { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
.sw-q > i { overflow: hidden; font-style: normal; color: #5b6370; white-space: nowrap; text-overflow: ellipsis; }
.sw-c > b { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sw-b { display: grid; grid-template-columns: 32% minmax(0, 1fr) auto; gap: 6px; align-items: center; }
.sw-b i { overflow: hidden; font-style: normal; color: #5b6370; white-space: nowrap; text-overflow: ellipsis; }
.sw-b em { height: 6px; border-radius: 9px; background: #edeff2; }
.sw-b u { display: block; height: 100%; border-radius: 9px; background: #aab2bf; }
.sw-b.hot u { background: #2a52db; }
.sw-b b { font-weight: 600; }
.sw-say { margin: 0 0 24px; padding: 0 0 0 16px; border-left: 3px solid var(--cobalt); font-size: var(--t-body); line-height: 1.5; color: var(--ink); }
.sw-now { margin: 0 0 26px; }
.sw-now h2 { margin: 0 0 8px; font-size: var(--t-ui); font-weight: 600; }
.sw-fr { max-width: 420px; aspect-ratio: 16 / 9; margin: 0 0 10px; overflow: hidden; border: 1px solid var(--rule); border-radius: 14px; }
.sw-fr img { display: block; width: 100%; height: 100%; object-fit: contain; background: #0f1216; }
.sw-fr .sw { padding: 18px; font-size: 14px; justify-content: center; }
.sw-draw { margin-top: 22px !important; padding-top: 18px; border-top: 1px solid var(--hair); }
.sw-l { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.sw-l form { height: 100%; margin: 0; }
.sw-pick { display: block; width: 100%; height: 100%; min-height: 128px; padding: 0; border: 1px solid var(--rule); border-radius: 14px; overflow: hidden; background: #fff; font: inherit; cursor: pointer; }
.sw-pick:hover, .sw-pick:focus-visible { border-color: var(--cobalt); outline: 2px solid var(--cobalt); outline-offset: 1px; }
.sw-pick .sw { padding: 14px; font-size: 13px; }
.sw-pick .sw-q > b { -webkit-line-clamp: 6; }
.vs-half { display: grid; grid-template-columns: 1fr 1fr; height: 100%; }
.vs-half img { opacity: .72; }
.vs-cap { position: absolute; left: 8px; bottom: 8px; padding: 2px 8px; border-radius: 6px; background: rgba(11, 12, 15, .78); color: #fff; font-size: 13px; font-weight: 600; }
.vs-b { min-width: 0; }
.vs-n { margin: 0 0 4px; font-size: var(--t-ui); line-height: 1.35; }
.vs-n b { font-weight: 600; }
.vs-q { margin: 0; padding: 0; border: 0; font-size: 16px; line-height: 1.55; color: var(--ink-2); font-style: normal; }
.vs-y { margin: 8px 0 0; font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.vs-say { display: block; width: 100%; box-sizing: border-box; margin: 0; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; font-size: 18px; line-height: 1.5; font-weight: 500; resize: none; overflow: hidden; }
.vs-say:hover { border-color: var(--rule-2); }
.vs-say:focus { border-color: var(--cobalt-line); outline: var(--halo); }
.vs-l { display: flex; align-items: center; gap: 10px; margin: 8px 0 0; }
.vs-l select { min-height: 36px; max-width: 100%; padding: 0 8px; border: 1px solid var(--rule); border-radius: 9px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-sm); }
.vs-l .adm-k, .vs-sec .adm-k, .vs-rw .adm-k, .vs-cf .adm-k { margin: 0; }
.vs-ck { margin: 8px 0 0; padding: 8px 12px; border-radius: 9px; background: var(--brick-soft, var(--tint)); font-size: var(--t-sm); line-height: 1.45; color: var(--ink); }
.vs-do { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; margin: 8px 0 0; padding-right: 48px; font-size: var(--t-sm); }
.vs-do > details:not(.vs-m)[open] { flex: 1 1 100%; order: 2; }
.vs-c > summary { display: flex; align-items: center; min-height: 40px; cursor: pointer; color: var(--cobalt-ink); font-weight: 550; list-style: none; }
.vs-c > summary::-webkit-details-marker, .vs-m > summary::-webkit-details-marker { display: none; }
.vs-c > summary:hover { text-decoration: underline; text-underline-offset: 3px; }
.vs-rec { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; color: var(--brick); font-weight: 600; text-decoration: none; }
.vs-rec i { width: 12px; height: 12px; border-radius: 50%; background: currentColor; outline: 1.5px solid currentColor; outline-offset: 3px; margin: 0 3px 0 5px; }
.vs-rec:hover { text-decoration: underline; text-underline-offset: 3px; }
.vs-rec.got { color: var(--ink-2); font-weight: 550; }
.vs-m { position: absolute; right: 0; top: 0; }
.vs-m > summary { display: grid; place-items: center; width: 44px; height: 40px; border-radius: 9px; cursor: pointer; color: var(--ink-2); list-style: none; }
.vs-m > summary:hover { background: var(--tint); color: var(--ink); }
.vs-m form { position: absolute; z-index: 5; right: 0; top: 42px; width: 190px; display: grid; padding: 6px; border: 1px solid var(--rule-2); border-radius: 12px; background: var(--card); }
.vs-m button, .vs-m form a { min-height: 40px; padding: 0 12px; display: flex; align-items: center; border: 0; border-radius: 8px; background: none; color: var(--ink); font: inherit; font-size: var(--t-ui); text-align: left; text-decoration: none; cursor: pointer; }
.vs-m button:hover, .vs-m form a:hover { background: var(--tint); }
.vs-cut { padding: 0 0 6px; }
.vs-cut .adm-k { margin: 0 0 8px; }
.vs-ss { max-height: 300px; overflow: auto; padding: 12px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); font-size: 16px; line-height: 1.7; }
.vs-ss button { display: inline; padding: 1px 3px; margin: 0 -1px; border: 0; border-radius: 5px; background: none; color: var(--ink-2); font: inherit; text-align: left; cursor: pointer; }
.vs-ss button:hover { background: var(--tint); color: var(--ink); }
.vs-ss button[aria-pressed="true"] { background: var(--cobalt-soft); color: var(--ink); }
.vs-sec { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin: 10px 0 0; color: var(--ink-2); }
.vs-sec .st-input { width: 84px; min-height: 36px; margin: 0 2px; }
.vs-rw { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 0 6px; }
.vs-rw .st-input { flex: 1 1 220px; min-width: 0; }
.vs-side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.vs-card { padding: 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.vs-card h2 { margin: 0 0 10px; font-size: var(--t-md); font-weight: 650; }
.vs-steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
.vs-steps li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; }
.vs-steps b { display: block; font-weight: 600; }
.vs-steps div > span { display: block; font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.vs-steps .btn { margin: 9px 0 0; }
.vs-dot { width: 12px; height: 12px; margin: 5px 0 0 1px; box-sizing: border-box; border: 2px solid var(--rule-2); border-radius: 50%; }
.vs-steps .done .vs-dot { border-color: var(--green); background: var(--green); }
.vs-steps .done b { font-weight: 550; }
.vs-cf { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 10px 0 0; }
.vs-needs { margin: 0; padding-left: 1.1em; display: grid; gap: 6px; font-size: var(--t-ui); line-height: 1.45; }
@media (min-width: 640px) { .vs-r { grid-template-columns: 42px minmax(170px, 250px) minmax(0, 1fr); gap: 16px; padding: 20px 12px 20px 0; } .vs-t { padding: 3px 0 0 6px; } }
@media (min-width: 1000px) { .vs { grid-template-columns: minmax(0, 1fr) 340px; gap: 34px; } .vs-side { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow: auto; } .vs-see { display: none; } }
@media (max-width: 999px) { .vs { gap: 18px; } .vs-side { display: contents; } .vs-side > .vs-do1 { order: -1; } .vp:not(.full) { display: none; } .vm-ha .btn { min-height: 46px; } }
/* The video played through before it is made. */
.vp-k { margin: 10px 0 0; font-size: var(--t-sm); line-height: 1.4; color: var(--ink-2); }
.vp-say { margin: 4px 0 0; font-size: 16px; line-height: 1.45; font-weight: 550; }
.vp-b { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; }
.vp-a { display: flex; align-items: center; gap: 8px; margin: 10px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.vm-screen { position: relative; overflow: hidden; aspect-ratio: 16 / 9; border-radius: 14px; background: #101a33; }
.vm-screen video { display: block; width: 100%; height: 100%; object-fit: cover; }
.vm-screen [hidden] { display: none; }
.vm-top { position: absolute; z-index: 1; top: 0; bottom: 0; right: 0; width: 50%; display: none; place-items: center; background: #24386c; color: #fff; }
.vm-top p { margin: 0; padding: 0 12px; font-size: 13px; line-height: 1.4; font-weight: 550; text-align: center; max-height: 100%; overflow: hidden; }
.vm-top:has([data-show]:not([hidden])) { grid-template-columns: minmax(0, 1fr); }
.vm-top [data-show] { width: 100%; height: 100%; min-width: 0; }
.vm-top [data-show] img { width: 100%; height: 100%; object-fit: contain; background: #0f1216; }
.vm-top [data-show] .sw { justify-content: center; padding: 18px; font-size: 14px; }
.vm-bot { height: 100%; }
.vp.talk .vm-top { display: grid; }
.vp.talk .vm-bot { width: 50%; }
.vp.talk .vm-bot video { opacity: .75; }
.vp.alone .vm-top { width: 100%; }
.vp.full { position: fixed; inset: 0; z-index: 1600; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: max(14px, env(safe-area-inset-top)) 18px max(18px, env(safe-area-inset-bottom)); background: #0b0c0f; color: #fff; }
.vp.full .vm-screen { flex: 1; min-height: 0; aspect-ratio: 9 / 16; max-width: 100%; border-radius: 16px; }
.vp.full .vm-top { display: grid; bottom: auto; width: auto; left: 0; top: -100%; height: 58.4%; transition: top .34s cubic-bezier(.2, .8, .3, 1); }
.vp.full .vm-top video { object-position: 50% 35%; }
.vp.full .vm-top p { padding: 0 20px; font-size: clamp(15px, 2.4vh, 21px); }
.vp.full .vm-bot { position: absolute; left: 0; right: 0; width: auto; height: auto; top: 31.2%; transition: top .34s cubic-bezier(.2, .8, .3, 1); }
.vp.full .vm-bot video { height: auto; aspect-ratio: 16 / 9; }
.vp.full.talk .vm-top { top: 0; }
.vp.full.talk .vm-bot { top: 58.4%; }
.vp.full.alone .vm-top { height: 100%; }
.vp.full .vp-k { margin: 0; max-width: 60ch; text-align: center; color: #c9cdd5; }
.vp.full .vp-say { display: none; }
.vp.full .vp-b { margin: 0; justify-content: center; }
.vp.full .vp-b .btn { min-height: 46px; }
.vp.full .vp-a { margin: 0; color: #c9cdd5; }
@media (prefers-reduced-motion: reduce) { .vp.full .vm-top, .vp.full .vm-bot { transition: none; } }
/* The form that has one written. */
.vn { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; margin: 14px 0 0; }
.vn fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.vn legend, .vn-f label { padding: 0; margin: 0 0 8px; font-size: var(--t-ui); font-weight: 650; display: block; }
.vn-f .adm-k { margin: 6px 0 0; }
.vn-ss { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); max-height: 400px; overflow: auto; padding: 3px; }
.vn-s { position: relative; display: flex; align-items: center; gap: 12px; padding: 7px; border: 1px solid var(--rule); border-radius: 12px; cursor: pointer; }
.vn-s img, .vn-s .vm-you { flex: none; width: 88px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 7px; }
.vn-s span { min-width: 0; }
.vn-s b { display: block; font-size: var(--t-ui); font-weight: 600; line-height: 1.3; }
.vn-s span span { font-size: var(--t-sm); color: var(--ink-2); }
.vn-s input, .vn-o input { position: absolute; opacity: 0; }
.vn-s:hover, .vn-o:hover { border-color: var(--cobalt-line); }
.vn-s:has(input:checked), .vn-o:has(input:checked) { border-color: var(--cobalt); background: var(--cobalt-soft); }
.vn-s:has(input:focus-visible), .vn-o:has(input:focus-visible) { outline: var(--halo); }
.vn-two { display: grid; gap: 22px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.vn-os { display: flex; flex-wrap: wrap; gap: 8px; }
.vn-o { position: relative; display: flex; align-items: center; min-height: 42px; padding: 0 14px; border: 1px solid var(--rule); border-radius: 10px; cursor: pointer; font-size: var(--t-ui); }
.vn-go { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }
.vn-go .adm-k { margin: 0; }
.vn-go .btn.big { min-height: 50px; padding: 0 22px; font-size: 16px; }
/* Recording while he watches. */
.vm-w { gap: 0; padding-left: 14px; padding-right: 14px; }
.vm-wh { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 0 4px 12px; }
.vm-wc { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 16px 16px 0 0; background: #24386c; }
.vm-wc video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
.vm-wc p { position: absolute; left: 0; right: 0; bottom: 0; margin: 0; max-height: 72%; overflow: auto; padding: 16px 18px; background: rgba(11, 12, 15, .8); font-size: clamp(19px, 5.2vw, 25px); line-height: 1.36; font-weight: 550; }
.vm-wc p[hidden] { display: none; }
.vm-wv { flex: none; width: 100%; aspect-ratio: 16 / 9; max-height: 34vh; object-fit: cover; border-radius: 0 0 16px 16px; background: #000; transition: opacity .2s; }
.vm-w.talk .vm-wv { opacity: .5; }
.vm-wp { flex: none; height: 6px; margin: 14px 0; border-radius: 3px; background: #2b3350; overflow: hidden; }
.vm-wp span { display: block; height: 100%; width: 0; background: #8fabf0; }
.vm-w .vm-btns .vm-tap { min-height: 74px; font-size: 20px; }
.vm-w > .vm-k { min-height: 1.4em; margin: 10px 0 0; text-align: center; }
a.rc-way { text-decoration: none; }
.vm-rd .rc-ways { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 480px) { .vm-rd .rc-ways { grid-template-columns: 1fr; } }
/* The Montage maker (montage-make.ts). */
.mt-new { margin: 14px 0 0; }
.mt-list { list-style: none; margin: 14px 0 0; padding: 0; }
.mt-list a { display: grid; gap: 2px; padding: 12px 0; border-top: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.mt-list a:hover { border-color: var(--hair); }
.mt-list a:hover b { text-decoration: underline; text-underline-offset: 3px; }
.mt-list span { font-size: var(--t-sm); color: var(--ink-2); }
.mt-rows { list-style: none; margin: 0; padding: 0; }
.mt-r { display: grid; grid-template-columns: 116px minmax(0, 1fr); gap: 4px 14px; padding: 14px 0 6px; border-top: 1px solid var(--hair); scroll-margin: 90px; }
.mt-r:first-child { border-top: 0; }
.mt-v { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 9px; background: #0a0c0f; }
.mt-no { padding: 0 6px; box-sizing: border-box; background: var(--tint); color: var(--ink-2); font-size: 13px; line-height: 1.3; text-align: center; }
.mt-n { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; margin: 0; font-size: var(--t-ui); line-height: 1.35; }
.mt-n b { font-weight: 600; }
.mt-n span { font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.mt-q { margin: 3px 0 0; font-size: 16px; line-height: 1.45; color: var(--body); }
.mt-fig { margin: 6px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.mt-fig b { color: var(--ink); }
.mt-do { position: relative; grid-column: 2; font-size: var(--t-sm); }
.mt-do > .vs-c > summary { width: max-content; padding-right: 20px; }
.mt-do > .vs-c[open] { padding-bottom: 14px; }
.mt .vs-m form { width: 210px; }
.mt-r .vs-ck { margin: 6px 0 0; }
@media (max-width: 639px) { .mt-do:has(> .vs-c[open]) { grid-column: 1 / -1; } }
@media (min-width: 640px) { .mt-r { grid-template-columns: 200px minmax(0, 1fr); gap: 4px 20px; } }
.mt-f { display: grid; gap: 10px; }
.mt-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 10px 14px; }
.mt-two > div, .mt-set > div { display: grid; gap: 4px; align-content: start; min-width: 0; }
.mt-two label, .mt-set label, .mt-l { font-size: var(--t-sm); font-weight: 550; color: var(--ink-2); }
.mt-two .st-input, .mt-set .st-input, .mt-set .st-text { width: 100%; box-sizing: border-box; }
.mt-l { margin-bottom: -6px; }
.mt-set { display: grid; gap: 14px; }
.mt-ck label { display: flex; align-items: center; gap: 10px; min-height: 40px; color: var(--ink); }
.mt-ck input[type="checkbox"] { width: 20px; height: 20px; flex: none; }
.mt-src { margin: 10px 0 0; }
.vm-more .mt-hits { display: block; }
.vm-more .mt-hits li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 16px; padding: 14px 0; border-top: 1px solid var(--hair); }
.mt-hits p { margin: 0; line-height: 1.5; }
.mt-hits span { grid-row: 2; }
.vm-more .mt-hits form { grid-row: 1 / 3; grid-column: 2; align-self: center; margin: 0; }
`;
