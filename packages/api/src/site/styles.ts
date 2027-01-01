// THE BLACK BOX STYLESHEET — the redesigned public record, served at /site.css.
//
// docs/blackbox/README.md is the spec and the pages in its prototype are the
// tie-breaker ("when a page and this README disagree, the page wins"). The
// prototypes carry every style inline; this is those inline styles collected
// into one sheet, named by what they are for. Values are copied, not
// approximated: if a number here looks arbitrary, it is the prototype's.
//
// Rules this sheet keeps (pinned by tests/site-styles.test.ts):
//   - colours are tokens on :root; the only literals outside :root are the
//     per-topic pill pairs, which are data and ride inline on the element;
//   - no box-shadow anywhere — depth is hairlines, hover tints, nothing lifts;
//   - no backtick inside this template literal (it ends the string early);
//   - the reading column is 720px and nothing inside it sets its own measure.

import { GRAPHICS_CSS } from "./graphics";
import { BRAND_CSS } from "./pages/brand-css";
import {
  EVENTS_CSS,
  PIPELINE_CSS,
  SOURCES_ADMIN_CSS,
  SOURCES_CSS,
  YT_INSIGHTS_CSS,
} from "./pages/clip-sources-css";
import { coverRules, coverTokens } from "./pages/cover-tokens";
import { emblemRules, emblemTokens } from "./pages/emblems";
import { FRONT_CSS } from "./pages/front-css";
import { RECORDS_CSS } from "./pages/records-css";
import { SAY_CSS } from "./pages/say-css";
import { STUDIO_CSS } from "./pages/studio-css";
import { VIDEO_MAKE_CSS } from "./pages/video-make-css";

export const SITE_CSS = `
:root {
  /* Clean light by default (2026-11-28); dark follows the device, or the
     reader's choice (data-theme on <html>), below. Form fields follow the
     page, not the device (2026-12-09: a light page on a dark device had
     drawn its fields dark). */
  color-scheme: light;
  --paper: #fafafa;
  --card: #ffffff;
  --tint: #f1f2f4;
  --tint-2: #f4f5f7;
  --tint-3: #f6f7f9;
  --ink: #0b0c0f;
  --body: #262a33;
  --ink-2: #464b57;
  --muted: #646a77;
  --hint: #868b97;
  --rule: #e1e3e8;
  --rule-2: #c3c7cf;
  --hair: #e8eaee;
  --hair-2: #f0f1f4;
  --cobalt: #2a5bd7;
  --cobalt-soft: #e7edfb;
  --cobalt-ink: #1d4bb8;
  --cobalt-line: #c8d4f3;
  --cobalt-hover: #d7e1f8;
  --switch: #8b909b;
  --brick: #d2452b;
  --green: #23824f;
  --green-bg: #e4f3ea;
  --green-ink: #17643a;
  --green-hover: #d4ebdd;
  --green-wash: #eef7f1;
  --mark: rgba(35, 130, 79, .13);
  --clay-bg: #fbeae3;
  --clay-ink: #8f3b22;
  --clay-wash: #fcf3ee;
  --clay-line: #e9c3b3;
  --green-line: #cde6d6;
  --amber: #a8782a;
  --amber-ink: #6b4e14;
  --violet-bg: #efe9f8;
  --violet-ink: #5a2d82;
  /* Washes and marks that were written as raw colours. */
  --header: rgba(250, 250, 250, .86);
  --fig: #f6f7f9;
  --dot: #dde0e6;
  --grade-mid: #a7acb6;
  --violet-wash: #f7f5fb;
  --violet-line: #ebe6f3;
  --violet-num: #7a52a8;
  --blue-wash: #f0f4fc;
  --sand-wash: #f5f3ee;
  --red-wash: #f9e6e1;
  --red-ink: #8a2f1f;
  --press: rgba(11, 12, 15, .05);
  --on-ink: #fafafa;
${emblemTokens(0)}
${coverTokens(0)}
  /* The refinement pass (2026-11-29): index pages stand on a cool grey ground
     with white cards; reading pages stay white. One dark panel, one coloured
     one (the McLuhan series), both with their own text colours. */
  --ground: #eef1f5;
  --ground-header: rgba(238, 241, 245, .86);
  --fig-2: #f2f5f9;
  --panel: #0f1217;
  --on-panel: #f4f6f9;
  --on-panel-2: #a7afbc;
  --on-panel-line: rgba(255, 255, 255, .14);
  --series-a: #5427b0;
  --series-b: #2d43c2;
  --sans: Geist, system-ui, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, monospace;
  --frame: 1240px;
  --read: 720px;
  --rail: 280px;
  /* A soft focus halo for fields: an outline, never a shadow. */
  --halo: 3px solid var(--cobalt-soft);
  /* One type scale: eight fixed steps for interface and reading text, four
     fluid ones for headings. Every font-size below is one of these. */
  --t-xs: 12px;
  --t-sm: 13px;
  --t-ui: 14px;
  --t-md: 15px;
  --t-body: 17px;
  --t-read: 18px;
  --t-lg: 20px;
  --t-xl: 22px;
  --t-lede: clamp(18px, 1.8vw, 22px);
  --t-quote: clamp(20px, 2.2vw, 26px);
  --t-h2: clamp(26px, 2.6vw, 32px);
  --t-h1: clamp(28px, 3.2vw, 40px);
  --t-display: clamp(32px, 3.8vw, 48px);
}
/* Dark: the device's setting, unless the reader chose light; or the reader's
   choice of dark. The same tokens twice, so the two can never disagree. */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
  --paper: #0b0c0f;
  --card: #121419;
  --tint: #1b1e25;
  --tint-2: #171a20;
  --tint-3: #15181e;
  --ink: #eef0f3;
  --body: #c9cdd5;
  --ink-2: #a6abb6;
  --muted: #8a8f9b;
  --hint: #6e7380;
  --rule: #272b33;
  --rule-2: #3b4049;
  --hair: #1f232a;
  --hair-2: #1a1d23;
  --cobalt: #8aa6ff;
  --cobalt-soft: #1c2540;
  --cobalt-ink: #a9bdff;
  --cobalt-line: #2e3a63;
  --cobalt-hover: #243055;
  --switch: #5c616c;
  --brick: #ff7656;
  --green: #5fcf8f;
  --green-bg: #14281d;
  --green-ink: #8fe0b2;
  --green-hover: #1b3526;
  --green-wash: #101e16;
  --mark: rgba(95, 207, 143, .18);
  --clay-bg: #2d1a14;
  --clay-ink: #ffb39e;
  --clay-wash: #1f1410;
  --clay-line: #5a3427;
  --green-line: #244a33;
  --amber: #d9a74a;
  --amber-ink: #e9c27a;
  --violet-bg: #231b31;
  --violet-ink: #cbb2f2;
  --header: rgba(11, 12, 15, .82);
  --fig: #0f1115;
  --dot: #22262e;
  --grade-mid: #5d626d;
  --violet-wash: #15121c;
  --violet-line: #241e30;
  --violet-num: #b79cff;
  --blue-wash: #121828;
  --sand-wash: #16151a;
  --red-wash: #2a1612;
  --red-ink: #ffab98;
  --press: rgba(238, 240, 243, .07);
  --on-ink: #0b0c0f;
  --ground: #0b0c0f;
  --ground-header: rgba(11, 12, 15, .82);
  --fig-2: #0f1115;
  --panel: #171a21;
  --on-panel: #eef0f3;
  --on-panel-2: #9aa1ad;
  --on-panel-line: rgba(255, 255, 255, .1);
  --series-a: #3f1d86;
  --series-b: #22339a;
${emblemTokens(1)}
${coverTokens(1)}
  color-scheme: dark;
  }
:root:not([data-theme="light"]) .pill[style], :root:not([data-theme="light"]) .tpill[style], :root:not([data-theme="light"]) a.pp-term { background: var(--tint) !important; color: var(--ink-2) !important; }
:root:not([data-theme="light"]) .e-kind[style] { color: var(--ink) !important; }
}
:root[data-theme="dark"] {
  --paper: #0b0c0f;
  --card: #121419;
  --tint: #1b1e25;
  --tint-2: #171a20;
  --tint-3: #15181e;
  --ink: #eef0f3;
  --body: #c9cdd5;
  --ink-2: #a6abb6;
  --muted: #8a8f9b;
  --hint: #6e7380;
  --rule: #272b33;
  --rule-2: #3b4049;
  --hair: #1f232a;
  --hair-2: #1a1d23;
  --cobalt: #8aa6ff;
  --cobalt-soft: #1c2540;
  --cobalt-ink: #a9bdff;
  --cobalt-line: #2e3a63;
  --cobalt-hover: #243055;
  --switch: #5c616c;
  --brick: #ff7656;
  --green: #5fcf8f;
  --green-bg: #14281d;
  --green-ink: #8fe0b2;
  --green-hover: #1b3526;
  --green-wash: #101e16;
  --mark: rgba(95, 207, 143, .18);
  --clay-bg: #2d1a14;
  --clay-ink: #ffb39e;
  --clay-wash: #1f1410;
  --clay-line: #5a3427;
  --green-line: #244a33;
  --amber: #d9a74a;
  --amber-ink: #e9c27a;
  --violet-bg: #231b31;
  --violet-ink: #cbb2f2;
  --header: rgba(11, 12, 15, .82);
  --fig: #0f1115;
  --dot: #22262e;
  --grade-mid: #5d626d;
  --violet-wash: #15121c;
  --violet-line: #241e30;
  --violet-num: #b79cff;
  --blue-wash: #121828;
  --sand-wash: #16151a;
  --red-wash: #2a1612;
  --red-ink: #ffab98;
  --press: rgba(238, 240, 243, .07);
  --on-ink: #0b0c0f;
  --ground: #0b0c0f;
  --ground-header: rgba(11, 12, 15, .82);
  --fig-2: #0f1115;
  --panel: #171a21;
  --on-panel: #eef0f3;
  --on-panel-2: #9aa1ad;
  --on-panel-line: rgba(255, 255, 255, .1);
  --series-a: #3f1d86;
  --series-b: #22339a;
${emblemTokens(1)}
${coverTokens(1)}
  color-scheme: dark;
}
:root[data-theme="dark"] .pill[style], :root[data-theme="dark"] .tpill[style], :root[data-theme="dark"] a.pp-term { background: var(--tint) !important; color: var(--ink-2) !important; }
:root[data-theme="dark"] .e-kind[style] { color: var(--ink) !important; }

*, *::before, *::after { box-sizing: border-box; }
html { background: var(--paper); scroll-padding-top: 80px; overflow-x: clip; }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
body {
  margin: 0; background: var(--paper); color: var(--ink); font-family: var(--sans);
  -webkit-font-smoothing: antialiased; text-wrap: pretty; overflow-x: clip; max-width: 100%;
}
h1, h2, h3 { text-wrap: balance; }
a { color: inherit; text-decoration: none; }
a, button { transition: color .15s, border-color .15s, background-color .15s, opacity .15s, filter .15s; }
a:hover { color: var(--cobalt); border-color: var(--cobalt); }
a:focus-visible, button:focus-visible, summary:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 3px; border-radius: 2px; }
::selection { background: var(--cobalt-soft); color: var(--ink); }
mark { background: var(--mark); color: inherit; padding: 1px 0; border-radius: 3px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
input[type="search"] { -webkit-appearance: none; appearance: none; }
.vh { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
.tnum { font-variant-numeric: tabular-nums; }

/* ---- chrome ---------------------------------------------------------- */

.skip { position: absolute; left: -9999px; top: 10px; z-index: 40; background: var(--ink); color: var(--paper); padding: 8px 12px; font-size: var(--t-xs); font-weight: 500; }
.skip:focus { left: 16px; }
.skip:hover { opacity: .85; color: var(--paper); }
.hd { position: sticky; top: 0; z-index: 30; background: var(--header); backdrop-filter: saturate(1.4) blur(10px); -webkit-backdrop-filter: saturate(1.4) blur(10px); }
.hd-in { max-width: var(--frame); margin: 0 auto; padding: 8px 32px; min-height: 60px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 28px; border-bottom: 1px solid var(--hair); line-height: 1; }
/* Working pages (Admin's desk, a conversation): the header spans the window
   like the desk under it, and on a wide screen the page fills the window
   with its own scrolling panes — the composer never sits over a list. */
.hd.wide .hd-in { max-width: none; padding: 8px 20px; }
@media (min-width: 861px) {
  body.app { height: 100dvh; display: flex; flex-direction: column; overflow: hidden; }
  body.app .hd { flex: none; position: static; }
  body.app .main { flex: 1; min-height: 0; width: 100%; display: flex; flex-direction: column; }
  body.app .desk, body.app .ws { flex: 1; min-height: 0; }
  body.app .desk-side { min-height: 0; }
  body.app .desk-scroll { min-height: 0; overflow-y: auto; }
  body.app .desk-pane { overflow-y: auto; }
  body.app .ws-panes { height: auto; min-height: 0; }
}
/* Admin's frame (2026-12-08, pages/admin-frame.ts): places down the left,
   the page on the right, the page's own panes scrolling inside it. */
.main.adm-page { max-width: none; padding: 0; }
.adm { display: grid; grid-template-columns: 216px minmax(0, 1fr); min-height: calc(100vh - 57px); }
.adm-nav { display: flex; flex-direction: column; gap: 2px; padding: 22px 12px; border-right: 1px solid var(--hair); background: var(--card); }
/* Admin wears its own header: the mark and the theme, no public menu. */
body:has(.adm) .hd-in > .nav, body:has(.adm) .hd-search, body:has(.adm) .hd .admin, body:has(.adm) footer.ft { display: none; }
body:has(.adm) .theme-t { margin-left: auto; }
.hd-gear { display: none; }
@media (max-width: 860px) { body:has(.adm) .hd-gear { display: inline-grid; place-items: center; width: 34px; height: 34px; margin: 0 -10px 0 auto; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); color: var(--muted); } body:has(.adm) .hd-gear + .theme-t { margin-left: 0; } body:has(.adm) .hd-gear + .hd-gear { margin-left: 0; } }
body:has(.adm) .hd .hd-in { max-width: none; min-height: 60px; padding: 8px 20px; border-bottom: 1px solid var(--hair); }
@media (min-width: 861px) { body:not(.app) .adm-nav { position: sticky; top: 61px; height: calc(100vh - 61px); box-sizing: border-box; overflow-y: auto; } }
@media (max-width: 860px) { body:has(.adm) .hd .hd-in { min-height: 52px; padding: 6px 16px; } .adm-body .tbl { display: block; overflow-x: auto; } .adm-body code { overflow-wrap: anywhere; } }
.adm-l { display: flex; align-items: center; gap: 11px; padding: 10px; border-radius: 8px; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); text-decoration: none; }
.adm-l:hover { background: var(--tint); color: var(--ink); }
.adm-l.on { background: var(--tint); color: var(--ink); font-weight: 600; }
.adm-l.quiet { color: var(--muted); font-weight: 400; }
.adm-nav-f { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--hair); }
.adm-body { min-width: 0; padding: 32px 44px 72px; background: var(--paper); }
.adm-body > * { max-width: 1040px; }
.adm-body.flush { padding: 0; display: flex; flex-direction: column; background: var(--card); }
.adm-body.flush > * { max-width: none; }
.adm-h { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; margin-bottom: 24px; }
.adm-h h1 { margin: 0; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; color: var(--ink); }
.adm-h p { margin: 6px 0 0; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); max-width: 72ch; }
.adm-h-a { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.adm-h-a form { display: contents; }
.adm-flash { margin: 0 0 20px; padding: 10px 14px; border: 1px solid var(--green-line); border-radius: 10px; background: var(--green-bg); font-size: var(--t-ui); color: var(--green-ink); }
.adm-flash.bad { border-color: var(--brick); background: var(--red-wash); color: var(--brick); }
.fl-form { display: flex; gap: 8px; margin: 0 0 18px; }
.fl-findf { display: grid; gap: 8px; margin-top: 10px; }
.ap-acts { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.fl-findf textarea, .fl-findf input { width: 100%; box-sizing: border-box; padding: 8px 12px; border: 1px solid var(--hair); border-radius: 10px; background: var(--paper); color: var(--ink); font: inherit; }
.fl-findf .btn { justify-self: start; }
.fl-tabs { display: flex; gap: 4px; margin: 0 0 14px; }
.sd .sd-h { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; }
.sd .sd-c { margin: 8px 0; padding-left: 18px; }
.sd .sd-c li { margin: 4px 0; }
.sd-new { margin: 28px 0 14px; } .sd-new .adm-q { margin-top: 6px; }
.sd-fold { margin: 16px 0; }
.sd-fold > summary { cursor: pointer; font-weight: 600; margin-bottom: 8px; }
.hm-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 20px; }
.hm-t { display: flex; flex-direction: column; gap: 2px; padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); text-decoration: none; color: inherit; transition: border-color .15s; }
.hm-t:hover { border-color: var(--cobalt-line); }
.hm-t.warn { border-color: var(--clay-line); background: var(--clay-wash); }
.hm-tk { font-size: var(--t-sm); color: var(--muted); }
.hm-tv { display: flex; align-items: center; gap: 8px; font-size: var(--t-xl); font-weight: 650; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.hm-tv small { font-size: var(--t-ui); font-weight: 500; color: var(--muted); }
.hm-ts { font-size: var(--t-xs); color: var(--muted); }
/* Admin's Traffic page (2026-12-17, pages/traffic.ts). */
.tr-per { display: flex; gap: 6px; }
.tr-chart { margin: 8px 0 0; }
.tr-chart svg { display: block; width: 100%; height: 140px; }
.tr-bar:hover path { opacity: .72; }
.tr-chart figcaption { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; font-size: var(--t-xs); color: var(--muted); }
.tr-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.tr-bl { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 10px; }
.tr-bl li { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; font-size: var(--t-sm); }
.tr-bn { color: var(--ink); overflow-wrap: anywhere; }
.tr-bv { font-variant-numeric: tabular-nums; color: var(--ink); }
.tr-bv small { color: var(--muted); }
.tr-bt { grid-column: 1 / -1; height: 6px; border-radius: 3px; background: var(--tint-2); overflow: hidden; }
.tr-bt span { display: block; height: 100%; border-radius: 3px; background: var(--cobalt); }
.tr-t td { font-variant-numeric: tabular-nums; }
.tr-pg { white-space: normal !important; min-width: 220px; }
.tr-pg small { display: block; color: var(--muted); font-size: var(--t-xs); overflow-wrap: anywhere; }
.tr-sf { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
.tr-sf li { display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; font-size: var(--t-sm); }
.tr-sf small, .tr-smn small { color: var(--muted); font-size: var(--t-xs); }
.tr-sm { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 10px; }
.tr-sm li { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.tr-smn { display: grid; gap: 2px; min-width: 0; }
.tr-in input { flex: 1 1 220px; min-width: 0; }
.fc-l { list-style: none; margin: 10px 0 14px; padding: 0; display: grid; gap: 12px; }
.fc-l li { padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; display: grid; gap: 4px; }
.fc-l li.on { border-color: var(--cobalt); }
.fc-q, .clip-fcq { margin: 0; font-weight: 500; }
.fc-q span, .clip-fcq span { color: var(--muted); font-weight: 400; }
.clip-fc { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 12px; }
.clip-fc li p { margin: 0 0 2px; }
.clip-fcn { color: var(--muted); font-size: var(--t-sm); }
.hm-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--muted); }
.hm-dot.on { background: var(--green); outline: 3px solid var(--green-wash); }
.hm-h-a { margin-left: auto; }
.adm-card > h2:has(.hm-h-a) { display: flex; align-items: baseline; }
.hm-big-ol { list-style: none; margin: 12px 0 0; padding: 0; }
.hm-big { padding: 14px 0; border-top: 1px solid var(--hair); }
.hm-big:first-child { border-top: 0; padding-top: 0; }
.hm-big-h { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 12px; align-items: start; }
.hm-big-h b { display: block; font-size: var(--t-ui); font-weight: 600; color: var(--ink); line-height: 1.35; }
.hm-big-h b a { color: inherit; text-decoration: none; }
.hm-big-h b a:hover { text-decoration: underline; }
.hm-big-n { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 700; font-size: var(--t-sm); }
.hm-big-b { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 12px 0 0 42px; }
.hm-bigs .hm-big h3 { margin: 0 0 6px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.hm-bigs .hm-big-l { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: var(--t-sm); }
.hm-big-l a { color: var(--ink); }
.hm-big-f { margin: 12px 0 0 42px; }
.hm-big-f ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.hm-bigs .hm-big-f li { font-size: var(--t-sm); display: grid; gap: 4px; }
.hm-bigs .hm-big-f p { margin: 0; color: var(--ink); }
.hm-big-f form { margin: 0; }
.hm-big .cc-acts { margin: 12px 0 0 42px; display: flex; flex-wrap: wrap; gap: 8px; }
.hm-big .cc-acts form { margin: 0; }
.sd-big { margin: 6px 0 10px; font-size: var(--t-sm); color: var(--muted); }
@media (max-width: 640px) { .hm-big-b { grid-template-columns: 1fr; margin-left: 0; } .hm-big-f, .hm-big .cc-acts { margin-left: 0; } }
.hm-need-l { list-style: none; margin: 0; padding: 0; }
.hm-need { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--hair); }
.hm-need:first-child { border-top: 0; padding-top: 0; }
.hm-n { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 30px; padding: 0 6px; border-radius: 15px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 650; font-size: var(--t-ui); font-variant-numeric: tabular-nums; }
.hm-need b { font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.hm-need p { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.hm-act { display: flex; gap: 6px; }
.hm-act form { display: contents; }
.hm-lane + .hm-lane { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--hair); }
.hm-lane h3 { margin: 0 0 8px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.hm-sched { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.hm-sched li { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; gap: 10px; align-items: baseline; font-size: var(--t-ui); line-height: 1.35; }
.hm-sched time { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.hm-sched a { color: var(--ink); text-decoration: none; }
.hm-sched a:hover { color: var(--cobalt); }
.hm-clips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.hm-clip { display: flex; flex-direction: column; gap: 8px; text-decoration: none; color: inherit; }
.hm-clip img { width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; border: 1px solid var(--hair); background: var(--tint); }
.hm-clip-m { display: flex; flex-direction: column; gap: 3px; }
.hm-clip b { font-size: var(--t-ui); font-weight: 600; line-height: 1.3; color: var(--ink); }
.hm-clip:hover b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.hm-clip-s { display: flex; gap: 6px; align-items: center; margin-top: 2px; }
.hm-fold { margin-top: 14px; }
.hm-fold > summary { cursor: pointer; font-size: var(--t-sm); color: var(--muted); }
@media (max-width: 640px) { .hm-need { grid-template-columns: 34px minmax(0, 1fr); } .hm-act { grid-column: 2; } .hm-clips { grid-template-columns: minmax(0, 1fr); } }
.ctabs { display: flex; flex-wrap: wrap; gap: 4px; margin: -8px 0 20px; border-bottom: 1px solid var(--hair); }
.ctab { padding: 8px 12px; font-size: var(--t-ui); color: var(--muted); text-decoration: none; border-bottom: 2px solid transparent; margin-bottom: -1px; }
.ctab:hover { color: var(--ink); }
.ctab.on { color: var(--ink); font-weight: 600; border-bottom-color: var(--cobalt); }
.ctab.out { margin-left: auto; }
@media (max-width: 640px) { .ctabs { flex-wrap: nowrap; gap: 0; justify-content: space-between; overflow-x: auto; scrollbar-width: none; } .ctabs::after { content: ""; flex: 1 0 0; } .ctab { padding: 8px 7px; font-size: var(--t-sm); white-space: nowrap; } .ctab:first-child { padding-left: 0; } }
.desk-top .ctabs { margin: 0 0 0 auto; border-bottom: 0; }
.cf { display: inline-flex; gap: 2px; padding: 3px; margin: 0 0 14px; background: var(--ground); border-radius: 10px; }
.cf-o { padding: 5px 12px; border: 1px solid transparent; border-radius: 8px; font-size: var(--t-ui); color: var(--muted); text-decoration: none; }
.cf-o:hover { color: var(--ink); }
.cf-o.on { background: var(--card); border-color: var(--hair); color: var(--ink); font-weight: 600; }
.cq-line { margin: 0; }
.cq-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 12px 0 4px; }
.cq-tile { background: var(--ground); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.cq-tile b { font-size: var(--t-xl); font-weight: 700; color: var(--ink); line-height: 1.1; }
.cq-tile span { font-size: var(--t-sm); color: var(--muted); }
.cq-ru { margin: 10px 0 0; font-size: var(--t-ui); line-height: 1.5; }
.cq-more { margin-top: 10px; }
.cq-more > summary { cursor: pointer; font-size: var(--t-sm); color: var(--muted); }
.cq-more p { margin: 8px 0 0; font-size: var(--t-ui); line-height: 1.5; }
.up-l { list-style: none; margin: 12px 0 0; padding: 0; }
.up-r { border-top: 1px solid var(--hair); padding: 12px 0; }
.up-h { display: flex; gap: 12px; align-items: flex-start; }
.up-n { min-width: 26px; height: 26px; border-radius: 13px; background: var(--tint); display: inline-flex; align-items: center; justify-content: center; font-size: var(--t-sm); font-weight: 600; }
.up-h p { margin: 2px 0 0; }
.up-h .es-m { flex: 1; min-width: 0; }
.ei-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ei-head .sec-h { margin: 0; }
.ei-l { list-style: none; margin: 8px 0 0; padding: 0; }
.ei { border-top: 1px solid var(--hair); padding: 18px 0; }
.ei-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: space-between; }
.ei-t { margin: 0; font-size: var(--t-lg); font-weight: 650; line-height: 1.3; color: var(--ink); flex: 1 1 260px; }
.ei-q { margin: 8px 0 6px; font-weight: 600; color: var(--ink); line-height: 1.5; max-width: 72ch; }
.ei-p, .ei-w, .ei-n { margin: 0 0 8px; color: var(--body); line-height: 1.6; max-width: 72ch; }
.ei-n { color: var(--muted); }
.ei-ds { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 10px 0 12px; }
.ei-lab { font-size: var(--t-sm); color: var(--muted); margin-right: 2px; }
.ei-d { display: inline-flex; gap: 5px; align-items: baseline; padding: 4px 10px; border: 1px solid var(--hair); border-radius: 99px; font-size: var(--t-sm); color: var(--ink-2); text-decoration: none; background: var(--paper); max-width: 100%; }
a.ei-d:hover { border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.ei-k { color: var(--muted); font-weight: 500; }
.ei-a { display: flex; gap: 8px; flex-wrap: wrap; }
.ei.small { padding: 10px 0; }
.ei-aside { margin-top: 10px; }
.ei-aside > summary, .ei-pieces > summary { cursor: pointer; color: var(--ink-2); }
.ei-pieces > summary { list-style: revert; }
.up-h form { flex-shrink: 0; }
.up-d { margin: 8px 0 0 38px; }
.up-d > summary { cursor: pointer; font-size: var(--t-sm); }
.up-d label { display: block; margin-top: 10px; }
.up-d .st-input, .up-d .st-text { width: 100%; }
.up-r > .cc-acts { margin-left: 38px; }
.up-v { display: block; width: calc(100% - 38px); max-width: 480px; aspect-ratio: 16 / 9; margin: 10px 0 0 38px; border-radius: 10px; background: #000; }
.sd-brief { white-space: pre-wrap; font-family: var(--mono); font-size: var(--t-sm); line-height: 1.5; margin: 0; }
.wk .wk-v { width: 100%; max-width: 720px; border-radius: 12px; background: #000; display: block; margin: 12px 0 6px; }
.wk-s { margin: 14px 0; padding-left: 20px; }
.wk-s li { margin: 0 0 10px; }
.wk-s p { margin: 4px 0 0; color: var(--ink-2); }
.wk-post textarea { width: 100%; font: inherit; font-size: var(--t-sm); padding: 10px 12px; border: 1px solid var(--hair); border-radius: 10px; background: var(--paper); color: var(--ink); margin: 8px 0; }
.wk-post summary { cursor: pointer; font-weight: 600; }
.fl-tabs a { padding: 6px 12px; border-radius: 999px; color: var(--ink-2); text-decoration: none; font-size: var(--t-sm); }
.fl-tabs a[aria-current="page"] { background: var(--ink); color: var(--on-ink); }
.fl-form .fl-name { flex: 0 1 220px; }
.fl-han .fl-text b { font-weight: 600; background: var(--wash-blue, transparent); }
.fl-more { grid-column: 1; margin: 2px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.fl-more summary { cursor: pointer; }
.fl-more p { margin: 6px 0 0; }
.fl-form input { flex: 1 1 auto; min-width: 0; padding: 8px 12px; border: 1px solid var(--hair); border-radius: 10px; background: var(--paper); color: var(--ink); font: inherit; }
.fl-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
/* A story in Admin (pages/story-admin.ts): what is gathered, what is made. */
.stp { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
.stp.one { grid-template-columns: minmax(0, 1fr); }
.stp-s { margin: 0; padding: 18px 20px 8px; }
.stp-s h2, .adm-card.stp-s > h2 { margin: 0 0 4px; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; }
.stp-row { display: flex; align-items: center; gap: 12px; margin: 0; padding: 14px 0; border-top: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.stp-s h2 + .stp-row, .stp-doors .stp-row:first-child { border-top: 0; }
.stp-h { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.stp-h + .stp-row { border-top: 0; }
.stp-only { align-self: center; padding: 6px 13px; border: 1px solid var(--hair); border-radius: 999px; font-size: var(--t-sm); color: var(--muted); }
.stp-set { margin-top: 20px; }
.stp-set > summary { font-weight: 600; cursor: pointer; }
.stp-set > form:first-of-type { margin-top: 16px; }
.stp-two { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--hair); }
.stp-two h3 { margin: 0 0 4px; font-size: var(--t-ui); font-weight: 650; }
.stp-w { margin: 0 0 12px; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); }
.adm-flash form { display: inline-block; margin: 0 0 0 10px; }
.nst + .nst { margin-top: 14px; }
.nst { scroll-margin-top: 70px; }
.adm-card.nst .stp-h { margin-bottom: 12px; }
.adm-card.nst .stp-h h2 { margin: 0; }
.adm-card.nst h2 { margin: 0 0 16px; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; }
.nst-f { display: grid; gap: 18px; justify-items: start; max-width: 620px; }
.nst-f label { display: grid; gap: 5px; width: 100%; }
.nst-f label b { font-size: var(--t-ui); font-weight: 600; }
.nst-f label span { font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.nst-f input { width: 100%; height: 48px; box-sizing: border-box; padding: 0 15px; border: 1px solid var(--rule); border-radius: 12px; background: var(--paper); color: var(--ink); font: inherit; font-size: 16px; }
.nst-f input:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.nst-q { margin: 0 0 20px; padding: 0 0 0 16px; border-left: 3px solid var(--rule-2); font-size: var(--t-md); line-height: 1.5; }
.nst-q cite { display: block; margin-top: 6px; font-style: normal; font-size: var(--t-sm); color: var(--muted); }
.nst-l { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--hair); }
.nst-l li { border-bottom: 1px solid var(--hair); }
.nst-l li:last-child { border-bottom: 0; }
.nst-l button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 15px 0; border: 0; background: none; color: var(--ink); font: inherit; font-size: var(--t-md); text-align: left; cursor: pointer; }
.nst-l b { font-weight: 600; }
.nst-l button:hover b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.nst-l span { flex: none; font-size: var(--t-sm); color: var(--muted); }
.fd-for { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 0 0 16px; padding: 12px 14px 12px 18px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.fd-for.on { border-color: var(--cobalt-line); background: var(--cobalt-soft); }
.fd-for p { margin: 0; font-size: var(--t-ui); }
.fd-for .btn { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.stp-doors { margin-bottom: 18px; padding-top: 8px; }
p.stp-row.off { display: block; font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.stp-b { flex: 1 1 auto; min-width: 0; }
.stp-b b { display: block; font-size: var(--t-md); line-height: 1.35; font-weight: 600; letter-spacing: -.012em; overflow-wrap: anywhere; }
.stp-b > span { display: block; margin-top: 3px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.stp-b .stp-new { display: inline; font-size: inherit; font-weight: 600; letter-spacing: 0; color: var(--cobalt-ink); }
a.stp-row:hover .stp-b > b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
a.stp-row:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 2px; border-radius: 8px; }
.stp-tag { flex: none; font-size: var(--t-sm); font-weight: 500; color: var(--muted); }
.stp-tag.on { color: var(--cobalt-ink); }
.stp-go { flex: none; color: var(--muted); }
.stp-names, .stp-more { border-top: 1px solid var(--hair); }
.stp-names > summary, .stp-more > summary { padding: 14px 0; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); cursor: pointer; }
.stp-names ul { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 14px; padding: 0; list-style: none; }
.stp-names li form { display: flex; align-items: center; height: 36px; padding: 0 4px 0 14px; border: 1px solid var(--hair); border-radius: 999px; font-size: var(--t-ui); white-space: nowrap; }
.stp-names i { font-style: normal; color: var(--muted); }
.stp-names li button { width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; color: var(--muted); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; }
.stp-names li button:hover { color: var(--ink); background: var(--tint-2); }
.stp-add { display: flex; gap: 8px; margin: 0 0 14px; }
.stp-add input { flex: 1 1 auto; min-width: 0; height: 42px; box-sizing: border-box; padding: 0 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; }
.stp-add button.btn { height: 42px; }
.stp-ask { margin-top: 20px; scroll-margin-top: 80px; }
.stp-full summary { cursor: pointer; }
.stp-full[open] summary { display: none; }
.btn.kept { background: var(--cobalt-soft); border-color: transparent; color: var(--cobalt-ink); font-weight: 600; }
.ac-in { margin: -8px 0 18px; font-size: var(--t-sm); color: var(--muted); }
.fd-c.wrap { flex-wrap: wrap; }
.fd-a { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
@media (max-width: 860px) {
  .stp { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .stp-s { padding: 16px 16px 4px; }
}
@media (max-width: 640px) {
  .fd-c.wrap { flex-wrap: nowrap; }
  .said > .fd-a { justify-content: flex-start; }
}
/* A project's research (pages/project-parts.ts), in Admin and on the site. */
.pj-two { grid-template-columns: minmax(0, 1fr) 340px; }
.pj, .pj-two > * { min-width: 0; }
.pj-f { display: flex; gap: 8px; margin: 12px 0; }
.pj-f input[type="search"] { flex: 1 1 auto; min-width: 0; height: 46px; box-sizing: border-box; padding: 0 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--paper); color: var(--ink); font: inherit; font-size: 16px; }
.pj-f input[type="search"]:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.pj-f button.btn { height: 46px; }
.pj-c { margin-bottom: 4px; }
.pj-d { margin: 0; padding: 18px 0 2px; font-size: var(--t-ui); font-weight: 600; letter-spacing: 0; color: var(--muted); }
.pj-l { margin: 0; padding: 0; list-style: none; }
.pj-l li { display: flex; align-items: center; gap: 10px; border-top: 1px solid var(--hair); }
.pj-l li:first-child { border-top: 0; }
.pj-l li > a { flex: 1 1 auto; min-width: 0; padding: 13px 0; color: var(--ink); text-decoration: none; }
.pj-l li > a b { display: block; font-size: var(--t-md); line-height: 1.38; font-weight: 600; letter-spacing: -.012em; overflow-wrap: anywhere; }
.pj-l li > a span { display: block; margin-top: 3px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.pj-l li > a:hover b { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.pj-l li > a:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 2px; border-radius: 8px; }
.pj-n { margin: 0; padding: 16px 0; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); }
.pj-new { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 10px 0 0; padding: 10px 12px 10px 14px; border-radius: 12px; background: var(--cobalt-soft); }
.pj-new p { margin: 0; font-size: var(--t-sm); line-height: 1.45; color: var(--body); }
.pj-new .btn { flex: none; }
.pj-m { position: relative; flex: none; }
.pj-m > summary { display: flex; align-items: center; justify-content: center; width: 40px; height: 44px; border-radius: 10px; font-size: 20px; line-height: 1; color: var(--muted); list-style: none; cursor: pointer; }
.pj-m > summary::-webkit-details-marker { display: none; }
.pj-m > summary:hover, .pj-m[open] > summary { background: var(--tint); color: var(--ink); }
.pj-m > div { position: absolute; right: 0; top: 100%; z-index: 5; display: grid; gap: 10px; width: 270px; padding: 14px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); }
.pj-m form { display: grid; gap: 8px; }
.pj-m select, .pj-to select { height: 42px; min-width: 0; max-width: 100%; box-sizing: border-box; padding: 0 10px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); color: var(--ink); font: inherit; font-size: 16px; }
.pj-to { display: flex; flex: none; align-items: center; gap: 8px; }
.pj-to select { width: 210px; }
.sec.pj, .pj-all { max-width: 860px; }
@media (max-width: 860px) { .pj-two { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .pj-l li:has(.pj-to) { flex-direction: column; align-items: stretch; gap: 0; }
  .pj-to { padding: 0 0 14px; }
  .pj-to select { flex: 1 1 auto; width: auto; }
}
/* Published (pages/published.ts): what is out, in one list. */
.fd-c a > span { font-variant-numeric: tabular-nums; }
.pbl-s { display: flex; gap: 18px; margin: 14px 2px; font-size: var(--t-ui); }
.pbl-s a { color: var(--muted); text-decoration: none; }
.pbl-s a:hover { color: var(--ink); }
.pbl-s b { font-weight: 600; color: var(--ink); }
.pbl { padding: 4px 20px; }
.pbl ul, .pbl-more ul, .pbl-c { margin: 0; padding: 0; list-style: none; }
.pbl li { border-top: 1px solid var(--hair); scroll-margin-top: 80px; }
.pbl li:first-child { border-top: 0; }
.pbl > .adm-q { padding: 16px 0; }
.pbl-r { display: flex; align-items: center; gap: 16px; padding: 14px 0; color: var(--ink); text-decoration: none; }
.pbl-r:hover .pbl-b > b { text-decoration: underline; text-underline-offset: 3px; }
.pbl-p { flex: none; width: 112px; height: 63px; border-radius: 9px; overflow: hidden; background: var(--rule); }
.pbl-p img { display: block; width: 100%; height: 100%; object-fit: cover; }
.pbl-b { flex: 1 1 auto; min-width: 0; display: grid; gap: 3px; }
.pbl-b > b { font-size: var(--t-md); line-height: 1.35; font-weight: 600; letter-spacing: -.012em; overflow-wrap: anywhere; }
.pbl-m, .pbl-v { font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.pbl-v:empty { display: none; }
.pbl-v b { font-weight: 600; color: var(--ink-2); }
.pbl-nets { flex: none; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; max-width: 130px; }
.pbl-none { flex: none; font-size: var(--t-sm); color: var(--muted); }
.pbl-clear { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 0 2px 14px; font-size: var(--t-ui); color: var(--muted); }
.pbl-next { display: flex; align-items: center; gap: 14px; margin: 16px 0 0; font-size: var(--t-sm); color: var(--muted); }
.pbl-more { margin-top: 36px; }
.pbl-more h2 { margin: 0 0 12px; font-size: var(--t-lg); font-weight: 650; letter-spacing: -.02em; color: var(--ink); }
.pbl-more ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
.pbl-l { display: block; height: 100%; box-sizing: border-box; padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); color: var(--ink); text-decoration: none; }
.pbl-l:hover { border-color: var(--rule-2); }
.pbl-l b { display: block; font-size: var(--t-md); font-weight: 600; }
.pbl-l span { display: block; margin-top: 2px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.pbl-2 { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 16px; align-items: start; }
.pbl-2.one { grid-template-columns: minmax(0, 1fr); }
.pbl-2 > div { display: grid; gap: 16px; }
.pbl-2 .sh-p { margin: 0; }
.pbl-2 .sh-p > .adm-q { margin-bottom: 14px; }
.pbl-card { display: block; width: 100%; height: auto; margin: 12px 0; border: 1px solid var(--hair); border-radius: 10px; }
.pbl-c li { border-top: 1px solid var(--hair); }
.pbl-c li:first-child { border-top: 0; }
.pbl-c a { display: flex; align-items: center; gap: 12px; padding: 10px 0; color: var(--ink); text-decoration: none; }
.pbl-c img { flex: none; width: 88px; height: 50px; border-radius: 7px; object-fit: cover; background: var(--rule); }
.pbl-c b { display: block; font-size: var(--t-ui); font-weight: 600; line-height: 1.35; }
.pbl-c a > span > span { font-size: var(--t-sm); color: var(--muted); }
@media (max-width: 900px) { .pbl-2 { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .pbl { padding: 2px 16px; }
  .pbl-r { flex-wrap: wrap; align-items: flex-start; gap: 8px 12px; }
  .pbl-p { width: 88px; height: 50px; }
  .pbl-b { flex-basis: calc(100% - 100px); }
  .pbl-nets, .pbl-none { margin-left: 100px; max-width: none; justify-content: flex-start; }
}

.sh-f textarea { field-sizing: content; }
.sh-done > span { font-size: var(--t-ui); color: var(--muted); }

/* Add-ons (pages/add-ons.ts): a row each, with its switch. */
.ao-s { margin-top: 24px; }
.ao-s > h2 { margin: 0 0 8px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.ao-l { margin: 0; padding: 0; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; list-style: none; }
.ao { position: relative; display: flex; align-items: center; gap: 13px; padding: 11px 16px; scroll-margin-top: 90px; }
.ao + .ao { border-top: 1px solid var(--hair); }
.ao:hover { background: var(--tint-3); }
.ao-i { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; background: var(--cobalt-soft); color: var(--cobalt-ink); }
.ao-b { flex: 1 1 auto; min-width: 0; }
.ao-b h3 { margin: 0; font-size: var(--t-md); font-weight: 600; letter-spacing: -.012em; line-height: 1.35; }
.ao-b h3 a { color: var(--ink); text-decoration: none; }
.ao-b h3 a::after { content: ""; position: absolute; inset: 0; }
.ao-b h1 { margin: 0; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; color: var(--ink); }
.ao-b p { margin: 3px 0 0; font-size: var(--t-ui); line-height: 1.45; color: var(--body); }
.ao-n { display: block; margin-top: 2px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.ao-n a, .ao-f { position: relative; z-index: 1; }
.ao-f { flex: none; margin: -8px; }
.ao-sw { display: block; padding: 8px; border: 0; background: none; cursor: pointer; border-radius: 12px; }
.ao-sw span { position: relative; display: block; width: 44px; height: 26px; border-radius: 99px; background: var(--rule-2); transition: background .15s; }
.ao-sw span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: left .15s; }
.ao-sw.on span { background: var(--cobalt); }
.ao-sw.on span::after { left: 21px; }
.ao-always { flex: none; font-size: var(--t-sm); color: var(--muted); }
.ao.off .ao-i, .ao-top.off .ao-i { background: var(--rule); color: var(--muted); }
.ao.off h3 a { color: var(--muted); }
.ao-top { display: flex; align-items: flex-start; gap: 16px; }
.ao-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 16px; align-items: start; }
.ao-2 .adm-card > h2 { margin: 0 0 8px; font-size: var(--t-md); font-weight: 600; }
.ao-2 .adm-card > p { margin: 0 0 12px; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.ao-2 .adm-card > p:last-child { margin-bottom: 0; }
.ao-2 .adm-card > h2:not(:first-child) { margin-top: 20px; }
.ao-w { margin: 0; padding: 0; list-style: none; font-size: var(--t-ui); }
.ao-w li { padding: 10px 0; border-top: 1px solid var(--hair); }
.ao-w li:first-child { border-top: 0; padding-top: 2px; }
.ao-gone { max-width: 520px; }
.ao-gone h1 { margin: 16px 0 6px; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; color: var(--ink); }
.ao-gone p { margin: 0 0 18px; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
@media (max-width: 900px) { .ao-l, .ao-2 { grid-template-columns: minmax(0, 1fr); } }

/* One search (pages/find.ts): a box, the parts as chips, and each part's
   rows with what can be done with them. */
.fd-f { display: flex; gap: 10px; margin: 0 0 16px; }
.fd-f input[type="search"] { flex: 1 1 auto; min-width: 0; height: 54px; box-sizing: border-box; padding: 0 18px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-lg); }
.fd-f input:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.fd-f button.btn { height: 54px; padding: 0 24px; border-radius: 14px; font-size: var(--t-md); }
.fd-c { display: flex; gap: 8px; margin: 0 0 18px; }
.fd-c a { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 15px; border: 1px solid var(--hair); border-radius: 999px; background: var(--card); color: var(--ink); font-size: var(--t-ui); font-weight: 500; white-space: nowrap; text-decoration: none; }
.fd-c a:hover { border-color: var(--rule-2); }
.fd-c a span { color: var(--muted); font-weight: 400; font-variant-numeric: tabular-nums; }
.fd-c a[aria-current] { background: var(--ink); border-color: var(--ink); color: var(--card); font-weight: 600; }
.fd-c a[aria-current] span { color: inherit; opacity: .72; }
.fd-s + .fd-s { margin-top: 14px; }
.fd-h { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 16px; }
.fd-h h2 { margin: 0; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; }
.fd-h span { font-size: var(--t-sm); color: var(--muted); }
.fd-l { list-style: none; margin: 8px 0 0; padding: 0; }
.fd-r { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 20px; align-items: center; padding: 14px 0; border-top: 1px solid var(--hair); }
.fd-r:first-child { border-top: 0; }
.fd-t { margin: 0; font-size: var(--t-md); line-height: 1.4; font-weight: 600; letter-spacing: -.012em; color: var(--ink); overflow-wrap: anywhere; }
.fd-t a { color: inherit; text-decoration: none; }
.fd-t a:hover { color: var(--cobalt-ink); }
.said > .fd-b > .fd-t { font-weight: 450; letter-spacing: 0; line-height: 1.5; }
.fd-t mark { background: var(--cobalt-soft); color: inherit; border-radius: 3px; padding: 0 2px; }
.fd-amt { margin-right: 6px; font-variant-numeric: tabular-nums; }
.fd-m { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.fd-m b { font-weight: 600; color: var(--ink-2); }
.fd-x { display: block; margin-top: 8px; padding-left: 11px; border-left: 2px solid var(--cobalt); }
.fd-undo { display: inline; margin-left: 8px; }
.fd-a form { margin: 0; }
.fd-all { margin: 4px 0 0; padding-top: 12px; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.fd-none { margin: 16px 2px 0; font-size: var(--t-sm); color: var(--muted); }
.fd-try { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 18px; font-size: var(--t-sm); color: var(--muted); }
.fd-try .chipb { height: 32px; padding: 0 13px; text-decoration: none; }
@media (max-width: 640px) {
  .fd-f { gap: 8px; }
  .fd-f input[type="search"] { height: 50px; padding: 0 14px; font-size: 16px; }
  .fd-f button.btn { height: 50px; padding: 0 16px; }
  .fd-c { margin: 0 -16px 16px; padding: 0 16px; overflow-x: auto; scrollbar-width: none; }
  .fd-c::-webkit-scrollbar { display: none; }
  .fd-s.adm-card { padding: 16px; }
  .fd-r.said { grid-template-columns: minmax(0, 1fr); }
}
.fl-hit { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; padding: 14px 0; border-top: 1px solid var(--hair); }
.fl-hit:first-child { border-top: 0; }
.fl-text { margin: 0; font-size: var(--t-body); line-height: 1.5; grid-column: 1; }
.fl-hit .adm-k { margin: 0; grid-column: 1; }
.fl-cut { grid-column: 2; grid-row: 1 / span 2; align-self: center; margin: 0; }
@media (max-width: 640px) { .fl-hit { grid-template-columns: 1fr; } .fl-cut { grid-column: 1; grid-row: auto; } }
/* A long admin action in progress (site.js): a moving bar at the top and a
   note with the time so far, until the next page arrives. */
/* Its own name: "busy" is also put on a form and on a video being made, and
   both were pinned over the top of the page by this. */
.busy-top { position: fixed; inset: 0 0 auto 0; z-index: 2000; pointer-events: none; }
.busy-bar { height: 3px; background: var(--rule); overflow: hidden; }
.busy-bar span { display: block; height: 100%; width: 30%; background: var(--cobalt); animation: busy-slide 1.4s ease-in-out infinite; }
@keyframes busy-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(340%); } }
.busy-note { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); display: grid; grid-template-columns: 1fr auto; gap: 2px 16px; align-items: baseline; width: min(560px, calc(100% - 32px)); padding: 14px 18px; border-radius: 12px; background: #0f1217; color: #fafafa; border: 1px solid var(--rule); font-size: var(--t-ui); pointer-events: auto; }
.busy-note small { grid-column: 1 / -1; opacity: 0.75; }
.busy-t { font-variant-numeric: tabular-nums; }
button.is-busy { opacity: 0.7; }
@media (prefers-reduced-motion: reduce) { .busy-bar span { animation: none; width: 100%; opacity: 0.6; } }
.adm-grid { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 20px; margin-bottom: 20px; align-items: start; }
.adm-more { margin-top: 12px; }
.adm-col { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.adm-card { padding: 20px 22px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.adm-card > h2 { margin: 0 0 14px; font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.adm-q { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); }
.adm-k { font-size: var(--t-sm); color: var(--muted); }
.adm-clip-b { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 18px; align-items: start; }
.adm-clip-i img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; border: 1px solid var(--hair); }
.adm-clip h3 { margin: 4px 0 6px; font-size: var(--t-md); font-weight: 600; line-height: 1.3; }
.adm-clip h3 a { color: var(--ink); text-decoration: none; }
.adm-clip h3 a:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.adm-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 12px; }
/* Admin's chat (pages/chat.ts). */
.ac-home { width: 100%; max-width: 760px !important; margin: 0 auto; padding: 56px 28px 72px; }
.ac-home h1 { margin: 0 0 22px; font-size: clamp(33px, 4.4vw, 50px); line-height: 1.04; font-weight: 700; letter-spacing: -.045em; text-wrap: balance; }
.ac-box { position: relative; border: 1px solid var(--rule-2); border-radius: 18px; background: var(--card); }
.ac-box:focus-within { border-color: var(--cobalt); }
.ac-box textarea { display: block; width: 100%; box-sizing: border-box; padding: 16px 18px 62px; border: 0; border-radius: 18px; background: none; color: var(--ink); font: inherit; font-size: 17px; line-height: 1.45; resize: none; outline: none; field-sizing: content; max-height: 40vh; }
.ac-file[hidden] { display: none; }
.ac-file { position: absolute; left: 12px; bottom: 13px; max-width: calc(100% - 80px); padding: 7px 13px; border: 1px solid var(--rule); border-radius: 99px; font-size: var(--t-sm); font-weight: 500; color: var(--body); cursor: pointer; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ac-file input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
.ac-file:focus-within { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.ac-q { margin: 12px 14px 0; padding: 8px 12px; border-left: 3px solid var(--cobalt); font-size: var(--t-sm); line-height: 1.45; color: var(--muted); max-height: 4.4em; overflow: hidden; cursor: pointer; }
.ac-send { position: absolute; right: 11px; bottom: 11px; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: var(--ink); color: var(--card); cursor: pointer; }
.ac-box.busy .ac-send { opacity: .35; pointer-events: none; }
.ac-starts:not([hidden]) { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.ac-mo { flex: none; }
.ac-mo > summary { list-style: none; padding: 10px 15px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); color: var(--body); font-size: var(--t-ui); font-weight: 500; cursor: pointer; }
.ac-mo > summary::-webkit-details-marker { display: none; }
.ac-mo[open] { flex-basis: 100%; }
.ac-mo[open] > summary { display: none; }
.ac-mo > div { display: flex; flex-wrap: wrap; gap: 8px; }
.ac-list h2 { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ac-starts button { padding: 10px 15px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); color: var(--body); font: inherit; font-size: var(--t-ui); font-weight: 500; cursor: pointer; }
.ac-starts button:hover { border-color: var(--rule-2); color: var(--ink); }
.ac-list { margin-top: 36px; padding: 6px 20px; border-radius: 16px; background: var(--tint-2); }
.ac-list h2 { margin: 14px 0 6px; font-size: var(--t-md); font-weight: 600; }
.ac-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 0; border-top: 1px solid var(--rule); color: var(--ink); text-decoration: none; }
.ac-row > span:first-child { min-width: 0; }
.ac-row b { display: block; font-size: var(--t-body); font-weight: 600; line-height: 1.3; letter-spacing: -.01em; }
.ac-row b + span { font-size: var(--t-sm); color: var(--muted); }
.ac-row:hover { color: var(--ink); border-color: var(--rule); }
.ac-row:hover b { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; text-decoration-color: var(--rule-2); }
/* Needs you: opened, answered and undone in its place (site/needs.ts). */
.nd-l { list-style: none; margin: 0; padding: 0; }
.nd { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 8px 20px; padding: 14px 0; border-top: 1px solid var(--rule); }
.nd summary { cursor: pointer; list-style: none; }
.nd summary::-webkit-details-marker { display: none; }
.nd summary b, .nd-h b { display: block; font-size: var(--t-body); font-weight: 600; line-height: 1.3; letter-spacing: -.01em; }
.nd summary span, .nd-h span { font-size: var(--t-sm); color: var(--muted); }
.nd summary span::after { content: ""; display: inline-block; width: 6px; height: 6px; margin: 0 0 3px 9px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg); }
.nd details[open] summary span::after { margin-bottom: -1px; transform: rotate(225deg); }
.nd details[open] { grid-column: 1 / -1; }
.nd-in { max-width: 68ch; padding: 10px 0 2px; font-size: 16px; line-height: 1.55; color: var(--body); }
.nd-in p { margin: 0 0 10px; }
.nd-in ul { list-style: none; margin: 0 0 6px; padding: 0; }
.nd-in li { padding: 0 0 8px; }
.nd-in li p { margin: 0 0 4px; }
.nd-in span { color: var(--muted); }
.nd-in li a { color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--rule-2); }
.nd-a { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.nd-a form { margin: 0; }
.nd-s { font-size: var(--t-sm); color: var(--ink-2); }
.nd-m { white-space: nowrap; }
.nd.done > details summary, .nd.done > .nd-h { opacity: .55; }
@media (max-width: 639px) { .nd { grid-template-columns: minmax(0, 1fr); } .nd-a .btn { min-height: 40px; } }
@media (max-width: 700px) {
}
.stp-i { flex: 0 0 84px; aspect-ratio: 4 / 3; border-radius: 10px; background: var(--tint); overflow: hidden; }
.stp-i i { display: grid; place-items: center; height: 100%; font-style: normal; font-size: 26px; font-weight: 700; color: var(--muted); }
.stp-i img { display: block; width: 100%; height: 100%; object-fit: cover; }
.stp-free { margin: 6px 0 24px; }
.stp-free h2 { margin: 0; font-size: var(--t-md); font-weight: 600; }
.stp-free .subj { margin-top: 12px; margin-bottom: 0; }
.stp-free .subj a:last-child { border-color: var(--rule); background: var(--card); color: var(--ink); font-weight: 400; }
.cb-sub { color: var(--ink-2); text-decoration: underline; text-decoration-color: var(--rule-2); text-underline-offset: 3px; }
.cb-sub:hover { color: var(--cobalt); }
.d-why { margin: 10px 0 0; }
.ac-note { margin: 26px 0 0; font-size: var(--t-sm); line-height: 1.55; color: var(--muted); display: flex; flex-wrap: wrap; gap: 6px 18px; }
.ac-note { align-items: center; }
.ac { display: grid; grid-template-columns: minmax(0, 1fr); flex: 1; }
.ac-talk { display: flex; flex-direction: column; min-width: 0; width: 100%; max-width: 700px; margin: 0 auto; padding: 20px 28px 0; box-sizing: border-box; }
.ac-top { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-bottom: 14px; }
.ac-top h1 { margin: 0; overflow: hidden; font-size: var(--t-ui); font-weight: 600; color: var(--muted); white-space: nowrap; text-overflow: ellipsis; }
.ac-top .btn { flex: none; }
.ac-log { flex: 1; display: flex; flex-direction: column; gap: 16px; padding: 6px 0 24px; }
.ac-me { align-self: flex-end; max-width: 86%; padding: 12px 16px; border-radius: 18px 18px 5px 18px; background: var(--cobalt-soft); color: var(--ink); font-size: 17px; line-height: 1.42; overflow-wrap: anywhere; }
.ac-it { font-size: 17px; line-height: 1.5; color: var(--body); }
.ac-it p { margin: 0 0 10px; }
.ac-it p:last-child { margin: 0; }
.ac-it b { color: var(--ink); }
.ac-it ul { margin: 0 0 10px; padding-left: 20px; }
.ac-it li { margin: 4px 0; }
.ac-it blockquote, .ac-me blockquote { margin: 0 0 8px; padding-left: 12px; border-left: 3px solid var(--cobalt-line); font-size: var(--t-ui); color: var(--muted); }
.ac-me p { margin: 0 0 8px; }
.ac-me p:last-child { margin: 0; }
.ac-steps { font-size: var(--t-sm); color: var(--muted); }
.ac-steps summary { display: flex; align-items: center; gap: 8px; cursor: pointer; list-style: none; }
.ac-steps summary::-webkit-details-marker { display: none; }
.ac-steps summary svg { flex: none; color: var(--green); }
.ac-steps ul { margin: 8px 0 0; padding-left: 26px; display: grid; gap: 4px; }
.ac-prop { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); }
.ac-dek { margin: 7px 0 0; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.ac-why { margin: 4px 0 0; padding-left: 18px; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.ac-ok { margin: 0; padding: 12px 15px; border-radius: 12px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-ui); line-height: 1.45; }
.ac-stop { align-self: flex-start; margin-top: -6px; }
.ac-more summary { padding: 13px 0; border-top: 1px solid var(--rule); font-size: var(--t-ui); font-weight: 500; color: var(--cobalt-ink); cursor: pointer; }
.up-back { margin: 0 0 14px; font-size: var(--t-ui); }
.up-back a { color: var(--muted); }
.up-back a::before { content: "\\2039\\00a0"; }
.ac-ed .btn.ac-fix { margin-top: 12px; }
.ac-next { display: flex; flex-wrap: wrap; gap: 9px;  padding: 0 18px 14px; background: var(--tint-3); }
.ac-chk { padding: 13px 18px; border-top: 1px solid var(--rule); font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.ac-chk summary { cursor: pointer; font-weight: 500; color: var(--ink); }
.ac-chk ul { margin: 10px 0 0; padding-left: 18px; display: grid; gap: 8px; }
.ac-chk .btn { margin-top: 12px; }
.ac-c .ac-dl { color: var(--cobalt-ink); text-decoration: underline; white-space: nowrap; }
.ac-wait span { display: block; margin-top: 5px; font-size: var(--t-sm); }
.ac-did { display: grid; gap: 4px; margin: 0 0 -6px; padding: 0; list-style: none; font-size: var(--t-sm); color: var(--muted); }
.ac-did li { display: flex; gap: 8px; }
.ac-did svg { flex: none; margin-top: 3px; color: var(--green); }
.ac-wait { font-size: var(--t-ui); color: var(--muted); animation: ac-breathe 1.6s ease-in-out infinite; }
@keyframes ac-breathe { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .ac-wait { animation: none; } }
.ac-bad { padding: 12px 15px; border-radius: 12px; background: var(--red-wash); color: var(--red-ink); font-size: var(--t-ui); line-height: 1.45; }
.ac-again:not([hidden]) { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ac-again p { margin: 0; font-size: var(--t-ui); color: var(--muted); }
.ac-ch { border: 1px solid var(--rule); border-radius: 16px; background: var(--card); overflow: hidden; }
.ac-ch.over { opacity: .62; }
.ac-pic { display: grid; gap: 1px; }
.ac-pic .pho, .ac-pic .pho.lead { min-height: 270px; aspect-ratio: auto; padding: 20px; border-radius: 0; }
.ac-pic .pho .pho-t { font-size: clamp(22px, 5.4vw, 31px); line-height: 1.06; letter-spacing: -.035em; }
.ac-pic .pho .pho-s { font-size: var(--t-ui); }
.ac-ed { padding: 14px 18px; border-bottom: 1px solid var(--hair); }
.ac-ed h3 { margin: 0 0 5px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.ac-ed h3 span { display: block; font-weight: 400; }
.ac-ed .was { margin: 0; font-size: var(--t-ui); line-height: 1.4; color: var(--muted); text-decoration: line-through; }
.ac-ed .now { margin: 4px 0 0; font-size: 17px; line-height: 1.32; font-weight: 600; letter-spacing: -.012em; color: var(--ink); }
.ac-act { display: flex; flex-wrap: wrap; align-items: center; gap: 9px; padding: 13px 18px; background: var(--tint-3); font-size: var(--t-ui); color: var(--body); }
.ac-act .btn { min-height: 42px; padding: 0 16px; font-size: var(--t-ui); }
.ac-act .btn.primary { height: auto; background: var(--cobalt); border-color: var(--cobalt); color: #fff; }
.ac-bad .btn { display: block; margin-top: 10px; }
.ac-live { display: inline-flex; align-items: center; gap: 7px; margin-right: 6px; font-weight: 600; color: var(--green-ink); }
.ac-full { font-size: var(--t-sm); color: var(--cobalt); }
.ac-c { margin-left: auto; font-size: var(--t-sm); color: var(--muted); }
.ac-talk > .ac-box { margin-bottom: 24px; }
.ac-side { display: none; }
@media (min-width: 1100px) {
  .ac.two { grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); }
  .ac.two .ac-pic, .ac.two .ac-full, .ac.two .ac-read { display: none; }
  .ac-side { position: sticky; top: 57px; display: flex; flex-direction: column; gap: 10px; height: calc(100vh - 57px); padding: 14px; box-sizing: border-box; background: var(--tint); }
  .ac-side-h { display: flex; align-items: center; justify-content: space-between; font-size: var(--t-ui); }
  .ac-side-h span { padding: 4px 11px; border-radius: 99px; background: var(--card); font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
  .ac-frame { position: relative; flex: 1; border: 1px solid var(--rule); border-radius: 14px; overflow: hidden; background: var(--paper); }
  .ac-frame iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0; transform-origin: 0 0; }
}
@media (max-width: 640px) {
  .ac-home { padding: 30px 16px 48px; }
  .ac-talk { padding: 14px 16px 0; }
  .ac-talk > .ac-box { margin-bottom: 16px; }
  .ac-act .btn { flex: 1 1 auto; }
}
/* The research tool (pages/research.ts): the question's own screens. */
.rs { display: grid; gap: 18px; min-width: 0; }
.rs > * { margin: 0; min-width: 0; }
.rs-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; font-size: var(--t-sm); font-weight: 500; color: var(--muted); }
.ac-talk > .rs-steps { margin: 0 0 14px; }
.rs-steps li { border-top: 3px solid var(--rule); }
.rs-steps a, .rs-steps span { display: block; padding: 8px 0 4px; color: inherit; text-decoration: none; }
.rs-steps .done { border-color: var(--ink); color: var(--ink-2); }
.rs-steps .done a:hover { color: var(--cobalt-ink); }
.rs-steps .on { border-color: var(--cobalt); color: var(--ink); font-weight: 650; }
.rs-h { font-size: clamp(25px, 3vw, 32px); line-height: 1.12; letter-spacing: -.032em; font-weight: 700; color: var(--ink); text-wrap: balance; overflow-wrap: anywhere; }
.rs-h2 { font-size: var(--t-md); font-weight: 600; }
.rs-h + .rs-sub { margin-top: -10px; }
.rs-sub { margin: 0; font-size: var(--t-body); line-height: 1.5; color: var(--muted); }
.rs-ans { font-size: 17px; line-height: 1.52; color: var(--body); }
.rs-ans p, .rs-ans ul { margin: 0 0 10px; }
.rs-ans ul { padding-left: 20px; }
.rs-ans :last-child { margin-bottom: 0; }
.rs-ans b { color: var(--ink); }
.rs-nums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; border: 1px solid var(--rule); border-radius: 14px; background: var(--rule); overflow: hidden; }
.rs-nums div { display: flex; flex-direction: column-reverse; justify-content: flex-end; gap: 2px; padding: 12px 14px; background: var(--card); }
.rs-nums dd { margin: 0; font-size: 23px; line-height: 1.1; font-weight: 700; letter-spacing: -.03em; color: var(--ink); font-variant-numeric: tabular-nums; }
.rs-nums dt { font-size: var(--t-sm); line-height: 1.3; color: var(--muted); }
.rs-parts { margin: 14px 0 0; padding: 0 16px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); list-style: none; }
.rs-parts li { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 12px 0; font-size: var(--t-body); line-height: 1.35; }
.rs-parts li + li { border-top: 1px solid var(--hair); }
.rs-parts b { min-width: 0; font-weight: 500; color: var(--ink); overflow-wrap: anywhere; }
.rs-parts span { flex: none; font-size: var(--t-sm); color: var(--muted); }
.rs-parts .ok { color: var(--green-ink); }
.rs-note { margin: 14px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.rs > .rs-note { margin: 0 2px; }
.rs-go { display: grid; gap: 9px; }
.rs-go .btn, .rs-one .btn { width: 100%; min-height: 48px; justify-content: center; box-sizing: border-box; font-size: var(--t-body); }
.rs-go .btn.primary, .pt-bar .btn.primary:not(:disabled) { background: var(--cobalt); border-color: var(--cobalt); color: #fff; }
.rs-go .rs-note { margin: 0 2px 4px; }
.rs-one { margin: 0; }
.rs-fix { padding: 15px 16px; border-radius: 14px; background: var(--red-wash); font-size: var(--t-ui); line-height: 1.5; color: var(--red-ink); }
.rs-fix h2 { margin: 0; font-size: var(--t-body); font-weight: 600; }
.rs-fix ul { margin: 8px 0 0; padding-left: 18px; }
.rs-fix .btn { margin-top: 12px; }
.rs-acts { display: flex; flex-wrap: wrap; gap: 9px; }
.rs-say { margin: 14px 0 10px; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.rs-say:first-child { margin-top: 2px; }
.rs-checks .ac-chk { padding: 12px 0 0; }
.rs-checks .ac-chk + .ac-chk { margin-top: 14px; }
.rs-checks .ac-chk:first-child { padding-top: 0; border-top: 0; }
.rs-said > summary { padding: 4px 2px; font-size: var(--t-ui); font-weight: 500; color: var(--muted); cursor: pointer; }
.rs-said > div { display: flex; flex-direction: column; gap: 16px; padding: 14px 0 4px; }
.ac-top p { margin: 0; font-size: var(--t-ui); }
.ac-top p a { color: var(--muted); text-decoration: none; }
.ac-top p a::before { content: "\\2039\\00a0"; }
.ac-top p a:hover { color: var(--ink); }
.rs-own textarea { display: block; width: 100%; box-sizing: border-box; margin-bottom: 10px; padding: 11px 13px; border: 1px solid var(--rule-2); border-radius: 11px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; line-height: 1.45; }
.pts { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.pt { border: 1px solid var(--rule); border-radius: 16px; background: var(--card); overflow: hidden; }
.pt:has(input:checked) { border-color: var(--cobalt); outline: 1px solid var(--cobalt); }
.pt-t { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 13px; padding: 16px; cursor: pointer; }
.pt.out .pt-t { display: block; cursor: auto; }
.pt-t input { width: 24px; height: 24px; margin: 0; accent-color: var(--cobalt); }
.pt-w { display: block; }
.pt-p { display: block; font-size: 17px; line-height: 1.38; font-weight: 600; letter-spacing: -.012em; color: var(--ink); text-wrap: pretty; }
.pt.out .pt-p { font-weight: 500; color: var(--body); }
.pt-y { display: block; margin-top: 6px; font-size: var(--t-ui); line-height: 1.45; color: var(--muted); }
.pt-v { display: inline-block; margin-top: 10px; padding: 3px 10px; border-radius: 99px; background: var(--green-bg); font-size: var(--t-sm); font-weight: 600; color: var(--green-ink); }
.pt-v.lim { background: var(--cobalt-soft); color: var(--cobalt-ink); }
.pt-v.no { background: var(--tint); color: var(--muted); }
.pt details { border-top: 1px solid var(--hair); }
.pt summary { padding: 12px 16px; font-size: var(--t-ui); font-weight: 500; color: var(--cobalt-ink); cursor: pointer; }
.pt-s { padding: 14px 16px; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.pt-s.vs { background: var(--tint-3); }
.pt-s h3 { margin: 0 0 6px; font-size: var(--t-sm); font-weight: 650; color: var(--ink-2); }
.pt-s p { margin: 0; }
.pt-s ul { display: grid; gap: 13px; margin: 0; padding: 0; list-style: none; }
.pt-s p + ul { margin-top: 13px; }
.pt-s li b { display: block; font-weight: 550; color: var(--ink); overflow-wrap: anywhere; }
.pt-s q { display: block; margin: 4px 0; padding-left: 11px; border-left: 3px solid var(--rule); font-size: var(--t-sm); line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
.pt-s li a { font-size: var(--t-sm); }
.pt-bar { position: sticky; z-index: 5; bottom: 0; margin: 0 -4px; padding: 12px 4px; background: linear-gradient(to top, var(--card) 72%, transparent); }
.pt-bar .btn { width: 100%; min-height: 48px; justify-content: center; font-size: var(--t-body); }
.pt-bar .btn:disabled { opacity: 1; background: var(--tint); border-color: var(--rule); color: var(--muted); }
.rs-home h1 { margin-bottom: 10px; }
.rs-home .ac-box { margin-top: 22px; }
.rs-opts { display: grid; gap: 14px; margin: 18px 0 34px; }
.rs-seg { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; padding: 0; border: 0; }
.rs-seg legend { float: left; width: 104px; padding: 0; font-size: var(--t-ui); font-weight: 500; color: var(--muted); }
.rs-seg label { position: relative; cursor: pointer; }
.rs-seg input { position: absolute; inset: 0; margin: 0; opacity: 0; }
.rs-seg span { display: block; padding: 9px 14px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); font-size: var(--t-ui); font-weight: 500; color: var(--body); }
.rs-seg input:checked + span { border-color: var(--cobalt); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.rs-seg input:focus-visible + span { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.rs-more > summary { padding: 15px 16px; border-top: 1px solid var(--hair); font-size: var(--t-ui); font-weight: 500; color: var(--cobalt-ink); cursor: pointer; }
.ac-starts a { padding: 10px 15px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); color: var(--body); font-size: var(--t-ui); font-weight: 500; text-decoration: none; }
.ac-starts a:hover { border-color: var(--rule-2); color: var(--ink); }
@media (max-width: 860px) {
  .adm-l.side { display: none; }
  .pt-bar { bottom: calc(66px + env(safe-area-inset-bottom)); }
}
@media (max-width: 640px) {
  .rs-seg legend { width: 100%; float: none; margin-bottom: 7px; }
  .rs-nums div { padding: 11px 12px; }
}
.adm-tag { display: inline-block; padding: 3px 9px; border-radius: 99px; background: var(--tint); font-size: var(--t-sm); font-weight: 500; color: var(--ink-2); }
.adm-tag.ok { color: var(--green); }
.adm-up-l { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.adm-up-l li { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 2px 12px; font-size: var(--t-ui); line-height: 1.4; }
.adm-up-l time { color: var(--muted); }
.adm-up-l a { color: var(--ink); text-decoration: none; font-weight: 500; }
.adm-up-l a:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.adm-up-l span { grid-column: 2; font-size: var(--t-sm); color: var(--muted); }
.adm-log { list-style: none; margin: 0; padding: 0; }
.adm-day + .adm-day { margin-top: 18px; }
.adm-day h3 { margin: 0 0 6px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.adm-day ul { list-style: none; margin: 0; padding: 0; }
.adm-ev { display: grid; grid-template-columns: 88px minmax(0, 1fr) auto; gap: 12px; align-items: baseline; padding: 8px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.45; }
.adm-ev-k { font-size: var(--t-sm); font-weight: 500; color: var(--muted); }
.adm-ev.k-clip .adm-ev-k, .adm-ev.k-post .adm-ev-k { color: var(--cobalt-ink); }
.adm-ev-t a { color: var(--ink); text-decoration: none; }
.adm-ev-t a:hover { color: var(--cobalt); text-decoration: underline; }
.adm-ev time { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.adm-tag.bad { color: var(--brick); }
.adm-sec { display: flex; align-items: baseline; gap: 10px; margin: 32px 0 12px; font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.adm-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.adm-stat { padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.adm-stat-k { font-size: var(--t-sm); color: var(--muted); }
.adm-stat-v { margin-top: 4px; font-size: var(--t-xl); font-weight: 650; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.adm-stat-s { margin-top: 2px; font-size: var(--t-xs); color: var(--muted); }
.cc-last { margin: 4px 0 0; }
.cc + .cc { margin-top: 16px; }
.cc-top { display: grid; grid-template-columns: minmax(0, 11fr) minmax(0, 9fr); gap: 20px; align-items: start; }
.cc-media .ca-v { border-radius: 10px; }
.cc-novid { aspect-ratio: 16 / 9; border-radius: 10px; background: var(--tint); display: grid; place-items: center; font-size: var(--t-ui); color: var(--muted); }
.cc-info { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.cc-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.cc-h { margin: 0; font-size: var(--t-lg); font-weight: 650; line-height: 1.25; letter-spacing: -.015em; }
.cc-h a { color: var(--ink); text-decoration: none; }
.cc-h a:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.cc-dek { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.cc-files { display: flex; flex-wrap: wrap; gap: 14px; font-size: var(--t-ui); }
.cc-stats { display: flex; flex-wrap: wrap; gap: 14px; font-size: var(--t-sm); color: var(--muted); }
.cc-stats b { color: var(--ink); font-weight: 600; }
.cc-post { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--hair); }
.cc-post textarea { width: 100%; margin-top: 6px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; font: inherit; font-size: var(--t-ui); line-height: 1.5; color: var(--ink); background: var(--card); resize: vertical; }
.cc-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.cc-acts form { display: contents; }
.cc-gap { flex: 1; }
.cc-shorts { padding-top: 10px; border-top: 1px dashed var(--hair); }
.cc-notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-top: 16px; }
.cc-note { padding: 12px 14px; border-radius: 10px; background: var(--tint); }
.cc-note-k { font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
.cc-note p { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--body); }
.cc-more { display: flex; flex-direction: column; gap: 0; margin-top: 14px; border-top: 1px solid var(--hair); }
.cc-more > details { border-bottom: 1px solid var(--hair); padding: 10px 0; }
.cc-more > details > summary { cursor: pointer; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); }
.cd-card { padding: 4px 22px; }
.adm-body > .adm-card + .adm-card { margin-top: 16px; }
.cd-list { list-style: none; margin: 0; padding: 0; }
.cd { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; padding: 16px 0; }
.cd + .cd { border-top: 1px solid var(--hair); }
.cd-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; font-size: var(--t-ui); color: var(--ink); }
.cd-q { margin: 6px 0 0; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.cd-why { margin: 4px 0 0; font-size: var(--t-xs); color: var(--muted); }
.cd-side { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.cd-side form { display: flex; gap: 6px; }
.cd-score { min-width: 40px; padding: 3px 8px; border-radius: 8px; background: var(--tint); text-align: center; font-size: var(--t-sm); font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.cd-src { list-style: none; margin: 0; padding: 0; }
.cd-src li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.adm-tag.q { color: var(--cobalt-ink); }
.ap { margin-bottom: 16px; padding: 0; overflow: hidden; }
.ap-h { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding: 18px 22px; }
.ap-h h2 { margin: 0; font-size: var(--t-md); font-weight: 650; letter-spacing: -0.01em; color: var(--ink); }
.ap-h p { margin: 2px 0 0; font-size: var(--t-ui); color: var(--muted); }
.ap-h form { margin: 0; }
.ap-state { display: flex; flex: 1 1 300px; align-items: flex-start; gap: 12px; min-width: 0; }
.ap-dot { flex: none; width: 10px; height: 10px; margin-top: 7px; border-radius: 50%; background: var(--rule); outline: 4px solid var(--tint); }
.ap.on .ap-dot { background: var(--green); outline-color: var(--green-bg); }
.ap-lanes { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1px; background: var(--hair); border-top: 1px solid var(--hair); }
.ap-lane { min-width: 0; padding: 16px 22px 18px; background: var(--paper); }
.ap-lh { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 16px; margin-bottom: 10px; }
.ap-lh h3 { margin: 0; font-size: var(--t-ui); font-weight: 650; color: var(--ink); }
.ap-meter { display: inline-flex; align-items: center; gap: 10px; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.ap-track { width: 72px; height: 6px; border-radius: 99px; background: var(--rule); overflow: hidden; }
.ap-track i { display: block; height: 100%; border-radius: 99px; background: var(--cobalt); }
.ap-sched { list-style: none; margin: 0; padding: 0; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); }
.ap-sched li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center; min-height: 44px; padding: 8px 12px; font-size: var(--t-ui); }
.ap-sched li + li { border-top: 1px solid var(--hair); }
.ap-sched time { min-width: 64px; padding: 2px 8px; border-radius: 6px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-sm); font-weight: 600; font-variant-numeric: tabular-nums; text-align: center; white-space: nowrap; }
.ap-t { color: var(--ink); font-weight: 500; line-height: 1.35; text-decoration: none; }
.ap-t:hover { color: var(--cobalt); }
.ap-side { display: inline-flex; align-items: center; gap: 8px; }
.ap-side form { margin: 0; }
.ap-sc { min-width: 24px; padding: 1px 6px; border-radius: 99px; background: var(--tint); color: var(--ink-2); font-size: var(--t-sm); font-weight: 600; font-variant-numeric: tabular-nums; text-align: center; }
.ap-more, .ap-empty { margin: 10px 2px 0; font-size: var(--t-sm); color: var(--muted); }
.ap-empty { margin-top: 0; padding: 14px 12px; border: 1px dashed var(--rule); border-radius: 10px; }
.ap-steps { margin: 12px 0 0; padding-left: 18px; line-height: 1.55; color: var(--ink-2); }
.ap-steps li + li { margin-top: 6px; }
.ap > h3 { margin: 18px 0 8px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.ap-lim { display: flex; flex-wrap: wrap; gap: 12px 18px; align-items: end; margin: 18px 0 10px; padding-top: 16px; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.ap-lim label { display: grid; gap: 4px; color: var(--muted); }
.ap-lim input { width: 90px; padding: 7px 10px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; font-variant-numeric: tabular-nums; }
.ap-lim input:focus { outline: var(--halo); border-color: var(--cobalt); }
/* Background jobs: the tray on every Admin page, and bars beside a clip. */
/* In the Admin side column, above "View the site", so it covers nothing;
   on a phone, where that column is a row of tabs, it floats at the foot. */
.jobs { margin: auto 0 0; padding: 12px; border-radius: 10px; background: var(--paper); border: 1px solid var(--hair); font-size: var(--t-sm); }
.jobs + .adm-nav-f { margin-top: 12px; }
.jobs[hidden] { display: none; }
.jobs-h { margin-bottom: 6px; font-weight: 600; color: var(--muted); }
.job { display: block; color: inherit; text-decoration: none; }
.job + .job { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--hair); }
.job > img { display: block; width: 100%; aspect-ratio: 16 / 9; margin-bottom: 8px; border-radius: 7px; object-fit: cover; background: var(--rule); }
.job-t { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-weight: 600; line-height: 1.35; color: var(--ink); }
/* One picture is enough in a column this narrow. */
.job + .job > img { display: none; }
a.job:hover .job-t { text-decoration: underline; }
.job-w { margin-top: 2px; color: var(--muted); line-height: 1.4; font-variant-numeric: tabular-nums; }
.job-n { display: block; margin-top: 4px; color: var(--muted); line-height: 1.4; }
.job.failed .job-n { color: var(--brick, #b3261e); }
.sh-con > summary .ulink { display: inline-flex; align-items: center; height: 28px; margin-left: 6px; padding: 0 10px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); font-size: var(--t-sm); color: var(--ink); }
.jbar { height: 6px; margin-top: 6px; border-radius: 99px; background: var(--rule); overflow: hidden; }
.jbar span { display: block; height: 100%; border-radius: 99px; background: var(--cobalt); transition: width 0.9s linear; }
.job.done .jbar span { background: var(--green, #1f7a4d); }
.job.failed .jbar span { background: var(--brick, #b3261e); }
.jrow { min-width: 180px; max-width: 260px; font-size: var(--t-sm); }
.cc-job { background: var(--card); border: 1px solid var(--hair); display: grid; align-content: center; justify-items: stretch; gap: 6px; padding: 24px min(12%, 80px); color: var(--ink); text-align: left; }
.cc-job .jrow { max-width: none; }
@media (prefers-reduced-motion: reduce) { .jbar span { transition: none; } }
.ap-lanes:has(.ap-main) { grid-template-columns: minmax(0, 1.6fr) minmax(260px, 1fr); }
@media (max-width: 760px) { .ap-lanes:has(.ap-main) { grid-template-columns: 1fr; } }
.ap-held { padding: 12px 20px 16px; border-top: 1px solid var(--hair); font-size: 14px; }
.ap-held summary { cursor: pointer; font-weight: 600; }
.ap-held ul { margin: 8px 0 0; padding-left: 18px; display: grid; gap: 6px; }
.ap-lt p { margin: 2px 0 0; font-size: var(--t-sm); color: var(--muted); }
.ap-li { display: flex; align-items: center; gap: 10px; }
.ap-count { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.ap-count strong { color: var(--ink); font-weight: 650; }
.ap-to { display: inline-flex; gap: 3px; }
@media (max-width: 520px) { .ap-sched li { grid-template-columns: auto minmax(0, 1fr); align-items: start; } .ap-sched .ap-side { grid-column: 2; } }
#youtube .ap-sched li { grid-template-columns: 98px minmax(0, 1fr) auto; }
#youtube .ap-sched time { justify-self: start; }
@media (max-width: 520px) { #youtube .ap-sched li { grid-template-columns: 98px minmax(0, 1fr); row-gap: 2px; } #youtube .ap-sched .ap-count { grid-column: 2; } }
.net-ic { flex: none; display: block; }
.ap-to .net-ic { border-radius: 5px; }
.ap-nets { padding: 16px 22px 18px; border-top: 1px solid var(--hair); background: var(--paper); }
.ap-pace { padding: 16px 22px 18px; border-top: 1px solid var(--hair); background: var(--paper); }
.ap-pace .tbl { width: 100%; margin: 10px 0 12px; }
.ap-pace th[scope=row] { display: flex; align-items: center; gap: 8px; font-weight: 600; white-space: nowrap; }
.ap-pace input[type=number] { width: 4.5em; padding: 5px 8px; border: 1px solid var(--hair); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; }
.ap-pace .ap-pg { color: var(--muted); font-size: var(--t-sm); }
.ap-ng { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px; margin: 0; padding: 0; }
.ap-net { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: start; padding: 12px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.ap-net.dim { background: transparent; border-style: dashed; }
.ap-net.dim .net-ic { filter: grayscale(1); opacity: 0.45; }
.ap-nm { min-width: 0; }
.ap-nn { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ap-net .ap-via { display: block; margin-top: 1px; }
.ap-nn strong { font-size: var(--t-ui); font-weight: 650; color: var(--ink); }
.ap-via { font-size: var(--t-sm); color: var(--muted); }
.ap-nm p { margin: 2px 0 0; font-size: var(--t-sm); color: var(--muted); line-height: 1.35; }
.ap-nr { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.ap-nc { font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.ap-nc.full { color: var(--muted); }
.ap-track.sm { width: 56px; height: 4px; }
.ap-st { padding: 2px 8px; border-radius: 99px; font-size: var(--t-sm); font-weight: 600; white-space: nowrap; text-decoration: none; }
.ap-st.on { background: var(--green-bg); color: var(--green); }
.ap-st.hand { background: var(--tint); color: var(--ink-2); }

.ap-net form { margin: 0; }
.ap-st.sw { border: 0; font: inherit; font-size: var(--t-sm); font-weight: 600; cursor: pointer; }
.ap-st.sw::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: currentColor; vertical-align: 1px; }
.ap-st.sw:hover { outline: 1px solid currentColor; }
.ap-st.sw:focus-visible { outline: var(--halo); }

.pb { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.pb + .pb { margin-top: 8px; }
.pb-k { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 98px; font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
.pb-n.pb-s { padding-left: 11px; }
.pb-note { flex-basis: 100%; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.cqd-strip .pb + .pb { margin-top: 0; }
.cqd-strip > p { margin: 0; }
@media (max-width: 640px) { .pb-k { flex-basis: 100%; } .pb-n { min-height: 38px; padding: 5px 13px 5px 7px; } .pb-n.pb-s { padding-left: 13px; } }
.pb-n { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 3px 11px 3px 4px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-sm); font-weight: 550; line-height: 1; text-decoration: none; white-space: nowrap; cursor: pointer; }
.pb-n .net-ic { border-radius: 99px; }
button.pb-n:hover, a[data-share-video]:hover { border-color: var(--cobalt); color: var(--cobalt); }
button.pb-n:focus-visible, a[data-share-video]:focus-visible { outline: var(--halo); }
.pb-n.done { border-color: transparent; background: var(--green-bg); color: var(--green); cursor: default; }
a.pb-n.done { cursor: pointer; }
a.pb-n.done:hover { text-decoration: underline; }
.pb-n.q { border-color: transparent; background: var(--cobalt-soft); color: var(--cobalt-ink); cursor: default; }
.pb-ok { font-weight: 700; }
.pb-a { padding: 4px 6px; border: 0; background: none; color: var(--cobalt); font: inherit; font-size: var(--t-sm); cursor: pointer; }
.pb-a:hover { text-decoration: underline; }
.cqd-dest.one { display: block; }
.cqd-strip { display: grid; gap: 8px; min-width: 0; }
.un { padding: 16px 22px 18px; border-top: 1px solid var(--hair); background: var(--paper); }
.un-list { list-style: none; margin: 10px 0 0; padding: 0; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.un-row { display: grid; grid-template-columns: 150px minmax(0, 1fr) auto 92px auto; align-items: center; gap: 6px 14px; padding: 10px 14px; font-size: var(--t-ui); }
.un-row + .un-row { border-top: 1px solid var(--hair); }
.un-main { display: grid; gap: 2px; min-width: 0; }
.un-held { font-size: var(--t-sm); color: var(--muted); }
.un-net { display: flex; align-items: center; gap: 8px; min-width: 0; }
.un-net b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.un-t { color: var(--ink); text-decoration: none; min-width: 0; overflow-wrap: anywhere; }
a.un-t:hover { text-decoration: underline; }
.un-none { color: var(--muted); }
.un-at { justify-self: start; padding: 2px 8px; border-radius: 8px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.un-at.off { background: var(--tint); color: var(--muted); font-weight: 500; }
.un-n { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.un-hold { margin: 0; }
@media (max-width: 760px) {
  .un-row { grid-template-columns: minmax(0, 1fr) auto; }
  .un-net { grid-column: 1; }
  .un-at { grid-column: 2; grid-row: 1; justify-self: end; }
  .un-main { grid-column: 1 / -1; }
  .un-row .ap-sc { display: none; }
  .un-row > span:empty, .un-hold { grid-column: 1 / -1; }
  .un-row > span:empty { display: none; }
}
.ap-stat { margin: 0; padding: 0 22px 14px; font-size: var(--t-sm); color: var(--body); }
.ap-stat b { font-weight: 650; }
.ap-folds { border-top: 1px solid var(--hair); }
.ap-fold { border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.ap-fold:first-child { border-top: 0; }
.ap-fold > summary { cursor: pointer; padding: 11px 22px; list-style-position: inside; }
.ap-fold > summary b { font-weight: 600; color: var(--ink); }
.ap-fold > summary:hover b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.ap-fb { padding: 0 22px 18px; }
.ap-fb > p { margin: 8px 0 0; }
.ap-fb .pl-row { margin-top: 4px; }
.ap-fold .ap-nets, .ap-fold .ap-pace { padding: 4px 0 0; border-top: 0; background: none; }
.ap-fold .ap-pace { margin-top: 18px; }
.ap-how { padding: 12px 22px; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.ap-how[open] { padding-bottom: 18px; }
.ap-how summary { cursor: pointer; font-weight: 500; color: var(--muted); }
.ap-how summary:hover { color: var(--ink); }
.ap-how ol { margin: 10px 0 0; padding-left: 20px; line-height: 1.55; color: var(--ink-2); }
.ap-how .ap-lim { margin-top: 12px; padding-top: 0; border-top: 0; }
.cq-plan { margin: 6px 0 0; font-size: var(--t-sm); color: var(--ink-2); }
.cq-score { display: inline-block; margin-right: 6px; padding: 1px 8px; border-radius: 99px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.cq-score.low { background: var(--tint); color: var(--muted); }
.cq-hand { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 14px 18px; margin-bottom: 14px; }
.cq-hand-t { flex: 1 1 320px; min-width: 0; }
.cq-hand p { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.cq-hand p b { color: var(--ink); }
.cq-hand .cq-hand-s { margin-top: 4px; font-size: var(--t-sm); color: var(--muted); }
@media (max-width: 640px) {
  .adm-page:has(.cq-hand) .adm-h p { display: none; }
}
.cq-sum { margin: 14px 2px 0; font-size: var(--t-ui); color: var(--muted); font-variant-numeric: tabular-nums; }
.cq-sub { margin: 18px 0 8px; font-size: var(--t-ui); font-weight: 600; }
.cq-replan { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 14px 0 4px; }
.ap-how li + li { margin-top: 6px; }
.cq-day { margin-top: 8px; }
.cq-order { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 14px 2px 0; font-size: var(--t-sm); color: var(--muted); }
.cq-order b { color: var(--ink); font-weight: 600; }
.adm-tag.new { color: var(--on-ink); background: var(--cobalt); border-color: var(--cobalt); }
details.cq-day > summary { cursor: pointer; list-style: none; }
details.cq-day > summary::-webkit-details-marker { display: none; }
.cq-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; }
.cq { display: grid; grid-template-columns: 22px 136px minmax(0, 1fr) auto; gap: 16px; align-items: start; padding: 14px 18px; }
.cq + .cq { border-top: 1px solid var(--hair); }
.cq-n { padding-top: 2px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; text-align: right; }
.cq-t { display: grid; place-items: center; aspect-ratio: 16 / 9; border-radius: 8px; overflow: hidden; background: var(--tint); font-size: var(--t-xs); color: var(--muted); text-decoration: none; }
.cq-t img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cq-m { min-width: 0; }
.cq-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.cq-src { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t-sm); font-weight: 500; color: var(--ink); }
.cq-src img, .cq-src svg { width: 18px; height: 18px; border-radius: 5px; flex: none; }
.cq-h { margin: 6px 0 0; font-size: var(--t-md); font-weight: 600; line-height: 1.3; }
.cq-h a { color: var(--ink); text-decoration: none; }
.cq-h a:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.cq-p { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.cq-p.bad { color: var(--brick); }
.cq-post { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0 0; }
.cq-post .adm-k { margin-left: 4px; }
.cq-s { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.cq-s form { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.cq-fold { margin-top: 20px; }
.cq-fold > summary { cursor: pointer; list-style: none; }
.cq-fold > summary::-webkit-details-marker { display: none; }
.cq-fold > summary h2 { display: inline-flex; gap: 8px; align-items: baseline; margin: 0; font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.cq-fold[open] > summary { margin-bottom: 8px; }
.cqd-back { margin: 0 0 12px; font-size: var(--t-ui); }
.cqd-h h1 { margin: 8px 0 6px; font-size: var(--t-h2); font-weight: 700; line-height: 1.15; letter-spacing: -.025em; color: var(--ink); }
.cqd-links { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 6px 0 0; font-size: var(--t-ui); }
.cqd-v { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.42fr); gap: 16px; align-items: start; margin: 20px 0 16px; }
.cqd-v figure { margin: 0; }
.cqd-v video { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; background: var(--ink); }
.cqd-v .vert video { aspect-ratio: 9 / 16; max-height: 640px; }
.cqd-v .vert.none { display: grid; gap: 10px; place-items: center; align-content: center; aspect-ratio: 9 / 16; max-height: 640px; border-radius: 12px; background: var(--tint); font-size: var(--t-sm); color: var(--muted); text-align: center; padding: 16px; }
.cqd-v figcaption { margin-top: 6px; font-size: var(--t-sm); color: var(--muted); }
.cqd-post { margin-bottom: 16px; }
.cqd-post > h2, .adm-card > h2 { margin-bottom: 4px; }
.cqd-post textarea { width: 100%; margin-top: 6px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; font: inherit; font-size: var(--t-ui); line-height: 1.5; color: var(--ink); background: var(--card); resize: vertical; }
.cqd-dest { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; align-items: center; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--hair); }
.cqd-dest .cc-acts { margin-top: 0; }
.cqd-k { font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
.cqd-trim { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
.cqd-trim > div { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.cqd-trim .adm-k { width: 44px; font-weight: 600; }
.cqd-ex { list-style: none; margin: 8px 0 12px; padding: 0; }
.cqd-ex li + li { margin-top: 12px; }
.cqd-ex p { margin: 2px 0 0; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.cqd-who { font-size: var(--t-ui); color: var(--ink); }
.cc-notes { margin-bottom: 16px; }
@media (max-width: 860px) {
  .adm-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cc-top, .cd, .cqd-v { grid-template-columns: minmax(0, 1fr); }
  .cq { grid-template-columns: 96px minmax(0, 1fr); }
  .cq-n { display: none; }
  .cq-s { grid-column: 1 / -1; align-items: flex-start; }
  .ap-q li { grid-template-columns: minmax(0, 1fr) auto; }
  .ap-q time { grid-column: 1 / -1; }
  .cd-side { align-items: flex-start; flex-direction: row; }
  .cd-src li { grid-template-columns: minmax(0, 1fr); gap: 2px; }
}
/* Videos (pages/clips-board.ts). */
.cb-page .adm-body > * { max-width: 980px; }
.cb-h { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 14px; }
.cb-h h1 { margin: 0; font-size: clamp(30px, 3.4vw, 40px); line-height: 1.06; font-weight: 700; letter-spacing: -.04em; }
.cb-h .btn { flex: none; }
.cb-page .cb-sw { display: flex; flex-wrap: nowrap; align-items: center; gap: 12px; margin: 0 0 16px; padding: 11px 14px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.cb-sw.off { background: var(--tint-2); }
.cb-sw button { flex: none; display: grid; place-items: center; width: 46px; height: 44px; margin: -6px 0; padding: 0; border: 0; background: none; cursor: pointer; }
.cb-sw button i { position: relative; width: 46px; height: 28px; border-radius: 999px; background: var(--switch); transition: background .15s; }
.cb-sw button i::after { content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 999px; background: var(--card); transition: left .15s; }
.cb-sw button[aria-checked="true"] i { background: var(--cobalt); }
.cb-sw button[aria-checked="true"] i::after { left: 21px; }
.cb-page .cb-sw p { flex: 1 1 0; margin: 0; min-width: 0; }
.cb-sw b { display: block; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.cb-sw small { display: block; font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.cb-f { display: flex; gap: 8px; margin: 0 0 12px; }
.cb-q { flex: 1; display: flex; align-items: center; gap: 10px; min-width: 0; height: 46px; padding: 0 15px; border: 1px solid var(--rule-2); border-radius: 13px; background: var(--card); color: var(--muted); }
.cb-q:focus-within { border-color: var(--cobalt); }
.cb-q svg { flex: none; }
.cb-q input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-size: 16px; outline: none; }
.cb-chip:focus-visible, .cb-d:focus-visible, .cb-ar:focus-visible, .cb-m > summary:focus-visible, .vsh .vh:focus-visible ~ .vsh-s { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.cb-strip { display: flex; align-items: stretch; gap: 4px; margin: 0 0 14px; padding: 10px 6px 7px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); }
.cb-ar { flex: none; display: grid; place-items: center; width: 30px; border-radius: 9px; color: var(--muted); }
.cb-ar:hover { background: var(--tint); color: var(--ink); }
.cb-days { flex: 1; display: flex; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.cb-days::-webkit-scrollbar { display: none; }
.cb-d { position: relative; flex: 1 0 26px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 3px 0 15px; border-radius: 8px; font-size: 12px; color: var(--muted); text-decoration: none; }
.cb-d small { font-size: 12px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.cb-d .m { position: absolute; bottom: 0; font-weight: 600; color: var(--ink-2); }
.cb-bar { display: flex; align-items: flex-end; width: 100%; height: 40px; padding: 0 3px; box-sizing: border-box; }
.cb-bar i { display: flex; align-items: flex-end; width: 100%; max-width: 24px; margin: 0 auto; border-radius: 5px 5px 2px 2px; background: var(--rule-2); overflow: hidden; }
.cb-bar u { display: block; width: 100%; background: var(--cobalt); }
.cb-d.none { opacity: .5; }
a.cb-d:hover { background: var(--tint); color: var(--ink); }
.cb-d.now small:first-of-type { color: var(--ink); font-weight: 700; }
.cb-d.on { background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 700; }
.cb-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 14px; }
.cb-n { margin: 0 2px 12px; font-size: var(--t-body); color: var(--body); }
.cb-n b { color: var(--ink); font-variant-numeric: tabular-nums; }
.cb-n a { margin-left: 8px; font-size: var(--t-ui); }
.cb-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 36px; box-sizing: border-box; padding: 0 14px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); font-size: var(--t-ui); font-weight: 500; color: var(--body); text-decoration: none; }
.cb-chip:hover { border-color: var(--rule-2); color: var(--ink); }
.cb-chip.on { border-color: var(--cobalt); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.cb-tell { margin: 0 2px 14px; font-size: var(--t-ui); color: var(--muted); }
.cb-more-f { flex: none; }
.cb-m.cb-more-f > summary { display: flex; align-items: center; gap: 8px; height: 46px; box-sizing: border-box; padding: 0 15px; border: 1px solid var(--rule); border-radius: 13px; background: var(--card); font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.cb-m.cb-more-f > summary:hover, .cb-m.cb-more-f[open] > summary { border-color: var(--cobalt); }
.cb-m.cb-more-f > summary.set { border-color: var(--cobalt); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.cb-more-f > summary b { display: grid; place-items: center; min-width: 20px; height: 20px; border-radius: 99px; background: var(--cobalt); color: #fff; font-size: 12px; }
.cb-more-f > .cb-pop { right: 0; width: 460px; max-width: calc(100vw - 32px); max-height: calc(100vh - 220px); padding: 18px; overflow-y: auto; }
.cb-more-f .cb-pop strong { margin: 0 0 12px; font-size: var(--t-body); }
.cb-pf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0 0 10px; }
.cb-pf label { display: grid; gap: 5px; min-width: 0; font-size: var(--t-sm); color: var(--muted); }
.cb-pf select, .cb-pf input { width: 100%; height: 42px; box-sizing: border-box; padding: 0 10px; border: 1px solid var(--rule-2); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; text-overflow: ellipsis; }
.cb-mf { margin: 0 0 16px; }
.cb-mf > summary { display: flex; align-items: center; min-height: 40px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); cursor: pointer; }
.cb-mf > .cb-pf { margin: 6px 0 0; }
.cb-more-f .cb-pop > .btn.primary { height: 48px; border-color: var(--ink); border-radius: 12px; background: var(--ink); color: var(--card); font-size: var(--t-body); }
.cb-pf .cb-tk { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; min-height: 30px; font-size: var(--t-ui); color: var(--ink); }
.cb-pf .cb-tk input { flex: none; width: 20px; height: 20px; accent-color: var(--cobalt); }
.cb-more-f h3 { margin: 20px 0 8px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.cb-more-f .cb-strip { margin: 0; }
.cb-pop .cb-as { display: flex; align-items: center; gap: 10px; margin: 14px 0 0; font-size: var(--t-ui); color: var(--muted); }
.cb-as span { display: inline-flex; gap: 2px; padding: 3px; border-radius: 11px; background: var(--tint); }
.cb-as a { display: inline-flex; align-items: center; min-height: 34px; padding: 0 13px; border-radius: 9px; color: var(--body); text-decoration: none; }
.cb-as a[aria-current] { background: var(--card); color: var(--ink); font-weight: 600; }
.cb-more-f .cb-pop .btn { width: 100%; justify-content: center; }
.cb-r.wait { grid-template-columns: minmax(0, 1fr) 30px auto; }
.cb-r.wait b { font-weight: 600; color: var(--ink-2); }
.cb-go { display: flex; gap: 8px; margin: 0; }
.cb { border: 1px solid var(--rule); border-radius: 16px; background: var(--card); }
.cb-ic { position: relative; display: block; line-height: 0; }
.cb-ic b { position: absolute; right: -6px; bottom: -5px; display: grid; place-items: center; width: 16px; height: 16px; border: 2px solid var(--card); border-radius: 50%; background: var(--ink); color: var(--card); font-size: 10.5px; line-height: 1; font-weight: 700; }
.cb-g { margin: 0; padding: 9px 16px; border-bottom: 1px solid var(--hair); background: var(--tint-3); font-size: var(--t-ui); font-weight: 600; color: var(--ink-2); }
.cb-l + .cb-g { border-top: 1px solid var(--hair); }
.cb-l { margin: 0; padding: 0; list-style: none; }
.cb-r { position: relative; display: grid; grid-template-columns: 144px minmax(0, 1fr) auto; gap: 0 12px; align-items: center; padding: 11px 16px; scroll-margin-top: 110px; }
.cb-s { justify-self: center; font-size: 17px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.cb-s.hi { color: var(--ink); font-weight: 700; }
.cb-none { padding: 44px 24px; text-align: center; }
.cb-none h2 { margin: 0 0 6px; font-size: var(--t-lg, 20px); font-weight: 650; }
.cb-none p { margin: 0 auto 16px; max-width: 46ch; font-size: var(--t-body); line-height: 1.5; color: var(--muted); }
.cqd-go > .vsh { flex: 1 1 100%; }
.cb-m.vsh > summary.vsh-m { display: flex; justify-content: center; height: 48px; max-width: 420px; border-color: var(--ink); border-radius: 12px; background: var(--ink); color: var(--card); font-size: var(--t-body); }
.cqd-go > .vsh > .cb-pop { left: 0; right: auto; }
.cb-e { display: flex; align-items: center; justify-content: flex-end; gap: 16px; min-width: 0; }
.cb-to { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 9px; font-size: var(--t-sm); line-height: 1.35; color: var(--muted); font-variant-numeric: tabular-nums; }
.cb-lo { display: inline-flex; gap: 7px; }
.cb-lo .cb-ic b { right: -5px; bottom: -4px; width: 13px; height: 13px; border-width: 1.5px; font-size: 9px; }
.vsh { flex: none; }
.cb-m.vsh > summary { display: inline-flex; align-items: center; gap: 7px; min-width: 0; min-height: 38px; padding: 0 14px; border-radius: 10px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.cb-m.vsh[open] > summary { border-color: var(--cobalt); }
.vsh > .cb-pop { right: 0; width: 360px; padding: 18px; cursor: default; }
.vsh > .cb-pop > strong { margin: 0; font-size: var(--t-body); }
.vsh .vsh-t { margin: 3px 0 14px; font-size: var(--t-ui); line-height: 1.4; color: var(--muted); }
.vsh-s { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; margin: 0 0 10px; padding: 4px; border-radius: 12px; background: var(--tint); }
.vsh-s label { padding: 8px 0; border-radius: 9px; font-size: var(--t-ui); font-weight: 600; text-align: center; color: var(--muted); cursor: pointer; }
.vsh-v:checked ~ .vsh-s label:first-child, .vsh-h:checked ~ .vsh-s label:last-child { background: var(--card); color: var(--ink); }
.vsh-v:checked ~ .if-h, .vsh-v:checked ~ ul .if-h, .vsh-h:checked ~ .if-v, .vsh-h:checked ~ ul .if-v { display: none; }
.vsh .btn.vsh-go { display: flex; align-items: center; justify-content: center; gap: 9px; height: 48px; border-color: var(--ink); border-radius: 12px; background: var(--ink); color: var(--card); font-size: var(--t-body); font-weight: 600; }
.vsh .btn.vsh-go:hover { background: var(--ink-2); color: var(--card); }
.vsh-v:checked ~ .btn.vsh-go.if-h, .vsh-h:checked ~ .btn.vsh-go.if-v { display: none; }
.vsh .vsh-u { margin: 7px 0 0; text-align: center; color: var(--muted); }
.vsh .btn.vsh-mk { width: 100%; min-height: 42px; margin-top: 10px; justify-content: center; }
.vsh ul { margin: 12px 0 0; padding: 0; list-style: none; }
.vsh-p { display: flex; align-items: center; gap: 13px; min-height: 50px; border-top: 1px solid var(--hair); }
.vsh-n { flex: 1; min-width: 0; padding: 7px 0; }
.vsh-n b { display: block; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.vsh-n small { display: block; font-size: var(--t-sm); line-height: 1.35; color: var(--muted); }
.vsh-g { display: inline-flex; flex: none; gap: 4px; }
.vsh-p .vsh-v { flex: none; font-size: var(--t-ui); font-variant-numeric: tabular-nums; color: var(--body); }
.vsh-p .btn { flex: none; }
.vsh .vsh-w { margin: 0; }
.vsh .vsh-w .vsh-p { min-height: 60px; }
.vsh .vsh-w .vsh-p:first-child { border-top: 0; }
.vsh .vsh-w .btn { border-color: var(--ink); background: var(--ink); color: var(--card); }
.vsh .vsh-l { margin: 16px 0 0; padding-top: 14px; border-top: 1px solid var(--hair); font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.vsh .vsh-l + ul { margin-top: 2px; }
.vsh .vsh-l + ul .vsh-p:first-child { border-top: 0; }
.vsh .vsh-off { margin: 16px 0 0; padding-top: 14px; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.cb-r + .cb-r { border-top: 1px solid var(--hair); }
.cb-r:hover { background: var(--tint-3); }
.cb-r:target { background: var(--cobalt-soft); }
.cb-st { border-top: 1px solid var(--hair); }
.cb-st + .cb-r { border-top: 1px solid var(--hair); }
.cb-st summary { display: grid; grid-template-columns: 144px minmax(0, 1fr) auto; gap: 0 12px; align-items: center; min-height: 56px; padding: 8px 16px; cursor: pointer; list-style: none; }
.cb-st summary::-webkit-details-marker { display: none; }
.cb-st summary:hover { background: var(--tint-3); }
.cb-st summary > svg { color: var(--muted); transition: rotate .16s ease; }
.cb-st details[open] > summary > svg { rotate: 180deg; }
.cb-st details[open] > summary { border-bottom: 1px solid var(--hair); }
.cb-sp { display: flex; }
.cb-sp img { width: 60px; height: 38px; object-fit: cover; border-radius: 7px; outline: 2px solid var(--card); }
.cb-sp img + img { margin-left: -22px; }
.cb-sw { display: grid; gap: 1px; min-width: 0; }
.cb-sw b { font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.cb-sw small { font-size: var(--t-sm); color: var(--muted); }
.cb-st .cb-l { border: 0; border-radius: 0; background: var(--tint-3); }
.cb-t { position: relative; display: block; aspect-ratio: 16 / 9; border-radius: 9px; background: var(--tint); overflow: hidden; }
.cb-t img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cb-t > i { position: absolute; inset: 0; display: grid; place-items: center; font-style: normal; font-size: var(--t-sm); color: var(--muted); }
.cb-t em { position: absolute; right: 5px; bottom: 5px; padding: 2px 5px; border-radius: 5px; background: rgba(0, 0, 0, .68); font-style: normal; font-size: 11.5px; line-height: 1.2; font-weight: 600; color: #fff; font-variant-numeric: tabular-nums; }
.cb-b { min-width: 0; }
.cb-b h3 { margin: 0; font-size: var(--t-body); line-height: 1.32; font-weight: 600; letter-spacing: -.012em; text-wrap: pretty; }
.cb-b h3 a { color: var(--ink); text-decoration: none; }
.cb-b h3 a:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.cb-by { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 9px; margin-top: 4px; font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.cb-by .cq-src { font-size: var(--t-sm); }
.cb-line { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.cb-bad { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 7px; }
.cb-bad p { margin: 0; font-size: var(--t-sm); color: var(--red-ink); }
.cb-b .jb { margin-top: 8px; }
.cb-m { position: relative; }
.cb-m > summary { display: grid; place-items: center; min-width: 40px; min-height: 40px; border-radius: 10px; cursor: pointer; list-style: none; }
.cb-m > summary::-webkit-details-marker { display: none; }
.cb-pop { position: absolute; z-index: 20; top: calc(100% + 4px); right: -8px; width: 264px; box-sizing: border-box; padding: 13px; border: 1px solid var(--rule-2); border-radius: 14px; background: var(--card); cursor: default; }
.cb-pop strong { display: block; margin: 0 2px 9px; font-size: var(--t-ui); font-weight: 650; color: var(--ink); }
.cb-pop p { margin: 0 2px; font-size: var(--t-sm); line-height: 1.45; color: var(--body); }
.cb-pop form { margin: 0; }
.cb-wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(238px, 1fr)); gap: 22px 16px; margin: 0; padding: 16px; list-style: none; }
.cb-w { min-width: 0; scroll-margin-top: 110px; }
.cb-w > a { color: var(--ink); text-decoration: none; }
.cb-w > a > b { display: block; margin-top: 9px; font-size: var(--t-body); line-height: 1.32; font-weight: 600; letter-spacing: -.012em; }
.cb-w > a:hover > b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.cb-w .cb-t { border-radius: 12px; }
.cb-w .cb-t em { top: 7px; right: 7px; bottom: auto; }
.cb-lit { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-wrap: wrap; gap: 8px; padding: 30px 9px 9px; background: linear-gradient(transparent, rgba(0, 0, 0, .7)); }
.cb-lit > i { width: 22px; height: 22px; margin: 1px; box-sizing: border-box; border: 1.5px dashed rgba(255, 255, 255, .5); border-radius: 6px; }
.cb-lit .cb-ic b { border-color: transparent; background: #fff; color: #000; right: -5px; bottom: -4px; }
.cb-more { display: flex; align-items: center; justify-content: center; gap: 14px; margin: 18px 0 0; font-size: var(--t-ui); color: var(--muted); }
@media (max-width: 760px) {
  .cb-r { grid-template-columns: 112px minmax(0, 1fr); gap: 0 12px; padding: 14px 12px; align-items: start; }
  .cb-e { grid-column: 2; justify-content: space-between; gap: 10px; margin-top: 8px; }
  .cb-r.wait { grid-template-columns: minmax(0, 1fr) auto; }
  .cb-st summary { grid-template-columns: 112px minmax(0, 1fr) auto; padding: 8px 12px; }
  .cb-sp img { width: 52px; height: 34px; }
  .cb-r.wait .cb-s { grid-column: 2; }
  .cb-r.wait .cb-go, .cb-r.wait .jb { grid-column: 1 / -1; margin: 10px 0 0; }
}
@media (max-width: 860px) {
  .cb-r, .cb-w { scroll-margin-top: 150px; }
}
@media (max-width: 640px) {
  .cb-h { margin-bottom: 12px; }
  .cb-chips { flex-wrap: nowrap; margin: 0 -16px 12px; padding: 2px 16px; overflow-x: auto; scrollbar-width: none; }
  .cb-chips::-webkit-scrollbar { display: none; }
  .cb-chip { flex: none; }
  .cb { margin: 0 -8px; }
  .cb-m[open] > summary::before { content: ""; position: fixed; z-index: 1449; inset: 0; background: rgba(0, 0, 0, .42); cursor: default; }
  .cb-m > .cb-pop, .vsh > .cb-pop, .cb-more-f > .cb-pop { position: fixed; z-index: 1450; top: auto; left: 0; right: 0; bottom: 0; width: auto; max-width: none; max-height: 86vh; padding: 20px 18px calc(20px + env(safe-area-inset-bottom)); border: 0; border-radius: 20px 20px 0 0; overflow-y: auto; overscroll-behavior: contain; }
  .cb-wall { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 11px; padding: 12px; }
  .cb-w > a > b { font-size: var(--t-ui); }
  .cb-lit { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); align-items: end; gap: 5px; padding: 20px 7px 8px; }
  .cb-lit > * { max-width: 24px; }
  .cb-lit svg { width: 100%; height: auto; }
  .cb-lit > i { width: auto; height: auto; margin: 0; aspect-ratio: 1; }
  .cb-lit .cb-ic b { width: 13px; height: 13px; border: 0; font-size: 9.5px; }
  .cb-w .cb-by .adm-tag { display: none; }
}
/* Admin's list (pages/rows.ts). */
.rw { margin: 0 0 22px; }
.rw > h2 { margin: 0 0 8px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.rw-c { border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; }
.rw-r { display: flex; align-items: center; gap: 13px; min-height: 60px; box-sizing: border-box; padding: 12px 16px; border-top: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.rw-c > .rw-r:first-child, .rw-c > .rw-f:first-child > .rw-r { border-top: 0; }
.rw-l { display: flex; flex: 1 1 auto; align-items: center; gap: 13px; min-width: 0; color: inherit; text-decoration: none; }
.rw-m { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-sm); font-weight: 700; overflow: hidden; }
.rw-m img, .rw-m svg { display: block; }
.rw-b { flex: 1 1 auto; min-width: 0; }
.rw-b b { display: block; font-size: var(--t-body); font-weight: 600; line-height: 1.35; letter-spacing: -.01em; overflow-wrap: anywhere; }
.rw-b > span { display: block; margin-top: 2px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.rw-b > span.bad { color: var(--clay-ink); }
.rw-b > span.ok { color: var(--green-ink); }
.rw-go { flex: none; color: var(--muted); }
.rw-e { flex: none; display: flex; align-items: center; gap: 8px; }
a.rw-r:hover b, .rw-l:hover b, .rw-f > summary:hover b { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
a.rw-r:focus-visible, .rw-l:focus-visible, .rw-f > summary:focus-visible { outline: 2px solid var(--cobalt); outline-offset: -2px; border-radius: 12px; }
.rw-f > summary { cursor: pointer; list-style: none; }
.rw-f > summary.rw-r { padding: 12px 16px; }
.rw-f > summary::-webkit-details-marker { display: none; }
.rw-f[open] > summary .rw-go { transform: rotate(90deg); }
.rw-in { padding: 4px 16px 18px; }
/* A switch on a row that also opens: beside the summary, never inside it. */
.rw-x { position: relative; border-top: 1px solid var(--hair); }
.rw-c > .rw-x:first-child { border-top: 0; }
.rw-x .rw-r { border-top: 0; padding-right: 76px; }
.rw-x .rw-go { display: none; }
.rw-sw { position: absolute; top: 17px; right: 16px; margin: 0; }
.rw-x.is-off .rw-m { opacity: .5; }
.rw-f[open] > summary .rw-act { visibility: hidden; }
/* A card kept inside a row: the row is its frame and its heading. */
.rw-in > .adm-card, .rw-in > .cqd-post { margin: 0; padding: 0; border: 0; background: none; }
.rw-in > .adm-card > h2 { display: none; }
.rw-in form { margin: 0; }
.rw-in .cc-notes { margin: 0; }
.cm-begun { list-style: none; margin: 0 0 14px; padding: 0; font-size: var(--t-ui); }
.cm-begun li { padding: 8px 0; border-bottom: 1px solid var(--hair); }
.rw-in .sh-f label { display: block; margin: 14px 0 5px; font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
.rw-in .sh-f input:not([type="hidden"]), .rw-in .sh-f textarea { display: block; width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; font: inherit; font-size: var(--t-ui); color: var(--ink); background: var(--paper); }
.rw-in .cl-p { margin: 0 0 12px; }
.yt-lead { margin-bottom: 22px; }
.yt-lead .yt-say { margin: 0 0 6px; font-size: var(--t-md); font-weight: 600; line-height: 1.45; letter-spacing: -.01em; color: var(--ink); }
.yt-lead h3 { margin: 16px 0 4px; font-size: var(--t-ui); font-weight: 600; }
.yt-bar { display: block; height: 7px; margin-top: 8px; border-radius: 99px; background: var(--cobalt-soft); overflow: hidden; }
.yt-bar > i { display: block; height: 100%; border-radius: 99px; background: var(--cobalt); }
.rw-in > .adm-card + .adm-card { margin-top: 20px; }
.cqd-wide { display: block; width: 100%; max-width: 760px; aspect-ratio: 16 / 9; margin: 16px 0 14px; border-radius: 14px; background: var(--ink); }
.cqd-tall { display: block; width: 100%; max-width: 280px; aspect-ratio: 9 / 16; border-radius: 14px; background: var(--ink); }
.shp { margin: 16px 0 14px; }
.shp .cqd-wide { margin: 0; }
.shp-s { display: inline-flex; gap: 2px; margin: 0 0 12px; padding: 3px; border-radius: 10px; background: var(--tint); }
.shp-s label { display: flex; align-items: center; min-height: 38px; padding: 0 18px; border-radius: 8px; font-size: var(--t-ui); font-weight: 500; color: var(--muted); cursor: pointer; }
#shape-w:checked ~ .shp-s label[for="shape-w"], #shape-t:checked ~ .shp-s label[for="shape-t"] { background: var(--card); color: var(--ink); }
.shp input:focus-visible ~ .shp-s { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.shp-t { display: none; }
#shape-t:checked ~ .shp-t { display: block; }
#shape-t:checked ~ .cqd-wide { display: none; }
.cqd-go { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 24px; }
@media (max-width: 640px) { .cqd-go .btn { flex: 1 1 40%; justify-content: center; } .cqd-go .btn.primary { flex-basis: 100%; } }
/* Inside an account's row: its steps are open already, and the row has said
   whether it is connected. */
.rw-in .cl-mark { display: none; }
.rw-in .sh-acc { flex-wrap: wrap; }
.rw-in .rw-one summary { display: none; }
.rw-in .cl-steps code, .rw-in code { overflow-wrap: anywhere; }
.rw-u { margin: 8px 2px 0; font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.rw-old { margin: 0 0 22px; }
.rw-old > summary { cursor: pointer; font-size: var(--t-ui); font-weight: 600; margin-bottom: 10px; }
.mk-go { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 22px; }
@media (max-width: 640px) { .mk-go .btn { flex: 1 1 40%; justify-content: center; } }
.ac-all { margin: 10px 2px 0; font-size: var(--t-ui); }
.hm-past { list-style: none; margin: 10px 0 0; padding: 0; }
.hm-past li { padding: 10px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.hm-past a { display: block; color: var(--ink); font-weight: 500; }
/* On a touch screen the small buttons are a thumb's size. */
@media (pointer: coarse) {
  .adm-body .btn.sm, .adm-body .d-btn.sm { height: auto; min-height: 38px; padding: 6px 14px; }
  .adm-body summary { padding-top: 6px; padding-bottom: 6px; }
}
.rt-f { margin: 4px 0 14px; }
.rt-f summary { cursor: pointer; font-size: var(--t-ui); font-weight: 600; }
/* A comparison read a network at a time on a phone. */
@media (max-width: 640px) {
  .rt-t, .rt-t tbody, .rt-t tr, .rt-t th, .rt-t td { display: block; width: auto; }
  .rt-t thead { display: none; }
  .rt-t tr { padding: 12px 0; border-top: 1px solid var(--hair); }
  .rt-t th, .rt-t td { padding: 0; border: 0; background: none; font-size: var(--t-ui); line-height: 1.5; }
  .rt-t td { margin-top: 4px; }
  .rt-t td::before { content: attr(data-l) ": "; color: var(--muted); }
}
.adm-set + .adm-set { margin-top: 16px; }
.adm-set-h h2 { margin: 0; font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.adm-set-h p { margin: 4px 0 12px; font-size: var(--t-ui); line-height: 1.5; color: var(--muted); max-width: 70ch; }
.adm-set .sh-accs { margin: 0; }
@media (min-width: 861px) {
  body.app .adm { flex: 1; min-height: 0; }
  body.app .adm-nav { overflow-y: auto; }
  body.app .adm-body { overflow-y: auto; }
  body.app .adm-body.flush { overflow: hidden; }
}
@media (max-width: 860px) {
  .adm { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  /* The places along the bottom, where a thumb reaches. */
  .adm-nav { position: fixed; z-index: 1400; left: 0; right: 0; bottom: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0; padding: 7px 4px calc(7px + env(safe-area-inset-bottom)); border-right: 0; border-top: 1px solid var(--hair); }
  .adm-l { flex-direction: column; gap: 4px; padding: 5px 2px; font-size: 11.5px; line-height: 1.2; color: var(--muted); }
  .adm-l.on { background: none; color: var(--cobalt-ink); }
  .adm { padding-bottom: calc(66px + env(safe-area-inset-bottom)); }
  .adm:has(.jobs:not([hidden])) { padding-bottom: calc(104px + env(safe-area-inset-bottom)); }
  .adm-nav-f { display: none; }
  /* A strip that stands on the menu: as a pill it covered the page (2026-12-27). */
  .adm-nav .jobs { position: absolute; left: 0; right: 0; bottom: 100%; margin: 0; border-width: 1px 0 0; border-color: var(--hair); border-radius: 0; background: var(--card); cursor: pointer; }
  .adm-nav .jobs:not(.open) { display: flex; align-items: center; gap: 14px; padding: 9px 18px; }
  .adm-nav .jobs[hidden] { display: none; }
  .adm-nav .jobs:not(.open) .jobs-h { margin: 0; overflow: hidden; color: var(--ink); white-space: nowrap; text-overflow: ellipsis; }
  .adm-nav .jobs:not(.open) .job { flex: 1; margin: 0; }
  .adm-nav .jobs:not(.open) .job + .job, .adm-nav .jobs:not(.open) .job-t, .adm-nav .jobs:not(.open) .job-n, .adm-nav .jobs:not(.open) .job-w, .adm-nav .jobs:not(.open) .job > img { display: none; }
  .adm-nav .jobs:not(.open) .jbar { margin: 0; }
  .adm-l { white-space: nowrap; }
  .adm-body { padding: 22px 16px 56px; }
  .adm-grid, .adm-clip-b { grid-template-columns: minmax(0, 1fr); }
  .adm-ev { grid-template-columns: minmax(0, 1fr) auto; }
  .adm-ev-k { display: none; }
}
/* The bar wears the c alone (2026-12-26, the author's ask); the name is in the
   footer. An ink tile with a paper c, which inverts with dark mode. */
.wm { position: relative; display: inline-flex; flex: none; border-radius: 9px; line-height: 0; }
.wm .mk .mk-bg { fill: var(--ink); }
.wm .mk .mk-fg { fill: var(--card); }
.ft-wm:hover { color: var(--card); }
.mk { display: block; flex: none; }
/* A coined word's mark (term-mark.ts): an ink tile with paper letters, so it
   inverts with dark mode like the logomark's button; the stop keeps its colour. */
.tm { display: block; flex: none; }
.tm .tm-bg { fill: var(--ink); }
.tm .tm-fg { fill: var(--card); }
.tw-m { display: block; margin-bottom: 16px; }
.idea-m { margin: 18px 0 -4px; }
.mk .mk-bg { fill: var(--card); }
.mk .mk-fg { fill: var(--ink); }
.nav { display: flex; gap: 22px; font-size: var(--t-ui); font-weight: 500; color: var(--muted); white-space: nowrap; }
.nav a { padding: 6px 0; }
.nav a:hover { color: var(--ink); }
.nav a[aria-current="page"] { color: var(--ink); font-weight: 600; text-decoration: underline; text-decoration-color: var(--cobalt); text-decoration-thickness: 2px; text-underline-offset: 9px; }
.hd-in { position: relative; }
@media (max-width: 430px) { .hd-in .nav { gap: 22px; } }
@media (max-width: 350px) { .hd-in .nav { gap: 16px; } }
/* A place's pages, as chips under its heading; on a phone a row to swipe. */
.ptabs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
.ptabs a { display: inline-flex; align-items: center; height: 36px; padding: 0 15px; border: 1px solid var(--hair); border-radius: 999px; background: var(--card); color: var(--ink); font-size: var(--t-ui); font-weight: 500; white-space: nowrap; text-decoration: none; }
.ptabs a:hover { border-color: var(--rule-2); }
.ptabs a:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.ptabs a[aria-current] { background: var(--ink); border-color: var(--ink); color: var(--card); font-weight: 600; }
/* A narrower choice under the tabs: quiet words, the chosen one underlined. */
.ptabs.sub { gap: 6px 20px; margin: 0 0 22px; }
.ph .ptabs.sub { margin: 22px 0 0; }
.ptabs.sub a { height: auto; padding: 5px 0; border: 0; border-radius: 0; background: none; color: var(--muted); }
.ptabs.sub a:hover { color: var(--ink); }
.ptabs.sub a[aria-current] { background: none; color: var(--ink); text-decoration: underline; text-decoration-color: var(--cobalt); text-decoration-thickness: 2px; text-underline-offset: 8px; }
/* Stories: the newest on its photograph, the rest in rows. */
.sy-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 40px; margin-top: 12px; }
a.sy-row { display: flex; gap: 22px; align-items: center; padding: 20px 0; border-bottom: 1px solid var(--hair); color: var(--ink); text-decoration: none; }
.sy-i { flex: 0 0 200px; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 12px; background: var(--tint); }
.sy-i img { display: block; width: 100%; height: 100%; object-fit: cover; }
.sy-b { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.sy-t { font-size: var(--t-xl); line-height: 1.15; font-weight: 700; letter-spacing: -.03em; text-wrap: balance; }
a.sy-row:hover .sy-t { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
a.sy-row:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 4px; border-radius: 12px; }
.sy-d { font-size: var(--t-ui); line-height: 1.45; color: var(--ink-2); }
.sy-m { font-size: var(--t-sm); color: var(--muted); }
.sy-under { margin-top: 16px; }
.sy-said { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.sy-q { margin: 0; padding: 20px 22px; border: 1px solid var(--hair); border-radius: 16px; background: var(--card); }
.sy-q blockquote { margin: 0; padding: 0; border: 0; font-size: var(--t-lg); line-height: 1.35; font-weight: 500; letter-spacing: -.015em; color: var(--ink); text-wrap: pretty; }
.sy-q blockquote span { color: var(--muted); }
.sy-q figcaption { margin-top: 12px; font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.sy-more { margin: 16px 0 0; font-size: var(--t-ui); color: var(--ink-2); }
.clip-entr .ent-c { position: relative; overflow: hidden; }
.clip-entr .ent-c img { width: 100%; height: 100%; object-fit: cover; }
.ptabs + .clip-news { margin-top: 34px; }
/* Clips by subject (2026-12-26): the chips that lead to one, the page itself,
   and the ways to look further. */
.subj { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 22px; }
.subj a { flex: none; display: inline-flex; align-items: center; gap: 7px; min-height: 36px; box-sizing: border-box; padding: 0 14px; border: 1px solid var(--rule); border-radius: 99px; background: var(--card); color: var(--ink); font-size: var(--t-ui); text-decoration: none; }
.subj a:hover { border-color: var(--rule-2); }
.subj a small { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.subj a:last-child { background: none; border-color: transparent; color: var(--cobalt-ink); font-weight: 600; }
.clip-sub .sy-i { aspect-ratio: 16 / 9; }
.clip-sub .sy-t { font-size: var(--t-lg); line-height: 1.22; letter-spacing: -.02em; }
.clip-top { margin: 8px 0 30px; max-width: 980px; }
.clip-more { margin-top: 56px; padding-top: 28px; border-top: 1px solid var(--hair); }
.clip-story h3 a, .clip-lead-t .clip-m a { color: inherit; text-decoration: underline; text-decoration-color: var(--rule-2); text-underline-offset: 3px; }
.clip-find { display: flex; gap: 8px; max-width: 640px; }
.clip-find input[type="search"] { flex: 1; min-width: 0; height: 46px; box-sizing: border-box; padding: 0 16px; border: 1px solid var(--rule-2); border-radius: 13px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; }
.clip-find input:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.clip-find .btn { height: 46px; }
.clip-n { margin: 22px 0 18px; font-size: var(--t-body); color: var(--ink-2); }
.clip-pages { display: flex; gap: 10px; margin: 44px 0 8px; }
.look-l { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; margin: 4px 0 8px; }
.look-l a { display: grid; gap: 3px; padding: 14px 17px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); color: var(--ink); text-decoration: none; }
.look-l a:hover { border-color: var(--cobalt); }
.look-l b { font-size: var(--t-body); font-weight: 600; }
.look-l span { font-size: var(--t-ui); line-height: 1.4; color: var(--muted); }
.s-col .look-l { margin-top: 18px; }
.stack > a.clip-hit { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 4px 16px !important; align-content: start; }
.stack > a.clip-hit img { grid-row: 1 / span 3; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 9px; background: var(--tint); }
.sy-look { margin: 0 0 24px; }
.sy-look p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 14px; margin: 0; padding: 11px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.sy-look p:last-child { border-bottom: 1px solid var(--hair); }
.sy-look b { flex: 0 0 128px; font-weight: 600; color: var(--ink); }
.sy-look a { color: var(--ink-2); text-decoration: underline; text-decoration-color: var(--rule-2); text-underline-offset: 3px; }
.sy-look a:hover { color: var(--cobalt); }
@media (max-width: 640px) {
  .subj { flex-wrap: nowrap; margin: 16px -16px 20px; padding: 2px 16px; overflow-x: auto; scrollbar-width: none; }
  .subj::-webkit-scrollbar { display: none; }
  .stack > a.clip-hit { grid-template-columns: 104px minmax(0, 1fr); }
  .stack > a.clip-hit .stack-d { display: none; }
  .sy-look b { flex-basis: 100%; }
  /* A phone's column is narrow: a card's summary is a taste, and the piece has
     the whole. "Mark useful" sat on top of the date. */
  .entr-b .ent-s { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .frail:not([open]) { padding: 0; }
  .frail:not([open]) > summary { margin: 0; padding: 13px 18px; }
  .entr-w button.useful { position: static; display: block; margin: -8px 0 12px 16px; padding: 4px 0; }
  /* After a clip, the next ones are a list to scan, not six more posters. */
  .clip-more .clip-grid { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .clip-more .clip-c { padding: 12px 0; border-bottom: 1px solid var(--hair); }
  .clip-more .clip-a { display: grid; grid-template-columns: 136px minmax(0, 1fr); gap: 5px 14px; align-content: start; }
  .clip-more .clip-thumb { grid-row: 1 / span 3; align-self: start; border-radius: 10px; }
  .clip-more .clip-m { margin-top: 0; font-size: var(--t-sm); }
  .clip-more .clip-q { display: none; }
}
/* The other ways into the ideas. */
.ways { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 64px; }
a.ways-a { display: flex; justify-content: space-between; gap: 16px; padding: 20px 22px; border: 1px solid var(--hair); border-radius: 16px; background: var(--card); color: var(--ink); text-decoration: none; }
a.ways-a:hover { border-color: var(--rule-2); }
.ways-a > span:first-child { display: flex; flex-direction: column; gap: 5px; }
.ways-a b { font-size: var(--t-lg); letter-spacing: -.02em; }
.ways-a span span { font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.ways-n { font-size: var(--t-ui); color: var(--muted); font-variant-numeric: tabular-nums; }
/* The Library as it opens: one search, then the subjects and the kinds. */
.lw-s { display: flex; gap: 10px; max-width: 720px; margin-top: 26px; }
.lw-s input { flex: 1 1 auto; min-width: 0; height: 54px; box-sizing: border-box; padding: 0 18px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-body); }
.lw-s input:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.lw-s button.btn { height: 54px; padding: 0 22px; border-radius: 14px; }
.lw-n { max-width: 64ch; margin: 12px 0 0; font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.lw { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px; margin-top: 34px; }
.lw h2 { margin: 0 0 8px; font-size: var(--t-xl); font-weight: 700; letter-spacing: -.03em; }
.lw a { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 11px 0; border-top: 1px solid var(--hair); color: var(--ink); font-weight: 600; letter-spacing: -.012em; text-decoration: none; }
.lw a:hover { color: var(--cobalt-ink); }
.lw a span { font-size: var(--t-ui); font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
.lw-h { margin: 52px 0 0; font-size: var(--t-xl); font-weight: 700; letter-spacing: -.03em; }
@media (max-width: 860px) {
  .sy-rows, .sy-said, .ways, .lw { grid-template-columns: minmax(0, 1fr); }
  .lw section + section { margin-top: 34px; }
}
@media (max-width: 640px) {
  .ptabs { flex-wrap: nowrap; margin: 18px -16px 0; padding: 2px 16px; overflow-x: auto; scrollbar-width: none; }
  .ptabs::-webkit-scrollbar { display: none; }
  .ptabs.sub { margin: 0 -16px 16px; gap: 18px; }
  .ph .ptabs.sub { margin: 16px -16px 0; }
  a.sy-row { gap: 14px; padding: 14px 0; }
  .sy-i { flex-basis: 104px; border-radius: 10px; }
  .sy-t { font-size: var(--t-lg); }
  .sy-d { display: none; }
  .sy-q { padding: 16px; }
  .ways { margin-top: 44px; gap: 10px; }
  .lw-s input, .lw-s button.btn { height: 50px; }
}
/* Search looks like what it opens: a quiet field with a magnifier. */
.hd-search { display: inline-flex; align-items: center; gap: 8px; margin-left: auto; height: 34px; min-width: 180px; padding: 0 12px 0 10px; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); font-size: var(--t-ui); font-weight: 500; color: var(--muted); white-space: nowrap; }
.hd-search::before { content: ""; flex: none; width: 15px; height: 15px; background: currentColor; -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round'%3E%3Ccircle cx='7' cy='7' r='5'/%3E%3Cpath d='m11 11 3.5 3.5'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round'%3E%3Ccircle cx='7' cy='7' r='5'/%3E%3Cpath d='m11 11 3.5 3.5'/%3E%3C/svg%3E") center / contain no-repeat; }
.hd-search:hover { border-color: var(--rule); color: var(--ink); }
/* Light or dark: a half-filled circle, shown once site.js is running. */
.theme-t { flex: none; display: inline-grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); color: var(--muted); cursor: pointer; }
.theme-t[hidden] { display: none; }
.theme-t::before { content: ""; width: 14px; height: 14px; border-radius: 50%; border: 1.6px solid currentColor; background: linear-gradient(90deg, currentColor 50%, transparent 50%); }
.theme-t:hover { border-color: var(--rule); color: var(--ink); }
.hd-search[aria-current="page"] { border-color: var(--cobalt-line); color: var(--ink); font-weight: 600; }
.admin { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 12px; background: var(--card); color: var(--ink); border: 1px solid var(--rule); font-size: var(--t-sm); font-weight: 600; white-space: nowrap; border-radius: 10px; }
.admin:hover { background: var(--paper); border-color: var(--rule-2); color: var(--ink); }
.admin-n { font-size: var(--t-xs); font-weight: 600; line-height: 1; padding: 3px 7px; border-radius: 999px; background: var(--clay-bg); color: var(--clay-ink); font-variant-numeric: tabular-nums; }
.rp { height: 2px; background: transparent; }
#read-progress { height: 2px; width: 0; background: var(--cobalt); transition: width .1s linear; }

.ft { border-top: 1px solid var(--hair); background: var(--tint); }
.ft-in { max-width: var(--frame); margin: 0 auto; padding: 36px 32px 28px; display: flex; flex-direction: column; gap: 26px; }
.ftr-top { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px 48px; align-items: end; padding-bottom: 26px; border-bottom: 1px solid var(--hair); }
.ftr-id { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; }
.ftr-fl { display: block; font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 8px; }
.ftr-fr { display: flex; gap: 8px; }
.ftr-fr input { flex: 1 1 auto; min-width: 0; height: 42px; padding: 0 12px; border: 1px solid var(--hair); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; }
.ftr-fr input:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.ftr-fr button { flex: none; height: 42px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--cobalt); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.ftr-fr button:hover { background: var(--cobalt-ink); }
.ftr-bot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 20px; padding-top: 18px; border-top: 1px solid var(--hair); font-size: var(--t-xs); color: var(--ink-2); }
.ftr-bot a { color: var(--ink-2); margin-left: 12px; }
.ftr-bot a:first-child { margin-left: 0; }
.ftr-bot a:hover { color: var(--ink); }
@media (max-width: 760px) { .ftr-top { grid-template-columns: minmax(0, 1fr); } }
.ft-wm { flex: none; display: inline-flex; align-items: center; gap: 10px; padding: 6px 15px 6px 6px; border-radius: 12px; background: var(--ink); color: var(--card); font-weight: 700; font-size: var(--t-lg); line-height: 1; letter-spacing: -.03em; }
.ft-line { margin: 0; font-size: var(--t-sm); line-height: 1.6; color: var(--ink-2); max-width: 56ch; }
.ft-line a { color: var(--ink); border-bottom: 1px solid var(--green); }
.ft-nav { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px 32px; font-size: var(--t-sm); color: var(--ink-2); }
.ft-col { display: flex; flex-direction: column; gap: 9px; }
.ft-h { font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 3px; }
.ft-nav a:hover { color: var(--ink); }

/* ---- the grid (docs/blackbox/LAYOUT.md) ------------------------------- */

.main { max-width: var(--frame); margin: 0 auto; padding: 20px 32px 80px; }
.main.long { padding-bottom: 120px; }
.rr { display: flex; flex-wrap: wrap; gap: 48px 72px; align-items: flex-start; max-width: calc(var(--read) + 72px + var(--rail)); }
.col { flex: 999 1 480px; min-width: 0; max-width: var(--read); }
.rail { flex: 1 1 var(--rail); min-width: 0; max-width: var(--rail); display: flex; flex-direction: column; gap: 28px; align-self: stretch; }
.rail-sticky { position: sticky; top: 84px; }
.rail.tight { gap: 16px; position: sticky; top: 84px; align-self: flex-start; }

/* ---- pills ------------------------------------------------------------ */

.pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: var(--t-xs); line-height: 1.45; font-weight: 500; white-space: nowrap; background: var(--tint); color: var(--ink); }
.pill.lg { padding: 3px 10px; font-size: var(--t-sm); }
a.pill:hover, a.tpill:hover { filter: brightness(.96); }
.chip { display: inline-block; padding: 3px 10px; border-radius: 999px; background: var(--tint); color: var(--ink); font-size: var(--t-sm); font-weight: 500; white-space: nowrap; }
.tpill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; font-size: var(--t-ui); font-weight: 500; background: var(--card); border: 1px solid var(--hair); color: var(--ink-2); }
a.tpill:hover { border-color: var(--rule); color: var(--ink); filter: none; }
.tpill .n { opacity: .7; font-size: var(--t-xs); font-variant-numeric: tabular-nums; }
.pills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }

/* ---- buttons and fields ------------------------------------------------ */

/* ---- controls: one system (design handoff v3, SINCE-V2 §2) ----------------
   Every clickable thing is a visible control; text links are for navigation
   inside running text only. .btn is Secondary; .primary is tonal blue; .sm is
   Small; .warn is the fix button inside a warning bar; .ghost is a link that
   looks like a control. .d-btn is the same control under Admin's old name. */
.btn, .d-btn { appearance: none; margin: 0; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 9px; background: var(--card); color: var(--ink); border: 1px solid var(--rule); font: inherit; font-size: var(--t-ui); font-weight: 500; line-height: 1; white-space: nowrap; text-decoration: none; }
.btn:hover, .d-btn:hover { background: var(--tint); border-color: var(--rule); color: var(--ink); }
.btn.primary, .d-btn.primary { height: 34px; padding: 0 14px; background: var(--cobalt-soft); border-color: var(--cobalt-line); color: var(--cobalt-ink); font-weight: 600; }
.btn.primary:hover, .d-btn.primary:hover { background: var(--cobalt-hover); border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.btn.sm, .d-btn.sm { height: 28px; padding: 0 10px; border-radius: 8px; font-size: var(--t-sm); }
.btn.tall { height: 40px; padding: 0 16px; }
.btn.quiet, .d-btn.quiet { color: var(--ink-2); }
.btn.warn, .d-btn.warn { height: 26px; padding: 0 9px; border-radius: 8px; border-color: var(--clay-line); color: var(--clay-ink); font-size: var(--t-sm); font-weight: 600; }
.btn.warn:hover, .d-btn.warn:hover, .btn.stop:hover { background: var(--clay-wash); border-color: var(--clay-line); color: var(--clay-ink); }
.btn.ghost, .d-btn.ghost { border-color: transparent; background: transparent; color: var(--cobalt-ink); }
.btn.ghost:hover, .d-btn.ghost:hover { background: var(--cobalt-soft); border-color: transparent; color: var(--cobalt-ink); }
.btn.file, .d-btn.file { position: relative; overflow: hidden; }
.btn.file input, .d-btn.file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.btn .g, .d-btn .g, .toggle .g { font-weight: 400; }
.g-dl { display: inline-block; line-height: 1; padding-bottom: 1px; border-bottom: 1.5px solid currentColor; }
.g-stop { display: inline-block; width: 8px; height: 8px; border-radius: 1px; background: currentColor; }
.btn .sub { color: var(--muted); font-weight: 400; }
.chipb { appearance: none; margin: 0; font: inherit; cursor: pointer; display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--rule); background: var(--card); color: var(--ink); font-size: var(--t-sm); font-weight: 500; white-space: nowrap; }
.chipb[hidden] { display: none; }
.chipb:hover, .chipb[aria-pressed="true"] { background: var(--cobalt-soft); border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.attach { position: relative; display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px 0 6px; border-radius: 999px; background: var(--paper); border: 1px solid var(--hair); color: var(--ink); font-size: var(--t-ui); font-weight: 500; cursor: pointer; white-space: nowrap; }
.attach:hover { background: var(--tint); }
.attach .plus { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 999px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-ui); line-height: 1; }
.attach:focus-within { outline: 2px solid var(--cobalt); outline-offset: 3px; }
.toggle { appearance: none; margin: 0; font: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 8px 0 10px; border-radius: 999px; border: 1px solid var(--rule); background: var(--card); color: var(--ink); font-size: var(--t-ui); font-weight: 500; white-space: nowrap; }
.toggle .sw { position: relative; flex: none; width: 26px; height: 16px; border-radius: 999px; background: var(--switch); }
.toggle .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 10px; height: 10px; border-radius: 999px; background: var(--card); transition: left .15s; }
.toggle .n { padding: 1px 7px; border-radius: 999px; background: var(--tint); color: var(--ink-2); font-size: var(--t-xs); font-weight: 600; }
.toggle[aria-pressed="true"] { background: var(--cobalt-soft); border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.toggle[aria-pressed="true"] .sw { background: var(--cobalt); }
.toggle[aria-pressed="true"] .sw::after { left: 13px; }
.toggle[aria-pressed="true"] .n { background: var(--card); color: var(--cobalt-ink); }
.more { position: relative; }
.more > summary { list-style: none; display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 1px solid var(--rule); border-radius: 9px; background: var(--card); color: var(--ink); cursor: pointer; font-weight: 700; letter-spacing: 1px; }
.more > summary::-webkit-details-marker { display: none; }
.more > summary:hover, .more[open] > summary { background: var(--tint); }
.more-menu { position: absolute; right: 0; top: 38px; z-index: 6; min-width: 180px; display: flex; flex-direction: column; padding: 6px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); }
.more-menu button, .more-menu a { appearance: none; margin: 0; border: 0; background: none; font: inherit; font-size: var(--t-ui); text-align: left; padding: 8px 10px; border-radius: 7px; color: var(--ink); cursor: pointer; white-space: nowrap; }
.more-menu button:hover, .more-menu a:hover { background: var(--tint); color: var(--ink); }
.more-menu .danger, .more-menu .danger:hover { color: var(--clay-ink); }
.field { flex: 1 1 220px; min-width: 0; height: 42px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--rule); background: var(--card); font: inherit; font-size: var(--t-md); color: var(--ink); outline: none; }
.field:focus { border-color: var(--cobalt); outline: var(--halo); }
.field::placeholder, .sbox input::placeholder, .lib-search input::placeholder, .cmp textarea::placeholder, .ws-form textarea::placeholder, .q-url input::placeholder { color: var(--muted); opacity: 1; }
.ulink { color: var(--ink); border-bottom: 1px solid var(--rule); }
.glink { color: var(--ink); border-bottom: 1px solid var(--green); }

/* ---- cards and lists --------------------------------------------------- */

.card { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; }
a.card { display: flex; flex-direction: column; gap: 8px; padding: 20px 22px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); min-width: 0; }
a.card:hover { background: var(--tint-3); border-color: var(--rule); color: var(--ink); }
.tile-t { font-size: var(--t-lg); line-height: 1.3; font-weight: 500; letter-spacing: -.015em; color: var(--ink); }
a.card:hover .tile-t { color: var(--cobalt); }
.tile-d { font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.tile-d.clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 12px; }
.grid3.wide { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.sec { margin-top: 72px; }
.sec-h { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
.sec-h h2 { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.02em; margin: 0 6px 0 0; color: var(--ink); }
.ruled-h { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid var(--rule); padding-bottom: 10px; margin-bottom: 16px; }
.ruled-h h2 { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.02em; margin: 0; }
.rows { background: var(--card); border: 1px solid var(--hair); border-radius: 16px; padding: 8px 24px; }
.rows.slim { padding: 4px 20px; }
a.row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 20px; padding: 14px 12px; margin: 0 -12px; border-radius: 9px; border-bottom: 1px solid var(--hair); align-items: baseline; }
a.row:last-child, a.row.last { border-bottom: 0; }
a.row:hover, a.lrow:hover { background: var(--tint-3); color: var(--ink); }
.row-t { display: block; font-size: var(--t-lg); line-height: 1.28; font-weight: 500; letter-spacing: -.015em; color: var(--ink); }
a.row:hover .row-t, a.lrow:hover .lrow-t { color: var(--cobalt); }
.row-d { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); margin-top: 3px; }
.row-r { display: flex; flex-direction: column; align-items: flex-end; text-align: right; }
.row-date { font-size: var(--t-lg); font-weight: 500; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--ink); line-height: 1.1; }
.row-more { display: flex; align-items: center; padding: 14px 12px; margin: 0 -12px; border-radius: 9px; border-top: 1px solid var(--hair); font-size: var(--t-md); font-weight: 500; color: var(--ink); }
.row-more:hover { background: var(--tint-3); color: var(--ink); }
.row-more::after { content: "\\2192"; margin-left: auto; color: var(--muted); }
.row-more:hover::after { color: var(--cobalt); }
.stack { display: flex; flex-direction: column; gap: 1px; background: var(--hair); border: 1px solid var(--hair); border-radius: 14px; overflow: hidden; }
.stack > a { display: flex; flex-direction: column; gap: 0; padding: 16px 22px; background: var(--card); min-width: 0; }
.stack > a:hover { background: var(--tint-3); color: var(--ink); }
.stack-t { font-size: var(--t-body); line-height: 1.35; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
.stack-d { font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
a.lrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 24px; padding: 14px 12px; margin: 0 -12px; border-radius: 10px; border-bottom: 1px solid var(--hair); align-items: baseline; }
.lrow-t { font-size: var(--t-read); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
.lrow-k { font-size: var(--t-xs); color: var(--muted); white-space: nowrap; }

/* ---- metadata panels --------------------------------------------------- */

.meta { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 6px 18px 8px; }
.meta-r { display: flex; justify-content: space-between; gap: 16px; align-items: center; padding: 10px 0; border-top: 1px solid var(--hair); font-size: var(--t-sm); }
.meta-r:first-child { border-top: 0; }
.meta-r > span:first-child { color: var(--muted); }
.meta-r > span:last-child { color: var(--ink); text-align: right; }
.meta-r.stack-v { flex-direction: column; align-items: stretch; gap: 6px; }
.meta-link { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; padding: 5px 12px 5px 6px; border-radius: 999px; background: var(--card); border: 1px solid var(--hair); color: var(--ink); font-size: var(--t-sm); }
.meta-link .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta-link:hover { background: var(--tint-3); color: var(--ink); }
.statbox { display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.statbox-p { display: flex; flex-wrap: wrap; gap: 6px; }
.statbox .tpill { align-self: flex-start; padding: 4px 12px; }
.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.stat { padding: 12px 14px; border-radius: 12px; background: var(--tint-3); min-width: 0; }
.stat-v { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.01em; line-height: 1.2; color: var(--ink); font-variant-numeric: tabular-nums; }
.stat-k { font-size: var(--t-ui); color: var(--muted); margin-top: 4px; }
.citebox { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 14px 18px; }
.citebox-h { font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 8px; }
.citebox-t { font-size: var(--t-sm); line-height: 1.6; color: var(--body); overflow-wrap: anywhere; }

/* ---- table of contents (rail) ------------------------------------------ */

.toc-h { font-size: var(--t-md); font-weight: 600; color: var(--ink); margin-bottom: 10px; }
.toc { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px; font-size: var(--t-ui); line-height: 1.4; color: var(--body); }
.toc li a { display: flex; gap: 10px; align-items: baseline; padding: 6px 8px; margin: 0 -8px; border-radius: 8px; }
.toc li a:hover { background: var(--tint-3); color: var(--ink); }
.toc .n { font-size: var(--t-xs); font-weight: 600; color: var(--hint); width: 16px; flex: 0 0 auto; text-align: right; font-variant-numeric: tabular-nums; }
.toc li.on a { background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 600; }
.toc li.on .n { color: var(--cobalt-ink); }

/* ---- reading-page header ----------------------------------------------- */

.kicker { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; font-size: var(--t-xs); color: var(--muted); font-weight: 500; font-variant-numeric: tabular-nums; }
.h-display { font-size: var(--t-display); line-height: 1.08; font-weight: 600; letter-spacing: -.03em; margin: 14px 0 18px; max-width: 24ch; }
/* A title past ~70 characters steps down a size, so it reads in three lines, not five. */
.h-display.long { font-size: var(--t-h1); line-height: 1.12; max-width: 32ch; }
.pill.outline { outline: 1px solid var(--hair); outline-offset: -1px; }
.h-page { font-size: var(--t-h2); line-height: 1.15; font-weight: 500; letter-spacing: -.02em; margin: 0; max-width: 900px; }
.lede { font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); margin: 10px 0 0; max-width: 80ch; }
.dek { font-size: var(--t-lede); line-height: 1.45; font-weight: 400; color: var(--body); letter-spacing: -.005em; margin: 0 0 26px; }
.byline { font-size: var(--t-sm); color: var(--muted); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.byline .who { color: var(--ink); font-weight: 600; font-size: var(--t-ui); margin-right: 6px; }
.based { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 16px; }
.based-l { flex-basis: 100%; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.based > span:not(.based-l) { font-size: var(--t-ui); color: var(--body); }
.based a, .src-pill { display: inline-flex; align-items: baseline; gap: 8px; padding: 6px 12px; border-radius: 10px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-ui); font-weight: 500; line-height: 1.4; max-width: 100%; }
.based a:hover, .src-pill:hover { background: var(--green-hover); color: var(--green-ink); }
.pair-note { margin: 0 0 18px; padding: 10px 14px; border-radius: 10px; background: var(--violet-bg); font-size: var(--t-sm); line-height: 1.5; color: var(--violet-ink); }
.pair-note a { color: var(--violet-ink); border-bottom: 1px solid var(--violet-ink); }
.aside-box { margin: 0 0 24px; padding: 14px 18px; border-radius: 12px; background: var(--tint-2); font-size: var(--t-md); line-height: 1.6; color: var(--body); }
.aside-box strong { font-weight: 600; color: var(--ink); }
.aside-box.thesis { border-radius: 10px; margin-bottom: 32px; }
.thread { margin-top: 40px; padding: 22px 26px 10px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); font-family: var(--sans); color: var(--body); }
.thread h2 { font-family: var(--sans); font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; margin: 0 0 6px; color: var(--ink); }
.thread > p { margin: 0 0 12px; font-size: var(--t-ui); line-height: 1.55; }
.thread-r { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 16px; padding: 14px 0; border-top: 1px solid var(--hair); }
.thread-b { flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.thread-h { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.thread-t { font-size: var(--t-md); font-weight: 600; color: var(--ink); line-height: 1.4; }
.thread-d { font-size: var(--t-ui); line-height: 1.55; }
.thread-p summary { cursor: pointer; font-size: var(--t-sm); color: var(--cobalt); }
.thread-p pre { white-space: pre-wrap; font-size: var(--t-sm); line-height: 1.5; margin: 8px 0 0; padding: 12px; border-radius: 8px; background: var(--paper); }
.thread-none { flex: none; font-size: var(--t-sm); color: var(--muted); }
.withdrawn { margin: 0 0 18px; padding: 10px 14px; border-radius: 10px; background: var(--sand-wash); font-family: var(--sans); font-size: var(--t-sm); line-height: 1.5; color: #6b4e14; }
/* The corrections ledger (corrections.ts): a quiet note on a corrected piece, and the /corrections list. */
.corrnote { margin: 0 0 18px; padding: 10px 14px; border-left: 3px solid var(--cobalt-line); background: var(--blue-wash); border-radius: 0 10px 10px 0; font-family: var(--sans); font-size: var(--t-sm); line-height: 1.5; color: var(--ink); }
.corrs { list-style: none; padding: 0; margin: 0 0 24px; }
.corr { padding: 16px 0; border-bottom: 1px solid var(--hair); }
.corr p { margin: 0 0 6px; }
.prose .corrs { padding-left: 0; }
.corr-h { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); }
.corr-k { color: var(--cobalt-ink); font-weight: 600; }
.corr-t { font-family: var(--sans); font-weight: 600; }
.withdrawn strong { font-weight: 600; }
/* Clips (pages/clips.ts, clips-admin.ts): one clip a day from Parliament. */
.clip-rooms { margin: 16px 0 26px; }
.clip-day + .clip-day { margin-top: 56px; }
.clip-lead { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 28px; align-items: start; margin: 8px 0 36px; }
.clip-lead video { width: 100%; aspect-ratio: 16 / 9; border-radius: 14px; background: #000; display: block; }
.clip-lead-t { display: flex; flex-direction: column; gap: 10px; }
.clip-lead-t h3 { margin: 0; font-family: var(--sans); font-size: var(--t-xl); line-height: 1.2; font-weight: 700; letter-spacing: -0.01em; }
.clip-lead-t h3 a { color: var(--ink); }
.clip-lead-t h3 a:hover { color: var(--cobalt); }
.clip-lead-t p { margin: 0; font-family: var(--sans); font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.clip-lead-more { font-family: var(--sans); font-size: var(--t-sm); font-weight: 600; color: var(--cobalt); }
.clip-story h3 { margin: 28px 0 12px; font-family: var(--sans); font-size: var(--t-md); font-weight: 700; }
.clip-also { display: block; margin-top: 6px; font-family: var(--sans); font-size: var(--t-xs); color: var(--muted); }
.clip-also a { color: var(--ink-2); text-decoration: underline; text-underline-offset: 2px; }
@media (max-width: 760px) { .clip-lead { grid-template-columns: 1fr; gap: 14px; } }
/* Story files (2026-12-09): one record per running story. */
.clip-rec-who { color: var(--muted); font-size: var(--t-sm); }
.clip-file { font-family: var(--sans); font-size: var(--t-sm); color: var(--ink-2); }
.sf-next { display: flex; gap: 18px; align-items: baseline; margin: 4px 0 28px; padding: 14px 18px; border: 1px solid var(--hair); border-left: 3px solid var(--cobalt); border-radius: 12px; font-family: var(--sans); }
.sf-next p { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.sf-next .sf-next-d { flex: none; font-weight: 700; color: var(--ink); }
.sf-body section + section { margin-top: 8px; }
.sf-body h3 { font-family: var(--sans); font-size: var(--t-md); font-weight: 700; margin: 26px 0 10px; }
.prose .sfs-list { list-style: none; padding: 0; margin: 0; }
.prose .sfs { margin: 0; }
.prose .sfs p, .prose .sfc-side p { margin-top: 0; }
.prose .sfs-q { margin-bottom: 4px; }
.prose .sfs-m, .prose .sfs-src { margin-bottom: 0; }
.prose .sfs-src { margin-top: 4px; }
.sfs { padding: 12px 0; border-top: 1px solid var(--hair); }
.sfs:first-child { border-top: 0; padding-top: 2px; }
.sfs-q { margin: 0 0 6px; line-height: 1.5; }
.sfs-ab { color: var(--muted); }
.sfs-m { margin: 0; font-family: var(--sans); font-size: var(--t-sm); color: var(--ink-2); }
.sfs-src { margin: 4px 0 0; font-family: var(--sans); font-size: var(--t-xs); line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
.sfs-src a { color: var(--muted); }
.sfs-in { display: block; }
.sfc { margin: 18px 0 28px; }
.sfc h3 { margin-top: 0; }
.sfc-st { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 999px; border: 1px dashed var(--muted); font-size: var(--t-xs); font-weight: 600; color: var(--muted); vertical-align: middle; }
.sfc-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.sfc-side { padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--ground); }
.sfc-num { margin: 0 0 4px; font-family: var(--sans); font-size: var(--t-xl); font-weight: 700; }
.sfc-pair + .sfc-why { margin: 14px 0 0; }
.sfc-note { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); }
@media (max-width: 640px) { .sfc-pair { grid-template-columns: 1fr; } }
.sf-fig td { vertical-align: top; }
.sf-fig .num { white-space: nowrap; font-weight: 600; }
.sf-src { font-size: var(--t-xs); color: var(--muted); overflow-wrap: anywhere; }
@media (max-width: 640px) { .sf-fig thead { display: none; } .sf-fig, .sf-fig tbody, .sf-fig tr, .sf-fig td { display: block; width: auto; } .sf-fig tr { padding: 10px 0; border-top: 1px solid var(--hair); } .sf-fig td { border: 0; padding: 2px 0; } }
.sf-toc ul { list-style: none; padding: 0; margin: 0; font-family: var(--sans); font-size: var(--t-sm); }
.sf-toc li { padding: 4px 0; }
.sf-toc a { color: var(--ink-2); text-decoration: none; }
.sf-toc a:hover { color: var(--cobalt); }
.sf-list { list-style: none; padding: 0; margin: 0 0 40px; }
.sf-a { display: flex; flex-direction: column; gap: 6px; padding: 18px 0; border-top: 1px solid var(--hair); text-decoration: none; color: var(--ink); }
.sf-t { font-family: var(--sans); font-size: var(--t-lg); font-weight: 700; }
.sf-a:hover .sf-t { color: var(--cobalt); }
.sf-d { line-height: 1.5; color: var(--ink-2); }
.sf-m { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); }
.clip-grid { list-style: none; padding: 0; margin: 0 0 24px; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
.clip-a { display: flex; flex-direction: column; gap: 8px; text-decoration: none; color: var(--ink); }
.clip-thumb { display: block; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: var(--ground); border: 1px solid var(--hair); }
.clip-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.clip-t { font-family: var(--sans); font-weight: 600; font-size: var(--t-md); line-height: 1.3; }
.clip-q { font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.clip-a:hover .clip-t { color: var(--cobalt); }
.clip-on { margin: 36px 0 8px; }
.clip-on h2 { margin-bottom: 14px; }
.clip-on .clip-grid { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.clip-news { margin: 0 0 28px; }
.clip-none, .clip-src { font-family: var(--sans); font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
.clip-thumb { position: relative; }
.clip-dur { position: absolute; right: 8px; bottom: 8px; padding: 2px 6px; border-radius: 6px; background: rgba(0,0,0,.72); color: #fff; font-family: var(--sans); font-size: var(--t-xs); font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.4; }
.clip-m { font-family: var(--sans); font-size: var(--t-ui); color: var(--muted); margin-top: -4px; }
/* One clip's page: the head as every reading page has it, the video the full
   width of the page, then the exchange beside the facts. */
.clip-page .rp-head .kline { margin-bottom: 14px; }
.clip-page .rp-head .dek { margin-top: 14px; }
.clip-v { margin: 32px 0 0; }
.clip-v video, .ca-v { width: 100%; aspect-ratio: 16 / 9; border-radius: 14px; background: #000; display: block; }
.clip-v figcaption { margin-top: 10px; font-family: var(--sans); font-size: var(--t-ui); line-height: 1.5; color: var(--muted); }
.clip-v figcaption a { color: var(--ink-2); }
/* A clip's embed (2026-12-17, site/clip-embed.ts). */
.clip-emb { margin-top: 12px; }
body.clip-embed { margin: 0; background: #fff; }
.emb-clip { margin: 0; padding: 0; }
.emb-clip video { display: block; width: 100%; aspect-ratio: 16 / 9; background: #000; }
.emb-clip-c { display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: baseline; margin: 0; padding: 8px 12px; font-family: var(--sans); font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.emb-clip-c a { color: var(--ink); font-weight: 600; text-decoration: none; }
.emb-clip-c a:hover { text-decoration: underline; }
/* Search what was said (2026-12-17, pages/said.ts). */
.said-f { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto auto; gap: 10px; align-items: end; padding: 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.said-f label { display: flex; flex-direction: column; gap: 4px; font-size: var(--t-sm); color: var(--muted); }
.said-f small { font-size: var(--t-xs); }
.said-f input, .said-f select { font: inherit; font-size: var(--t-ui); color: var(--ink); padding: 9px 11px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); min-width: 0; }
@media (max-width: 720px) { .said-f { grid-template-columns: 1fr; } }
.said-p { margin: 20px 0 0; }
.said-p a { display: block; padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); color: var(--ink); text-decoration: none; }
.said-p a:hover { border-color: var(--rule-2); }
.said-p b { display: block; font-weight: 600; }
.said-p span { font-size: var(--t-sm); color: var(--muted); }
/* Search federal payments (pages/paid.ts). */
.pay-q { display: flex; gap: 10px; }
.pay-q input { flex: 1 1 auto; min-width: 0; height: 54px; box-sizing: border-box; padding: 0 18px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-body); }
.pay-q .btn { height: 54px; padding: 0 22px; border-radius: 14px; }
.pay-f details { margin-top: 10px; }
.pay-f summary { cursor: pointer; font-size: var(--t-ui); color: var(--muted); }
.pay-n { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-top: 12px; }
.pay-n label { display: grid; gap: 4px; min-width: 0; font-size: var(--t-sm); color: var(--muted); }
.pay-n select { width: 100%; min-width: 0; height: 42px; padding: 0 10px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: var(--t-ui); }
.pay-t { margin-top: 26px; }
.pay-t h2 { margin: 0 0 10px; font-size: var(--t-lg); }
.pay-t p { display: flex; flex-wrap: wrap; gap: 8px; }
.pay-w { margin: 22px 0; padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.pay-r { margin-top: 4px; }
.pay-r.two { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 28px; align-items: start; }
.pay-h { margin-top: 28px; }
.pay-h h2 { margin: 0; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; }
.pay-h p { margin: 4px 0 14px; font-size: var(--t-ui); color: var(--muted); }
.pay-sl { margin: 0 0 16px; font-size: var(--t-ui); }
.pay-s { margin: 4px 0 30px; padding: 18px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.pay-s h2 { margin: 0; font-size: var(--t-lg); }
.pay-s p { margin: 4px 0 0; font-size: var(--t-ui); color: var(--muted); }
.pay-s table { width: 100%; margin-top: 20px; border-collapse: collapse; font-size: var(--t-ui); font-variant-numeric: tabular-nums; }
.pay-s caption { padding-bottom: 8px; text-align: left; font-weight: 650; color: var(--ink); }
.pay-s th, .pay-s td { padding: 9px 0; border-top: 1px solid var(--hair); text-align: right; font-weight: 400; vertical-align: top; }
.pay-s thead th { color: var(--muted); font-size: var(--t-sm); }
.pay-s th:first-child { text-align: left; overflow-wrap: anywhere; }
.pay-s td, .pay-s thead th:nth-child(n + 2) { padding-left: 16px; }
.pay-l { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--hair); }
.pay-l li { border-bottom: 1px solid var(--hair); }
.pay-l a { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 16px; padding: 15px 0; color: var(--ink); text-decoration: none; }
.pay-l a:hover .pay-b > b { text-decoration: underline; text-underline-offset: 3px; }
.pay-a { font-size: var(--t-body); font-weight: 650; letter-spacing: -.015em; font-variant-numeric: tabular-nums; }
.pay-b { min-width: 0; display: grid; gap: 3px; overflow-wrap: anywhere; }
.pay-b > b { font-weight: 600; line-height: 1.35; }
.pay-b > span { font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.pay-b > small { font-size: var(--t-sm); color: var(--muted); }
.pay-g { display: flex; gap: 10px; margin-top: 18px; }
.pay-o { padding: 16px 18px 8px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.pay-o h2 { margin: 0 0 6px; font-size: var(--t-md); font-weight: 650; overflow-wrap: anywhere; }
.pay-o ul { margin: 0; padding: 0; list-style: none; }
.pay-o li + li { border-top: 1px solid var(--hair); }
.pay-o a { display: grid; gap: 2px; padding: 11px 0; color: var(--ink); text-decoration: none; }
.pay-o a:hover b { text-decoration: underline; text-underline-offset: 3px; }
.pay-o b { font-size: var(--t-ui); font-weight: 600; line-height: 1.4; }
.pay-o span { font-size: var(--t-sm); color: var(--muted); }
.pay-d dl { margin: 0 0 24px; border-top: 1px solid var(--hair); }
.pay-d dl > div { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--hair); font-size: var(--t-ui); }
.pay-d dt { color: var(--muted); }
.pay-d dd { margin: 0; overflow-wrap: anywhere; }
.pay-d h2 { margin: 26px 0 8px; font-size: var(--t-lg); }
.pay-d p { line-height: 1.6; overflow-wrap: anywhere; }
@media (max-width: 860px) { .pay-r.two { display: flex; flex-direction: column; align-items: stretch; } .pay-o { order: -1; } }
@media (max-width: 560px) {
  .pay-l a { grid-template-columns: minmax(0, 1fr); gap: 3px; }
  .pay-d dl > div { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .pay-q .btn { padding: 0 16px; }
}
/* Never named in Question Period (pages/never-named.ts). */
.nn-g { margin-top: 44px; }
.nn-g:first-child { margin-top: 8px; }
.nn-g h2, .nn-h h2 { margin: 0 0 6px; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; }
.nn-g > p { margin: 0 0 16px; max-width: 66ch; line-height: 1.55; color: var(--body); }
.nn-l { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--hair); }
.nn-l li { border-bottom: 1px solid var(--hair); }
.nn-l a { display: grid; grid-template-columns: 150px minmax(0, 1fr) minmax(0, 300px); gap: 20px; align-items: center; padding: 16px 0; color: var(--ink); text-decoration: none; }
.nn-l a:hover .nn-b > b { text-decoration: underline; text-underline-offset: 3px; }
.nn-a { font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.nn-b { min-width: 0; display: grid; justify-items: start; gap: 4px; overflow-wrap: anywhere; }
.nn-b > b { font-weight: 650; line-height: 1.35; }
.nn-b > span { font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.nn-b > small { font-size: var(--t-sm); color: var(--muted); }
.nn-n { padding: 3px 9px; border-radius: 7px; background: var(--ink); color: var(--on-ink); font-style: normal; font-size: var(--t-sm); font-variant-numeric: tabular-nums; }
.nn-w { height: 10px; border-radius: 5px; background: linear-gradient(var(--ink), var(--ink)) 0 0 / var(--w) 100% no-repeat, var(--hair); }
.nn-h { margin-top: 48px; }
.nn-h p { max-width: 66ch; line-height: 1.6; }
.nn-d { display: flex; flex-wrap: wrap; gap: 10px; }
@media (max-width: 760px) {
  .nn-l a { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .nn-w { order: 1; height: 8px; margin-top: 4px; }
}
/* One name (pages/name.ts). */
.nm-w { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 20px 48px; align-items: start; }
.nm-w > p { margin: 0; line-height: 1.6; color: var(--body); }
.nm-o { margin: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.nm-o div { padding: 9px 14px; border: 1px solid var(--hair); border-radius: 11px; background: var(--card); }
.nm-o dt { font-size: var(--t-ui); font-weight: 650; }
.nm-o dd { margin: 1px 0 0; font-size: var(--t-sm); color: var(--muted); }
.nm-t { margin: 32px 0 0; padding: 26px 30px 18px; border: 1px solid var(--hair); border-radius: 18px; background: var(--card); }
.nm-r + .nm-r { margin-top: 10px; }
.nm-r h3, .nm-2 h3, .nm-s h3 { margin: 0; font-size: var(--t-ui); font-weight: 650; }
.nm-rail { position: relative; height: 118px; }
.nm-rail::after { content: ""; position: absolute; left: 0; right: 0; bottom: 26px; border-top: 1px solid var(--rule); }
.nm-dot { position: absolute; z-index: 1; left: var(--x); bottom: 26px; width: var(--d); height: var(--d); border-radius: 50%; background: var(--green); outline: 2px solid var(--card); transform: translate(-50%, 50%); }
.nm-dot b { position: absolute; left: 0; bottom: calc(100% + 6px); white-space: nowrap; font-size: var(--t-md); font-weight: 700; line-height: 1.2; letter-spacing: -.015em; color: var(--ink); }
.nm-dot.r b { left: auto; right: 0; text-align: right; }
.nm-dot small, .nm-bars small { display: block; font-size: var(--t-sm); font-weight: 400; letter-spacing: 0; color: var(--muted); }
.nm-bars { display: flex; align-items: flex-end; gap: 2px; height: 190px; padding-top: 44px; border-bottom: 1px solid var(--rule); }
.nm-bars i { position: relative; flex: 1 1 0; min-width: 0; height: var(--h); border-radius: 3px 3px 0 0; background: var(--cobalt); }
.nm-bars b { position: absolute; bottom: calc(100% + 5px); left: 0; white-space: nowrap; font-style: normal; font-size: var(--t-md); font-weight: 700; line-height: 1.2; color: var(--ink); }
.nm-bars b.r { left: auto; right: 0; text-align: right; }
.nm-y { position: relative; height: 26px; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.nm-y span { position: absolute; top: 7px; left: var(--x); }
.nm-tb { margin-top: 8px; }
.nm-tb summary { cursor: pointer; font-size: var(--t-ui); color: var(--muted); }
.nm-tb table { width: 100%; max-width: 460px; margin-top: 10px; border-collapse: collapse; font-size: var(--t-ui); font-variant-numeric: tabular-nums; }
.nm-tb th, .nm-tb td { padding: 7px 0; border-bottom: 1px solid var(--hair); text-align: left; font-weight: 400; }
.nm-tb th { color: var(--muted); }
.nm-s { margin-top: 52px; }
.nm-s > h2 { margin: 0 0 14px; font-size: var(--t-h2); font-weight: 700; letter-spacing: -.03em; }
.nm-s > h3 { margin: 24px 0 12px; }
.nm-s > p { max-width: 66ch; line-height: 1.6; }
.nm-n { margin: 18px 0 0; padding: 14px 18px; border-left: 3px solid var(--rule-2); background: var(--card); border-radius: 0 12px 12px 0; }
.nm-n b { display: block; }
.nm-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 56px; }
.nm-b { margin: 10px 0 0; padding: 0; list-style: none; }
.nm-b li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 3.2em; gap: 14px; align-items: center; padding: 9px 0; border-bottom: 1px solid var(--hair); font-size: var(--t-ui); }
.nm-b small { display: block; font-size: var(--t-sm); color: var(--muted); }
.nm-b i { height: 9px; border-radius: 5px; background: linear-gradient(var(--cobalt), var(--cobalt)) 0 0 / var(--w) 100% no-repeat; }
.nm-b b { text-align: right; font-weight: 650; font-variant-numeric: tabular-nums; }
.nm-m { margin-top: 16px; }
@media (max-width: 760px) {
  .nm-w, .nm-2 { grid-template-columns: minmax(0, 1fr); }
  .nm-t { margin-inline: -4px; padding: 18px 16px 12px; border-radius: 16px; }
  .nm-bars { gap: 1px; height: 160px; }
  .nm-y .odd { display: none; }
  .nm-s { margin-top: 42px; }
}
.said-s { margin-top: 28px; }
.said-s h2, .said-tips h2 { font-size: var(--t-lg); margin: 0 0 12px; }
.said-tips { margin-top: 24px; }
.said-ex { display: flex; flex-wrap: wrap; gap: 8px; }
.said-l { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.said-l li { padding: 14px 16px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.said-l blockquote { margin: 0 0 8px; font-size: var(--t-body); line-height: 1.55; color: var(--ink); }
.said-l mark { background: var(--cobalt-soft); color: inherit; border-radius: 3px; padding: 0 2px; }
.said-m { margin: 0; font-size: var(--t-sm); color: var(--ink); }
.said-m span, .said-t { color: var(--muted); }
.said-t { margin: 2px 0 0; font-size: var(--t-sm); }
.said-a { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.said-none { color: var(--muted); }
.clip-page > .rr { margin-top: 40px; }
.clip-body > h2:first-child { margin-top: 0; }
.clip-mt { margin: 0 0 14px; padding-left: 18px; }
.clip-mt li { margin: 0 0 8px; }
.clip-ex { list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-direction: column; gap: 22px; }
.clip-ex .cx { padding-left: 18px; border-left: 2px solid var(--hair); }
.clip-ex .cx:first-child { border-left-color: var(--ink); }
.cx-who { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; font-family: var(--sans); margin-bottom: 6px; }
.cx-who b { font-weight: 650; color: var(--ink); font-size: var(--t-md); }
.cx-who span { font-size: var(--t-ui); color: var(--muted); }
.clip-ex .cx p { margin: 0; }
/* What is behind a clip (pages/clip-record.ts). */
.clip-body .cr { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 14px; }
.cr > li { padding: 20px 22px; border: 1px solid var(--rule); border-radius: 16px; background: var(--card); }
.clip-body .cr blockquote { margin: 0; padding: 0; border: 0; font-family: var(--sans); font-size: var(--t-lg); line-height: 1.38; font-style: normal; font-weight: 600; letter-spacing: -.015em; color: var(--ink); quotes: "\\201c" "\\201d"; }
.clip-body .cr blockquote::before { content: none; }
.clip-body .cr blockquote cite { display: block; margin-top: 6px; font-size: var(--t-ui); font-style: normal; font-weight: 400; letter-spacing: 0; color: var(--muted); }
.cr-bar { position: sticky; z-index: 20; top: 64px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 18px; margin: 0 0 26px; padding: 12px 16px; border: 1px solid var(--cobalt-line); border-radius: 14px; background: var(--cobalt-soft); font-family: var(--sans); font-size: var(--t-ui); color: var(--ink); }
.cr-bar p { margin: 0; }
.cr-bar > div { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 700px) { .cr-bar { position: static; } }
.cr-s { display: inline-block; margin: 14px 0 0 !important; padding: 5px 12px; border-radius: 99px; background: var(--tint); font-family: var(--sans); font-size: var(--t-ui) !important; line-height: 1.35 !important; font-weight: 600; color: var(--ink-2); }
.cr-s.backed { background: var(--green-bg); color: var(--green-ink); }
.cr-s.partly { background: var(--cobalt-soft); color: var(--cobalt-ink); }
.cr-s.differs { background: var(--red-wash); color: var(--red-ink); }
.clip-body .cr .cr-w { margin: 12px 0 0; }
.clip-body .cr .cr-q { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 12px; }
.cr-q li { margin: 0; padding-left: 14px; border-left: 3px solid var(--rule); font-family: var(--sans); font-size: var(--t-md); line-height: 1.5; color: var(--body); }
.cr-q li span { display: block; margin-top: 3px; font-size: var(--t-ui); color: var(--muted); }
.cr-a { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 24px; }
.cr-a h3 { margin: 0 0 5px !important; font-family: var(--sans); font-size: var(--t-ui); font-weight: 600; color: var(--muted); }
.clip-body .cr-a p { margin: 0; font-size: var(--t-md); line-height: 1.55; }
.cr-l { grid-column: 1 / -1; padding-top: 16px; border-top: 1px solid var(--hair); }
.clip-body .cr-l p { font-weight: 600; color: var(--ink); }
.clip-body .cr .cr-d { margin: 0 0 6px; font-family: var(--sans); font-size: var(--t-ui); font-weight: 600; color: var(--muted); }
.clip-body .cr .cr-b blockquote { font-size: var(--t-body); font-weight: 500; }
.clip-body .cr-bg { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.cr-bg li span { display: block; margin-top: 2px; font-family: var(--sans); font-size: var(--t-ui); color: var(--muted); }
@media (max-width: 640px) { .cr > li { padding: 17px 16px; } .cr-a { grid-template-columns: minmax(0, 1fr); } }
.clip-rec { padding: 14px 16px; border-radius: 12px; background: var(--ground); font-size: var(--t-md); }
.clip-rel .ent-grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); margin: 4px 0 8px; }
.clip-page .rail .pfacts-a { margin-top: -8px; }
.ca-c { margin: 0 0 22px; padding: 18px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.ca-v { margin: 10px 0 14px; max-width: 720px; }
.ca-p, .ca-why, .ca-stats { font-size: var(--t-sm); line-height: 1.55; margin: 8px 0; }
.ca-why { color: var(--muted); }
.ca-trim { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 12px 0; font-size: var(--t-sm); }
.ca-trim input { width: 5em; font: inherit; padding: 4px 8px; border: 1px solid var(--rule); border-radius: 8px; background: var(--paper); color: var(--ink); }
.ca-hint { color: var(--muted); }
.ca-cands { padding-left: 1.2em; }
.ca-cand { margin: 0 0 16px; }
.ca-cand-h { font-size: var(--t-sm); }
.ca-row { display: flex; gap: 8px; flex-wrap: wrap; }

/* ---- the article body --------------------------------------------------- */

.prose { font-size: var(--t-read); line-height: 1.7; color: var(--ink); }
.prose p { margin: 0 0 20px; }
.prose p.open { margin: 0 0 28px; font-size: var(--t-lg); line-height: 1.6; }
.prose h2 { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.018em; line-height: 1.25; margin: 48px 0 14px; scroll-margin-top: 80px; }
.prose h2:first-child { margin-top: 0; }
.prose h2 .num { color: var(--brick); margin-right: 10px; font-variant-numeric: tabular-nums; }
.prose h3 { font-size: var(--t-body); font-weight: 600; margin: 26px 0 8px; }
.prose ul, .prose ol { margin: 0 0 20px; padding-left: 22px; }
.prose li { margin: 0 0 8px; }
.prose a.doc { color: var(--ink); border-bottom: 1px solid var(--rule); }
.prose strong { font-weight: 600; }
/* The author's own words carry a faint brick dotted line and the quoted words
   a green wash: still told apart at a glance, no longer the loudest thing on
   the page. The receipt after a quote is a small outlined tag. */
.own { text-decoration: underline dotted rgba(176, 64, 44, .45); text-decoration-thickness: 1px; text-underline-offset: 5px; }
mark.q { background: rgba(47, 125, 82, .11); color: inherit; padding: 1px 2px; margin: 0 -2px; border-radius: 4px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
mark.q.bad { background: var(--red-wash); text-decoration: underline wavy #c0392b; text-underline-offset: 3px; }
a.rc { display: inline-flex; align-items: center; margin-left: 4px; padding: 0 6px; border-radius: 6px; border: 1px solid var(--green-line); background: var(--card); color: var(--green-ink); font-size: var(--t-xs); font-weight: 500; line-height: 16px; vertical-align: 2px; white-space: nowrap; }
a.rc:hover { background: var(--green-bg); border-color: var(--green-line); color: var(--green-ink); }
.objection { margin: 10px 0 22px; padding: 16px 20px; border-radius: 12px; background: var(--clay-wash); }
.objection-h { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
.objection-h .pill { background: var(--clay-bg); color: var(--clay-ink); }
.objection-h strong { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.objection-b { font-size: var(--t-body); line-height: 1.6; color: var(--body); }
.objection-b p { margin: 0 0 10px; }
.objection-b p:last-child { margin: 0; }
.tbl { margin: 6px 0 24px; }
.tbl-wrap { overflow-x: auto; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.tbl table { width: 100%; border-collapse: collapse; font-size: var(--t-ui); line-height: 1.5; }
.tbl th { text-align: left; font-weight: 600; padding: 10px 14px; border-bottom: 1px solid var(--rule); color: var(--ink); background: var(--tint-2); }
.tbl td { padding: 9px 14px; border-bottom: 1px solid var(--hair-2); vertical-align: top; color: var(--body); }
.tbl tr:last-child td { border-bottom: 0; }
.tbl figcaption { margin-top: 8px; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.chart { margin: 14px 0 26px; padding: 20px 22px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); }
.chart figcaption { font-size: var(--t-md); font-weight: 600; color: var(--ink); margin-bottom: 14px; }
.bars { display: flex; flex-direction: column; gap: 12px; }
.bar { display: grid; grid-template-columns: minmax(110px, 190px) minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; font-size: var(--t-ui); }
.bar-l { color: var(--body); }
.bar-t { height: 12px; border-radius: 999px; background: var(--tint); overflow: hidden; }
.bar-t span { display: block; height: 100%; border-radius: 999px; }
.bar-v { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; min-width: 44px; text-align: right; }
.chart-note { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 14px; font-size: var(--t-xs); color: var(--hint); }
.chart-note a.rc { margin-left: 0; line-height: 20px; vertical-align: 0; padding: 0 8px; }
.names { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 12px; margin: 0 0 28px; }
.name-card { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 16px 20px; }
.names.green { margin-bottom: 32px; }
.names.green .name-card { background: var(--green-wash); border-color: transparent; padding: 16px 18px; }
.name-l { font-family: var(--sans); font-size: var(--t-xs); font-weight: 500; color: var(--muted); margin-bottom: 6px; }
.names.green .name-l { color: var(--green-ink); font-weight: 600; }
.name-n { font-size: var(--t-lg); font-weight: 500; letter-spacing: -.015em; margin-bottom: 8px; color: var(--ink); }
.name-d { font-size: var(--t-body); line-height: 1.55; }
.name-f { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); margin-top: 8px; }
.pull { margin: 36px 0 8px; padding: 26px 30px; border-radius: 14px; background: var(--cobalt-soft); }
.pull blockquote { margin: 0; font-size: var(--t-quote); line-height: 1.35; letter-spacing: -.015em; font-weight: 500; color: var(--ink); }
.pull figcaption { margin-top: 12px; font-size: var(--t-sm); color: var(--cobalt); }
.pull figcaption a.rc { margin-left: 0; }

/* ---- papers ------------------------------------------------------------- */

.inshort { margin: 0 0 36px; padding: 20px 24px; border-radius: 14px; background: var(--blue-wash); font-size: var(--t-read); line-height: 1.6; color: var(--ink); scroll-margin-top: 80px; }
.inshort-h { font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); margin-bottom: 8px; }
.inshort p { margin: 0 0 12px; }
.inshort p:last-child { margin: 0; }
.pbody h2 { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.018em; line-height: 1.25; margin: 48px 0 14px; padding-top: 28px; border-top: 1px solid var(--hair); scroll-margin-top: 80px; display: flex; align-items: baseline; gap: 12px; }
.pbody h2 .badge { color: var(--brick); font-variant-numeric: tabular-nums; }
.pbody h3 { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; margin: 28px 0 8px; }
.pbody blockquote { margin: 6px 0 20px; padding: 12px 18px; border-radius: 12px; background: var(--tint-2); }
.pbody a { border-bottom: 1px solid var(--green); }
.pbody .tbl th { background: var(--tint); border-bottom: 1px solid var(--hair); vertical-align: bottom; }
.pbody .tbl td { border-bottom: 1px solid var(--hair); }
.series { min-width: 0; background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 14px 16px; }
.series-h { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.series-h > span:first-child { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.series ol { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px; font-size: var(--t-md); line-height: 1.35; }
.series li > a, .series li.on { display: block; padding: 8px 10px; margin: 0 -10px; border-radius: 10px; color: var(--ink); }
.series li > a:hover { background: var(--tint-3); color: var(--ink); }
.series .t { display: block; font-weight: 500; }
.series .s { display: block; font-size: var(--t-ui); color: var(--muted); margin-top: 2px; }
.series li.on { background: var(--violet-bg); }
.series li.on .t { color: var(--violet-ink); font-weight: 600; }
.series li.on .s { color: var(--violet-ink); opacity: .8; }

/* ---- after the body ------------------------------------------------------ */

.panel { margin-top: 40px; padding: 22px 26px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); color: var(--body); }
.panel h2 { margin: 0; font-size: var(--t-read); font-weight: 600; letter-spacing: -.01em; color: var(--ink); }
.panel p { margin: 6px 0 14px; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); }
.panel.cols { padding: 24px 26px; display: flex; flex-direction: column; gap: 24px; }
.panel h3 { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; margin: 0 0 10px; color: var(--ink); }
.src-name { padding: 4px 11px; border-radius: 999px; background: var(--tint); color: var(--ink); font-size: var(--t-ui); line-height: 1.4; }
.src-list { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.src-list .src-pill { padding: 8px 14px; font-size: var(--t-md); }
.cite-row { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; border-radius: 10px; background: var(--tint-2); }
.cite-t { flex: 1 1 0%; min-width: 0; font-size: var(--t-md); line-height: 1.55; color: var(--ink); overflow-wrap: anywhere; }
.form-row { margin: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.form-links { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: var(--t-ui); }

/* ---- the front page --------------------------------------------------------- */

.ser { margin-top: 8px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); overflow: hidden; }
.ser-head { padding: 30px 28px 26px; background: var(--violet-wash); border-bottom: 1px solid var(--violet-line); }
.ser-h { font-size: var(--t-h1); line-height: 1.12; font-weight: 500; letter-spacing: -.02em; margin: 0; max-width: 30ch; color: var(--ink); }
.ser-p { font-size: var(--t-body); line-height: 1.55; color: var(--body); margin: 12px 0 0; max-width: 66ch; }
a.ser-row { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; gap: 4px 18px; padding: 16px 28px; border-top: 1px solid var(--hair-2); align-items: baseline; }
a.ser-row.first { border-top: 0; }
a.ser-row:hover { background: var(--violet-wash); color: var(--ink); }
.ser-n { font-size: var(--t-lg); font-weight: 500; letter-spacing: -.02em; color: var(--violet-num); font-variant-numeric: tabular-nums; }
.ser-t { display: block; font-size: var(--t-lg); line-height: 1.25; font-weight: 500; letter-spacing: -.014em; color: var(--ink); }
.ser-d { display: block; margin-top: 3px; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.ser-r { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.ser-m { font-size: var(--t-sm); color: var(--ink-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ser-foot { margin: 0; padding: 14px 28px 16px; border-top: 1px solid var(--hair-2); font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
a.row.rrow { grid-template-columns: 56px minmax(0, 1fr); gap: 4px 16px; }
.rrow-d { font-size: var(--t-md); font-weight: 500; color: var(--ink); white-space: nowrap; }
.rrow-t { display: block; font-size: var(--t-body); line-height: 1.3; font-weight: 500; letter-spacing: -.012em; color: var(--ink); }
.checkable { padding: 28px 32px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 24px 48px; align-items: center; }
.checkable-l { font-size: var(--t-md); line-height: 1.6; color: var(--body); max-width: 60ch; }
.checkable-l strong { display: block; font-size: var(--t-body); font-weight: 600; color: var(--ink); margin-bottom: 8px; }
.checkable-r { display: flex; flex-direction: column; gap: 10px; min-width: 0; justify-self: stretch; }

/* ---- topic pages ------------------------------------------------------------ */

.h-topic { font-size: var(--t-display); line-height: 1.08; font-weight: 500; letter-spacing: -.025em; margin: 14px 0 16px; }
.topic-note { font-size: var(--t-lede); line-height: 1.5; color: var(--body); margin: 0 0 18px; max-width: 62ch; }
.tsec { margin-bottom: 48px; scroll-margin-top: 80px; }
.works-p { font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); margin: 0 0 14px; max-width: 62ch; }
.work { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 4px 16px; padding: 14px 22px; background: var(--card); align-items: baseline; }
.work-y { font-size: var(--t-body); font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.work-b { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.work-t { font-size: var(--t-body); line-height: 1.4; color: var(--ink); }
.work-t span { color: var(--ink-2); }
.work-doc { display: inline-block; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 3px 10px; border-radius: 999px; background: var(--tint); color: var(--ink); font-size: var(--t-sm); font-weight: 500; }
.work-doc:hover { background: var(--tint); color: var(--ink); }
.facts { display: flex; flex-direction: column; padding: 4px 18px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.facts > a, .facts > div { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid var(--hair-2); align-items: baseline; font-size: var(--t-ui); }
.facts > :last-child { border-bottom: 0; }
.facts > * > span:first-child { color: var(--ink-2); }
.facts .v { color: var(--ink); font-weight: 500; font-variant-numeric: tabular-nums; }
.facts > a:hover span:first-child { color: var(--cobalt); }

/* ---- concepts and open problems ------------------------------------------------ */

.idea-wrap { display: flex; flex-wrap: wrap; gap: 40px 56px; align-items: flex-start; }
.idea-col { flex: 999 1 520px; min-width: 0; max-width: 760px; }
.idea-def { border-radius: 14px; padding: 24px 28px 22px; }
.idea-def.concept { background: var(--green-wash); }
.idea-def.problem { background: var(--clay-wash); }
.idea-def-h { font-size: var(--t-sm); font-weight: 600; margin-bottom: 10px; }
.idea-def.concept .idea-def-h { color: var(--green-ink); }
.idea-def.problem .idea-def-h { color: var(--clay-ink); }
.idea-def p { font-size: var(--t-quote); line-height: 1.45; margin: 0; letter-spacing: -.01em; color: var(--ink); }
.lx-toc { display: flex; flex-wrap: wrap; gap: 8px; margin: 22px 0 8px; }
.lx-toc .chipb span, .ph-toc .chipb span { color: var(--muted); margin-left: 6px; font-variant-numeric: tabular-nums; }
.lx-g { margin-top: 44px; scroll-margin-top: 80px; }
.lx-g h2 { font-size: var(--t-h2); font-weight: 600; letter-spacing: -.018em; color: var(--ink); margin: 0 0 8px; }
.lx-i { color: var(--muted); margin: 0 0 18px; }
.lx-g dl { margin: 0; border-top: 1px solid var(--hair); }
.lx-e { padding: 16px 0; border-bottom: 1px solid var(--hair); scroll-margin-top: 80px; }
.lx-e dt { font-size: var(--t-read); font-weight: 600; letter-spacing: -.01em; }
.lx-e dt a { color: var(--ink); }
.lx-e dt a:hover { color: var(--cobalt); }
.lx-e dd { margin: 6px 0 0; }
.lx-e dd p { margin: 0; }
.lx-m { margin-top: 6px !important; font-size: var(--t-sm); color: var(--muted); }
.lx-m b { font-weight: 600; color: var(--body); }
.lx-t { width: 100%; border-collapse: collapse; font-size: var(--t-sm); }
.lx-t th, .lx-t td { text-align: left; padding: 9px 14px; border-bottom: 1px solid var(--hair); vertical-align: top; }
.lx-t th { font-weight: 600; color: var(--muted); }
.lx-t tr:last-child td { border-bottom: 0; }
.lx-page .tbl-wrap { margin: 0 0 18px; }
.lx-foot { margin-top: 40px; color: var(--muted); font-size: var(--t-sm); }
/* Long addresses (DOIs in a Sources list) wrap instead of widening the page. */
.prose li, .prose p, .dbody li, .dbody p { overflow-wrap: anywhere; }
a.bare { color: inherit; border-bottom: 1px solid var(--rule); }
.term-say { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 0 0 22px; font-size: var(--t-sm); color: var(--muted); }
.term-say b { font-weight: 600; color: var(--body); }
.term-sec { margin-top: 36px; }
.term-sec h2 { font-size: var(--t-lg); font-weight: 600; letter-spacing: -.015em; color: var(--ink); margin: 0 0 10px; }
.term-sec p, .term-sec li, .term-dl dd { font-size: var(--t-read); line-height: 1.6; color: var(--body); }
.term-sec p { margin: 0; }
.term-sec ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
.term-dl { margin: 0; }
.term-dl dt { font-weight: 600; color: var(--ink); font-size: var(--t-read); margin-top: 14px; }
.term-dl dt:first-child { margin-top: 0; }
.term-dl dd { margin: 4px 0 0; }
.term-rel { line-height: 1.9; }
.term-first { display: inline-block; margin-top: 6px; color: var(--muted); }
.idea-more { margin-top: 48px; font-size: var(--t-lg); font-weight: 600; letter-spacing: -.015em; color: var(--ink); border-bottom: 1px solid var(--rule); padding-bottom: 10px; }

/* ---- ideas ------------------------------------------------------------------ */

.ilist { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 0 24px; margin-top: 16px; }
a.irow { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; padding: 18px 14px; margin: 0 -14px; border-radius: 10px; border-bottom: 1px solid var(--hair); }
a.irow.last { border-bottom: 0; }
a.irow:hover { background: var(--tint); color: var(--ink); }
.irow-t { font-size: var(--t-lg); line-height: 1.25; font-weight: 500; letter-spacing: -.015em; color: var(--ink); }
.irow-d { font-size: var(--t-md); line-height: 1.5; color: var(--body); max-width: 68ch; }
.irow-m { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; font-size: var(--t-xs); color: var(--hint); }

/* ---- search ------------------------------------------------------------------ */

.s-wrap { display: flex; flex-wrap: wrap; gap: 40px 56px; align-items: flex-start; max-width: 1120px; padding-top: 8px; }
.s-col { flex: 999 1 480px; min-width: 0; max-width: 760px; }
.s-rail { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 20px; position: sticky; top: 76px; align-self: flex-start; }
.h-search { font-size: var(--t-h2); line-height: 1.1; font-weight: 500; letter-spacing: -.025em; margin: 0 0 18px; }
.sbox { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 18px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); }
.sbox:focus-within { border-color: var(--cobalt); outline: var(--halo); }
.sbox input { flex: 1 1 0%; min-width: 0; border: 0; background: transparent; font: inherit; font-size: var(--t-lg); color: var(--ink); outline: none; }
.s-note { margin: 10px 0 0; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.seg.s-tabs { margin-top: 22px; }
.seg.s-tabs a { height: 32px; padding: 0 13px; color: var(--ink); }
.seg.s-tabs a[aria-current="true"] { outline: 0; }
.seg.s-tabs a .n { padding: 1px 7px; background: var(--cobalt-soft); color: var(--cobalt); font-weight: 600; }
.s-t { font-size: var(--t-body); line-height: 1.45; font-weight: 500; color: var(--ink); overflow-wrap: anywhere; }
.s-p { font-size: var(--t-body); line-height: 1.45; font-weight: 400; color: var(--ink); overflow-wrap: anywhere; }
.s-pill { max-width: 100%; overflow: hidden; text-overflow: ellipsis; padding: 2px 8px; }
a.facet { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; border: 1px solid; font-size: var(--t-sm); font-weight: 500; }
a.facet span { font-size: var(--t-xs); opacity: .8; }
a.facet:hover { filter: brightness(.96); }

/* ---- follow ------------------------------------------------------------------ */

.f-wrap { display: flex; flex-wrap: wrap; gap: 40px 56px; margin-top: 8px; align-items: flex-start; }
.f-col { flex: 999 1 520px; min-width: 0; max-width: 740px; }
.f-lede { font-size: var(--t-body); line-height: 1.6; color: var(--body); margin: 14px 0 26px; max-width: 58ch; }
.f-form { margin: 0; }
.f-label { display: block; font-size: var(--t-ui); font-weight: 600; color: var(--ink); margin-bottom: 8px; }
.f-field { flex: 1 1 240px; height: 46px; padding: 0 16px; font-size: var(--t-body); }
.f-btn { height: 46px; padding: 0 18px; font-size: var(--t-md); }
.f-priv { margin: 6px 0 0; font-size: var(--t-sm); }
.f-consent { margin: 12px 0 0; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); max-width: 60ch; }
.f-error { margin: 0 0 12px; padding: 10px 14px; border-radius: 10px; background: var(--clay-bg); color: var(--clay-ink); font-size: var(--t-ui); }
.f-sent { display: flex; align-items: flex-start; gap: 12px; max-width: 560px; padding: 14px 16px; border-radius: 12px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-md); line-height: 1.5; }
.f-sent span { flex: 1; min-width: 0; }
.f-change { font-size: var(--t-ui); color: var(--green-ink); border-bottom: 1px solid var(--green-ink); white-space: nowrap; }
.f-h2 { font-size: var(--t-read); font-weight: 600; letter-spacing: -.01em; margin: 44px 0 10px; }
.f-h2 span { font-weight: 400; color: var(--ink-2); }
.f-sub { margin: -6px 0 12px; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.f-preview, .f-topics { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; overflow: hidden; }
.f-preview a { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px; padding: 14px 18px; align-items: baseline; }
.f-preview a.b { border-top: 1px solid var(--hair-2); }
.f-preview a:hover { background: var(--tint-3); color: var(--ink); }
.f-pv { min-width: 0; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
.f-pt { font-size: var(--t-body); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
.f-pd { font-size: var(--t-ui); color: var(--ink-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.f-topic { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 16px; align-items: center; padding: 14px 18px; border-top: 1px solid var(--hair-2); cursor: pointer; position: relative; }
.f-topics > .f-topic:first-child { border-top: 0; }
.f-topic input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; }
.f-box { width: 20px; height: 20px; border-radius: 6px; border: 1.5px solid var(--rule); background: var(--card); display: inline-flex; align-items: center; justify-content: center; color: var(--card); font-size: var(--t-sm); font-weight: 700; transition: background-color .15s, border-color .15s; }
.f-topic input:checked + .f-box, .f-topics:has([data-everything]:checked) .f-box { background: var(--fill, var(--ink)); border-color: var(--fill, var(--ink)); }
.f-topic input:checked + .f-box::after, .f-topics:has([data-everything]:checked) .f-box::after { content: "\\2713"; }
.f-topic input:focus-visible + .f-box { outline: 2px solid var(--cobalt); outline-offset: 3px; }
.f-tb { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
.ab-page .ph-t { font-size: clamp(30px, 3.4vw, 42px); line-height: 1.12; max-width: 26ch; }
.ab-body { display: flex; flex-direction: column; gap: 44px; padding-top: 8px; }
.ab-block .sec-h { margin-bottom: 12px; }
.ab-p { font-size: var(--t-body); line-height: 1.6; color: var(--body); max-width: 68ch; margin: 0 0 12px; }
.ab-chain { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.ab-step { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); color: var(--ink); position: relative; }
a.ab-step:hover { border-color: var(--cobalt-line); }
.ab-r { font-size: var(--t-xs); font-weight: 600; color: var(--cobalt-ink); }
.ab-st { font-weight: 600; line-height: 1.3; letter-spacing: -.01em; }
.ab-sl { font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.ab-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.ab-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ab-sec { display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); color: var(--ink); }
a.ab-sec:hover { border-color: var(--cobalt-line); }
.ab-sn { font-weight: 600; letter-spacing: -.01em; }
.ab-sec code { font-family: var(--mono); font-size: .92em; }
.ab-two { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 20px 36px; align-items: start; }
.ab-card { padding: 20px 22px; }
.ab-card h3 { margin: 0 0 10px; font-size: var(--t-body); }
.ab-dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 8px 18px; margin: 0; font-size: var(--t-sm); }
.ab-dl dt { color: var(--ink-2); }
.ab-dl dd { margin: 0; color: var(--ink); }
.ab-cite { margin: 0; font-size: var(--t-sm); line-height: 1.55; color: var(--ink); overflow-wrap: anywhere; }
@media (max-width: 1000px) { .ab-chain { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ab-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) { .ab-two, .ab-grid.three { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 520px) { .ab-chain, .ab-grid { grid-template-columns: minmax(0, 1fr); } }
.tagchips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.tagchips.big { margin-top: 4px; gap: 8px; }
.tagchip { display: inline-flex; align-items: baseline; gap: 6px; padding: 4px 11px; border-radius: 999px; background: var(--card); border: 1px solid var(--hair); color: var(--ink); font-size: var(--t-sm); }
.tagchip span { color: var(--ink-2); font-variant-numeric: tabular-nums; }
.tagchip:hover { border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.kline .ktag { color: var(--ink-2); }
.kline .kser { color: var(--cobalt-ink); font-weight: 600; }
.tbl-dl { margin: -6px 0 22px; font-size: var(--t-sm); }
.tbl-dl a { color: var(--cobalt); }
.f-ts { font-size: var(--t-ui); line-height: 1.45; color: var(--ink-2); }
.f-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.f-tile { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 14px; border: 1.5px solid var(--hair); background: var(--card); cursor: pointer; position: relative; }
.f-tile input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; }
.f-tile:has(input:checked) { border-color: var(--cobalt); background: var(--cobalt-soft); }
.f-tile:has(input:focus-visible) { outline: 2px solid var(--cobalt); outline-offset: 3px; }
.f-tn { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; color: var(--ink); }
.f-more { margin-top: 10px; }
.f-more summary { cursor: pointer; font-size: var(--t-ui); color: var(--ink-2); padding: 6px 0; }
.f-more .f-topics { margin-top: 6px; }
@media (max-width: 560px) { .f-tiles { grid-template-columns: minmax(0, 1fr); } }
.f-kn { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; color: var(--ink); }
.f-kinds .f-tb { gap: 2px; }
.f-rss { padding: 3px 10px; border-radius: 999px; background: var(--tint); color: var(--ink-2); font-size: var(--t-xs); font-weight: 500; white-space: nowrap; }
.f-rss:hover { color: var(--ink); }
.f-or { padding: 12px 18px 6px; border-top: 1px solid var(--hair); font-size: var(--t-sm); font-weight: 600; color: var(--ink); background: var(--tint-3); }
.f-rail { flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 14px; position: sticky; top: 72px; align-self: flex-start; }
.f-card { padding: 22px 24px; }
.f-card h2 { margin: 0; font-size: var(--t-body); font-weight: 600; color: var(--ink); }
.f-card p { margin: 6px 0 12px; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.f-code { font-family: var(--mono); font-size: var(--t-sm); }

/* ---- admin ------------------------------------------------------------------ */

/* ---- the workspace (/admin/write) -------------------------------------- */

.main.ws-main { max-width: none; padding: 0; }
.ws { display: flex; flex-direction: column; min-height: calc(100vh - 56px); }
.ws-panes { flex: 1; display: flex; align-items: stretch; min-height: 0; height: calc(100vh - 124px); min-height: 520px; }
.ws-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 12px 20px; border-bottom: 1px solid var(--hair); background: var(--paper); }
.ws-back { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; color: var(--ink-2); font-size: var(--t-lg); line-height: 1; }
.ws-back:hover { background: var(--tint); color: var(--ink); }
.ws-titles { flex: 1 1 320px; min-width: 0; }
.ws-line { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; margin-top: 2px; font-size: var(--t-sm); color: var(--muted); }
.ws-line strong { color: var(--ink); font-weight: 600; }
.ws-warn { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 8px 20px; background: var(--clay-wash); border-bottom: 1px solid var(--clay-line); color: var(--clay-ink); font-size: var(--t-ui); line-height: 1.45; }
.ws-warn strong { font-weight: 600; }
.ws-warn-t { min-width: 0; overflow-wrap: anywhere; }
.ws-warn-more summary { cursor: pointer; font-size: var(--t-sm); font-weight: 600; }
.ws-warn-more ul { margin: 4px 0 2px; padding-left: 18px; }
.ws-note { padding: 7px 20px; border-bottom: 1px solid var(--hair); background: var(--tint-3); font-size: var(--t-sm); color: var(--ink-2); }
.ws-note summary { cursor: pointer; font-weight: 600; color: var(--ink); }
.ws-note ul { margin: 6px 0 2px; padding-left: 18px; line-height: 1.5; }
.ws-chat { flex: 0 0 400px; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; border-right: 1px solid var(--hair); background: var(--paper); }
.ws-title { font-size: var(--t-body); font-weight: 600; letter-spacing: -.01em; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-log { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px 20px 14px 24px; display: flex; flex-direction: column; gap: 12px; }
.ws-hello { color: var(--muted); font-size: var(--t-ui); line-height: 1.55; }
.ws-msg { white-space: pre-line; font-size: var(--t-ui); line-height: 1.55; padding: 10px 12px; border-radius: 12px; max-width: 100%; overflow-wrap: anywhere; }
.ws-msg.you { align-self: flex-end; background: var(--cobalt-soft); color: var(--ink); max-width: 88%; border-radius: 14px 14px 4px 14px; padding: 10px 14px; }
.ws-msg.claude { padding: 0 2px; background: transparent; color: var(--body); }
.ws-act { font-size: var(--t-sm); color: var(--muted); padding-left: 2px; overflow-wrap: anywhere; }
.ws-act.live { color: var(--cobalt); }
.ws-act.bad { color: var(--brick); }
.ws-form { margin: 0 12px 12px 16px; padding: 10px 12px 10px 14px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); display: flex; flex-direction: column; gap: 8px; }
.ws-form:focus-within { border-color: var(--cobalt-line); outline: var(--halo); }
.ws-form textarea { width: 100%; resize: none; min-height: 64px; font: inherit; font-size: var(--t-md); line-height: 1.5; padding: 4px 0; border: 0; background: transparent; color: var(--ink); box-sizing: border-box; }
.ws-form textarea:focus-visible { outline: none; }
.ws-prog { margin: 0 12px 8px 16px; padding: 10px 12px; border: 1px solid var(--cobalt-line); border-radius: 12px; background: var(--cobalt-soft); display: flex; flex-direction: column; gap: 8px; font-size: var(--t-sm); color: var(--cobalt-ink); }
.ws-prog[hidden], .ws-stages[hidden] { display: none; }
.ws-stages { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; padding: 0; list-style: none; }
.ws-stages li { padding: 2px 8px; border-radius: 999px; background: var(--card); color: var(--muted); font-size: var(--t-xs); font-weight: 500; }
.ws-stages li.done { color: var(--green-ink); }
.ws-stages li.done::before { content: "✓ "; }
.ws-stages li.now { background: var(--cobalt); color: var(--card); font-weight: 600; }
.ws-prog-l { line-height: 1.45; color: var(--ink); font-variant-numeric: tabular-nums; }
.ws-prog-f { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
.ws-clock { font-family: var(--mono); font-size: var(--t-sm); font-weight: 500; }
.ws-typ { color: var(--muted); }
.ws-prog-f .stop { margin-left: auto; }
.ws-prog-f [hidden] { display: none; }
.ws-steps { font-size: var(--t-sm); color: var(--muted); }
.ws-steps > summary { list-style: none; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; cursor: pointer; padding-left: 2px; }
.ws-steps > summary::-webkit-details-marker { display: none; }
.ws-steps-p { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 999px; border: 1px solid var(--rule); background: var(--card); color: var(--ink-2); font-size: var(--t-xs); font-weight: 500; }
.ws-steps[open] .ws-steps-p, .ws-steps > summary:hover .ws-steps-p { background: var(--cobalt-soft); border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.ws-steps-l { display: flex; flex-direction: column; gap: 4px; margin: 6px 0 2px 6px; padding-left: 10px; border-left: 2px solid var(--hair); }
.ws-done { padding: 12px 14px; border: 1px solid var(--green-line); border-radius: 12px; background: var(--green-wash); display: flex; flex-direction: column; gap: 6px; }
.ws-done.partial { border-color: var(--rule); background: var(--tint-3); }
.ws-done-h { font-size: var(--t-ui); font-weight: 600; color: var(--green-ink); }
.ws-done.partial .ws-done-h { color: var(--ink); }
.ws-done-n { font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.ws-done-a { display: flex; flex-wrap: wrap; gap: 6px; }
.ws-done-a:empty { display: none; }
.ws-done-a form { margin: 0; }
.ws-tips { display: flex; flex-direction: column; gap: 2px; padding-bottom: 6px; border-bottom: 1px solid var(--hair); }
.ws-tips[hidden] { display: none; }
.ws-tip { appearance: none; margin: 0; border: 0; background: none; padding: 3px 4px; border-radius: 6px; font: inherit; font-size: var(--t-sm); text-align: left; color: var(--ink-2); cursor: pointer; }
.ws-tip:hover { background: var(--tint); color: var(--ink); }
.ws-actions { display: flex; align-items: center; gap: 8px; }
.ws-actions .btn.primary { margin-left: auto; }
.ws-cost { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.ws-flag { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 10px; background: var(--cobalt-soft); font-size: var(--t-sm); line-height: 1.45; }
.ws-flag[hidden] { display: none; }
.ws-flag-l { font-weight: 600; color: var(--cobalt-ink); flex: none; }
.ws-flag-t { flex: 1; color: var(--body); }
.ws-flag-x { appearance: none; border: 0; background: none; cursor: pointer; font-size: var(--t-body); line-height: 1; color: var(--muted); padding: 0 2px; }
.ws-page { flex: 1; display: flex; flex-direction: column; min-width: 0; padding: 10px 16px 16px; background: var(--tint); }
.ws-path { display: flex; align-items: center; gap: 4px 10px; min-height: 34px; padding: 0 4px 10px; font-size: var(--t-sm); color: var(--muted); }
.ws-path > span:not(.ws-path-r) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; }
.ws-path code { flex: 0 1 auto; min-width: 60px; padding: 3px 8px; border-radius: 7px; background: var(--card); border: 1px solid var(--hair); font-family: var(--mono); font-size: var(--t-xs); color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ws-path-r { flex: none; margin-left: auto; white-space: nowrap; }
.ws-path-r:not(:has(a)) { padding: 3px 9px; border-radius: 999px; background: var(--tint-2); color: var(--ink-2); font-size: var(--t-xs); font-weight: 500; }
.ws-sheet { flex: 1; display: flex; min-height: 0; border: 1px solid var(--hair); border-radius: 16px; overflow: hidden; background: var(--paper); }
.ws-check { color: var(--muted); }
.ws-check.ok { color: var(--green-ink); }
.ws-check.bad { color: var(--brick); font-weight: 600; }
.ws-route { font-size: var(--t-sm); color: var(--muted); }
.ws-new { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin: 20px 0 6px; }
.ws-new form { margin: 0; }
.ws-eng { display: flex; flex-direction: column; gap: 4px; font-size: var(--t-sm); color: var(--muted); flex: 1 1 320px; min-width: 0; }
.ws-eng select { font: inherit; font-size: var(--t-ui); color: var(--ink); padding: 9px 10px; border: 1px solid var(--hair); border-radius: 8px; background: var(--card); max-width: 100%; }
.ws-eng-note { margin: 0 0 24px; font-size: var(--t-sm); color: var(--muted); }
.ws-files { display: flex; flex-wrap: wrap; gap: 6px; }
.ws-files[hidden] { display: none; }
.ws-file { padding: 3px 10px; border-radius: 999px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-sm); }
.ws-file.bad { background: var(--clay-bg); color: var(--clay-ink); }
.ws-chat.drop { outline: 2px dashed var(--cobalt); outline-offset: -6px; }
.ws-prop { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid var(--green-bg); background: var(--green-wash); margin: 0; }
.ws-prop-h { display: flex; align-items: center; gap: 8px; font-size: var(--t-sm); color: var(--muted); }
.ws-prop-t { font: inherit; font-size: var(--t-md); font-weight: 600; padding: 6px 8px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); color: var(--ink); }
.ws-prop-b { font: inherit; font-size: var(--t-ui); line-height: 1.5; padding: 8px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); color: var(--body); resize: vertical; }
.ws-prop-q { margin: 0; padding: 6px 10px; border-left: 3px solid var(--green); font-size: var(--t-sm); line-height: 1.5; color: var(--body); background: var(--card); border-radius: 0 6px 6px 0; }
.ws-prop-fig { font-size: var(--t-md); }
.ws-prop-a { display: flex; gap: 8px; }
.ws-prop-done { font-size: var(--t-sm); color: var(--green-ink); }
.ws-prop.dismissed { background: var(--tint-3); border-color: var(--hair); }
.ws-prop.dismissed .ws-prop-done { color: var(--muted); }
.ws-pub { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; font-size: var(--t-sm); }
.ws-pubform { margin: 0; }
.btn[disabled], .d-btn[disabled], .chipb[disabled] { opacity: .45; cursor: not-allowed; }
.ws-upd { padding: 2px 0 2px 10px; border-left: 2px solid var(--hair); font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); font-style: italic; }
.cl { max-width: 760px; }
.cl-status { margin: 0 0 16px; padding: 12px 16px; border-radius: 12px; font-size: var(--t-md); background: var(--clay-wash); color: var(--clay-ink); }
.cl-status.on { background: var(--green-wash); color: var(--green-ink); }
.cl-result { margin: 0 0 16px; padding: 12px 16px; border-radius: 12px; font-size: var(--t-ui); line-height: 1.5; overflow-wrap: anywhere; }
.cl-result.ok { background: var(--green-bg); color: var(--green-ink); }
.cl-result.bad { background: var(--clay-bg); color: var(--clay-ink); }
.cl-test { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 28px; }
.cl-note { font-size: var(--t-sm); color: var(--muted); }
.cl-h { margin: 28px 0 10px; font-size: var(--t-body); font-weight: 600; }
.cl-list { list-style: none; margin: 0; padding: 0; }
.cl-row { display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.45; }
.cl-mark { flex: 0 0 22px; height: 22px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: var(--tint); color: var(--muted); font-weight: 700; }
.cl-mark.on { background: var(--green-bg); color: var(--green-ink); }
.cl-state { font-size: var(--t-sm); color: var(--muted); margin-left: 6px; }
.cl-what { display: block; font-size: var(--t-sm); color: var(--ink-2); }
.cl-key { margin: 0 0 24px; padding: 18px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.cl-key .cl-h { margin-top: 0; }
.cl-p { margin: 0 0 12px; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.cl-keyform { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 10px; }
.cl-keyform input { flex: 1 1 260px; min-width: 0; font: inherit; font-size: var(--t-md); padding: 9px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); color: var(--ink); }
.cl-keyform input:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.cl-steps { margin: 0; padding-left: 20px; font-size: var(--t-ui); line-height: 1.6; color: var(--body); }
.cl-steps li { margin-bottom: 6px; }
.dread { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin: 22px 0 0; padding-top: 18px; border-top: 1px solid var(--hair); font-size: var(--t-sm); color: var(--muted); line-height: 1.45; }
.rd-body { background: var(--paper); }
.rd-main { max-width: var(--read); margin: 0 auto; padding: 32px 24px 80px; }
.rd-head { margin-bottom: 26px; }
.rd-kicker { font-size: var(--t-xs); font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.rd-head h1 { margin: 6px 0 10px; font-size: var(--t-h2); line-height: 1.2; letter-spacing: -.01em; }
.rd-receipt { font-size: var(--t-sm); color: var(--ink-2); margin-bottom: 12px; }
.rd-dropped { color: var(--brick); font-weight: 600; }
.rd-group { margin: 0 0 26px; }
.rd-group h2 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 10px; font-size: var(--t-md); font-weight: 600; }
.rd-n { font-size: var(--t-sm); font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
.rd-card { display: flex; flex-direction: column; gap: 8px; margin: 0 0 10px; padding: 14px 16px; border-radius: 12px; border: 1px solid var(--hair); background: var(--card); }
.rd-card.kept { border-color: var(--green-bg); background: var(--green-wash); }
.rd-h { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: var(--t-sm); color: var(--muted); }
.rd-role { padding: 1px 7px; border-radius: 999px; background: var(--tint); color: var(--ink-2); }
.rd-role.recommendation, .rd-role.premise { background: var(--clay-bg); color: var(--clay-ink); }
.rd-role.finding { background: var(--green-bg); color: var(--green-ink); }
.rd-t { font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--ink); }
.rd-fig { font-size: var(--t-md); line-height: 1.45; color: var(--body); }
.rd-fig strong { color: var(--ink); }
.rd-rejected { color: var(--brick); }
.rd-q { margin: 0; padding: 6px 12px; border-left: 3px solid var(--green); font-size: var(--t-ui); line-height: 1.55; color: var(--body); background: var(--paper); border-radius: 0 6px 6px 0; }
.rd-src { display: block; margin-top: 4px; font-size: var(--t-xs); color: var(--muted); }
.rd-note { font-size: var(--t-sm); color: var(--muted); }
.rd-proof { font-size: var(--t-sm); color: var(--green-ink); font-weight: 500; }
.rd-proof.thin { color: var(--clay-ink); }
.rd-more summary { cursor: pointer; font-size: var(--t-sm); color: var(--cobalt); }
.rd-more .rd-q { margin-top: 6px; }
.rd-act { display: flex; align-items: center; gap: 8px; margin: 0; }
.rd-status { font-size: var(--t-sm); color: var(--green-ink); }
.rd-status.dismissed { color: var(--muted); }
.rd-empty { color: var(--muted); font-size: var(--t-ui); }
.rd-shown { margin: 0 0 12px; padding: 8px 12px; border-radius: 8px; font-size: var(--t-sm); line-height: 1.5; background: var(--green-wash); color: var(--green-ink); }
.rd-shown.off { background: var(--tint-3); color: var(--ink-2); }
.rd-write { font-size: var(--t-sm); font-weight: 600; color: var(--cobalt); }
.rd-idea summary { cursor: pointer; font-size: var(--t-sm); font-weight: 600; color: var(--cobalt); }
.rd-idea-f { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
.rd-idea-f label { display: flex; flex-direction: column; gap: 4px; font-size: var(--t-sm); color: var(--muted); }
.rd-idea-f input, .rd-idea-f textarea, .rd-idea-f select { font: inherit; font-size: var(--t-ui); padding: 7px 9px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); color: var(--ink); }
.rd-flash { margin: 0 0 12px; padding: 8px 12px; border-radius: 8px; font-size: var(--t-sm); background: var(--green-wash); color: var(--green-ink); }
.rd-flash.bad { background: var(--clay-wash); color: var(--clay-ink); }
.shares-n { display: block; font-size: var(--t-xs); color: var(--muted); }
.shares-more { font-size: var(--t-sm); color: var(--muted); }
a.xl { color: inherit; border-bottom: 1px dotted var(--cobalt); text-decoration: none; }
a.xl:hover { color: var(--cobalt); border-bottom-style: solid; }
a.xl.concept { border-bottom-color: var(--brick); }
a.xl.term { border-bottom-color: var(--rule-2); }
.lx-used { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--rule); border-radius: 14px; padding: 4px 18px; }
.lx-used .lrow { display: grid; grid-template-columns: 220px 1fr auto; gap: 16px; align-items: baseline; }
.lx-used .lrow-d { color: var(--ink-2); font-size: var(--t-sm); }
@media (max-width: 720px) { .lx-used .lrow { grid-template-columns: 1fr; gap: 4px; } }
.idea-def p.term-src { font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); margin-top: 12px; }
.ew-note { margin: -6px 0 16px; font-size: var(--t-sm); color: var(--muted); }
.ew-why { display: block; margin-top: 4px; font-size: var(--t-xs); color: var(--muted); }
.ew-m { font-weight: 400; color: var(--ink-2); }
.idea-uses { margin-bottom: 8px; }
.ev { margin-top: 44px; }
.ev-sec { margin: 0 0 36px; }
.ev-h { margin: 0 0 14px; padding-top: 16px; border-top: 1px solid var(--hair); font-size: var(--t-lg); font-weight: 600; letter-spacing: -.01em; }
.ev-item { margin: 0 0 18px; }
.ev-item > a { font-size: var(--t-sm); color: var(--green-ink); }
.ev-item > a:hover { color: var(--ink); }
.ev-t { font-size: var(--t-body); font-weight: 600; line-height: 1.4; color: var(--ink); margin-bottom: 6px; }
.ev-l { font-size: var(--t-sm); color: var(--muted); margin-bottom: 6px; }
.ev-q { margin: 0 0 4px; padding: 4px 0 4px 14px; border-left: 3px solid var(--green); font-size: var(--t-body); line-height: 1.6; color: var(--body); }
.ev-standing { display: inline-block; margin-left: 6px; padding: 0 7px; border-radius: 999px; background: var(--tint); color: var(--ink-2); font-size: var(--t-xs); font-weight: 500; vertical-align: 1px; }
.ev-l .ev-standing { margin-left: 0; }
.ev-by { color: var(--muted); }
.ev-strip { margin: 0 0 32px; font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.figs + .ev-strip { margin-top: -22px; }
.ev-check { color: var(--green); font-weight: 700; }
.ev-strip a { color: var(--green-ink); }
.ws-live { color: var(--green-ink); font-weight: 600; }
.ws-uptodate { color: var(--muted); }
.ws-state { flex: none; }
.ws-flash { padding: 8px 20px; border-bottom: 1px solid var(--hair); font-size: var(--t-sm); }
.ws-flash.ok { background: var(--green-wash); color: var(--green-ink); }
.ws-flash.bad { background: var(--clay-wash); color: var(--clay-ink); }
.ws-frame { flex: 1; width: 100%; border: 0; background: var(--paper); }
.ws-nokey { margin: 12px 16px 0; padding: 10px 12px; border-radius: 10px; background: var(--clay-wash); color: var(--clay-ink); font-size: var(--t-sm); line-height: 1.5; }
.ws-list { display: flex; flex-direction: column; border-top: 1px solid var(--hair); }
.ws-row { display: flex; flex-direction: column; gap: 4px; padding: 14px 0; border-bottom: 1px solid var(--hair); color: var(--ink); }
.ws-row:hover .ws-row-t { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.ws-row-t { font-size: var(--t-read); font-weight: 500; }
.ws-row-d { font-size: var(--t-ui); color: var(--body); line-height: 1.5; }
.ws-row-m { font-size: var(--t-sm); color: var(--muted); }
.ws-tabs { display: none; }
@media (max-width: 860px) {
  .ws-panes { flex-direction: column; height: auto; min-height: 0; }
  .ws-chat { flex: none; height: 70vh; border-right: 0; }
  .ws-page { height: 80vh; flex: none; padding: 8px; }
  .ws-top, .ws-warn, .ws-note, .ws-flash { padding-left: 12px; padding-right: 12px; }
  .ws-log { padding: 14px 14px 10px; }
  .ws-form { margin: 0 8px 8px; }
  /* With the page's script: two tabs, each the full height of the screen. */
  .ws.tabbed .ws-tabs { display: flex; gap: 4px; margin: 8px 12px 0; padding: 4px; border-radius: 12px; background: var(--tint); }
  .ws-tabs button { flex: 1; appearance: none; border: 0; border-radius: 9px; padding: 9px 10px; background: transparent; font: inherit; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); cursor: pointer; position: relative; }
  .ws-tabs button[aria-selected="true"] { background: var(--card); color: var(--ink); }
  .ws-tabs button.fresh::after { content: ""; position: absolute; top: 8px; right: 12px; width: 7px; height: 7px; border-radius: 999px; background: var(--cobalt); }
  .ws.tabbed .ws-chat, .ws.tabbed .ws-page { height: calc(100dvh - 190px); min-height: 420px; }
  .ws.tabbed[data-view="chat"] .ws-page, .ws.tabbed[data-view="page"] .ws-chat { display: none; }
}

.d-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.d-h1 { font-size: var(--t-h2); line-height: 1.1; font-weight: 500; letter-spacing: -.02em; margin: 0; }
.d-links { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; font-size: var(--t-sm); }
.d-flash { margin: 16px 0 0; padding: 10px 14px; border-radius: 10px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-ui); }
.d-flash.bad { background: var(--clay-bg); color: var(--clay-ink); }

/* ---- Admin: the desk (design handoff v3) ---------------------------------
   A left column — what is in progress, the projects, and one composer — and
   the queue on the right: "Waiting for you", one card per decision, each
   with one primary action and a ⋯ menu. */
.main.desk-main { max-width: none; padding: 0; }
.desk-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px 20px; border-bottom: 1px solid var(--hair); }
.desk-top h1 { margin: 0; font-size: var(--t-body); line-height: 1.2; font-weight: 600; letter-spacing: -.01em; }
.desk-line { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; margin-top: 2px; font-size: var(--t-sm); color: var(--muted); }
.desk-line strong { color: var(--ink); font-weight: 600; }
.desk-line a { color: inherit; }
.desk-line a:hover { color: var(--cobalt); }
.desk-line .on { color: var(--green-ink); }
.desk-line .off { color: var(--clay-ink); }
.desk-tools { margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px; }
.desk { display: flex; align-items: stretch; min-height: calc(100vh - 124px); }
.desk-side { flex: 0 0 380px; min-width: 0; display: flex; flex-direction: column; border-right: 1px solid var(--hair); }
.desk-scroll { flex: 1; padding: 22px 20px 16px 24px; }
.desk-help { margin: 0 0 22px; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.desk-help strong { color: var(--ink); font-weight: 600; }
.desk-group { margin: 0 0 22px; }
.desk-gh { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; font-size: var(--t-xs); font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.desk-gh .btn { margin-left: auto; letter-spacing: 0; text-transform: none; }
.desk-row { display: grid; grid-template-columns: 7px minmax(0, 1fr); column-gap: 10px; padding: 7px 8px; margin: 0 -8px; border-radius: 9px; color: inherit; text-decoration: none; }
.desk-row:hover { background: var(--tint); }
.desk-row .dot { width: 7px; height: 7px; border-radius: 999px; margin-top: 7px; background: var(--cobalt); }
.desk-row .dot.bad { background: var(--brick); }
.desk-row .dot.done { background: var(--green); }
.desk-row .dot.proj { background: var(--amber); }
.desk-row-t { font-size: var(--t-ui); line-height: 1.4; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.desk-row:hover .desk-row-t { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.desk-row-s { grid-column: 2; font-size: var(--t-sm); line-height: 1.4; color: var(--cobalt-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.desk-row-s.bad { color: var(--brick); }
.desk-row-s.done { color: var(--green-ink); }
.desk-row-s.proj { color: var(--amber-ink); }
.desk-none { font-size: var(--t-ui); color: var(--muted); }
/* Processing: a row carries its own actions under the status line. */
.proc-row { align-items: start; }
.proc-row:hover { background: transparent; }
.proc-row .desk-row-t:hover { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.proc-act { grid-column: 2; display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.proc-act form { margin: 0; }
.proc-note { margin: -2px 0 6px; font-size: var(--t-sm); color: var(--cobalt-ink); }

/* The short version above a theory: a few words, the formula, one sentence. */
.glance { margin: 0 0 20px; padding: 20px 22px 18px; border: 1px solid var(--rule); border-radius: 12px; background: var(--tint-3); display: grid; gap: 10px; }
.gl-l { font-size: var(--t-xs); font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
.gl-w { margin: 0; font-size: var(--t-xl); font-weight: 500; letter-spacing: -.01em; line-height: 1.25; color: var(--ink); }
.gl-f { display: grid; gap: 4px; }
.gl-f p { margin: 0; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
.gl-arrow { display: inline-block; margin: 0 .45em; color: var(--hint); }
.gl-s { margin: 0; font-size: var(--t-read); line-height: 1.55; color: var(--body); }
.bld { margin: 0 0 20px; padding: 16px 22px; border: 1px solid var(--rule); border-radius: 12px; background: var(--tint-3); }
.bld summary { cursor: pointer; display: grid; gap: 8px; list-style: none; }
.bld summary::-webkit-details-marker { display: none; }
.bd-chain { font-size: var(--t-sm); line-height: 1.7; color: var(--ink-2); }
.bd-r { white-space: nowrap; }
.bd-list { margin: 14px 0 0; padding: 0 0 0 1.4em; display: grid; gap: 8px; }
.bd-list li { font-size: var(--t-sm); line-height: 1.5; color: var(--body); }
.bd-role { font-weight: 600; color: var(--ink); margin-right: .5em; }
.bd-s { margin-left: .5em; color: var(--muted); white-space: nowrap; }
.bd-none { color: var(--brick); }
.fp { display: grid; gap: 6px; margin: 8px 0 4px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); }
.fp-t { font-size: var(--t-xs); font-weight: 600; color: var(--muted); }
.fp-chain { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
.fp-w { padding: 2px 10px; border-radius: 999px; background: var(--tint-3); color: var(--ink); font-weight: 500; }
.fp-back { color: var(--muted); margin-left: 4px; }
.fp-cmp { display: grid; gap: 4px; }
.fp-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; padding: 4px 8px; border-radius: 6px; color: var(--muted); }
.fp-row.hot { background: var(--tint-3); color: var(--ink); }
.fp-row.hot .fp-v { color: var(--cobalt); font-weight: 600; }
.fp-steps { margin: 0; padding-left: 1.4em; display: grid; gap: 2px; }
.fp-q { font-style: italic; color: var(--ink-2); }
.gl-a summary { cursor: pointer; font-size: var(--t-sm); font-weight: 500; color: var(--cobalt); }
.gl-a p { margin: 8px 0 0; font-size: var(--t-read); line-height: 1.6; color: var(--body); }

/* A figure in an essay or paper: a bar chart in HTML (no script), one row
   per value, scaled to the largest; on phones the label sits above its bar. */
.chart { margin: 28px 0; padding: 18px 20px 14px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.ch-t { margin: 0 0 14px; font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--ink); }
.ch-bars, .prose .ch-bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.prose .ch-bars li { margin: 0; }
.ch-bars li { display: grid; grid-template-columns: minmax(0, 40%) 1fr auto; gap: 12px; align-items: center; }
/* Dated updates on a piece (2026-12-05): what changed after it was published,
   above the short version, with a cobalt edge. */
.upd { margin: 18px 0 6px; padding: 14px 18px; border: 1px solid var(--hair); border-left: 3px solid var(--cobalt); border-radius: 10px; background: var(--card); }
.upd p { margin: 0; font-size: var(--t-md); line-height: 1.55; color: var(--body); }
.upd-more { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--hair); }
.upd-more summary { cursor: pointer; font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
.upd-more[open] summary { margin-bottom: 10px; }
.upd p + p { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--hair); }
.upd strong { color: var(--ink); font-weight: 600; }
/* A sequence (2026-12-05): the story as an ordered list of sourced facts. A
   timeline is a rail of dates, one fact a line; a chain numbers its steps.
   The last line (where it stands now) is in cobalt. On phones the date sits
   above its line. */
.seq { margin: 28px 0; padding: 20px 22px 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.prose .sq-t, .sq-t { margin: 0 0 16px; font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--ink); }
.sq-l, .prose .sq-l { list-style: none; margin: 0; padding: 0; position: relative; }
.sq-l li:not(:last-child)::after { content: ""; position: absolute; left: 138px; top: 18px; bottom: -8px; width: 2px; background: var(--hair); }
.sq-l li, .prose .sq-l li { display: grid; grid-template-columns: 124px 1fr; gap: 28px; margin: 0; padding: 0 0 14px; position: relative; }
.sq-l li::before { content: ""; position: absolute; left: 134px; top: 8px; width: 10px; height: 10px; border-radius: 50%; background: var(--card); border: 2px solid var(--hint); box-sizing: border-box; }
.sq-l li:last-child { padding-bottom: 0; }
.sq-l li:last-child::before { background: var(--cobalt); border-color: var(--cobalt); }
.sq-w { font-size: var(--t-sm); font-weight: 600; line-height: 1.5; color: var(--ink); text-align: right; font-variant-numeric: tabular-nums; }
.sq-l li:last-child .sq-w { color: var(--cobalt); }
.prose .sq-x, .sq-x { margin: 0; font-size: var(--t-read); line-height: 1.5; color: var(--body); }
.sq-r { font-size: var(--t-xs); color: var(--hint); white-space: nowrap; }
.prose .sq-a, .sq-a { margin: 14px 0 0; font-size: var(--t-sm); }
.seq.chain .sq-l li { grid-template-columns: 32px 1fr; gap: 20px; }
.seq.chain .sq-l li:not(:last-child)::after { left: 46px; }
.seq.chain .sq-l li::before { left: 42px; }
.seq.chain .sq-w { text-align: left; }
.sq-page .seq { margin-top: 8px; }
.sq-read { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 22px 0 8px; }
@media (max-width: 640px) {
  .sq-l li:not(:last-child)::after, .seq.chain .sq-l li:not(:last-child)::after { left: 4px; }
  .sq-l li, .prose .sq-l li, .seq.chain .sq-l li { grid-template-columns: 1fr; gap: 2px; padding-left: 22px; }
  .sq-l li::before, .seq.chain .sq-l li::before { left: 0; }
  .sq-w { text-align: left; }
}
/* What it is good for (2026-11-29): outcomes grouped by verdict, each with how
   sure (four dots, GRADE's levels), the studies and what limits them; then the
   limits counted. Verdict colours: green works, pale green might, grey none,
   red harm, dashed untested. */
.ev { margin: 28px 0; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; }
.prose .ev-t, .ev-t { margin: 0; padding: 18px 20px 12px; font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--ink); }
.ev-head, .ev-r { display: grid; grid-template-columns: minmax(0, 1fr) 112px 128px 168px; gap: 14px; align-items: start; }
.ev-head { padding: 0 20px 8px; font-size: var(--t-xs); color: var(--hint); border-bottom: 1px solid var(--hair); }
.ev-g { border-bottom: 1px solid var(--hair); }
.ev-g:last-of-type { border-bottom: 0; }
.prose .ev-v, .ev-v { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 20px 4px; font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.ev-sw { width: 10px; height: 10px; border-radius: 3px; background: var(--hint); flex: none; }
.ev-k { margin-left: 2px; font-weight: 500; color: var(--hint); font-size: var(--t-xs); }
.ev-helps .ev-sw { background: var(--green); }
.ev-might .ev-sw { background: var(--green); opacity: .45; }
.ev-none .ev-sw { background: var(--hint); }
.ev-harm .ev-sw { background: var(--red-ink); }
.ev-unknown .ev-sw { background: transparent; border: 1.5px dashed var(--hint); }
.ev-rows, .prose .ev-rows { list-style: none; margin: 0; padding: 0 0 8px; }
.prose .ev-rows li.ev-r, .ev-r { margin: 0; padding: 9px 20px; }
.ev-o { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ev-n { font-size: var(--t-sm); font-weight: 600; color: var(--ink); line-height: 1.35; }
/* A poem or lyric in a probe: lines as written, stanzas spaced. */
.verse { margin: 8px 0 24px; }
.prose .verse p, .verse p { margin: 0 0 18px; line-height: 1.7; }

/* The reading page (2026-11-29): a line of facts in words, the title, then
   the short version as one panel, the piece in miniature. The side column
   carries the argument: each section with what it answers. */
.rpage { max-width: calc(var(--read) + 72px + var(--rail)); }
.rpage > .rr { margin-top: 44px; }
/* The short version after the opening (2026-12-22): one card in the reading
   column, with the lines that say what the piece belongs to. */
.rp-short { margin: 36px 0 40px; }
.rp-short > .glance.short { margin-top: 0; }
.rp-short .glance p, .rp-short .build p { margin: 0; }
.rp-short .glance ul, .rp-short .glance li { margin: 0; padding: 0; }
.rp-short .sv-fig { flex: 1 1 270px; padding: 14px; }
.rp-short .sv-say { flex: 1 1 320px; padding: 22px 24px; gap: 12px; }
.rp-short .sv-w { font-size: var(--t-xl); }
.rp-short .glance.short .gl-s { font-size: var(--t-md); line-height: 1.55; }
.rp-short .based { margin-top: 14px; flex-wrap: nowrap; align-items: baseline; gap: 10px; }
.rp-short .based-l { flex: 0 0 auto; }
.rp-short > .pr-demo { margin-top: 12px; }
.rp-short .pr-demo p { margin: 0; }
.rp-short > :last-child { margin-bottom: 0; }
.rpage > .rr:has(.rp-short) { margin-top: 30px; }
.kline { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: var(--t-ui); color: var(--muted); }
.kline b { color: var(--cobalt-ink); font-weight: 600; }
.kline i { font-style: normal; color: var(--hint); }
.kline a:hover { color: var(--ink); }
.rp-head .h-display { font-weight: 700; letter-spacing: -.035em; max-width: 20ch; text-wrap: balance; }
.rp-head .h-display.long { max-width: 26ch; }
.rp-head .dek { max-width: 62ch; margin-bottom: 0; text-wrap: pretty; }
.glance.short { display: flex; flex-wrap: wrap; gap: 10px; margin: 32px 0 0; padding: 10px; border: 0; border-radius: 20px; background: var(--ground); }
.sv-fig { flex: 1 1 380px; min-width: 0; display: flex; flex-direction: column; justify-content: center; padding: 22px 24px; border-radius: 14px; background: linear-gradient(135deg, var(--em-blue-a), var(--em-blue-b)); }
.sv-say { flex: 1 1 360px; min-width: 0; display: flex; flex-direction: column; gap: 14px; padding: 26px 28px; border-radius: 14px; background: var(--card); }
.sv-l { margin: 0; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.sv-w { margin: 0; font-size: var(--t-quote); line-height: 1.15; font-weight: 700; letter-spacing: -.025em; color: var(--ink); text-wrap: balance; }
.sv-f { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; font-size: var(--t-md); }
.sv-f li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; }
.sv-c { padding: 4px 10px; border-radius: 8px; background: var(--tint); color: var(--ink); }
.sv-c.open { background: none; border: 1.5px dashed var(--hint); color: var(--muted); }
.sv-ar { color: var(--cobalt); }
.sv-fig-f .sv-f { font-size: var(--t-body); gap: 10px; }
.sv-fig-f .sv-c { background: var(--card); }
.sv-fig-f .sv-c.open { background: none; }
.glance.short .gl-s { font-size: var(--t-body); }
.glance.short .gl-a p { font-size: var(--t-md); }
.pf-track { fill: var(--card); }
.pf-hot { fill: var(--em-hot-b); }
.pf-bad { fill: var(--em-bad); }
.pf-open { fill: none; stroke: var(--em-line); stroke-width: 1.5; stroke-dasharray: 4 4; }
.pf-n { font-size: 16px; font-weight: 700; fill: var(--em-ink); }
.pf-n.bad { fill: var(--em-bad-ink); }
.pf .em-t, .pf .em-k { font-size: 12px; }
@media (max-width: 560px) { .sv-fig { padding: 14px 8px; } .sv-say { padding: 20px; } }
.sv-help { margin: 0; padding: 12px 16px; border-radius: 12px; background: var(--cobalt-soft); font-size: var(--t-md); line-height: 1.45; color: var(--ink); }
.sv-help b { display: block; margin-bottom: 2px; font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
.sv-fig:has(.gl-dl) { padding: 10px; background: var(--card); justify-content: center; gap: 0; }
.sv-fig:has(.gl-dl) > .em { border-radius: 10px; }
.sv-fig .gl-dl { margin: 0; padding: 10px 4px 0; border: 0; background: none; }
.rpage .prose h2 .num { display: none; }
.dcol > .kline { margin-bottom: 4px; }
.drail .pfacts { margin-top: 4px; }
.cb-k { display: block; font-size: var(--t-xs); font-weight: 600; color: var(--muted); }
.prose .claim, .claim { margin: 0 0 12px; font-size: var(--t-lg); line-height: 1.55; color: var(--ink); }
.prose .claim-n, .claim-n { margin: 0 0 32px; font-size: var(--t-ui); line-height: 1.55; color: var(--muted); }
.rpage > .bld { margin: 14px 0 0; padding: 4px 10px; border: 0; background: none; }
.toc.arg { gap: 0; border-left: 2px solid var(--hair); }
.toc.arg li a { flex-direction: column; gap: 2px; margin: 0 0 0 -2px; padding: 8px 0 8px 14px; border-left: 2px solid transparent; border-radius: 0; }
.toc.arg b { font-weight: 600; color: var(--ink); }
.toc.arg span { font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.toc.arg li.on a { border-left-color: var(--cobalt); background: linear-gradient(90deg, var(--cobalt-soft), transparent); font-weight: 400; }
.toc.arg li.on b { color: var(--cobalt-ink); }
.pfacts { margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: var(--t-ui); }
.pfacts div { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 8px; border-bottom: 1px solid var(--hair); }
.pfacts dt { color: var(--muted); }
.pfacts dd { margin: 0; color: var(--ink); font-weight: 500; text-align: right; }
.pfacts-a { display: flex; flex-wrap: wrap; gap: 8px; }
/* The evidence panel as a plain table under one rule. */
.rpage .ev { border: 0; border-top: 2px solid var(--ink); border-radius: 0; background: none; }
.rpage .ev .ev-t { padding-left: 0; padding-right: 0; font-size: var(--t-body); }
.rpage .ev .ev-head, .rpage .ev .ev-v, .rpage .ev .ev-r, .rpage .prose .ev-rows li.ev-r { padding-left: 0; padding-right: 0; }
.prose .ev-d, .ev-d { margin: 0; padding: 0 20px 14px; font-size: var(--t-xs); line-height: 1.55; color: var(--muted); max-width: 64ch; }
.ev-b { align-self: flex-start; margin-bottom: 3px; font-size: 11px; font-weight: 600; line-height: 1.6; padding: 0 7px; border-radius: 5px; background: var(--tint-2); color: var(--ink-2); }
.ev-b-helps { background: var(--green-bg); color: var(--green-ink); }
.ev-b-might { background: var(--green-wash); color: var(--green-ink); }
.ev-b-none { background: var(--tint-2); color: var(--ink-2); }
.ev-b-harm { background: var(--red-wash); color: var(--red-ink); }
.ev-b-unknown { background: transparent; color: var(--muted); border: 1px dashed var(--hair-2); line-height: 1.45; }
.ev-vs { display: block; color: var(--hint); }
.ev-cw { color: var(--hint); }
.ev-f { font-size: var(--t-xs); color: var(--ink-2); line-height: 1.45; }
.ev-ref { color: var(--hint); }
.ev-c { display: flex; align-items: center; gap: 8px; font-size: var(--t-xs); color: var(--ink-2); padding-top: 2px; }
.ev-dots { display: inline-flex; gap: 3px; }
.ev-dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--hair-2); }
.ev-dots i.on { background: var(--ink-2); }
.ev-s { font-size: var(--t-xs); color: var(--muted); line-height: 1.45; padding-top: 2px; }
.ev-l { display: flex; flex-wrap: wrap; gap: 4px; }
.ev-chip { font-size: var(--t-xs); line-height: 1.5; padding: 1px 7px; border-radius: 6px; background: var(--tint); color: var(--ink-2); white-space: nowrap; }
.ev-why { padding: 16px 20px 6px; border-top: 1px solid var(--hair); background: var(--tint); }
.prose .ev-wt, .ev-wt { margin: 0 0 10px; font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.ev-wl, .prose .ev-wl { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.prose .ev-wl li, .ev-wl li { margin: 0; display: grid; grid-template-columns: 150px minmax(60px, 1fr) 54px; column-gap: 12px; align-items: center; font-size: var(--t-xs); }
.ev-wn { color: var(--ink); font-weight: 500; }
.ev-wb { height: 6px; border-radius: 3px; background: var(--hair); overflow: hidden; }
.ev-wb span { display: block; height: 100%; background: var(--ink-2); border-radius: 3px; }
.ev-wc { color: var(--muted); text-align: right; }
.ev-wm { grid-column: 1 / -1; color: var(--hint); margin-top: -2px; }
.ev-key { padding: 10px 20px 14px; font-size: var(--t-xs); color: var(--ink-2); background: var(--tint); }
.ev-key summary { cursor: pointer; color: var(--cobalt); }
.prose .ev-key p, .ev-key p { margin: 8px 0 0; font-size: var(--t-xs); line-height: 1.6; }
.ev-key .ev-dots { vertical-align: 1px; margin-right: 2px; }
@media (max-width: 720px) {
  .ev-head { display: none; }
  .ev-r { grid-template-columns: 1fr auto; row-gap: 6px; }
  .ev-o { grid-column: 1 / -1; }
  .ev-s { grid-column: 1; }
  .ev-c { grid-column: 2; grid-row: 2; justify-self: end; }
  .ev-l { grid-column: 1 / -1; }
  .prose .ev-wl li, .ev-wl li { grid-template-columns: 1fr 80px 48px; }
}
.ch-l { font-size: var(--t-sm); line-height: 1.35; color: var(--ink-2); }
.ch-b { height: 14px; border-radius: 4px; background: var(--tint-3); overflow: hidden; }
.ch-fill { display: block; height: 100%; border-radius: 4px; background: var(--cobalt); }
.ch-v { font-size: var(--t-sm); font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); min-width: 3.5em; text-align: right; }
.ch-n, .ch-src { margin: 14px 0 0; font-size: var(--t-xs); line-height: 1.5; color: var(--muted); }
.ch-n + .ch-src { margin-top: 4px; }
@media (max-width: 600px) {
  .ch-bars li { grid-template-columns: 1fr auto; row-gap: 4px; }
  .ch-l { grid-column: 1 / -1; }
}

/* A theory: the claim in a card, then numbered propositions with their grade. */
.theory-card { margin: 0 0 32px; padding: 18px 20px; border: 1px solid var(--rule); border-left: 3px solid var(--ink); border-radius: 12px; background: var(--card); display: grid; gap: 12px; }
.tc-row { display: grid; grid-template-columns: 92px 1fr; gap: 12px; align-items: baseline; }
.tc-l { font-family: var(--sans); font-size: var(--t-xs); font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
.tc-row p { margin: 0; font-size: var(--t-read); line-height: 1.55; }
.props { margin: 0 0 40px; }
.props h2 { font-family: var(--sans); font-size: var(--t-xl); font-weight: 600; letter-spacing: -.018em; margin: 0 0 12px; scroll-margin-top: 80px; }
.prop-list, .prose .prop-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--hair); }
.prop, .prose .prop { margin: 0; display: grid; grid-template-columns: 40px 1fr auto; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--hair); scroll-margin-top: 80px; }
.prop-n { font-family: var(--sans); font-size: var(--t-sm); font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; padding-top: 3px; }
.prose .prop-s, .prop-s { margin: 0 0 4px; font-size: var(--t-read); line-height: 1.5; font-weight: 500; }
.prose .prop-basis, .prop-basis { margin: 0; font-family: var(--sans); font-size: var(--t-sm); line-height: 1.55; color: var(--ink-2); }
.prop-g { padding-top: 2px; }
.prop-key { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 12px; font-family: var(--sans); font-size: var(--t-xs); color: var(--muted); }
.prop-key-h { flex-basis: 100%; font-weight: 600; color: var(--ink-2); }
.prose .prop-refs, .prop-refs { margin: 6px 0 0; font-family: var(--sans); font-size: var(--t-xs); color: var(--muted); }
.prop-refs a, .ref-n { color: var(--cobalt); text-decoration: none; font-family: var(--sans); font-size: .85em; }
.prop-refs a:hover, .ref-n:hover { text-decoration: underline; }
/* A theory's loop, drawn on the server. */
.cycle { margin: 28px 0; padding: 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.cycle svg { display: block; width: 100%; height: auto; font-family: var(--sans); }
.cycle .cy-s rect { fill: var(--paper); stroke: var(--rule); stroke-width: 1.2; }
.cycle .cy-h { font-size: 15px; font-weight: 600; fill: var(--ink); text-anchor: middle; }
.cycle .cy-d { font-size: 12.5px; fill: var(--muted); text-anchor: middle; }
.cycle .cy-a { stroke: var(--switch); stroke-width: 1.6; fill: none; }
.cycle marker path { fill: var(--switch); }
.cycle .cy-cut circle { fill: var(--card); stroke: var(--brick); stroke-width: 1.6; }
.cycle .cy-cut path { stroke: var(--brick); stroke-width: 2; }
.cycle .cy-x text { font-size: 14px; fill: var(--brick); text-anchor: middle; }
.cycle .cy-x .cy-xl { font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
.cycle-list, .cycle-exit { display: none; }
@media (max-width: 560px) {
  .cycle svg { display: none; }
  .prose .cycle-list, .cycle-list { display: block; margin: 0; padding: 0; list-style: none; font-family: var(--sans); font-size: var(--t-ui); }
  .cycle-list li { position: relative; margin: 0 0 18px; padding: 8px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); }
  .cycle-list li::after { content: "↓"; position: absolute; left: 50%; bottom: -18px; color: var(--switch); }
  .cycle-list li.cut::before { content: "✕"; position: absolute; right: 10px; top: -15px; color: var(--brick); font-weight: 600; }
  .cycle-list li span { display: block; color: var(--muted); font-size: var(--t-xs); }
  .cycle-list li.back { border-style: dashed; color: var(--muted); }
  .cycle-list li.back::after { content: none; }
  .prose .cycle-exit, .cycle-exit { display: block; margin: 12px 0 0; font-family: var(--sans); font-size: var(--t-sm); color: var(--brick); }
}
.cycle figcaption { margin-top: 8px; font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); }
/* /theories: every theory, its claim and what its propositions rest on. */
.prose .th-list, .th-list { list-style: none; margin: 28px 0 0; padding: 0; }
.th-row { padding: 22px 0; border-top: 1px solid var(--hair); }
.th-row:last-child { border-bottom: 1px solid var(--hair); }
.prose .th-t, .th-t { margin: 0 0 8px; font-size: var(--t-xl); }
.th-t a { color: var(--ink); text-decoration: none; }
.th-t a:hover { color: var(--cobalt); }
.prose .th-claim, .th-claim { margin: 0 0 10px; }
.prose .th-meta, .th-meta { margin: 0; display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-family: var(--sans); font-size: var(--t-xs); color: var(--muted); }
/* A theory's primary references. */
.refs { margin-top: 40px; }
.prose .refs-note, .refs-note { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); }
.prose .ref-list, .ref-list { margin: 12px 0 0; padding-left: 28px; font-family: var(--sans); font-size: var(--t-sm); line-height: 1.55; color: var(--ink-2); }
.ref-list li { margin: 0 0 10px; scroll-margin-top: 80px; }
.ref-list li:target { background: var(--cobalt-soft); outline: 4px solid var(--cobalt-soft); border-radius: 4px; }
.ref-u { color: var(--cobalt); }
.ref-u.none { color: var(--hint); }
.ref-by { color: var(--hint); }
.ref-read { color: var(--hint); }
.ref-read.full { color: var(--green-ink); }
.ref-by a { color: var(--hint); }
@media (max-width: 520px) {
  .tc-row { grid-template-columns: 1fr; gap: 2px; }
  .prop { grid-template-columns: 32px 1fr; }
  .prop-g { grid-column: 2; }
}

/* An earlier version of a paper, kept whole: one quiet line saying so. */
.version-note { margin: 0 0 32px; padding: 12px 16px; border: 1px solid var(--green-line); border-radius: 12px; background: var(--green-wash); font-family: var(--sans); font-size: var(--t-sm); line-height: 1.55; color: var(--ink-2); }
.version-note strong { color: var(--green-ink); font-weight: 600; }
.version-note a { color: var(--ink); border-bottom: 1px solid var(--green); }

/* What changed: a paper's versions compared word by word, like a review.
   Removed words struck through on brick, added words on green. */
.chg { max-width: var(--read); margin: 0 auto; padding: 40px 0 64px; }
.chg-kick { font-family: var(--sans); font-size: var(--t-sm); font-weight: 500; color: var(--muted); margin: 0 0 10px; }
.chg-kick a { color: var(--ink); border-bottom: 1px solid var(--green); }
.chg h1 { font-size: var(--t-h1); font-weight: 500; letter-spacing: -.02em; line-height: 1.12; margin: 0 0 14px; }
.chg-sum { font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); margin: 0 0 8px; }
.chg-n { display: inline-block; padding: 0 8px; border-radius: 999px; font-family: var(--sans); font-size: var(--t-xs); font-weight: 600; line-height: 20px; font-variant-numeric: tabular-nums; }
.chg-n.del { background: var(--red-wash); color: var(--red-ink); }
.chg-n.ins { background: var(--green-bg); color: var(--green-ink); }
.chg-links { font-family: var(--sans); font-size: var(--t-sm); color: var(--muted); margin: 0 0 28px; }
.chg-links a { color: var(--ink); border-bottom: 1px solid var(--green); }
.chg-body { font-size: var(--t-body); line-height: 1.65; }
.chg-body p { margin: 0 0 14px; }
.chg-h { font-family: var(--sans); font-size: var(--t-md); font-weight: 600; letter-spacing: -.01em; margin: 18px 0 8px; }
.chg-ctx { color: var(--muted); }
.chg-fold { margin: 6px 0 14px; }
.chg-fold > summary { cursor: pointer; list-style: none; font-family: var(--sans); font-size: var(--t-sm); font-weight: 500; color: var(--muted); padding: 8px 12px; border: 1px dashed var(--rule); border-radius: 10px; background: var(--tint); }
.chg-fold > summary::-webkit-details-marker { display: none; }
.chg-fold > summary:hover { color: var(--ink); border-color: var(--rule-2); }
.chg-fold[open] > summary { margin-bottom: 14px; }
.chg-hunk { border-left: 3px solid var(--rule-2); padding: 4px 0 2px 18px; margin: 0 0 18px; }
.chg-hunk del { background: var(--red-wash); color: var(--red-ink); text-decoration-color: rgba(138,47,31,.6); }
.chg-hunk ins { background: var(--green-bg); color: var(--green-ink); text-decoration: none; }
@media (max-width: 520px) { .chg { padding: 24px 16px 48px; } }

/* Spoken: a paper decanted into cards of about a minute, to be read aloud.
   Plain type, no ornament; the source and the caveat sit under each card. */
.spoken { margin: 48px 0 8px; padding-top: 28px; border-top: 1px solid var(--hair); }
.spoken h2 { font-family: var(--sans); font-size: var(--t-xl); font-weight: 600; letter-spacing: -.018em; line-height: 1.25; margin: 0 0 8px; scroll-margin-top: 80px; }
.spoken-intro { font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); margin: 0 0 20px; max-width: 60ch; }
.spoken-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.spoken-card { border: 1px solid var(--hair); border-radius: 12px; background: var(--card); padding: 20px 22px 16px; scroll-margin-top: 80px; }
.spoken-meta { display: flex; justify-content: space-between; gap: 12px; font-family: var(--sans); font-size: var(--t-xs); font-weight: 500; color: var(--muted); font-variant-numeric: tabular-nums; }
.spoken-card h3 { font-family: var(--sans); font-size: var(--t-lg); font-weight: 600; letter-spacing: -.012em; line-height: 1.3; margin: 8px 0 10px; }
.spoken-card p { font-size: var(--t-read); line-height: 1.62; margin: 0 0 12px; }
.spoken-src { margin: 14px 0 0; padding-top: 12px; border-top: 1px solid var(--hair-2); display: grid; gap: 6px; font-family: var(--sans); font-size: var(--t-sm); line-height: 1.5; }
.spoken-src div { display: grid; grid-template-columns: 88px 1fr; gap: 10px; }
.spoken-src dt { color: var(--muted); font-weight: 500; }
.spoken-src dd { margin: 0; color: var(--ink-2); }
.spoken-src a { color: var(--ink); border-bottom: 1px solid var(--cobalt-line); }
.spoken-src a:hover { border-bottom-color: var(--cobalt); }
@media (max-width: 520px) {
  .spoken-card { padding: 16px 16px 14px; }
  .spoken-src div { grid-template-columns: 1fr; gap: 0; }
}
.desk-more { margin-top: 8px; }
.desk-more > summary { display: inline-flex; align-items: center; gap: 4px; padding: 4px 0; font-size: var(--t-sm); font-weight: 500; color: var(--ink-2); cursor: pointer; list-style: none; }
.desk-more > summary::-webkit-details-marker { display: none; }
.desk-more > summary::after { content: "▾"; font-size: var(--t-xs); color: var(--muted); }
.desk-more[open] > summary::after { content: "▴"; }
.desk-more > summary:hover { color: var(--cobalt); }
.cmp { flex: none; margin: 0 12px 12px 16px; padding: 12px 12px 10px 16px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); display: flex; flex-direction: column; gap: 8px; }
.cmp:focus-within { border-color: var(--cobalt-line); outline: var(--halo); }
.cmp textarea { display: block; width: 100%; min-height: 64px; resize: none; border: 0; padding: 4px 0; background: transparent; font: inherit; font-size: var(--t-md); line-height: 1.5; color: var(--ink); }
.cmp textarea:focus-visible { outline: none; }
.cmp-guess { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding-bottom: 8px; border-bottom: 1px solid var(--hair); font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.cmp-guess[hidden] { display: none; }
.cmp-kind { padding: 2px 9px; border-radius: 999px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 600; }
.cmp-alt { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--muted); }
.cmp-files { display: flex; flex-wrap: wrap; gap: 6px; }
.cmp-files[hidden] { display: none; }
.cmp-file { padding: 2px 9px; border-radius: 999px; background: var(--green-bg); color: var(--green-ink); font-size: var(--t-sm); }
.cmp-bar { display: flex; align-items: center; gap: 8px; min-width: 0; }
.cmp-bar .attach, .cmp-bar .btn { flex: none; }
.cmp-eng { position: relative; display: inline-flex; flex: 0 1 auto; min-width: 0; }
.cmp-eng select { appearance: none; height: 32px; width: 100%; max-width: 170px; padding: 0 24px 0 12px; border-radius: 999px; border: 1px solid var(--hair); background: var(--paper); font: inherit; font-size: var(--t-sm); font-weight: 500; color: var(--ink-2); text-overflow: ellipsis; cursor: pointer; }
.cmp-eng select:hover { background: var(--tint); }
.cmp-eng::after { content: "▾"; position: absolute; right: 10px; top: 8px; font-size: var(--t-xs); color: var(--muted); pointer-events: none; }
.cmp-bar .btn.primary { margin-left: auto; }
.desk-pane { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 12px 16px 16px; background: var(--tint); }
.desk-path { padding: 4px 4px 10px; font-size: var(--t-sm); color: var(--muted); }
.desk-path code { margin-right: 8px; font-family: var(--mono); font-size: var(--t-xs); color: var(--ink-2); }
.desk-sheet { flex: 1; background: var(--card); border: 1px solid var(--hair); border-radius: 16px; padding: 40px 28px 64px; }
.desk-inner { max-width: 796px; margin: 0 auto; }
.q-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px 16px; }
.q-h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-size: var(--t-h2); line-height: 1.15; font-weight: 500; letter-spacing: -.02em; }
.q-count { padding: 2px 9px; border-radius: 999px; background: var(--clay-bg); color: var(--clay-ink); font-size: var(--t-sm); font-weight: 600; letter-spacing: 0; }
.q-count.clear { background: var(--green-bg); color: var(--green-ink); }
.q-sub { margin: 6px 0 0; font-size: var(--t-md); color: var(--ink-2); }
.q-tools { margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px; }
.q-tools form { margin: 0; }
.q-add { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 22px 0 16px; padding: 5px 6px 5px 14px; border: 1.5px dashed var(--rule); border-radius: 12px; background: var(--tint-3); }
.q-add.over, .q-add:focus-within { border-color: var(--cobalt-line); background: var(--card); }
.q-add.over { background: var(--cobalt-soft); }
.q-add form { margin: 0; }
.q-url { flex: 1 1 260px; min-width: 0; display: flex; align-items: center; gap: 10px; }
.q-url .plus { color: var(--muted); }
.q-url input { flex: 1; min-width: 0; padding: 6px 0; border: 0; background: transparent; font: inherit; font-size: var(--t-md); color: var(--ink); }
.q-url input:focus-visible { outline: none; }
.q-list { display: flex; flex-direction: column; gap: 12px; }
.d-card { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 18px 20px; transition: border-color .15s; }
.d-card:hover { border-color: var(--rule); }
.d-card.muted { background: var(--tint-3); }
.d-top { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.d-chip { padding: 2px 9px; border-radius: 999px; font-size: var(--t-sm); font-weight: 500; white-space: nowrap; }
.d-when { margin-left: 4px; font-size: var(--t-sm); color: var(--ink-2); }
.d-main { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 12px; margin-top: 8px; }
.d-title { flex: 1 1 300px; min-width: 0; font-size: var(--t-read); line-height: 1.35; font-weight: 500; letter-spacing: -.01em; color: var(--ink); overflow-wrap: anywhere; }
.d-act { display: flex; align-items: center; gap: 8px; flex: none; }
.d-note { font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); margin-top: 4px; }
.d-note code { font-family: var(--mono); font-size: var(--t-xs); background: var(--tint); padding: 1px 4px; border-radius: 4px; }
.d-form { margin: 0; }
.d-change { margin-top: 8px; font-size: var(--t-sm); color: var(--ink-2); }
.d-change > summary { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; color: var(--cobalt-ink); font-weight: 500; list-style: none; }
.d-change > summary::-webkit-details-marker { display: none; }
.d-change > summary::after { content: "▾"; font-size: var(--t-xs); }
.d-change[open] > summary::after { content: "▴"; }
.d-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; font-size: var(--t-sm); color: var(--ink-2); }
.d-lab { margin-right: 2px; }
.d-kind input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.d-kind span { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--rule); background: var(--card); color: var(--ink); font-size: var(--t-sm); font-weight: 500; cursor: pointer; }
.d-kind span:hover { background: var(--cobalt-soft); border-color: var(--cobalt-line); }
.d-kind input:checked + span { background: var(--cobalt-soft); border-color: var(--cobalt-line); color: var(--cobalt-ink); }
.d-kind input:focus-visible + span { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.d-select { height: 30px; padding: 0 8px; border-radius: 8px; border: 1px solid var(--rule); background: var(--card); font: inherit; font-size: var(--t-sm); color: var(--ink); }
.d-clear { padding: 16px 20px; border-radius: 14px; background: var(--green-wash); color: var(--green-ink); font-size: var(--t-ui); }
@media (max-width: 1100px) { .desk-side { flex-basis: 320px; } }
@media (max-width: 760px) {
  .desk { flex-direction: column; min-height: 0; }
  .desk-side { flex: none; border-right: 0; border-bottom: 1px solid var(--hair); }
  .desk-scroll { padding: 18px 16px 8px; }
  .cmp { position: static; margin: 0 16px 16px; }
  .desk-pane { padding: 12px 8px 16px; }
  .desk-sheet { padding: 22px 16px 32px; }
  .q-h1 { font-size: var(--t-h2); }
  .q-tools { margin-left: 0; }
  .desk-tabs:not([hidden]) { display: flex; gap: 4px; margin: 10px 12px 0; padding: 4px; border-radius: 12px; background: var(--tint); }
  .desk-tabs button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; appearance: none; border: 0; border-radius: 9px; padding: 9px 10px; background: transparent; font: inherit; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); cursor: pointer; }
  .desk-tabs button[aria-selected="true"] { background: var(--card); color: var(--ink); }
  .desk.tabbed[data-view="side"] .desk-pane, .desk.tabbed[data-view="queue"] .desk-side { display: none; }
  .desk.tabbed .desk-side { border-bottom: 0; }
}
.desk-tabs { display: none; }

/* ---- the document page --------------------------------------------------- */

.dwrap { display: flex; flex-wrap: wrap; gap: 40px 72px; align-items: flex-start; max-width: calc(var(--read) + 72px + var(--rail)); }
.dcol { flex: 1 1 480px; min-width: 0; max-width: var(--read); }
.crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: var(--t-sm); color: var(--ink-2); }
.crumbs a { color: var(--ink-2); }
.crumbs a:hover { color: var(--ink); }
.crumbs .sep { color: var(--rule-2); }
.h-doc { font-size: var(--t-h1); line-height: 1.12; font-weight: 500; letter-spacing: -.025em; margin: 14px 0 20px; color: var(--ink); }
.summary { margin: 28px 0 32px; padding: 18px 22px; border-radius: 14px; background: var(--green-wash); }
.byl + .figs, .byl + .inv-note { margin-top: 28px; }
.summary-h { font-size: var(--t-sm); font-weight: 600; color: var(--green-ink); margin-bottom: 8px; }
.summary-b { font-size: var(--t-body); line-height: 1.6; color: var(--body); }
.summary-b p { margin: 0 0 18px; }
.summary-b p:last-child { margin-bottom: 0; }
.summary-b li + li { margin-top: 10px; }
.inv-note { margin: 0 0 24px; padding: 12px 16px; border-radius: 12px; background: var(--tint-2); font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.inv-note strong { font-weight: 600; color: var(--ink); }
.figs { margin: 0 0 36px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); padding: 4px 18px; }
.figs-h { font-size: var(--t-sm); font-weight: 600; color: var(--ink); padding: 12px 0 6px; }
.fig { display: flex; gap: 14px; align-items: baseline; padding: 12px 0; border-top: 1px solid var(--hair-2); }
.fig-t { flex: 1 1 auto; min-width: 0; font-size: var(--t-md); line-height: 1.55; color: var(--body); }
.fig-t strong { font-weight: 600; color: var(--ink); background: var(--green-wash); padding: 0 3px; border-radius: 4px; }
.fig a { flex: 0 0 auto; font-size: var(--t-xs); color: var(--green-ink); white-space: nowrap; }
.fig a:hover { color: var(--ink); }
.dbody { font-size: var(--t-body); line-height: 1.72; color: var(--body); }
.dbody p { margin: 0 0 20px; }
.dbody strong { font-weight: 600; color: var(--ink); }
.dbody h2 { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.018em; line-height: 1.3; margin: 52px 0 14px; padding-top: 28px; border-top: 1px solid var(--hair); color: var(--ink); scroll-margin-top: 80px; }
.dbody > h2:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
.dbody h2 .badge { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 26px; padding: 0 7px; margin-right: 10px; border-radius: 999px; background: var(--tint); color: var(--ink); font-size: var(--t-sm); font-weight: 600; vertical-align: 3px; }
.dbody h3 { font-size: var(--t-body); font-weight: 600; margin: 26px 0 8px; color: var(--ink); }
.dbody ul, .dbody ol { margin: 0 0 20px; padding-left: 22px; }
.dbody li { margin: 0 0 8px; }
.dbody blockquote { margin: 6px 0 20px; padding: 12px 18px; border-radius: 12px; background: var(--tint-2); color: var(--ink); }
.dbody a { color: var(--ink); border-bottom: 1px solid var(--rule); }
.dbody a:hover { color: var(--cobalt); border-color: var(--cobalt); }
.dbody code, .prose code { font-family: var(--mono); font-size: .88em; background: var(--tint); padding: 1px 5px; border-radius: 4px; }
.dbody .tbl-wrap { margin: 8px 0 24px; }
.dbody .tbl table { font-size: var(--t-sm); }
.dbody mark.hit, .prose mark.hit { background: rgba(47, 125, 82, .2); color: inherit; padding: 1px 0; border-radius: 3px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.dcite { margin-top: 40px; padding: 20px 24px; border-radius: 14px; background: var(--card); border: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.55; color: var(--body); overflow-wrap: anywhere; }
.dcite-h { font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 8px; }
.drail { flex: 1 1 var(--rail); min-width: 220px; max-width: var(--rail); position: sticky; top: 84px; align-self: flex-start; display: flex; flex-direction: column; gap: 24px; }
.drail-h { font-size: var(--t-sm); font-weight: 600; color: var(--ink); margin-bottom: 10px; }
.dtoc { margin: 0; padding: 0 0 0 12px; list-style: none; display: flex; flex-direction: column; gap: 9px; font-size: var(--t-sm); line-height: 1.4; color: var(--body); border-left: 1px solid var(--hair); }
.dtoc li { display: flex; gap: 8px; align-items: baseline; margin-left: -13px; padding-left: 13px; border-left: 1px solid transparent; }
.dtoc li.on { border-left-color: var(--cobalt); }
.dtoc li.on a { color: var(--cobalt-ink); }
.dtoc .n { font-size: var(--t-sm); color: var(--ink-2); width: 22px; flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.dtoc a { color: var(--body); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.dtoc a:hover { color: var(--ink); }
.dmeta { display: flex; flex-direction: column; font-size: var(--t-sm); padding: 4px 16px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.dmeta > div { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--hair-2); }
.dmeta > div:last-child { border-bottom: 0; }
.dmeta span:first-child { color: var(--ink-2); }
.dmeta span:last-child { color: var(--ink); text-align: right; }
.citedby a { display: block; padding: 8px 0; border-top: 1px solid var(--hair); font-size: var(--t-sm); line-height: 1.4; color: var(--ink); }
.citedby a:first-of-type { border-top: 0; }
.citedby .pill { margin-right: 6px; vertical-align: 1px; }

/* ---- the library --------------------------------------------------------- */

.lib-search { display: flex; align-items: center; gap: 10px; max-width: 520px; height: 42px; padding: 0 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); }
.lib-search span { color: var(--ink-2); font-size: var(--t-md); }
.lib-search input { flex: 1; min-width: 0; border: 0; background: transparent; font: inherit; font-size: var(--t-md); color: var(--ink); outline: none; padding: 0; }
.lib-search:focus-within { border-color: var(--cobalt); outline: var(--halo); }
.seg { margin-top: 18px; display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 4px; border-radius: 12px; background: var(--tint); }
.seg a { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; border-radius: 9px; color: var(--ink-2); font-size: var(--t-ui); font-weight: 500; white-space: nowrap; }
.seg a:hover { color: var(--ink); }
.seg a .n { padding: 0 7px; border-radius: 999px; background: var(--press); color: var(--ink-2); font-size: var(--t-xs); font-weight: 500; line-height: 18px; }
.seg a[aria-current="true"] { background: var(--card); outline: 1px solid var(--rule); color: var(--ink); font-weight: 600; }
.seg a[aria-current="true"] .n { background: var(--cobalt-soft); color: var(--cobalt); }
.tchips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.tchips a { display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 11px; border-radius: 999px; color: var(--ink-2); font-size: var(--t-sm); font-weight: 500; white-space: nowrap; }
.tchips a:hover { background: var(--press); color: var(--ink); }
.tchips a .n { padding: 0 6px; border-radius: 999px; font-size: var(--t-xs); font-weight: 500; line-height: 17px; font-variant-numeric: tabular-nums; }
.tchips a[aria-current="true"] { font-weight: 600; }
.tchips a[aria-current="true"] .n { background: rgba(255, 255, 255, .55); }
.tchips a.more { text-decoration: underline; text-decoration-color: var(--rule); text-underline-offset: 3px; }
.mchips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; }
.mchips a { display: inline-flex; align-items: center; gap: 7px; height: 28px; padding: 0 12px; border-radius: 999px; font-size: var(--t-xs); font-weight: 500; white-space: nowrap; }
.mchips a:hover { filter: brightness(.96); }
.mchips a .n { opacity: .7; font-variant-numeric: tabular-nums; }
.mchips .l { font-size: var(--t-sm); color: var(--ink-2); margin-right: 4px; }
.mchips a.sub { background: var(--tint); color: var(--ink); padding: 0 11px; }
.mchips a.sub[aria-current="true"] { background: var(--rule); }
.hub-link { display: inline-flex; align-items: center; gap: 8px; margin-top: 12px; }
.sortbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 16px; }
.sortbar .l { font-size: var(--t-sm); color: var(--ink-2); margin-right: 4px; }
.sortbar a { display: inline-flex; align-items: center; height: 30px; padding: 0 11px; border-radius: 8px; font-size: var(--t-sm); font-weight: 500; color: var(--ink-2); }
.sortbar a:hover { color: var(--ink); background: var(--press); }
.sortbar a[aria-current="true"] { color: var(--ink); background: var(--card); outline: 1px solid var(--rule); }
/* The Library's filters (2026-11-24): labelled rows in one panel — what to
   show (one segmented control), the topic (quiet text chips), and for reports
   the kind of document folded behind one line. Sort sits on the list header. */
.filters { display: flex; flex-direction: column; gap: 12px; margin-top: 18px; padding: 16px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--tint-3); }
.frow { display: grid; grid-template-columns: 64px minmax(0, 1fr); align-items: start; gap: 12px; }
.frow-l { padding-top: 9px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.filters .seg { margin-top: 0; justify-self: start; }
.filters .tchips { margin-top: 0; gap: 2px 4px; }
.filters .tchips a { height: 32px; padding: 0 10px; }
.filters .tchips a[aria-current="true"] { background: var(--card); color: var(--ink); outline: 1px solid var(--rule); }
.filters .tchips a[aria-current="true"] .n { background: var(--cobalt-soft); color: var(--cobalt); }
.fsub { border-top: 1px solid var(--hair); padding-top: 10px; }
.fsub > summary { display: grid; grid-template-columns: 64px auto auto; justify-content: start; align-items: center; gap: 12px; cursor: pointer; list-style: none; }
.fsub > summary::-webkit-details-marker { display: none; }
.fsub > summary .frow-l { padding-top: 0; }
.fsub-v { font-size: var(--t-sm); font-weight: 500; color: var(--ink); }
.fsub-c { font-size: var(--t-xs); color: var(--muted); transition: transform .15s; }
.fsub[open] .fsub-c { transform: rotate(180deg); }
.fsub > .tchips { margin: 10px 0 0 76px; }
.lib-sort { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px; text-transform: none; letter-spacing: 0; }
.lib-sort .l { margin-right: 6px; font-size: var(--t-sm); color: var(--muted); }
.lib-sort a { white-space: nowrap; padding: 3px 8px; border-radius: 6px; font-size: var(--t-xs); font-weight: 500; color: var(--ink-2); }
.lib-sort a:hover { color: var(--ink); background: var(--press); }
.lib-sort a[aria-current="true"] { color: var(--ink); background: var(--tint); font-weight: 600; }
.lib-head { align-items: center; }
.hub-link { margin-top: 12px; }
@media (max-width: 640px) {
  .filters { padding: 14px 14px; gap: 10px; }
  .frow { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .frow-l { padding-top: 0; }
  .filters .seg { max-width: 100%; flex-wrap: wrap; overflow: visible; }
  .filters .tchips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -14px; padding: 0 14px; }
  .filters .tchips::-webkit-scrollbar { display: none; }
  .fsub > .tchips { margin: 8px -14px 0; }
  .fsub > summary { grid-template-columns: auto auto auto; }
  .fsub > .tchips { margin-left: 0; }
  .lib-head { flex-wrap: wrap; }
}
.lib { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 0 24px; margin-top: 16px; }
.lib-head { display: flex; justify-content: space-between; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--rule); font-size: var(--t-xs); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-variant-numeric: tabular-nums; font-weight: 600; }
.lib-note { margin: 14px 0; padding: 12px 16px; border-radius: 12px; background: var(--tint-2); font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.lib-note strong { font-weight: 600; color: var(--ink); }
.lib-empty { padding: 20px 0; font-size: var(--t-md); color: var(--ink-2); }
.lib-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 20px; padding: 18px 0; border-bottom: 1px solid var(--hair); align-items: baseline; }
.lib-row:last-child { border-bottom: 0; }
.lib-t { display: block; font-size: var(--t-lg); line-height: 1.28; font-weight: 500; letter-spacing: -.015em; color: var(--ink); }
.lib-row:hover .lib-t { color: var(--cobalt); }
.lib-d { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); margin-top: 4px; max-width: 68ch; }
.lib-m { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: var(--t-sm); color: var(--ink-2); margin-top: 8px; }
.lib-m .pill.kind { font-weight: 600; padding: 2px 9px 2px 7px; }
.lib-m .pill.sub { background: var(--card); border: 1px solid var(--hair); color: var(--ink-2); font-size: var(--t-sm); }
.lib-m .st { font-size: var(--t-xs); font-variant-numeric: tabular-nums; }
.lib-r { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; text-align: right; min-width: 92px; }
.lib-metric { font-size: var(--t-xl); font-weight: 500; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--ink); line-height: 1.1; }
.lib-ml { font-size: var(--t-sm); color: var(--ink-2); white-space: nowrap; }
.useful { appearance: none; background: none; border: 0; padding: 0; margin: 6px 0 0; font: inherit; cursor: pointer; font-size: var(--t-xs); color: var(--ink-2); white-space: nowrap; }
.useful:hover { color: var(--cobalt); }
.useful[aria-pressed="true"] { color: var(--ink); }
.pager { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 0; border-top: 1px solid var(--hair); font-size: var(--t-sm); color: var(--ink-2); }
.pager .pages { display: flex; gap: 4px; flex-wrap: wrap; }
.pager .pages a, .pager .pages span { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 30px; padding: 0 8px; border-radius: 8px; font-variant-numeric: tabular-nums; }
.pager .pages a:hover { background: var(--tint-3); }
.pager .pages span[aria-current="page"] { background: var(--ink); color: var(--paper); font-weight: 600; }

.static-toc li.on > a, .static-toc li.on { color: var(--ink); font-weight: 600; }
.paper-toc li.on { background: var(--cobalt-soft); border-radius: 8px; }
.paper-toc li.on, .paper-toc li.on a, .paper-toc li.on span { color: var(--cobalt-ink); }

/* ---- responsive ----------------------------------------------------------- */

@media (max-width: 960px) {
  .rail, .drail { position: static; max-width: none; }
  .rail-sticky { position: static; }
}
/* ---- One page header (2026-11-24) -------------------------------------------
   Every index page wears the same header: a small label naming its section
   (the number and job from the front page's strip), one title size, one intro
   paragraph, optional actions, a rule. Detail pages keep their own header. */
.ph { padding: 40px 0 28px; margin-bottom: 36px; border-bottom: 1px solid var(--hair); }
.ph-k { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; font-size: var(--t-xs); font-weight: 500; letter-spacing: .07em; text-transform: uppercase; color: var(--muted); }
.ph-t { margin: 12px 0 0; font-size: var(--t-display); line-height: 1.06; font-weight: 600; letter-spacing: -.032em; color: var(--ink); max-width: 22ch; }
.ph-d { margin: 16px 0 0; max-width: 64ch; font-size: var(--t-lede); line-height: 1.5; color: var(--ink-2); }
.ph-a { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-top: 20px; }
.ph-a .pills { margin-right: 6px; }
.ph-toc { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 22px; }
.sec-m { margin-left: auto; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.ph + .sec, .ph + section.sec { margin-top: 0; }
/* ---- Entries (2026-11-28): one card and one row, everywhere. A title, one
   complete line saying what it is (the piece's own short version, never a
   cut-off summary), the one thing particular to its kind, and a quiet line
   of facts. No labels, no boxes inside the card, no pills where the section
   already says the kind. */
.th-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; }
/* A figure card: a drawing of the idea on a tinted panel, then the name, the
   idea in one sentence and what is particular to it. Theories draw their loop
   (the cut in brick) or formula; methods draw a track from what they take to
   what they give. */
a.card.fc { gap: 0; padding: 0; overflow: hidden; border-radius: 14px; }
a.card.fc:hover { background: var(--card); border-color: var(--rule); }
.fc-fig { display: flex; align-items: center; justify-content: center; min-height: 210px; padding: 12px 8px 4px; border-bottom: 1px solid var(--hair); background-color: var(--fig); background-image: radial-gradient(var(--dot) 1px, transparent 1.2px); background-size: 16px 16px; background-position: 8px 8px; }
.fc-fig .fx { padding: 18px 22px; border: 0; text-align: center; align-items: center; }
.fc-fig .fx-l { font-size: var(--t-md); }
.fc-fig.mt { min-height: 150px; flex-direction: column; align-items: stretch; justify-content: center; padding: 22px 22px 14px; }
.fc-b { display: flex; flex-direction: column; flex: 1; padding: 20px 24px 22px; }
.fc-t { font-size: var(--t-lg); font-weight: 600; letter-spacing: -.022em; line-height: 1.2; color: var(--ink); }
a.fc:hover .fc-t { color: var(--cobalt); }
.fc-h { margin-top: 8px; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
.fc-way { margin-top: 14px; font-size: var(--t-ui); line-height: 1.5; color: var(--body); }
.fc-way > span { display: block; margin-bottom: 2px; font-size: var(--t-xs); font-weight: 600; color: var(--cobalt); }
.fc-m { margin-top: auto; padding-top: 16px; font-size: var(--t-sm); color: var(--muted); }
.rg { display: block; width: 100%; max-width: 420px; height: auto; }
.rg-a { fill: none; stroke: var(--rule-2); stroke-width: 1.3; }
.rg-a.cut { stroke: var(--brick); stroke-width: 1.6; stroke-dasharray: 3 3; }
.rg marker path { fill: none; stroke: var(--rule-2); stroke-width: 1.6; }
.rg .cut marker path { stroke: var(--brick); }
.rg-x { stroke: var(--brick); stroke-width: 2.2; stroke-linecap: round; }
.rg-n circle { fill: var(--ink); }
.rg-n text { font-family: var(--sans); font-size: 11px; font-weight: 500; fill: var(--ink); }
.gb { display: block; margin-top: auto; padding-top: 18px; }
.gb-bar { display: flex; gap: 2px; height: 4px; }
.gb-bar > span { flex: 1; border-radius: 1px; }
.gb-strong { background: var(--ink); }
.gb-moderate { background: var(--grade-mid); }
.gb-proposed { border: 1.3px solid var(--grade-mid); box-sizing: border-box; }
.gb-key { display: inline-block; width: 18px; height: 4px; margin-right: 6px; border-radius: 2px; vertical-align: 1px; }
.prop-key b { font-weight: 600; color: var(--ink-2); margin-right: 4px; }
.gb-t { display: block; margin-top: 8px; font-size: var(--t-sm); color: var(--muted); }
/* A term, set like a dictionary entry. */
a.card.tw { gap: 0; padding: 28px 26px 24px; border-radius: 14px; }
a.card.tw:hover { background: var(--card); border-color: var(--rule); }
.tw-w { font-size: clamp(30px, 3vw, 40px); font-weight: 600; letter-spacing: -.04em; line-height: 1.02; color: var(--ink); overflow-wrap: anywhere; }
a.tw:hover .tw-w { color: var(--cobalt); }
.tw-say { margin-top: 10px; font-size: var(--t-ui); color: var(--muted); }
.tw-plain { margin-top: 18px; font-size: var(--t-body); line-height: 1.35; font-weight: 500; color: var(--ink); }
.tw-d { margin-top: 10px; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
.tw-et { margin-top: auto; padding-top: 16px; font-size: var(--t-sm); line-height: 1.5; font-style: italic; color: var(--muted); }
.tw-et.plain { font-style: normal; }
@media (max-width: 600px) { .fc-b { padding: 18px 20px 20px; } a.card.tw { padding: 24px 20px 20px; } }
.e-meta { display: block; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.e-kind { font-weight: 600; }
/* A short version's formula: the author's own mechanism in a line, arrows in
   brick, the author's colour. The one bold thing on a theory's card. */
.fx { display: flex; flex-direction: column; gap: 4px; padding-left: 14px; border-left: 2px solid var(--brick); }
.fx-l { display: block; font-size: var(--t-ui); line-height: 1.5; font-weight: 500; letter-spacing: -.005em; color: var(--ink); }
.fx-a { margin: 0 .45em; color: var(--brick); font-weight: 400; }
/* Probes: one column of rows, and a scene set as a script page (Courier's
   job done by the mono face: headings in capitals, cues and dialogue indented
   the way a screenplay page indents them). */
.wgrid.one { grid-template-columns: minmax(0, 1fr); }
.wgrid.one a.wrow:nth-last-child(-n+2):nth-child(odd) { border-bottom: 1px solid var(--hair); }
.wgrid.one a.wrow:last-child { border-bottom: 0 !important; }
.sp { margin: 8px 0 32px; padding: 28px 32px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); font-family: var(--mono); font-size: var(--t-ui); line-height: 1.6; color: var(--ink); }
.sp p { margin: 0 0 14px; }
.sp-h { font-weight: 500; text-transform: uppercase; margin-top: 6px; }
.sp-a { max-width: 60ch; }
.sp-c { margin: 18px 0 0 !important; padding-left: 36%; text-transform: uppercase; }
.sp-p { margin: 0 !important; padding-left: 29%; color: var(--ink-2); }
.sp-d { margin: 0 0 4px !important; padding-left: 20%; max-width: 75%; }
.sp-t { text-align: right; text-transform: uppercase; }
.sp-src { margin: 0 0 10px; font-size: var(--t-ui); line-height: 1.55; color: var(--body); }
@media (max-width: 600px) { .sp { padding: 20px 18px; } .sp-c { padding-left: 24%; } .sp-p { padding-left: 16%; } .sp-d { padding-left: 8%; max-width: 92%; } }
/* A row in a list: the same parts, flat. */
.er-t { display: block; font-size: var(--t-read); font-weight: 500; line-height: 1.3; letter-spacing: -.012em; color: var(--ink); }
.er-h { display: block; margin-top: 4px; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); max-width: 68ch; }
.er-t + .e-meta, .er-h + .e-meta { margin-top: 6px; }
.th-grid + .prop-key { margin-top: 20px; }

/* ---- A method's instruction (2026-11-28): the exact text for a model, with
   Copy and the skill download. Wraps at the column, never scrolls sideways. */
.mth-inst { margin: 8px 0 36px; padding: 18px 20px; border: 1px solid var(--rule); border-left: 3px solid var(--ink); border-radius: 12px; background: var(--card); }
.mth-inst-h { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; }
.mth-inst-h h2 { margin: 0; }
.mth-inst-a { display: flex; flex-wrap: wrap; gap: 8px; }
.mth-inst-p { margin: 10px 0 12px; font-size: var(--t-sm); color: var(--ink-2); }
.mth-inst-t { margin: 0; padding: 14px 16px; border-radius: 8px; background: var(--paper); border: 1px solid var(--hair); font-family: var(--mono); font-size: var(--t-xs); line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 34em; overflow-y: auto; }

/* ---- The sections, as one ladder (2026-11-24) ----------------------------
   The front page's masthead names the six sections in order, from the
   author's own ideas down to the evidence under them; the same order runs
   through the top bar, the footer and the rest of the front page. */
.mast { padding: 44px 0 4px; }
.mast-h { font-size: var(--t-display); line-height: 1.06; font-weight: 600; letter-spacing: -.035em; color: var(--ink); max-width: 20ch; margin: 0; }
.mast-p { font-size: var(--t-lede); line-height: 1.5; color: var(--ink-2); max-width: 58ch; margin: 18px 0 0; }
.lad { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); margin-top: 36px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); overflow: hidden; }
a.lad-s { display: flex; flex-direction: column; gap: 6px; padding: 20px 22px 24px; border-left: 1px solid var(--hair); color: var(--ink); }
a.lad-s:first-child { border-left: 0; }
a.lad-s:hover { background: var(--tint-3); color: var(--ink); }
.lad-i { font-size: var(--t-xs); font-weight: 500; letter-spacing: .06em; color: var(--muted); font-variant-numeric: tabular-nums; }
.lad-t { font-size: var(--t-xl); font-weight: 600; letter-spacing: -.02em; margin-top: 18px; }
a.lad-s:hover .lad-t { color: var(--cobalt); }
.lad-d { font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.sec-h h2 { margin: 0; }
.sec-a { margin-left: auto; font-size: var(--t-ui); font-weight: 500; color: var(--ink-2); white-space: nowrap; }
.sec-a::after { content: "\\2192"; margin-left: 6px; color: var(--muted); }
.sec-a:hover { color: var(--ink); }
.sec-a:hover::after { color: var(--cobalt); }
.sec-p { margin: -6px 0 18px; max-width: 70ch; font-size: var(--t-md); line-height: 1.55; color: var(--muted); }
.ser-head h3.ser-h { margin: 0; }
.sec .ser-h { font-size: var(--t-h2); }
.wcols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.wcol { display: flex; flex-direction: column; padding: 6px 24px 8px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); min-width: 0; }
.wcol-h { display: flex; align-items: center; gap: 10px; padding: 14px 0 12px; border-bottom: 1px solid var(--hair); font-size: var(--t-sm); color: var(--muted); }
a.wrow { display: block; padding: 18px 0; border-bottom: 1px solid var(--hair); color: var(--ink); }
a.wrow:hover .er-t { color: var(--cobalt); }
.wcol-n { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.wcol .row-more { border-top: 0; margin: 0 -12px; }
.wgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 32px; margin-top: 12px; padding: 4px 24px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.wgrid a.wrow:nth-last-child(-n+2):nth-child(odd), .wgrid a.wrow:last-child { border-bottom: 0; }
.rows.slim.wcol-rows { margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; }
.wcol-rows a.rrow:last-child { border-bottom: 1px solid var(--hair); }
.topics-card { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; padding: 20px 24px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.topics-h { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
a.open-line { display: flex; align-items: center; gap: 18px; margin-top: 12px; padding: 16px 22px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
a.open-line strong { font-weight: 600; color: var(--ink); }
a.open-line:hover { background: var(--tint-3); border-color: var(--rule); color: var(--ink-2); }
.open-n { flex: none; min-width: 2ch; font-size: var(--t-xl); font-weight: 500; color: var(--clay-ink); }
.open-arrow { margin-left: auto; color: var(--muted); }
a.open-line:hover .open-arrow { color: var(--cobalt); }
.pp-mm { font-size: var(--t-xs); color: var(--muted); }
/* /papers */
.pp-list { list-style: none; margin: 0; padding: 0 28px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.pp-list .pp-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 4px 20px; margin: 0; padding: 24px 0; border-bottom: 1px solid var(--hair); }
.pp-list .pp-row:last-child { border-bottom: 0; }
.pp-n { padding-top: 7px; font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
a.pp-t { font-size: var(--t-xl); font-weight: 500; letter-spacing: -.015em; line-height: 1.25; color: var(--ink); }
a.pp-t:hover { color: var(--cobalt); }
.pp-d { max-width: 72ch; margin: 6px 0 12px; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); }
.pp-f { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--t-xs); color: var(--muted); font-variant-numeric: tabular-nums; }
.pp-x { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 12px; }
.pp-l { font-size: var(--t-xs); font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.pp-x .pp-l ~ .pp-l { margin-left: 8px; }
a.pp-term { padding: 2px 10px; border-radius: 999px; background: #e3f0e6; color: #1f5e36; font-size: var(--t-sm); font-weight: 500; }
a.pp-term.th { background: var(--ink); color: var(--on-ink); }
a.pp-term:hover { outline: 1px solid currentColor; }
.pp-tag { padding-top: 6px; font-size: var(--t-sm); color: var(--muted); white-space: nowrap; }
@media (max-width: 860px) {
  .lad { grid-template-columns: minmax(0, 1fr); }
  a.lad-s { display: grid; grid-template-columns: 30px minmax(0, 1fr); column-gap: 12px; row-gap: 2px; padding: 14px 18px; border-left: 0; border-top: 1px solid var(--hair); }
  a.lad-s:first-child { border-top: 0; }
  .lad-i { grid-column: 1; grid-row: 1; align-self: center; }
  .lad-t { grid-column: 2; grid-row: 1; margin: 0; font-size: var(--t-lg); }
  .lad-d { grid-column: 2; grid-row: 2; }
  .wcols { grid-template-columns: minmax(0, 1fr); }
  .wgrid { grid-template-columns: minmax(0, 1fr); padding: 4px 18px; }
  .wgrid a.wrow:nth-last-child(-n+2):nth-child(odd) { border-bottom: 1px solid var(--hair); }
  .wgrid a.wrow:last-child { border-bottom: 0; }
}
@media (max-width: 640px) {
  .mast { padding: 22px 0 0; }
  .ph { padding: 24px 0 22px; margin-bottom: 26px; }
  .ph-d { margin-top: 12px; }
  .wcol { padding: 4px 18px 6px; }
  a.open-line { padding: 14px 16px; gap: 14px; }
  .pp-list { padding: 0 18px; }
  .pp-list .pp-row { grid-template-columns: 28px minmax(0, 1fr); }
  .pp-tag { display: none; }
}

@media (max-width: 640px) {
  a.ser-row { grid-template-columns: 32px minmax(0, 1fr); padding: 14px 18px; }
  .ser-r { grid-column: 2; flex-direction: row; align-items: center; }
  .ser-head { padding: 22px 18px; }
  .checkable { padding: 22px 18px; }
  .hd-in { padding: 8px 16px; gap: 8px 18px; }
  .main { padding: 16px 16px 64px; }
  .ft-in { padding: 24px 16px 36px; }
  .ft-nav { margin-left: 0; }
  .rows { padding: 6px 16px; }
  .lib { padding: 0 16px; }
  .bar { grid-template-columns: minmax(0, 1fr) auto; }
  .bar-t { grid-column: 1 / -1; grid-row: 2; }
  .panel { padding: 20px 18px; }
  /* A list row's date and topic go under the title, not beside it: the title
     gets the whole width instead of a third of it. */
  a.row { grid-template-columns: minmax(0, 1fr); padding: 16px 12px; }
  .row-r { order: -1; flex-direction: row; align-items: center; gap: 8px; text-align: left; }
  .row-r > span { margin-top: 0 !important; }
  .row-date { font-size: var(--t-sm); font-weight: 500; letter-spacing: 0; color: var(--ink-2); }
  .row-t { font-size: var(--t-read); }
  .lib-row { grid-template-columns: minmax(0, 1fr); padding: 16px 0; }
  .lib-r { flex-direction: row; align-items: baseline; gap: 8px; min-width: 0; order: -1; text-align: left; }
  .lib-metric { font-size: var(--t-sm); font-weight: 500; letter-spacing: 0; color: var(--ink-2); }
  .lib-t { font-size: var(--t-read); }
  /* The kind tabs scroll sideways rather than wrapping into a block. */
  .seg { display: flex; flex-wrap: nowrap; max-width: 100%; overflow-x: auto; scrollbar-width: none; }
  .seg::-webkit-scrollbar { display: none; }
  .ft-nav { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 32px; }
}
/* Narrower than the six sections fit beside the wordmark, the sections
   take their own row under it: the wordmark, search and (signed in) Admin
   on the first line, Theories · Papers · Writing · Research · Lexicon on the
   second, scrolling sideways if a phone is narrower still. */
@media (max-width: 860px) {
  .hd-in { padding: 10px 20px 0; gap: 0 14px; min-height: 0; }
  .hd-in .wm { margin: 2px 0; }
  .nav { order: 3; flex: 1 0 100%; gap: 22px; overflow-x: auto; scrollbar-width: none; padding: 4px 0 0; margin-top: 4px; }
  .nav::-webkit-scrollbar { display: none; }
  .nav a { padding: 8px 0 12px; }
  .nav a[aria-current="page"] { text-underline-offset: 7px; }
}
/* On a phone the search is an icon; the word stays for screen readers. */
@media (max-width: 520px) {
  .hd-in { padding: 8px 16px 0; }
  .nav { gap: 16px; }
  .hd-search { min-width: 0; width: 34px; padding: 0; justify-content: center; font-size: 0; gap: 0; }
  .admin { padding: 0 9px; }
}
/* ---- The refinement pass (2026-11-29) ----------------------------------
   The author asked for a sleeker, product-grade look, built on what is here
   rather than a new design: index pages stand on a cool grey ground with
   white cards, headings are heavier and tighter, the McLuhan series is one
   coloured panel holding its papers in a white inset, "Follow along" is one
   dark panel, and a figure card ends in a line of facts and a circled arrow.
   Reading pages stay white. Later rules here refine the ones above. */
html:has(.mast), html:has(.ph), body:has(.mast), body:has(.ph) { background: var(--ground); }
body:has(.mast) .hd, body:has(.ph) .hd { background: var(--ground-header); }
body:has(.mast) .hd-in, body:has(.ph) .hd-in { border-bottom-color: transparent; }

/* Headings: one weight heavier, tighter, larger at the top of a page. */
.mast { padding: 36px 0 8px; }
.mast-h { font-size: clamp(30px, 3.6vw, 46px); line-height: 1.08; font-weight: 700; letter-spacing: -.035em; max-width: 30ch; text-wrap: balance; }
.mast-p { font-size: clamp(19px, 1.9vw, 23px); line-height: 1.45; color: var(--ink-2); max-width: 52ch; margin-top: 22px; }
.ph { padding: 28px 0 32px; margin-bottom: 24px; border-bottom: 0; }
.ph-k { display: inline-flex; align-items: center; gap: 8px; padding: 4px 13px 4px 4px; border: 1px solid var(--hair); border-radius: 999px; background: var(--card); font-size: var(--t-sm); font-weight: 500; letter-spacing: 0; text-transform: none; color: var(--ink-2); }
.ph-k { padding: 5px 14px; gap: 7px; flex-wrap: wrap; }
.ph-trail a { color: var(--muted); text-decoration: none; }
.ph-trail a:hover { color: var(--cobalt-ink); }
.ph-trail span { color: var(--muted); }
.ph-trail .ph-s { color: var(--muted); opacity: .55; }
.ph-trail b { color: var(--ink); font-weight: 600; }
.ph-f { color: var(--muted); font-size: var(--t-sm); margin-right: 6px; }
.ph-t { margin-top: 18px; font-size: clamp(38px, 4.8vw, 60px); line-height: 1.02; font-weight: 700; letter-spacing: -.045em; }
.ph-d { margin-top: 18px; font-size: clamp(18px, 1.7vw, 21px); line-height: 1.5; max-width: 60ch; }
.h-display { font-size: clamp(36px, 4.4vw, 56px); line-height: 1.04; font-weight: 700; letter-spacing: -.042em; }
.h-display.long { font-size: clamp(30px, 3.4vw, 42px); line-height: 1.1; letter-spacing: -.035em; }
.prose h2 { font-size: clamp(22px, 2vw, 26px); font-weight: 700; letter-spacing: -.028em; }
.sec { margin-top: 104px; }
.sec-h { margin-bottom: 14px; }
.sec-h h2 { font-size: clamp(28px, 3vw, 40px); line-height: 1.08; font-weight: 700; letter-spacing: -.04em; }
.sec-p { margin: 0 0 28px; max-width: 60ch; font-size: var(--t-body); line-height: 1.55; color: var(--ink-2); }
.sec-a { display: inline-flex; align-items: center; height: 36px; padding: 0 16px; border: 1px solid var(--hair); border-radius: 999px; background: var(--card); color: var(--ink); font-weight: 500; }
.sec-a:hover { border-color: var(--rule-2); color: var(--ink); }

/* The six sections: separate tiles, each with its drawing. */
.lad { gap: 12px; margin-top: 44px; border: 0; border-radius: 0; background: transparent; overflow: visible; }
a.lad-s, a.lad-s:first-child { gap: 6px; padding: 20px 20px 22px; border: 1px solid var(--hair); border-radius: 16px; background: var(--card); }
a.lad-s:hover { background: var(--card); border-color: var(--rule-2); }
.lad-i { align-self: flex-start; display: inline-grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; letter-spacing: 0; background: var(--cobalt-soft); color: var(--cobalt-ink); }
a.lad-s:nth-child(2) .lad-i { background: var(--violet-bg); color: var(--violet-ink); }
a.lad-s:nth-child(3) .lad-i { background: var(--green-bg); color: var(--green-ink); }
a.lad-s:nth-child(4) .lad-i { background: var(--clay-bg); color: var(--clay-ink); }
a.lad-s:nth-child(5) .lad-i { background: var(--tint); color: var(--ink); }
a.lad-s:nth-child(6) .lad-i { background: var(--red-wash); color: var(--red-ink); }
.lad-t { margin-top: 16px; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.025em; }

/* Cards on the grey ground: white, the figure set in as a plate. */
.grid3, .th-grid { gap: 16px; }
a.card.fc { border-radius: 18px; }
a.card.fc:hover, a.card.tw:hover { border-color: var(--rule-2); }
a.card.fc .fc-fig { margin: 8px 8px 0; border: 0; border-radius: 12px; background-color: var(--fig-2); }
.fc-b { padding: 22px 24px 22px; }
.fc-t { font-size: clamp(20px, 1.7vw, 23px); font-weight: 700; letter-spacing: -.03em; }
.fc-h { margin-top: 10px; }
.fc-way { margin-top: 16px; padding: 12px 14px; border-radius: 12px; background: var(--tint-3); }
.fc-f { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: auto; padding-top: 22px; font-size: var(--t-sm); color: var(--muted); }
a.card.tw { border-radius: 18px; padding: 30px 28px 26px; }
.tw-w { font-weight: 700; letter-spacing: -.045em; }
.wgrid, .wcol, .topics-card, a.open-line, .rows { border-radius: 18px; }
.er-t { font-weight: 600; letter-spacing: -.018em; }

/* The McLuhan series: one coloured panel, its papers in a white inset. */
.ser { padding: 8px; border: 0; border-radius: 22px; background: linear-gradient(135deg, var(--series-a), var(--series-b)); }
.ser-head { padding: 38px 36px 32px; background: transparent; border: 0; }
.ser-h, .sec .ser-h { font-size: clamp(26px, 3vw, 40px); line-height: 1.08; font-weight: 700; letter-spacing: -.04em; max-width: 24ch; color: var(--on-panel); }
.ser-p { max-width: 60ch; font-size: var(--t-body); color: var(--on-panel); opacity: .82; }
.ser-list { border-radius: 16px; background: var(--card); overflow: hidden; }
.ser-t { font-weight: 600; }
.ser-foot { padding: 16px 28px 12px; border: 0; color: var(--on-panel); opacity: .78; }

/* Follow along: the one dark panel. */
.checkable { margin-top: 104px; padding: 44px 48px; border-radius: 22px; background: var(--panel); }
.checkable-l { font-size: var(--t-body); color: var(--on-panel-2); }
.checkable-l strong { margin-bottom: 12px; font-size: clamp(28px, 3vw, 40px); line-height: 1.06; font-weight: 700; letter-spacing: -.04em; color: var(--on-panel); }
.ck-p { margin: 0; font-size: var(--t-ui); line-height: 1.5; color: var(--on-panel-2); }
.ck-p strong { font-weight: 600; color: var(--on-panel); }
.checkable .form-row { gap: 8px; }
.ck-f { height: 44px; border-radius: 10px; border: 1px solid var(--on-panel-line); background: var(--on-panel-line); color: var(--on-panel); font-size: var(--t-ui); }
.ck-f::placeholder { color: var(--on-panel-2); }
.btn.ck-b { height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: var(--on-panel); color: var(--panel); font-weight: 600; }
.btn.ck-b:hover { background: var(--on-panel); color: var(--panel); opacity: .88; }
.ck-l { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: var(--t-ui); }
.ck-l a { color: var(--on-panel-2); text-decoration: underline; text-decoration-color: var(--on-panel-line); text-underline-offset: 3px; }
.ck-l a:hover { color: var(--on-panel); }

/* A short version: a quieter label, a heavier first line. */
.glance { padding: 22px 24px 20px; border-color: var(--hair); border-radius: 16px; }
.gl-l { font-size: var(--t-sm); letter-spacing: 0; text-transform: none; color: var(--muted); }
.gl-w { font-weight: 700; letter-spacing: -.025em; }
.gl-fig { display: flex; justify-content: center; margin: 4px 0 2px; padding: 16px 12px; border-radius: 12px; background-color: var(--fig-2); background-image: radial-gradient(var(--dot) 1px, transparent 1.2px); background-size: 16px 16px; background-position: 8px 8px; }
/* A theory's claim card: the same card as the rest, labels in sentence case. */
.theory-card { padding: 22px 24px; gap: 16px; border-color: var(--hair); border-left: 1px solid var(--hair); border-radius: 16px; }
.tc-l { font-size: var(--t-sm); letter-spacing: 0; text-transform: none; color: var(--muted); }
.tc-row:first-child .tc-l { color: var(--brick); }
.tc-row:first-child p { font-weight: 500; color: var(--ink); }

/* A theory's emblem (2026-11-29, pages/emblems.ts): the rules are written
   once there, with their tokens, and resolved here to the site's variables. */
${emblemRules("site")}
a.card.fc .fc-fig:has(.em) { min-height: 0; padding: 0; background: none; overflow: hidden; }
.gl-fig:has(.em) { flex-direction: column; padding: 0; background: none; overflow: hidden; border: 1px solid var(--hair); }
.gl-dl { display: flex; gap: 6px 16px; justify-content: flex-end; padding: 10px 14px; border-top: 1px solid var(--hair); background: var(--card); font-size: var(--t-sm); }
.gl-dl a { color: var(--cobalt); font-weight: 500; }
.gl-dl a:hover { text-decoration: underline; }
a.pp-term.th { background: var(--cobalt-soft); color: var(--cobalt-ink); }

/* List pages (2026-11-29): the author found rows leaving half the width
   empty. Each row is the title and its line on the left and its facts in a
   column of their own on the right, one to a line; Essays, a shorter list,
   runs in two columns with the facts under each piece. */
.filters { background: var(--card); }
.lib { padding: 0 28px; border-radius: 18px; }
.lib-head { padding: 16px 0; font-size: var(--t-sm); letter-spacing: 0; text-transform: none; color: var(--ink); }
.lib-row { grid-template-columns: minmax(0, 1fr) 240px; gap: 6px 40px; padding: 22px 0; align-items: start; }
.lib-row .er-h { margin-top: 6px; font-size: var(--t-md); max-width: 72ch; }
.lib-t { font-weight: 600; letter-spacing: -.02em; }
.lib-f { display: flex; flex-direction: column; gap: 3px; padding-top: 3px; padding-left: 20px; border-left: 1px solid var(--hair); font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.lib-f .e-kind { font-weight: 600; }
.lib-row:has(.lib-r) { grid-template-columns: minmax(0, 1fr) 240px auto; }
.lib.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 48px; }
.lib.two > .lib-head, .lib.two > .lib-note, .lib.two > .lib-empty, .lib.two > .pager { grid-column: 1 / -1; }
.lib.two .lib-row { grid-template-columns: minmax(0, 1fr); gap: 8px; }
.lib.two .lib-row:nth-last-child(2):nth-child(odd), .lib.two .lib-row:last-child { border-bottom: 0; }
.lib.two .lib-f { flex-direction: row; flex-wrap: wrap; gap: 0 14px; padding: 4px 0 0; border-left: 0; }
@media (max-width: 860px) {
  .lib { padding: 0 18px; }
  .lib.two { grid-template-columns: minmax(0, 1fr); }
  .lib.two .lib-row:nth-last-child(2):nth-child(odd) { border-bottom: 1px solid var(--hair); }
  .lib-row, .lib-row:has(.lib-r) { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .lib-f { flex-direction: row; flex-wrap: wrap; gap: 0 14px; padding: 2px 0 0; border-left: 0; }
}
@media (max-width: 860px) {
  .lad { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  a.lad-s, a.lad-s:first-child { display: flex; padding: 16px 16px 18px; border-top: 1px solid var(--hair); }
  .lad-i, .lad-t, .lad-d { grid-column: auto; grid-row: auto; }
  .lad-i { width: 36px; height: 36px; }
  .lad-t { margin-top: 12px; font-size: var(--t-body); }
  .sec { margin-top: 72px; }
}
@media (max-width: 640px) {
  .mast { padding: 20px 0 0; }
  .ph { padding: 16px 0 22px; }
  .ser { padding: 6px; border-radius: 18px; }
  .ser-head { padding: 24px 20px; }
  .checkable { padding: 28px 22px; border-radius: 18px; }
}

@media print {
  .hd, .ft, .rail, .drail, .panel.email { display: none !important; }
  .main { padding-top: 24px; }
}
/* The reading page, second pass (2026-11-29): what it is above the title,
   a byline under the dek, How it's built as its own panel, and arrows that
   travel with the chip they point to. */
.kline { gap: 4px 14px; }
.byl { display: flex; align-items: center; gap: 12px; margin-top: 22px; }
a.byl-av { flex: 0 0 auto; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-sm); font-weight: 600; letter-spacing: .02em; }
.byl-t { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
a.byl-n { font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.byl-f { font-size: var(--t-sm); color: var(--muted); }
.sv-p { display: inline-flex; align-items: center; gap: 8px; }
.rpage > .bld { margin: 12px 0 0; padding: 20px 24px; border: 1px solid var(--hair); border-radius: 18px; background: var(--card); }
.rpage > .bld summary { gap: 14px; }
.bd-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }
.bd-h b { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.bd-m { font-size: var(--t-sm); color: var(--muted); }
.bd-o { margin-left: auto; font-size: var(--t-sm); font-weight: 500; color: var(--cobalt); }
.bld[open] .bd-o { visibility: hidden; }
.bd-chain { display: flex; flex-wrap: wrap; gap: 8px; line-height: 1.3; }
.bd-c { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px 5px 5px; border-radius: 999px; background: var(--tint); font-size: var(--t-sm); font-weight: 500; color: var(--ink); white-space: nowrap; }
.bd-n { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--card); font-size: var(--t-xs); font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.rpage > .bld .bd-list { margin: 18px 0 0; padding: 16px 0 0 1.4em; border-top: 1px solid var(--hair); }

/* The front page (2026-11-29, the approved "Next Front"): the newest theory
   as one panel, pieces as cards in miniature, the words coined here, and one
   dark panel to follow along. */
.mast .lad { margin-top: 36px; }
a.ft { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 64px; padding: 10px; border: 0; border-radius: 22px; background: var(--ground); color: var(--ink); }
/* The newest theory's cover (2026-12-06): it keeps its own shape, centred
   beside the text, with no backing of its own, so no grey bands show above
   and below it in either theme. */
.ft-fig { flex: 1 1 440px; min-width: 0; align-self: center; display: block; overflow: hidden; border-radius: 14px; background: none; }
.ft-fig svg { display: block; width: 100%; height: auto; border-radius: 14px; }
.ft-say { flex: 1 1 380px; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 14px; padding: 30px 32px; border-radius: 14px; background: var(--card); }
.ft-new { font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
.ft-w { font-size: var(--t-h1); line-height: 1.1; font-weight: 700; letter-spacing: -.03em; color: var(--ink); text-wrap: balance; }
.ft-s { font-size: var(--t-body); line-height: 1.55; color: var(--body); text-wrap: pretty; }
.ft-s b { color: var(--ink); }
a.ft:hover .ft-w { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 6px; }
.mgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 14px; }
a.mc { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 8px; border-radius: 20px; background: var(--ground); color: var(--ink); }
.mc-f { display: flex; flex-direction: column; justify-content: center; min-height: 160px; padding: 18px; border-radius: 13px; }
.mc-f.w-blue { background: linear-gradient(135deg, var(--em-blue-a), var(--em-blue-b)); }
.mc-f.w-teal { background: linear-gradient(135deg, var(--em-teal-a), var(--em-teal-b)); }
.mc-f.w-violet { background: linear-gradient(135deg, var(--em-violet-a), var(--em-violet-b)); }
.mc-f.w-rose { background: linear-gradient(135deg, var(--em-rose-a), var(--em-rose-b)); }
.mc-f .sv-f { font-size: var(--t-sm); gap: 7px; }
.mc-f .sv-c { background: var(--card); }
.mc-f .sv-c.open { background: none; }
.mc-draw { display: flex; justify-content: center; }
.mc-draw svg { display: block; width: 100%; max-width: 420px; height: auto; }
.mc-b { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 18px 20px 20px; border-radius: 13px; background: var(--card); }
.mc-k { font-size: var(--t-sm); color: var(--muted); }
.mc-k b { font-weight: 600; color: var(--cobalt-ink); }
.mc-w { font-size: var(--t-lg); line-height: 1.2; font-weight: 700; letter-spacing: -.02em; color: var(--ink); }
.mc-t { font-size: var(--t-ui); line-height: 1.45; color: var(--muted); }
.mc-s { font-size: var(--t-md); line-height: 1.5; color: var(--body); }
a.mc:hover .mc-w { color: var(--cobalt); }
.wds { display: flex; flex-wrap: wrap; gap: 10px; }
a.wd { flex: 1 1 220px; min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 16px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
a.wd { flex-direction: row; align-items: flex-start; gap: 14px; }
.wd-t { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
a.wd b { font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; color: var(--ink); }
a.wd span { font-size: var(--t-ui); line-height: 1.4; color: var(--muted); }
a.wd.q b { color: var(--cobalt-ink); }
a.wd:hover b { color: var(--cobalt); }
.fl { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 18px 32px; margin: 104px 0 24px; padding: 32px 36px; border-radius: 22px; background: var(--panel); }
.fl-l { display: flex; flex-direction: column; gap: 6px; max-width: 60ch; }
.fl-l b { font-size: var(--t-xl); font-weight: 700; letter-spacing: -.02em; color: var(--on-panel); }
.fl-l span { font-size: var(--t-md); line-height: 1.5; color: var(--on-panel-2); }
.fl-f { display: flex; flex-wrap: wrap; gap: 8px; flex: 0 1 440px; min-width: 0; }
.fl-f input { flex: 1 1 220px; min-width: 0; padding: 12px 14px; border: 1px solid var(--on-panel-line); border-radius: 12px; background: var(--on-panel-line); color: var(--on-panel); font: inherit; font-size: var(--t-md); }
.fl-f input::placeholder { color: var(--on-panel-2); }
.fl-f input:focus { outline: 2px solid var(--halo); outline-offset: 1px; }
.fl-f button { padding: 12px 20px; border: 0; border-radius: 12px; background: var(--on-panel); color: var(--panel); font: inherit; font-size: var(--t-md); font-weight: 600; cursor: pointer; }
@media (max-width: 560px) { .ft-say { padding: 22px; } .fl { padding: 26px 22px; } }

/* Entries (2026-11-29, docs/blackbox/BUILD-PLAN.md section 2): the one unit
   every list draws, in three densities — a card, a lead and a row — each
   with its cover (site/pages/covers.ts). The covers keep their own grounds
   in dark mode: they are pictures. */
/* A list row's cover (2026-11-29): the piece's chart as a thumbnail. */
.lib-c { display: block; width: 168px; aspect-ratio: 16 / 10; border-radius: 9px; overflow: hidden; outline: 1px solid var(--hair); outline-offset: -1px; }
.lib-c svg { display: block; width: 100%; height: 100%; }
.lib-row.has-c { grid-template-columns: 168px minmax(0, 1fr) 240px; gap: 6px 24px; }
.lib-row.has-c:has(.lib-r) { grid-template-columns: 168px minmax(0, 1fr) 240px auto; }
.lib.two .lib-row.has-c { grid-template-columns: 132px minmax(0, 1fr); gap: 4px 18px; }
.lib.two .lib-row.has-c .lib-c { width: 132px; grid-row: span 2; }
@media (max-width: 760px) {
  .lib-row.has-c, .lib.two .lib-row.has-c { grid-template-columns: 104px minmax(0, 1fr); gap: 4px 14px; }
  .lib-row.has-c .lib-c { width: 104px; grid-row: span 2; border-radius: 7px; }
}
/* The short version's chart: the cover whole, on its own ground. */
.sv-fig.sv-cover { padding: 0; background: #f6f7f8; overflow: hidden; }
.sv-fig.sv-cover svg { display: block; width: 100%; height: auto; }
.ent-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 30px 22px; }
.ent { display: flex; flex-direction: column; gap: 14px; min-width: 0; color: inherit; text-decoration: none; }
.ent-c { display: block; aspect-ratio: 16 / 10; border-radius: 12px; overflow: hidden; outline: 1px solid var(--hair); outline-offset: -1px; }
.ent-c svg { display: block; width: 100%; height: 100%; }
.ent-c img { display: block; width: 100%; height: 100%; object-fit: cover; }
/* A piece's photograph on its own page, with who took it (site/photos.ts). */
.pho-fig { margin: 30px 0 0; }
.pho-fig img { display: block; width: 100%; aspect-ratio: 21 / 9; object-fit: cover; border-radius: 16px; background: var(--tint); }
.pho-fig + .glance { margin-top: 28px; }
/* A piece that opens on its photograph (2026-12-24, pieceHead in
   pages/head.ts): what it is and its title over the photograph's dark foot,
   then the byline beside what the photograph shows, then the dek. The foot
   is the words' own background, so a title of any length sits on it. */
.rp-hero { position: relative; display: flex; align-items: flex-end; min-height: clamp(320px, 40vw, 500px); border-radius: 20px; overflow: hidden; background: #0b0c0f; isolation: isolate; }
.rp-hero > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }
.rp-hero-b { width: 100%; padding: 120px 36px 32px; background: linear-gradient(180deg, rgba(8, 10, 14, 0) 0, rgba(8, 10, 14, .6) 104px, rgba(8, 10, 14, .9) 100%); }
.rp-hero-b .kline, .rp-hero-b .kline a, .rp-hero-b .kline span, .rp-hero-b .kline .ktag { color: rgba(255, 255, 255, .86); }
.rp-hero-b .kline b, .rp-hero-b .kline .kser, .rp-hero-b .kline a:hover { color: #fff; }
.rp-head .rp-hero-b .h-display { margin: 10px 0 0; max-width: 22ch; color: #fff; }
.rp-head .rp-hero-b .h-display.long { max-width: 36ch; }
.rp-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 32px; margin-top: 16px; }
.rp-meta .byl { margin-top: 0; }
.rp-cap { margin: 0; max-width: 56ch; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); text-align: right; }
.rp-cap a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
.rp-cap a:hover { color: var(--ink); }
.rp-pho .dek { margin-top: 26px; }
.rp-pho + .summary, .rp-pho + .inv-note, .rp-pho + .figs { margin-top: 28px; }
.rp-meta > .rp-cap:only-child { text-align: left; }
.rp-paper { max-width: 1064px; margin-bottom: 34px; }
@media (max-width: 640px) {
  .rp-hero { min-height: 300px; border-radius: 14px; }
  .rp-hero-b { padding: 132px 18px 20px; background: linear-gradient(180deg, rgba(8, 10, 14, 0) 0, rgba(8, 10, 14, .58) 118px, rgba(8, 10, 14, .9) 100%); }
  .rp-head .rp-hero-b .h-display.long { font-size: 25px; line-height: 1.14; letter-spacing: -.03em; }
  .rp-cap { text-align: left; }
  .rp-pho .dek { margin-top: 20px; }
}
/* The short version with no drawing beside it: the page opens on a
   photograph, so the panel is its words across the full width. A method's
   formula is a row of steps with an arrow between, and its rows stand side
   by side. */
.glance.short > .sv-say:only-child { flex-basis: 100%; }
.glance.short > .sv-say:only-child > .sv-w, .glance.short > .sv-say:only-child > .gl-s, .glance.short > .sv-say:only-child > .sv-help, .glance.short > .sv-say:only-child > .gl-a { max-width: 74ch; }
.sv-flow { list-style: none; margin: 2px 0 6px; padding: 0; display: grid; grid-template-columns: repeat(var(--c, 4), minmax(0, 1fr)); gap: 10px 28px; }
@media (max-width: 900px) { .sv-flow { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.sv-flow li { position: relative; display: flex; align-items: center; margin: 0; padding: 12px 14px; border-radius: 12px; background: var(--tint); font-size: var(--t-ui); line-height: 1.3; font-weight: 600; color: var(--ink); }
.sv-flow li.open { background: none; outline: 1.5px dashed var(--hint); outline-offset: -1.5px; }
.sv-flow li + li::before { content: "\\2192"; position: absolute; left: -21px; top: 0; bottom: 0; display: flex; align-items: center; font-weight: 400; color: var(--cobalt); }
.glance.short.flow .sv-dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px 30px; }
@media (max-width: 640px) {
  .sv-flow { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .sv-flow li + li { padding-left: 36px; }
  .sv-flow li + li::before { left: 13px; }
}
.pho-fig figcaption { margin-top: 9px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.pho-fig figcaption a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
.pho-fig figcaption a:hover { color: var(--ink); }
@media (max-width: 640px) { .pho-fig { margin-top: 22px; } .pho-fig img { aspect-ratio: 16 / 9; border-radius: 12px; } }
.ent-b { display: flex; flex-direction: column; gap: 6px; padding: 0 2px; min-width: 0; }
/* A card with no photograph (a term, an open question): its words in a
   panel, the title set larger, as tall as the cards beside it. */
.ent.nopic { padding: 22px 22px 20px; border: 1px solid var(--rule); border-radius: 12px; background: var(--card); }
.ent.nopic .ent-b { padding: 0; gap: 8px; }
.ent.nopic .ent-t { font-size: var(--t-xl); line-height: 1.15; letter-spacing: -.025em; }
.ent-k { font-size: var(--t-sm); color: var(--muted); }
.ent-k b { font-weight: 600; color: var(--cobalt-ink); margin-right: 8px; }
.ent-t { font-size: var(--t-read); line-height: 1.25; letter-spacing: -.02em; font-weight: 600; color: var(--ink); text-wrap: balance; }
.ent-s { font-size: var(--t-md); line-height: 1.5; color: var(--body); }
.ent-h { font-size: var(--t-sm); line-height: 1.45; color: var(--body); }
.ent-h b { display: block; font-weight: 600; color: var(--cobalt-ink); }
.ent-d { font-size: var(--t-sm); color: var(--muted); }
.ent:hover .ent-t, .entr:hover .ent-t { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.ent:focus-visible, .entr:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 4px; border-radius: 12px; }
.ent.lead { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 20px 36px; padding: 14px; margin-bottom: 30px; border-radius: 22px; background: var(--card); border: 1px solid var(--rule); }
.ent.lead .ent-c { flex: 1 1 440px; min-width: 0; }
.ent.lead .ent-b { flex: 1 1 340px; gap: 12px; padding: 8px 18px 8px 0; }
.ent.lead .ent-t { font-size: var(--t-h2); line-height: 1.12; letter-spacing: -.03em; font-weight: 700; }
.ent.lead .ent-s { font-size: var(--t-body); }
.entr-list { background: var(--card); border: 1px solid var(--rule); border-radius: 18px; overflow: hidden; }
.entr { display: flex; gap: 10px 22px; align-items: center; padding: 14px 18px; border-top: 1px solid var(--hair); color: inherit; text-decoration: none; }
.entr:first-child { border-top: 0; }
.entr .ent-c { flex: 0 0 168px; border-radius: 9px; }
.entr-u { padding: 0 18px 14px; margin-top: -6px; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.entr-u a { color: var(--cobalt-ink); font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.entr-b { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.entr-b .ent-t { font-size: var(--t-body); }
.entr-f { flex: 0 0 190px; display: flex; flex-direction: column; gap: 2px; font-size: var(--t-sm); color: var(--muted); }
.entr-f b { color: var(--cobalt-ink); font-weight: 600; }
@media (max-width: 720px) {
  .ent.lead { padding: 10px; }
  .ent.lead .ent-b { padding: 4px 8px 10px; }
  .entr { display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: start; gap: 6px 14px; padding: 14px; }
  .entr .ent-c { grid-row: span 2; border-radius: 7px; }
  .entr.nopic { grid-template-columns: minmax(0, 1fr); }
  .entr-u { padding: 0 14px 14px; }
  .entr-f { flex-direction: row; flex-wrap: wrap; gap: 0 10px; }
}

/* ---- Proposals (2026-11-30) ------------------------------------------------
   The front strip holds seven sections: four across on a wide screen. A
   proposal's page sends the reader to its demo in one quiet panel; the demo
   is a worksheet, its form on the left and the results beside it. */
@media (min-width: 861px) { .lad { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
a.lad-s:nth-child(7) .lad-i { background: var(--violet-bg); color: var(--violet-ink); }
a.lad-s:nth-child(6) .lad-i { background: var(--sand-wash); color: var(--ink); }
.pr-demo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 24px; margin: 0 0 32px; padding: 18px 22px; border: 1px solid var(--cobalt-line); border-radius: 14px; background: var(--blue-wash); }
.pr-demo p { margin: 0; }
.pr-demo-l { font-size: var(--t-sm); font-weight: 600; color: var(--cobalt-ink); }
.pr-demo-t { max-width: 56ch; font-size: var(--t-ui); line-height: 1.5; color: var(--ink); }
.td-head { max-width: 760px; margin-bottom: 28px; }
.td-note { margin: 14px 0 0; padding: 10px 14px; border-left: 3px solid var(--brick); background: var(--card); font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.td-note b { color: var(--ink); }
.td-grid { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 24px; align-items: start; }
.td-form, .td-out { padding: 22px 24px; border: 1px solid var(--rule); border-radius: 16px; background: var(--card); }
.td-out { position: sticky; top: 76px; }
.td-tax label, .td-form legend { display: block; margin-bottom: 8px; font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.td-dollar { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); font-size: var(--t-body); }
.td-dollar input { width: 9ch; border: 0; background: transparent; font: inherit; color: var(--ink); font-variant-numeric: tabular-nums; }
.td-dollar input:focus { outline: none; }
.td-dollar:focus-within { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.td-form fieldset { margin: 22px 0 0; padding: 0; border: 0; }
.td-s { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) 2ch; align-items: center; gap: 12px; padding: 7px 0; border-top: 1px solid var(--hair); }
.td-s label { font-size: var(--t-ui); color: var(--ink); }
.td-s input { width: 100%; accent-color: var(--cobalt); }
.td-s output { text-align: right; font-size: var(--t-ui); font-variant-numeric: tabular-nums; color: var(--muted); }
.td-go { display: flex; gap: 8px; margin-top: 18px; }
.td-h { margin: 0 0 14px; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; }
.td-bar { display: flex; gap: 2px; height: 22px; border-radius: 6px; overflow: hidden; }
.td-bar span { flex-basis: 0; min-width: 2px; }
.td-core { background: var(--rule-2); }
.td-floor { background: var(--cobalt-line); }
.td-you { background: var(--cobalt); }
.td-leg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 14px 0 22px; }
.td-leg dt { display: flex; align-items: center; gap: 6px; font-size: var(--t-sm); color: var(--muted); }
.td-leg dd { margin: 4px 0 0; display: flex; flex-direction: column; gap: 2px; }
.td-leg dd b { font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.td-leg dd span { font-size: var(--t-sm); line-height: 1.4; color: var(--ink-2); }
.td-sw { width: 10px; height: 10px; border-radius: 3px; flex: 0 0 auto; }
.td-t { width: 100%; border-collapse: collapse; font-size: var(--t-ui); font-variant-numeric: tabular-nums; }
.td-t caption { text-align: left; margin-bottom: 8px; font-weight: 600; color: var(--ink); }
.td-t th, .td-t td { padding: 8px 6px; border-top: 1px solid var(--hair); text-align: right; vertical-align: top; }
.td-t thead th { font-size: var(--t-sm); font-weight: 500; color: var(--muted); border-top: 0; }
.td-t th[scope="row"], .td-t thead th:first-child { text-align: left; font-weight: 500; color: var(--ink); }
.td-mini { display: block; height: 4px; margin-top: 6px; border-radius: 2px; background: var(--tint); overflow: hidden; }
.td-mini span { display: block; height: 100%; border-radius: 2px; background: var(--cobalt); }
.td-n { margin: 16px 0 0; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.cd-f { display: grid; grid-template-columns: minmax(0, 1fr) 13ch; gap: 4px 12px; align-items: center; padding: 9px 0; border-top: 1px solid var(--hair); }
.cd-f label { font-size: var(--t-ui); color: var(--ink); }
.cd-f input { width: 100%; height: 36px; padding: 0 10px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); font: inherit; font-size: var(--t-ui); color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; }
.cd-f input:focus { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.cd-hint { grid-column: 1 / -1; font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.td-form fieldset + fieldset { margin-top: 18px; }
.cd-pre { margin: 14px 0 0; font-size: var(--t-sm); color: var(--muted); line-height: 1.6; }
.cd-steps dd span { overflow-wrap: anywhere; }
.td-t tr.cd-hot th, .td-t tr.cd-hot td { color: var(--ink); font-weight: 600; }
.cd-gate { margin: 18px 0 0; padding: 10px 14px; border-left: 3px solid var(--rule-2); background: var(--paper); font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.cd-gate.shut { border-left-color: var(--cobalt); }
.cd-gate b { color: var(--ink); }
.cs-set { display: flex; flex-wrap: wrap; gap: 8px 18px; padding: 10px 0; border-top: 1px solid var(--hair); }
.cs-r { display: inline-flex; align-items: center; gap: 8px; font-size: var(--t-ui); color: var(--ink); }
.cs-r input { accent-color: var(--cobalt); }
.cs-t .cs-p { display: block; font-size: var(--t-sm); color: var(--muted); }
.td-foot { max-width: 760px; margin: 24px 0 0; font-size: var(--t-sm); line-height: 1.55; color: var(--muted); }
/* The tax account (2026-12-22): the line-by-line proposal as four screens. */
.ta-tabs { display: flex; gap: 6px; margin: 0 0 20px; padding: 4px; border: 1px solid var(--rule); border-radius: 14px; background: var(--card); overflow-x: auto; scrollbar-width: none; }
.ta-tabs a { flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; border-radius: 10px; font-size: var(--t-ui); font-weight: 600; color: var(--ink-2); text-decoration: none; white-space: nowrap; }
.ta-tabs a span { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--tint); font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.ta-tabs a:hover { background: var(--tint); }
.ta-tabs a[aria-current] { background: var(--ink); color: var(--on-ink); }
.ta-tabs a[aria-current] span { background: var(--on-ink); color: var(--ink); }
.ta-grid { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); }
.ta-out { position: static; }
.ta-one .ta-out { max-width: 880px; }
.ta-form { position: sticky; top: 76px; }
.ta-field { display: grid; gap: 6px; padding: 12px 0; border-top: 1px solid var(--hair); }
.ta-field:first-of-type { border-top: 0; padding-top: 0; }
.ta-field label { font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.ta-field small { font-size: var(--t-sm); color: var(--muted); }
.ta-field .td-dollar input { width: 11ch; }
.ta-levels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ta-level { padding: 16px 18px; border: 1px solid var(--rule); border-radius: 14px; background: var(--paper); }
.ta-level.ta-wide { grid-column: 1 / -1; }
.ta-level h3 { margin: 0; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.ta-big { margin: 4px 0 12px; font-size: var(--t-xl); font-weight: 700; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.ta-empty p { margin: 8px 0 0; font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
.ta-fine { margin: 10px 0 0; font-size: var(--t-sm); line-height: 1.45; color: var(--muted); }
.ta-split { margin: 0; }
.ta-split div { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); }
.ta-split dt { color: var(--ink-2); }
.ta-split dd { margin: 0; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.ta-leg { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 14px 0 0; }
.ta-leg dt { display: flex; align-items: center; gap: 6px; font-size: var(--t-sm); color: var(--muted); }
.ta-leg dd { margin: 4px 0 0; display: flex; flex-direction: column; gap: 2px; }
.ta-leg dd b { font-size: var(--t-md); font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.ta-leg dd span { font-size: var(--t-sm); line-height: 1.4; color: var(--ink-2); }
.ta-b-law { background: var(--rule-2); }
.ta-b-ess { background: var(--ink-2); }
.ta-b-open { background: var(--cobalt); }
.ta-b-int { background: var(--cobalt-line); }
.ta-h3 { margin: 28px 0 4px; font-size: var(--t-md); font-weight: 700; letter-spacing: -.01em; color: var(--ink); scroll-margin-top: 80px; }
.ta-count { margin: 0 0 12px; font-size: var(--t-ui); color: var(--ink-2); }
.ta-search { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; margin: 0 0 6px; }
.ta-q { flex: 1 1 220px; display: grid; gap: 6px; }
.ta-q span, .ta-sel span { font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
.ta-q input, .ta-sel select, .ta-hh input { width: 100%; height: 40px; padding: 0 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); font: inherit; font-size: var(--t-ui); color: var(--ink); }
.ta-q input:focus, .ta-sel select:focus, .ta-hh input:focus { outline: 2px solid var(--cobalt); outline-offset: 2px; }
.ta-sel { display: grid; gap: 6px; }
.ta-search .btn { height: 40px; }
.ta-list { list-style: none; margin: 8px 0 0; padding: 0; }
.ta-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "what cost" "tag cost"; gap: 4px 16px; padding: 12px 0; border-top: 1px solid var(--hair); }
.ta-what { grid-area: what; display: grid; gap: 2px; min-width: 0; }
.ta-what b { font-size: var(--t-ui); font-weight: 600; line-height: 1.35; color: var(--ink); overflow-wrap: anywhere; }
.ta-what span, .ta-cost span { font-size: var(--t-sm); line-height: 1.4; color: var(--muted); }
.ta-cost { grid-area: cost; display: grid; gap: 2px; align-content: start; text-align: right; font-variant-numeric: tabular-nums; }
.ta-cost b { font-size: var(--t-body); font-weight: 700; color: var(--ink); }
.ta-tag { grid-area: tag; justify-self: start; display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; border: 1px solid var(--rule); font-size: var(--t-sm); color: var(--ink-2); }
.ta-tag.ta-open { border-color: var(--cobalt-line); background: var(--cobalt-soft); color: var(--cobalt-ink); }
.ta-tag.ta-essential { border-color: var(--ink-2); color: var(--ink); }
.ta-pick li { grid-template-areas: "what cost"; align-items: center; }
.ta-add { grid-area: cost; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.ta-pager { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; padding-top: 12px; border-top: 1px solid var(--hair); font-size: var(--t-sm); color: var(--muted); }
.ta-pager span { margin-right: auto; }
.ta-lead { margin-top: 0; }
.ta-modes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 18px 0 0; }
.ta-mode { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 4px 10px; padding: 14px 16px; border: 1px solid var(--rule); border-radius: 14px; background: var(--paper); text-decoration: none; color: var(--ink-2); }
.ta-mode b { font-size: var(--t-ui); font-weight: 600; line-height: 1.3; color: var(--ink); }
.ta-mode b + span { grid-column: 2; font-size: var(--t-sm); line-height: 1.4; }
.ta-radio { width: 18px; height: 18px; margin-top: 1px; border: 2px solid var(--rule-2); border-radius: 50%; }
.ta-mode:hover { border-color: var(--cobalt-line); }
.ta-mode[aria-current] { border-color: var(--cobalt); background: var(--cobalt-soft); }
.ta-mode[aria-current] .ta-radio { border-color: var(--cobalt); background: radial-gradient(circle, var(--cobalt) 0 45%, transparent 50%); }
.ta-pane { margin-top: 18px; padding-top: 2px; }
.ta-meter { margin: 0 0 16px; }
.ta-meter .td-mini { height: 8px; border-radius: 4px; margin: 0 0 8px; }
.ta-meter .td-mini span { border-radius: 4px; }
.ta-meter p { margin: 0; font-size: var(--t-ui); color: var(--ink-2); }
.ta-meter b { color: var(--ink); }
.ta-mine li { grid-template-areas: "what cost" "acts acts"; }
.ta-acts { grid-area: acts; display: flex; flex-wrap: wrap; gap: 6px; }
.ta-if { color: var(--ink-2); }
.ta-what .ta-last { color: var(--cobalt-ink); font-weight: 600; }
.ta-k { display: none; font-weight: 600; color: var(--ink); }
.ta-labels { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 18px 0; }
.ta-labels div { padding: 12px 14px; border: 1px solid var(--rule); border-radius: 12px; background: var(--paper); }
.ta-labels dt { font-size: var(--t-ui); font-weight: 700; color: var(--ink); }
.ta-labels dd { margin: 4px 0 0; font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.ta-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0 0 20px; }
.ta-tiles div { padding: 14px 16px; border-radius: 12px; background: var(--tint); }
.ta-tiles b { display: block; font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; color: var(--ink); }
.ta-tiles span { font-size: var(--t-sm); line-height: 1.45; color: var(--ink-2); }
.ta-ledger th, .ta-ledger td, .ta-debt th, .ta-debt td { text-align: left; }
.ta-ledger td, .ta-debt td { color: var(--ink-2); }
.ta-hh { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 16px 0; }
.ta-hh label { font-size: var(--t-ui); font-weight: 600; color: var(--ink); }
.ta-hh input { width: 8ch; }
.ta-hh .td-dollar input { width: 9ch; height: auto; padding: 0; border: 0; border-radius: 0; background: transparent; }
.ta-hh .td-dollar input:focus { outline: none; }
.ta-modes { margin-top: 4px; }
@media (max-width: 860px) {
  .ta-form { position: static; }
  .ta-leg, .ta-labels { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ta-modes { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 600px) {
  .ta-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ta-pick li { grid-template-columns: minmax(0, 1fr); grid-template-areas: "what" "cost"; }
  .ta-pick .ta-add { justify-content: flex-start; margin-top: 4px; }
  .ta-tabs a { justify-content: flex-start; padding: 0 10px; }
  .ta-levels, .ta-tiles { grid-template-columns: minmax(0, 1fr); }
  .ta-ledger thead { display: none; }
  .ta-ledger tr { display: block; padding: 10px 0; border-top: 1px solid var(--hair); }
  .ta-ledger th, .ta-ledger td { display: block; padding: 2px 0; border: 0; }
  .ta-ledger td:last-child { display: block; }
  .ta-k { display: inline; }
}
@media (max-width: 860px) {
  .td-grid { grid-template-columns: minmax(0, 1fr); }
  .td-out { position: static; }
}
@media (max-width: 600px) {
  .td-form, .td-out { padding: 16px; }
  .td-leg { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .td-t thead th:last-child, .td-t td:last-child { display: none; }
  .td-t.cs-t thead th:last-child, .td-t.cs-t td:last-child { display: table-cell; }
}

/* The listing (2026-12-01, pages/listing.ts): the Library's side filters, the
   section pages' bar, the chosen filters as chips, the list's head line. */
.lst { display: flex; flex-direction: column; gap: 14px; }
.lst.rail-l { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 24px; align-items: start; }
.lst-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.frail { background: var(--card); border: 1px solid var(--hair); border-radius: 14px; padding: 14px 12px; position: sticky; top: 76px; max-height: calc(100vh - 96px); overflow: auto; }
.frail > summary { list-style: none; cursor: pointer; font-size: var(--t-sm); font-weight: 600; color: var(--ink); padding: 2px 6px 8px; }
.frail > summary::-webkit-details-marker { display: none; }
.frail > summary .n { margin-left: 4px; padding: 0 7px; border-radius: 999px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-xs); }
.fgrp { display: flex; flex-direction: column; padding: 8px 0 10px; border-top: 1px solid var(--hair); }
.fgrp:first-child { border-top: 0; padding-top: 0; }
.fh { margin: 4px 6px 6px; font-size: var(--t-xs); font-weight: 600; color: var(--muted); }
.fopt { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 5px 8px; border-radius: 8px; color: var(--ink); font-size: var(--t-sm); text-decoration: none; }
.fopt span:first-child { min-width: 0; }
.fopt .n { color: var(--muted); font-size: var(--t-xs); font-variant-numeric: tabular-nums; }
.fopt:hover { background: var(--press); }
.fopt[aria-current="true"] { background: var(--cobalt-soft); color: var(--cobalt-ink); font-weight: 600; }
.fopt[aria-current="true"] .n { color: var(--cobalt-ink); }
.fopt.sub { padding-left: 22px; color: var(--ink-2); }
.fmore { padding: 5px 8px; font-size: var(--t-sm); color: var(--cobalt-ink); }
.fbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); }
.fbar .seg { margin-top: 0; }
.fbar .seg { max-width: 100%; }
/* The search takes what the first row leaves, and the whole row when it wraps (2026-12-03: on its own row at 340px it sat stranded on the right). */
.fbar .lib-search { flex: 1 1 170px; max-width: none; height: 36px; border-color: var(--hair); }
.fbar .lib-search input { width: 0; }
.frail > summary::after { content: "\\25be"; margin-left: 6px; color: var(--muted); font-size: 11px; }
.fdd { position: relative; }
.fdd > summary { list-style: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid var(--hair); border-radius: 9px; background: var(--card); font-size: var(--t-ui); color: var(--ink-2); white-space: nowrap; }
.fdd > summary::-webkit-details-marker { display: none; }
.fdd > summary::after { content: "\\25be"; color: var(--muted); font-size: 11px; }
.fdd-v { color: var(--ink); font-weight: 600; max-width: 18ch; overflow: hidden; text-overflow: ellipsis; }
.fdd[open] > summary { border-color: var(--cobalt); }
.fdd-p { position: absolute; z-index: 20; top: calc(100% + 6px); left: 0; min-width: 240px; max-height: 360px; overflow: auto; padding: 6px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.applied { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.achip { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 999px; background: var(--cobalt-soft); color: var(--cobalt-ink); font-size: var(--t-sm); font-weight: 500; text-decoration: none; white-space: nowrap; }
.achip:hover { background: var(--press); }
.aclear { font-size: var(--t-sm); color: var(--muted); margin-left: 4px; }
.lst-h { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 4px 0 10px; border-bottom: 1px solid var(--rule); }
.lst-n { font-size: var(--t-sm); font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; margin-right: auto; }
.seg.sm { margin-top: 0; padding: 3px; }
.seg.sm a { height: 28px; padding: 0 10px; font-size: var(--t-sm); }
.lst-note { margin: 0; font-size: var(--t-sm); color: var(--muted); max-width: 70ch; }
.entr-w { position: relative; }
.entr-w .useful { position: absolute; right: 12px; bottom: 10px; }
@media (max-width: 900px) {
  .lst.rail-l { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .frail { position: static; max-height: none; }
}
@media (max-width: 600px) {
  .fdd-p { min-width: 200px; }
  .fbar { padding: 6px; }
}
/* The front page, brought up to the Library (2026-12-02): the Library as the
   eighth tile, rows of cards that scroll sideways on a phone, two collections
   as lists, the fields as tiles, and the ways to follow part of the site. */
a.lad-s.lad-lib, a.lad-s.lad-lib:hover { background: var(--cobalt-soft); border-color: var(--cobalt-line); }
a.lad-s.lad-lib .lad-i { background: var(--card); color: var(--cobalt-ink); }
a.lad-s.lad-lib .lad-t { color: var(--cobalt-ink); }
.sec-a.two { margin-left: 0; }
.hp-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; }
.hp-col { display: flex; flex-direction: column; padding: 26px 28px 14px; border: 1px solid var(--rule); border-radius: 18px; background: var(--card); }
.hp-ch { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.hp-ch h2 { margin: 0; font-size: var(--t-h2); line-height: 1.1; font-weight: 700; letter-spacing: -.03em; color: var(--ink); }
.hp-ch h2 a { color: inherit; }
.hp-cp { margin: 10px 0 16px; max-width: 52ch; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); }
.hp-ul { display: flex; flex-direction: column; }
.hp-li { display: flex; align-items: baseline; justify-content: space-between; gap: 6px 18px; padding: 13px 0; border-top: 1px solid var(--hair); color: var(--ink); }
.hp-lt { min-width: 0; font-weight: 600; line-height: 1.35; letter-spacing: -.01em; text-wrap: pretty; }
.hp-lm { flex: none; font-size: var(--t-sm); color: var(--muted); white-space: nowrap; }
.hp-li:hover .hp-lt { color: var(--cobalt); }
.hp-fs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.hp-f { display: flex; flex-direction: column; gap: 6px; padding: 18px 20px 20px; border: 1px solid var(--hair); border-radius: 16px; background: var(--card); color: var(--ink); }
.hp-f b { font-size: var(--t-lg); font-weight: 700; letter-spacing: -.02em; }
.hp-f span { font-size: var(--t-sm); line-height: 1.5; color: var(--ink-2); }
.hp-f:hover { border-color: var(--rule-2); }
.hp-f:hover b { color: var(--cobalt); }
.hp-f.t { background: var(--tint); }
.fl-k { flex: 1 0 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 18px; border-top: 1px solid var(--on-panel-line); font-size: var(--t-sm); color: var(--on-panel-2); }
.fl-k span { margin-right: 4px; }
.fl-k a { display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border: 1px solid var(--on-panel-line); border-radius: 999px; color: var(--on-panel); }
.fl-k a:hover { background: var(--on-panel-line); }
@media (max-width: 1000px) { .hp-fs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 860px) { .hp-two { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .ent-grid.hp-row { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin: 0 -16px; padding: 0 16px 4px; scroll-padding: 0 16px; }
  .ent-grid.hp-row::-webkit-scrollbar { display: none; }
  .ent-grid.hp-row > .ent { flex: 0 0 84%; scroll-snap-align: start; }
  .hp-col { padding: 22px 20px 10px; }
  .hp-li { flex-direction: column; gap: 3px; }
}
@media (max-width: 520px) { .hp-fs { grid-template-columns: minmax(0, 1fr); } .hp-f { padding: 14px 16px 16px; } }
/* The hero (2026-12-02): the site line beside the signup; the section tiles
   stand lower, in a section of their own. */
.mast.hero { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 32px 56px; align-items: center; padding: 52px 0 12px; }
.hero .mast-h { max-width: 20ch; font-size: clamp(34px, 4.3vw, 56px); line-height: 1.04; }
.hero .mast-p { max-width: 46ch; margin: 22px 0 0; font-size: clamp(17px, 1.6vw, 20px); line-height: 1.5; }
.hero-go { display: flex; flex-wrap: wrap; gap: 8px; margin: 28px 0 0; }
.fl.hero-f { margin: 0; flex-direction: column; align-items: stretch; gap: 18px; padding: 30px 30px 26px; }
.fl.hero-f .fl-f { flex: 0 0 auto; }
.fl.hero-f .fl-k { padding-top: 16px; }
.sec .lad { margin-top: 0; }
@media (max-width: 960px) {
  .mast.hero { grid-template-columns: minmax(0, 1fr); padding: 32px 0 8px; }
  .hero .mast-h { max-width: 22ch; }
}
@media (max-width: 560px) { .fl.hero-f { padding: 24px 22px 22px; } }
/* Reading pages, one style (2026-12-02): methods, probes, terms, open
   questions and terms we use wear the reading top and the brief panel. */
.sv-dl { margin: 0; display: flex; flex-direction: column; gap: 12px; }
.sv-dl dt { margin-bottom: 2px; font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.sv-dl dd { margin: 0; font-size: var(--t-md); line-height: 1.5; color: var(--body); }
.sv-foot { margin: 0; font-size: var(--t-sm); color: var(--muted); }
.sv-foot b { font-weight: 600; color: var(--body); }
.rp-term { display: flex; align-items: center; gap: 18px; margin-top: 14px; }
.rp-term .idea-m { flex: 0 0 auto; margin: 0; }
.rp-term .h-display { margin: 0; }
.rail-cover { border-radius: 14px; overflow: hidden; background: #f6f7f8; }
.rail-cover svg { display: block; width: 100%; height: auto; }
.pfacts div.pf-stack { flex-direction: column; gap: 4px; }
.pfacts div.pf-stack dd { text-align: left; }
.glance.short .gl-s.big { font-size: var(--t-lg); line-height: 1.45; letter-spacing: -.01em; color: var(--ink); }
.sv-fig.sv-cover { background: none; justify-content: flex-start; }
.sv-fig.sv-cover svg { border-radius: 14px; }
.lrows { display: flex; flex-direction: column; }
.col.idea-col { max-width: var(--read); }
.col.idea-col > :first-child { margin-top: 0; }
.rpage .mth-inst { border-left: 1px solid var(--rule); border-radius: 16px; }
@media (max-width: 560px) { .rp-term { gap: 12px; } .rp-term .idea-m { width: 44px; height: 44px; } }

/* Read next (2026-12-02): three pieces under every reading page. */
.rnext { max-width: calc(var(--read) + 72px + var(--rail)); margin-top: 64px; padding-top: 28px; border-top: 1px solid var(--rule); }
.rnext .sec-h { margin-bottom: 18px; }
.rnext .sec-h h2 { font-size: var(--t-h2); letter-spacing: -.03em; }

/* Covers follow the theme (2026-12-02, pages/cover-tokens.ts). */
${coverRules()}
${STUDIO_CSS}
${VIDEO_MAKE_CSS}
${SAY_CSS}
${BRAND_CSS}
/* Lists on a phone (2026-12-22): the first piece sooner. The intro keeps its
   first sentence and the count is said once (above the list). Since
   2026-12-24 a row with a photograph shows it small on the right; a row
   without one is its words alone. */
@media (max-width: 640px) {
  .ph { padding: 18px 0 16px; margin-bottom: 14px; }
  .ph-t { margin-top: 10px; }
  .ph-d { margin-top: 10px; font-size: var(--t-body); }
  .ph-d2 { display: none; }
  .ph-a { margin-top: 12px; }
  .ph-f { display: none; }
  .fbar { margin-bottom: 10px; }
  .lst-h { margin-bottom: 8px; }
  .entr { grid-template-columns: minmax(0, 1fr) 104px; gap: 6px 14px; padding: 14px 16px; }
  .entr .ent-c { grid-column: 2; grid-row: 1; aspect-ratio: 1 / 1; }
  .entr-b { grid-column: 1; grid-row: 1; }
  .entr-f { grid-column: 1 / -1; }
  .entr.nopic { grid-template-columns: minmax(0, 1fr); }
  .entr-u { padding: 0 16px 14px; }
  .entr-b .ent-s { font-size: var(--t-ui); line-height: 1.5; color: var(--ink-2); }
}
${FRONT_CSS}
${GRAPHICS_CSS}
${RECORDS_CSS}
${SOURCES_CSS}
${SOURCES_ADMIN_CSS}
${PIPELINE_CSS}
${YT_INSIGHTS_CSS}
${EVENTS_CSS}
.rail-cover { background: var(--cv-card); }

/* Wide tables and reference lists (2026-12-02). A table of five or more
   columns takes the side column's width on a wide screen; the contents
   list steps aside while it passes (site.js), or is covered without it. */
@media (min-width: 1180px) {
  .rr > .col .tbl.wide { position: relative; z-index: 2; width: calc(100% + 72px + var(--rail)); }
  .rr > .col .tbl.wide table { font-size: var(--t-md); }
  .rail-sticky { transition: opacity .15s; }
  .rail-sticky.aside { opacity: 0; pointer-events: none; }
}
.prose ol.srcs { padding-left: 28px; font-size: var(--t-ui); line-height: 1.55; color: var(--ink-2); }
.prose ol.srcs li { margin: 0 0 9px; }
.rpage .ev-n { font-size: var(--t-ui); }
.rpage .ev-f { font-size: var(--t-sm); }
@media (prefers-reduced-motion: reduce) { .rail-sticky { transition: none; } }

/* Plain words in place of leftover colours (2026-12-02): the links at the
   end of a piece, the fields on Follow and Search, counts and labels. */
.based a, .src-pill { padding: 0; border-radius: 0; background: none; color: var(--ink); font-weight: 500; text-decoration: underline; text-decoration-color: var(--rule-2); text-underline-offset: 3px; }
.based a:hover, .src-pill:hover { background: none; color: var(--cobalt); text-decoration-color: currentColor; }
.src-list .src-pill { padding: 0; }
.src-list { gap: 10px; }
.f-tn { font-size: var(--t-md); font-weight: 600; color: var(--ink); }
.f-topic input:checked + .f-box, .f-topics:has([data-everything]:checked) .f-box { background: var(--cobalt); border-color: var(--cobalt); }
.f-pk { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: var(--t-sm); color: var(--muted); }
.f-pk b, .s-meta b { font-weight: 600; color: var(--cobalt-ink); }
.s-meta { font-size: var(--t-sm); line-height: 1.5; color: var(--muted); }
a.facet { border-color: var(--hair); background: var(--card); color: var(--ink-2); }
a.facet[aria-pressed="true"] { border-color: var(--ink); background: var(--ink); color: var(--paper); }
a.facet:hover { filter: none; border-color: var(--rule-2); color: var(--ink); }
a.facet[aria-pressed="true"]:hover { color: var(--paper); }
.thread-s, .series-n, .objection-k { font-size: var(--t-sm); font-weight: 600; color: var(--muted); }
.objection-k { color: var(--brick); }

/* Follow in the top bar, and the not-found page (2026-12-02). */
.hd-follow { flex: none; display: inline-flex; align-items: center; height: 34px; padding: 0 14px; border-radius: 10px; background: var(--ink); color: var(--paper); font-size: var(--t-sm); font-weight: 600; }
.hd-follow:hover { background: var(--cobalt); color: #fff; }
.hd-follow[aria-current="page"] { background: var(--tint); color: var(--ink); }
@media (max-width: 520px) { .hd-follow { padding: 0 11px; } }
.nf { max-width: 720px; padding: 48px 0 8px; }
.nf-p { margin: 0 0 22px; font-size: var(--t-body); line-height: 1.6; color: var(--body); }
.nf-s { display: flex; gap: 8px; max-width: 520px; }
.nf-s .field { flex: 1 1 auto; min-width: 0; }
.nf-w { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.nf-ref { margin: 28px 0 0; font-size: var(--t-sm); color: var(--muted); }
.nf-ref code { font-size: inherit; }

/* Embeds (2026-12-02, site/embed.ts): the control under a table or chart,
   and the page an embed's iframe shows. */
.tbl-dl, .fig-dl { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 18px; }
.fig-dl { margin: -6px 0 22px; font-size: var(--t-sm); }
.emb { flex: 1 1 auto; min-width: 0; }
.emb > summary { display: inline; cursor: pointer; color: var(--cobalt); list-style: none; }
.emb > summary::-webkit-details-marker { display: none; }
.emb > summary:hover { text-decoration: underline; }
.emb[open] { flex-basis: 100%; }
.emb-in { margin-top: 10px; padding: 14px; border: 1px solid var(--hair); border-radius: 12px; background: var(--card); }
.emb-n { margin: 0 0 8px; font-size: var(--t-sm); color: var(--muted); }
.emb-code { display: block; width: 100%; margin: 0 0 10px; padding: 10px 12px; border: 1px solid var(--hair); border-radius: 8px; background: var(--paper); color: var(--ink-2); font: var(--t-xs)/1.5 var(--mono); resize: vertical; }
html.embed, body.embed { margin: 0; background: #fff; }
.emb-page { max-width: none; padding: 16px 18px 12px; }
.emb-page .tbl, .emb-page .chart { margin: 0 0 12px; }
.emb-credit { margin: 0; font-size: var(--t-xs); color: var(--muted); }
.emb-credit a { color: var(--ink-2); text-decoration: underline; text-underline-offset: 2px; }

/* Send it out (/admin/share): accounts, then one card per new piece. */
.sh-accs { list-style: none; margin: 0 0 12px; padding: 0; }
.sh-acc { display: flex; align-items: flex-start; gap: 12px; padding: 10px 0; border-top: 1px solid var(--hair); font-size: var(--t-ui); line-height: 1.5; }
.sh-acc:first-child { border-top: 0; padding-top: 0; }
.sh-acc-n { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.sh-acc form { margin: 0; }
.sh-con { flex: 1 1 auto; min-width: 0; }
.sh-con summary { cursor: pointer; list-style: none; }
.sh-con summary::-webkit-details-marker { display: none; }
.sh-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.sh-con[open] summary { margin-bottom: 10px; }
.sh-p { margin: 0 0 16px; padding: 18px 20px; border: 1px solid var(--hair); border-radius: 14px; background: var(--card); scroll-margin-top: 80px; }
.sh-k { font-size: var(--t-sm); color: var(--muted); }
.sh-t { margin: 2px 0 12px; font-size: var(--t-body); font-weight: 600; line-height: 1.35; }
.sh-t a { color: var(--ink); text-decoration: none; }
.sh-t a:hover { text-decoration: underline; }
.sh-f { margin: 0; }
.sh-l { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin: 0 0 6px; font-size: var(--t-sm); color: var(--ink-2); }
.sh-c { color: var(--muted); font-variant-numeric: tabular-nums; }
.sh-c.over { color: var(--brick); font-weight: 600; }
.sh-f textarea { display: block; width: 100%; box-sizing: border-box; font: inherit; font-size: var(--t-ui); line-height: 1.5; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 10px; background: var(--paper); color: var(--ink); resize: vertical; }
.sh-f textarea:focus { outline: 2px solid var(--cobalt); outline-offset: 1px; }
.sh-row, .sh-open { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 10px 0 0; }
.sh-open { padding-top: 12px; border-top: 1px solid var(--hair); margin-top: 14px; }
.sh-open-l { font-size: var(--t-sm); color: var(--muted); margin-right: 4px; }
.sh-was { list-style: none; margin: 10px 0 0; padding: 0; font-size: var(--t-sm); color: var(--green-ink); }
.sh-long { margin: 12px 0 0; font-size: var(--t-sm); }
.sh-long summary { cursor: pointer; color: var(--ink-2); }
.sh-pre { margin: 10px 0; padding: 12px 14px; border-radius: 10px; background: var(--tint); color: var(--ink); font: inherit; font-size: var(--t-ui); line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.sh-done { margin: 12px 0 0; }
.sh-more { margin: 0 0 24px; }
.sh-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 28px 0 10px; }
.sh-head .cl-h { margin: 0; }
.sh-head form { margin: 0; }
.sh-sent { margin: 28px 0 0; font-size: var(--t-ui); }
.sh-sent summary { cursor: pointer; font-weight: 600; }
.sh-sent-l { list-style: none; margin: 10px 0 0; padding: 0; }
.sh-sent-l li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--hair); }
.sh-sent-l form { margin: 0; flex: none; }
`;

let hash = "";
/** Content hash for cache-busting /site.css?v=. */
export function siteStylesHash(): string {
  if (hash) return hash;
  let h = 5381;
  for (let i = 0; i < SITE_CSS.length; i++) h = ((h << 5) + h + SITE_CSS.charCodeAt(i)) | 0;
  hash = (h >>> 0).toString(36);
  return hash;
}
