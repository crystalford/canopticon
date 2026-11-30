// The demo for the proposal "Choose where your tax goes" (2026-11-30): a
// worksheet, clearly a concept and not a government form. Enter a federal tax
// amount, see the part that pays for the fixed core, and split the directed
// share between ten areas. It works as a plain form (the server does the
// arithmetic from the query); /site.js only redraws the results as a slider
// moves, from the same server answer. Nothing entered is kept.
//
// The figures are the federal government's 2024–25 spending (Annual Financial
// Report, Table 5), as the proposal sets them out: $547.3 billion in all,
// $309.7 billion in the fixed core, $237.6 billion in direct program spending,
// of which 20% follows taxpayers' choices above an 80% floor.

import { esc, shell } from "../layout";
import { kindLine } from "./head";

export const TAX_DEMO_SLUG = "choose-where-your-tax-goes";
const ROUTE = `/proposals/${TAX_DEMO_SLUG}/demo`;

const TOTAL = 547.3;
const CORE = 309.7;
const DIRECT = 237.6;
const CHOSEN = 0.2;
/** The directed pool, in dollars: a fifth of direct program spending. */
const POOL = DIRECT * CHOSEN * 1e9;

export const AREAS: ReadonlyArray<readonly [string, string]> = [
  ["defence", "Defence"],
  ["health", "Health research"],
  ["housing", "Housing"],
  ["indigenous", "Indigenous services"],
  ["transit", "Transit and infrastructure"],
  ["environment", "Environment"],
  ["science", "Science"],
  ["aid", "Foreign aid"],
  ["policing", "Policing and borders"],
  ["admin", "Public administration"],
];

export interface TaxSplit {
  tax: number;
  core: number;
  floor: number;
  directed: number;
  /** Each area's points (0–10) and its share of the directed part. */
  areas: Array<{ key: string; label: string; points: number; share: number }>;
  chose: boolean;
}

/** The arithmetic, from the query: amounts a reader typed, clamped. */
export function taxSplit(q: Record<string, string | undefined>): TaxSplit {
  const raw = Number(String(q.tax ?? "10000").replace(/[$,\s]/g, ""));
  const tax = Number.isFinite(raw) ? Math.min(Math.max(Math.round(raw), 0), 10_000_000) : 10_000;
  const points = AREAS.map(([key]) => {
    const n = Number.parseInt(String(q[key] ?? "5"), 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), 10) : 5;
  });
  const sum = points.reduce((a, b) => a + b, 0);
  const direct = (tax * DIRECT) / TOTAL;
  return {
    tax,
    core: (tax * CORE) / TOTAL,
    floor: direct * (1 - CHOSEN),
    directed: direct * CHOSEN,
    areas: AREAS.map(([key, label], i) => ({
      key,
      label,
      points: points[i] ?? 0,
      share: sum ? (points[i] ?? 0) / sum : 0,
    })),
    chose: sum > 0,
  };
}

/** Dollars as a reader says them: $868, $868 million, $4.1 billion. */
export function money(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e11 ? 0 : 1)} billion`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)} million`;
  return `$${Math.round(n).toLocaleString("en-CA")}`;
}

const pct = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`;

/** If every taxpayer chose this way: the largest areas by name, only where
 *  they stand above the rest (a tie is not a ranking). */
export function nationally(s: TaxSplit): string {
  const on = s.areas.filter((a) => a.share > 0).sort((x, y) => y.share - x.share);
  const top = on[0];
  if (!top) return "";
  const pool = money(POOL);
  if (on.length === 1)
    return `<p class="td-n">If every taxpayer chose this way, the whole ${pool} pool would go to ${top.label.toLowerCase()}, on top of each area's floor.</p>`;
  let k = 0;
  for (let n = Math.min(3, on.length - 1); n >= 1; n--)
    if ((on[n - 1]?.share ?? 0) > (on[n]?.share ?? 0)) {
      k = n;
      break;
    }
  if (!k) {
    const each = money(POOL * top.share);
    return `<p class="td-n">If every taxpayer chose this way, the ${pool} pool would be split evenly, ${each} to each of the ${on.length} areas you weighted, on top of each area's floor.</p>`;
  }
  const named = on
    .slice(0, k)
    .map((a) => `${money(POOL * a.share)} to ${a.label.toLowerCase()}`)
    .join(", ");
  return `<p class="td-n">If every taxpayer chose this way, the ${pool} pool would go ${named}, and the rest to the other areas, on top of each area's floor.</p>`;
}

