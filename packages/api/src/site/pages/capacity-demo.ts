// The demo for the proposal "Set immigration by capacity" (2026-11-30): a
// worksheet, clearly a concept, that applies the rule to figures a reader
// enters. It works as a plain form (the server does the arithmetic from the
// query); /site.js only redraws the results as a field changes, from the same
// server answer. Nothing entered is kept.
//
// The rule: housing room = (homes completed − homes held back for the
// shortage) × people per home − natural increase; cut in proportion when
// rental vacancy is below 3%; low-wage temporary permits pause in a region
// with unemployment of 6% or more. Defaults are the published figures the
// proposal sets out (PBO, Statistics Canada, CMHC).

import { esc, shell } from "../layout";
import { kindLine } from "./head";

export const CAPACITY_DEMO_SLUG = "set-intake-by-capacity";
const ROUTE = `/proposals/${CAPACITY_DEMO_SLUG}/demo`;

/** Canada's population on 1 July 2026 (Statistics Canada). */
export const POPULATION = 41_798_407;
/** The balanced-market vacancy threshold the rule uses. */
export const VACANCY_TARGET = 3;
/** Unemployment at or above which low-wage temporary permits pause. */
export const GATE = 6;

/** Recent years to compare the cap with (Statistics Canada). */
const COMPARE: ReadonlyArray<readonly [string, number]> = [
  ["Population growth, year to July 2026", 189_425],
  ["Population growth, 2023", 1_270_000],
];

export interface CapacityInputs {
  completions: number;
  heldBack: number;
  perHome: number;
  natural: number;
  vacancy: number;
  unemployment: number;
}

export interface Capacity extends CapacityInputs {
  room: number;
  factor: number;
  cap: number;
  share: number;
  gateClosed: boolean;
}

