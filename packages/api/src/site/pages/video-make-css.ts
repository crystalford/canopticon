// The look of Make a video (video-make.ts), added to the site's stylesheet.

export const VIDEO_MAKE_CSS = `
.vm-cards { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
.vm-card { display: grid; gap: 10px; color: var(--ink); text-decoration: none; }
.vm-card img, .vm-card .vm-you { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; }
.vm-card:hover b { color: var(--cobalt-ink); }
.vm-ct { display: grid; gap: 2px; }
.vm-ct span { font-size: var(--t-sm); color: var(--ink-2); }
.vm-you { display: grid; place-items: center; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 650; }
.vm-sts { display: grid; gap: 8px; margin: 12px 0 0; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); }
.vm-st { width: 100%; min-height: 48px; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.vm-st b { font-weight: 550; }
.vm-st span { flex: none; font-size: var(--t-sm); color: var(--ink-2); }
.vm-st:hover { border-color: var(--cobalt-line); background: var(--cobalt-soft); }
.vm-h { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; margin: 0 0 18px; }
.vm-ht { flex: 1 1 340px; min-width: 0; }
.vm-ht .adm-k { margin: 2px 0 0; }
.vm-title input { width: 100%; box-sizing: border-box; margin-left: -8px; padding: 4px 8px; border: 1px solid transparent; border-radius: 10px; background: none; color: var(--ink); font: inherit; font-size: clamp(21px, 2.4vw, 27px); font-weight: 700; letter-spacing: -0.01em; }
.vm-title input:hover { border-color: var(--rule); }
.vm-title input:focus { border-color: var(--cobalt-line); outline: var(--halo); background: var(--card); }
.vm-ha { display: flex; gap: 8px; }
.vm { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; align-items: start; }
.vm > * { min-width: 0; }
.vm h2 { margin: 0 0 10px; font-size: var(--t-md); font-weight: 650; }
.vm h3 { margin: 20px 0 6px; font-size: var(--t-ui); font-weight: 650; }
@media (min-width: 1000px) { .vm { grid-template-columns: minmax(280px, 5fr) minmax(0, 7fr) minmax(190px, 3fr); } .vm-back { display: none; } }
.vm-list ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.vm-p { display: flex; align-items: center; gap: 2px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); scroll-margin: 90px; }
.vm-p:hover { border-color: var(--rule-2); }
.vm-p.on { border-color: var(--cobalt); background: var(--cobalt-soft); }
.vm-p > a { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 8px; color: var(--ink); text-decoration: none; border-radius: 12px; }
.vm-p img, .vm-p .vm-you { flex: none; width: 96px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 7px; }
.vm-p.on .vm-you { background: var(--card); }
.vm-pt { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 1px; }
.vm-pn { display: flex; justify-content: space-between; gap: 8px; font-size: var(--t-ui); }
.vm-pn b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vm-s { flex: none; font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.vm-s.ok { color: var(--green); font-weight: 550; }
.vm-s.todo { color: var(--brick); font-weight: 550; }
.vm-w { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: var(--t-sm); line-height: 1.4; color: var(--ink-2); }
.vm-p form { display: grid; padding: 0 4px 0 0; }
.vm-i { display: grid; place-items: center; width: 34px; height: 30px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--ink-2); cursor: pointer; }
.vm-i:hover { background: var(--tint); color: var(--ink); }
.vm-add { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 0; }
.vm-mid { padding: 18px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.vm-mid .st-video { margin: 0 0 14px; }
.vm-back { margin: 0 0 12px; font-size: var(--t-sm); }
.vm-say { font-size: 18px; line-height: 1.5; min-height: 130px; }
.vm-mid .adm-k { margin: 6px 0 0; }
.vm-looks { border: 0; margin: 18px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.vm-looks legend { padding: 0; margin: 0 0 8px; font-size: var(--t-ui); font-weight: 650; }
.vm-look { position: relative; display: grid; align-content: start; gap: 3px; padding: 10px; border: 1px solid var(--rule); border-radius: 12px; cursor: pointer; font-size: var(--t-sm); line-height: 1.35; color: var(--ink-2); }
.vm-look b { color: var(--ink); font-weight: 600; }
.vm-look input { position: absolute; opacity: 0; }
.vm-look:hover { border-color: var(--cobalt-line); }
.vm-look:has(input:checked) { border-color: var(--cobalt); background: var(--cobalt-soft); }
.vm-look:has(input:focus-visible) { outline: var(--halo); }
.vm-sk { position: relative; width: 74px; height: 128px; margin: 0 auto 8px; border-radius: 10px; overflow: hidden; background: var(--panel); display: flex; flex-direction: column; }
.vm-sk .vm-me { flex: 1; display: grid; place-items: center; background: var(--cobalt); color: #fff; font-weight: 650; }
.vm-sk .vm-stop { height: 44px; display: block; }
.vm-sk img { width: 100%; height: 100%; object-fit: cover; display: block; }
.vm-sk .vm-stop img { opacity: .6; }
.vm-sk .vm-cap { position: absolute; left: 4px; right: 4px; bottom: 22px; padding: 2px 0; border-radius: 5px; background: rgba(11, 12, 15, .78); color: #fff; font-size: 11px; font-weight: 600; text-align: center; }
.vm-facts { margin: 0; padding: 0; list-style: none; }
.vm-facts li { padding: 9px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.vm-mid .st-row { margin: 18px 0 0; }
.vm-trim { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.vm-trim div { display: grid; gap: 6px; justify-items: start; }
.vm-trim label { font-size: var(--t-sm); font-weight: 600; }
.vm-trim .st-input { width: 88px; }
.vm-more { scroll-margin-top: 80px; }
.vm-more ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.vm-more li { display: grid; gap: 8px; }
.vm-more img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; }
.vm-more b { display: block; font-size: var(--t-sm); font-weight: 550; line-height: 1.35; }
.vm-more li span { font-size: var(--t-sm); color: var(--ink-2); }
.vm-more form.vm-find { margin: 0; }
.vm-more li form { margin: 6px 0 0; }
@media (max-width: 999px) {
  .vm-more li { grid-template-columns: 120px minmax(0, 1fr); align-items: start; }
  .vm.one .vm-list, .vm.one .vm-more { display: none; }
  .vm:not(.one) .vm-mid { display: none; }
  .vm-ha { width: 100%; } .vm-ha .btn { min-height: 46px; } .vm-ha > * { flex: 1; } .vm-ha form .btn { width: 100%; } .vm-ha a.btn { justify-content: center; }
  .vm-i { width: 44px; height: 36px; }
}
@media (max-width: 480px) { .vm-looks { grid-template-columns: 1fr; } .vm-look { grid-template-columns: 74px 1fr; column-gap: 12px; } .vm-look .vm-sk { grid-row: 1 / span 3; margin: 0; height: 96px; width: 58px; } .vm-sk .vm-stop { height: 34px; } }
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
.vm-take { margin: 18px 0 0; padding: 12px 14px; border: 1px solid var(--hair); border-radius: 12px; }
.vm-take summary { cursor: pointer; font-weight: 600; font-size: var(--t-ui); }
.vm-take summary span { font-weight: 400; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.vm-take > div { margin: 12px 0 0; }
.vm-take .st-video { max-height: 46vh; object-fit: contain; }
.vm-take audio { width: 100%; }
.vm-take blockquote { margin: 12px 0; padding: 0; line-height: 1.5; color: var(--ink-2); }
/* The video played through before it is made. */
.vm-see { align-items: center; }
.vm-see .vm-screen { flex: 1; min-height: 0; aspect-ratio: 9 / 16; max-width: 100%; position: relative; overflow: hidden; border-radius: 16px; background: #101a33; }
.vm-see .vm-top { position: absolute; left: 0; right: 0; top: -100%; height: 58.4%; display: grid; place-items: center; background: #24386c; transition: top .34s cubic-bezier(.2, .8, .3, 1); }
.vm-see .vm-top video { width: 100%; height: 100%; object-fit: cover; object-position: 50% 35%; }
.vm-see .vm-top [hidden] { display: none; }
.vm-see .vm-top p { margin: 0; padding: 0 20px; font-size: clamp(15px, 2.4vh, 21px); line-height: 1.4; font-weight: 550; text-align: center; }
.vm-see .vm-bot { position: absolute; left: 0; right: 0; top: 31.2%; transition: top .34s cubic-bezier(.2, .8, .3, 1); }
.vm-see .vm-bot video { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.vm-see.talk .vm-top { top: 0; }
.vm-see.talk .vm-bot { top: 58.4%; }
.vm-see.talk .vm-bot video { opacity: .75; }
.vm-see.alone .vm-top { height: 100%; }
.vm-see .vm-k { margin: 0; max-width: 60ch; text-align: center; }
.vm-seeb { display: flex; gap: 8px; }
.vm-seeb .btn { min-height: 46px; }
@media (prefers-reduced-motion: reduce) { .vm-see .vm-top, .vm-see .vm-bot { transition: none; } }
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
`;