/** The results: where this tax goes, then the directed part by area. */
function results(s: TaxSplit): string {
  const parts: Array<[string, string, number, string]> = [
    ["td-core", "Fixed core", s.core, "debt interest, provincial transfers, promised benefits"],
    ["td-floor", "Departments, at Parliament's floor", s.floor, "80% of each area's budget"],
    ["td-you", "Your directed share", s.directed, "split as you choose"],
  ];
  const bar = `<div class="td-bar" role="img" aria-label="${esc(
    parts.map(([, l, v]) => `${l} ${money(v)}`).join(", "),
  )}">${parts
    .map(
      ([cls, , v]) =>
        `<span class="${cls}" style="flex-grow:${s.tax ? (v / s.tax).toFixed(4) : 1}"></span>`,
    )
    .join("")}</div>`;
  const legend = `<dl class="td-leg">${parts
    .map(
      ([cls, l, v, what]) =>
        `<div><dt><span class="td-sw ${cls}" aria-hidden="true"></span>${esc(l)}</dt><dd><b>${money(v)}</b><span>${esc(what)}</span></dd></div>`,
    )
    .join("")}</dl>`;
  const split = s.chose
    ? `<table class="td-t"><caption>Your directed share of ${money(s.directed)}, by area</caption><thead><tr><th scope="col">Area</th><th scope="col">Share</th><th scope="col">From you</th><th scope="col">From a million people choosing the same</th></tr></thead><tbody>${s.areas
        .map(
          (a) =>
            `<tr><th scope="row">${esc(a.label)}<span class="td-mini" aria-hidden="true"><span style="width:${(a.share * 100).toFixed(1)}%"></span></span></th><td>${pct(a.share)}</td><td>${money(s.directed * a.share)}</td><td>${money(s.directed * a.share * 1e6)}</td></tr>`,
        )
        .join("")}</tbody></table>
${nationally(s)}`
    : `<p class="td-n">With every area at zero, your share follows Parliament's budget, as it would for anyone who does not choose.</p>`;
  return `<h2 class="td-h">Your ${money(s.tax)} of federal income tax</h2>${bar}${legend}${split}`;
}

export function renderTaxDemo(
  q: Record<string, string | undefined>,
  opts: { signedIn?: boolean } = {},
): string {
  const s = taxSplit(q);
  const sliders = s.areas
    .map(
      (a) =>
        `<div class="td-s"><label for="td-${a.key}">${esc(a.label)}</label><input type="range" id="td-${a.key}" name="${a.key}" min="0" max="10" step="1" value="${a.points}" /><output for="td-${a.key}">${a.points}</output></div>`,
    )
    .join("");
  const form = `<form class="td-form" method="get" action="${ROUTE}" data-live>
<div class="td-tax"><label for="td-tax">Federal income tax you paid</label><span class="td-dollar"><span aria-hidden="true">$</span><input type="number" id="td-tax" name="tax" min="0" max="10000000" step="1" inputmode="numeric" value="${s.tax}" /></span></div>
<fieldset><legend>How much weight each area gets, from 0 to 10</legend>${sliders}</fieldset>
<div class="td-go"><button type="submit" class="btn primary" data-demo-go>Show my split</button><a class="btn quiet" href="${ROUTE}">Reset</a></div>
</form>`;
  const body = `<div class="td">
<header class="td-head">${kindLine("Demo", { href: `/proposals/${TAX_DEMO_SLUG}`, name: "Choose where your tax goes" })}
<h1 class="h-display">Directed share worksheet</h1>
<p class="dek">A worksheet for the proposal <a class="ulink" href="/proposals/${TAX_DEMO_SLUG}">Choose where your tax goes</a>. Enter a federal tax amount and give each area a weight; the worksheet shows the part that stays fixed and how your directed share would be split.</p>
<p class="td-note"><b>A concept, not a government form.</b> No such system exists. The amounts use the federal government's 2024–25 spending, and nothing you enter is kept.</p>
</header>
<div class="td-grid">${form}<section class="td-out" data-demo-out aria-live="polite" aria-label="Where your tax goes">${results(s)}</section></div>
<p class="td-foot">How it is worked out: your tax is divided in the same proportions as federal spending in 2024–25 (fixed core ${CORE} of ${TOTAL} billion dollars, direct programs ${DIRECT}). A fifth of the direct-program part is your directed share, split by your weights. This treats income tax as paying for all spending in proportion, a simplification. <a href="/proposals/${TAX_DEMO_SLUG}#how-would-it-work-in-canada">The proposal sets out the figures and their source.</a></p>
</div>`;
  return shell({
    title: "Directed share worksheet: a demo",
    description:
      "A worksheet for the proposal Choose where your tax goes: enter a federal tax amount, see the part that stays fixed, and split your directed share between ten areas. A concept, not a government form.",
    path: ROUTE,
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