const num = (v: string | undefined, d: number, lo: number, hi: number) => {
  const n = Number(String(v ?? "").replace(/[,\s%]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.min(Math.max(n, lo), hi) : d;
};

/** The arithmetic, from the query: figures a reader typed, clamped. */
export function capacity(q: Record<string, string | undefined>): Capacity {
  const i: CapacityInputs = {
    completions: Math.round(num(q.completions, 276_000, 0, 2_000_000)),
    heldBack: Math.round(num(q.held, 65_000, 0, 2_000_000)),
    perHome: num(q.per, 2.46, 1, 6),
    natural: Math.round(num(q.natural, 0, -500_000, 500_000)),
    vacancy: num(q.vacancy, 3.1, 0, 20),
    unemployment: num(q.unemployment, 6.7, 0, 40),
  };
  const room = Math.max(0, (i.completions - i.heldBack) * i.perHome - i.natural);
  const factor = Math.min(1, i.vacancy / VACANCY_TARGET);
  const cap = room * factor;
  return {
    ...i,
    room,
    factor,
    cap,
    share: cap / POPULATION,
    gateClosed: i.unemployment >= GATE,
  };
}

/** People as a reader says them: 519,000; 1.27 million. */
export function people(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2).replace(/0$/, "")} million`;
  if (n >= 10_000) return `${(Math.round(n / 1000) * 1000).toLocaleString("en-CA")}`;
  return Math.round(n).toLocaleString("en-CA");
}

const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

/** The results: the room, the vacancy check, the cap, the comparison, the gate. */
function results(c: Capacity): string {
  const steps = `<dl class="td-leg cd-steps">
<div><dt><span class="td-sw td-core" aria-hidden="true"></span>Housing room</dt><dd><b>${people(c.room)}</b><span>(${c.completions.toLocaleString("en-CA")} − ${c.heldBack.toLocaleString("en-CA")}) × ${c.perHome} people − ${c.natural.toLocaleString("en-CA")} natural increase</span></dd></div>
<div><dt><span class="td-sw td-floor" aria-hidden="true"></span>Vacancy check</dt><dd><b>${c.factor >= 1 ? "No cut" : `× ${c.factor.toFixed(2)}`}</b><span>${c.factor >= 1 ? `vacancy ${c.vacancy}% is at or above ${VACANCY_TARGET}%` : `vacancy ${c.vacancy}% is below ${VACANCY_TARGET}%, so the room is cut to ${pct(c.factor, 0)} of it`}</span></dd></div>
<div><dt><span class="td-sw td-you" aria-hidden="true"></span>The cap</dt><dd><b>${people(c.cap)}</b><span>people a year from immigration, ${pct(c.share)} of the population</span></dd></div>
</dl>`;
  const rows: Array<[string, number, boolean]> = [
    ["The cap with these figures", c.cap, true],
    ...COMPARE.map(([l, v]): [string, number, boolean] => [l, v, false]),
  ];
  const max = Math.max(...rows.map(([, v]) => v), 1);
  const table = `<table class="td-t"><caption>The cap beside recent years</caption><thead><tr><th scope="col">Measure</th><th scope="col">People</th><th scope="col">Against the cap</th></tr></thead><tbody>${rows
    .map(
      ([l, v, hot]) =>
        `<tr${hot ? ' class="cd-hot"' : ""}><th scope="row">${esc(l)}<span class="td-mini" aria-hidden="true"><span style="width:${((v / max) * 100).toFixed(1)}%"></span></span></th><td>${hot || v >= 1e6 ? people(v) : v.toLocaleString("en-CA")}</td><td>${hot ? "" : c.cap > 0 ? `${(v / c.cap).toFixed(1)}×` : ""}</td></tr>`,
    )
    .join("")}</tbody></table>`;
  const gate = c.gateClosed
    ? `<p class="cd-gate shut"><b>Labour gate closed.</b> At ${c.unemployment}% unemployment, new low-wage temporary work permits pause in this region, in every sector. Employers can still hire at or above the high-wage threshold.</p>`
    : `<p class="cd-gate"><b>Labour gate open.</b> At ${c.unemployment}% unemployment, under the ${GATE}% trigger, low-wage temporary work permits can be issued in this region.</p>`;
  return `<h2 class="td-h">A cap of ${people(c.cap)} people a year</h2>${steps}${table}${gate}`;
}

const PRESETS: ReadonlyArray<readonly [string, string]> = [
  ["Latest figures", ""],
  ["Vacancy as in 2024 (2.2%)", "vacancy=2.2"],
  ["Building slows to 256,000", "completions=256000"],
];

export function renderCapacityDemo(
  q: Record<string, string | undefined>,
  opts: { signedIn?: boolean } = {},
): string {
  const c = capacity(q);
  const field = (
    id: string,
    name: string,
    label: string,
    value: number | string,
    hint: string,
    step = "1",
  ) =>
    `<div class="cd-f"><label for="cd-${id}">${esc(label)}</label><input type="number" id="cd-${id}" name="${name}" step="${step}" inputmode="decimal" value="${value}" /><span class="cd-hint">${esc(hint)}</span></div>`;
  const form = `<form class="td-form" method="get" action="${ROUTE}" data-live>
<fieldset><legend>Housing room</legend>
${field("completions", "completions", "Homes completed last year", c.completions, "276,000 in 2024, a record (Parliamentary Budget Officer)")}
${field("held", "held", "Held back for the shortage", c.heldBack, "65,000 a year closes the gap by 2035 (Budget Officer)")}
${field("per", "per", "People per home", c.perHome, "2.46 (Canadian Housing Survey)", "0.01")}
${field("natural", "natural", "Natural increase (births minus deaths)", c.natural, "about 0 now: −781 in late 2025 (Statistics Canada)")}
</fieldset>
<fieldset><legend>The checks</legend>
${field("vacancy", "vacancy", "Rental vacancy rate, %", c.vacancy, "3.1% in 2025, 2.2% in 2024 (CMHC)", "0.1")}
${field("unemployment", "unemployment", "A region's unemployment rate, %", c.unemployment, "Canada 6.7% in October 2026", "0.1")}
</fieldset>
<div class="td-go"><button type="submit" class="btn primary" data-demo-go>Work out the cap</button><a class="btn quiet" href="${ROUTE}">Reset</a></div>
<p class="cd-pre">Try: ${PRESETS.map(([l, qs]) => `<a class="ulink" href="${ROUTE}${qs ? `?${qs}` : ""}">${esc(l)}</a>`).join(" · ")}</p>
</form>`;
  const body = `<div class="td">
<header class="td-head">${kindLine("Demo", { href: `/proposals/${CAPACITY_DEMO_SLUG}`, name: "Set immigration by capacity" })}
<h1 class="h-display">Intake capacity worksheet</h1>
<p class="dek">A worksheet for the proposal <a class="ulink" href="/proposals/${CAPACITY_DEMO_SLUG}">Set immigration by capacity</a>. Enter the homes completed, the share held back for the shortage, the rental vacancy rate and a region's unemployment rate; the worksheet applies the rule and shows the cap it would set.</p>
<p class="td-note"><b>A concept, not government policy.</b> No such rule exists. The starting figures are the published ones the proposal sets out, and nothing you enter is kept.</p>
</header>
<div class="td-grid">${form}<section class="td-out" data-demo-out aria-live="polite" aria-label="The cap the rule sets">${results(c)}</section></div>
<p class="td-foot">How it is worked out: housing room is homes completed minus homes held back, times people per home, minus natural increase. If rental vacancy is below ${VACANCY_TARGET}%, the room is multiplied by vacancy ÷ ${VACANCY_TARGET}. The cap counts permanent residents and the net change in temporary residents together. The recent years are total population growth, almost all of it from migration now that births and deaths nearly balance. The share of the population uses Canada's ${POPULATION.toLocaleString("en-CA")} people on 1 July 2026. <a href="/proposals/${CAPACITY_DEMO_SLUG}#how-would-the-numbers-work">The proposal sets out each figure and its source.</a></p>
</div>`;
  return shell({
    title: "Intake capacity worksheet: a demo",
    description:
      "A worksheet for the proposal Set immigration by capacity: enter homes completed, the shortage reserve, rental vacancy and unemployment, and see the cap on population growth from immigration the rule would set. A concept, not government policy.",
    path: ROUTE,
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
