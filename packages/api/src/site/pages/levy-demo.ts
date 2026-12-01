// The demo for the proposal "A levy on low-wage foreign hiring" (2026-11-30):
// a worksheet, clearly a concept, that applies the levy to one workplace a
// reader describes. It works as a plain form (the server does the arithmetic
// from the query); /site.js only redraws the results as a field changes, from
// the same server answer. Nothing entered is kept.
//
// The rule: low-wage temporary foreign workers up to 10% of a workplace's staff
// carry a levy of 10% of their wages, those from 10% to 30% of staff 20%, and
// those above 30% 30% (the rates are inputs). The capacity rule's labour gate
// pauses new low-wage permits where regional unemployment is 6% or higher.
// Defaults: a greenhouse of 100 with 80 foreign workers at Ontario's
// greenhouse wage of $17.95 (ESDC, from 1 October 2026), 173 hours a month,
// an 8-month season (the SAWP maximum).

import { esc, shell } from "../layout";
import { kindLine } from "./head";

export const LEVY_DEMO_SLUG = "a-levy-on-low-wage-foreign-hiring";
const ROUTE = `/proposals/${LEVY_DEMO_SLUG}/demo`;

/** The tier boundaries, as shares of a workplace's staff. */
export const BANDS = [0.1, 0.3] as const;
/** Unemployment at or above which the capacity rule pauses new low-wage permits. */
export const GATE = 6;

export interface Levy {
  staff: number;
  foreign: number;
  wage: number;
  hours: number;
  months: number;
  rates: [number, number, number];
  unemployment: number;
  tiers: [number, number, number];
  perHour: [number, number, number];
  blended: number;
  blendedPerHour: number;
  monthly: number;
  yearly: number;
  localWage: number;
  gateClosed: boolean;
}

const num = (v: string | undefined, d: number, lo: number, hi: number) => {
  const n = Number(String(v ?? "").replace(/[,\s%$]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.min(Math.max(n, lo), hi) : d;
};

/** Cents, rounded half up (so 1.795 is $1.80). */
const cents = (x: number) => Math.round(x * 100 + 1e-6) / 100;

/** The arithmetic, from the query: figures a reader typed, clamped. */
export function levy(q: Record<string, string | undefined>): Levy {
  const staff = Math.round(num(q.staff, 100, 1, 100_000));
  const foreign = Math.round(num(q.foreign, 80, 0, staff));
  const wage = num(q.wage, 17.95, 1, 200);
  const hours = num(q.hours, 173, 1, 400);
  const months = num(q.months, 8, 1, 12);
  const rates: [number, number, number] = [
    num(q.r1, 10, 0, 100) / 100,
    num(q.r2, 20, 0, 100) / 100,
    num(q.r3, 30, 0, 100) / 100,
  ];
  const unemployment = num(q.unemployment, 5.5, 0, 40);
  const t1 = Math.min(foreign, Math.floor(staff * BANDS[0]));
  const t2 = Math.min(foreign - t1, Math.max(0, Math.floor(staff * BANDS[1]) - t1));
  const tiers: [number, number, number] = [t1, t2, foreign - t1 - t2];
  const perHour = rates.map((r) => cents(r * wage)) as [number, number, number];
  const blended = foreign ? tiers.reduce((s, t, i) => s + t * (rates[i] ?? 0), 0) / foreign : 0;
  const blendedPerHour = cents(blended * wage);
  const monthly = tiers.reduce((s, t, i) => s + t * (rates[i] ?? 0) * wage * hours, 0);
  return {
    staff,
    foreign,
    wage,
    hours,
    months,
    rates,
    unemployment,
    tiers,
    perHour,
    blended,
    blendedPerHour,
    monthly,
    yearly: monthly * months,
    localWage: cents(wage + blended * wage),
    gateClosed: unemployment >= GATE,
  };
}

const dollars = (x: number) =>
  `$${x.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const whole = (x: number) => `$${Math.round(x).toLocaleString("en-CA")}`;
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** The results: the tiers, the levy per hour and in total, the local wage, the gate. */
function results(l: Levy): string {
  const steps = `<dl class="td-leg cd-steps">
<div><dt><span class="td-sw td-core" aria-hidden="true"></span>Levy per hour</dt><dd><b>${dollars(l.blendedPerHour)}</b><span>${pct(l.blended)} of the wage, averaged over ${l.foreign.toLocaleString("en-CA")} foreign workers</span></dd></div>
<div><dt><span class="td-sw td-floor" aria-hidden="true"></span>A year</dt><dd><b>${whole(l.yearly)}</b><span>${whole(l.monthly)} a month for ${l.months} month${l.months === 1 ? "" : "s"}</span></dd></div>
<div><dt><span class="td-sw td-you" aria-hidden="true"></span>A local hire could earn</dt><dd><b>${dollars(l.localWage)}</b><span>an hour for the same cost, before the transport and housing foreign workers receive</span></dd></div>
</dl>`;
  const label = (i: number) =>
    i === 0
      ? `Up to ${BANDS[0] * 100}% of staff`
      : i === 1
        ? `${BANDS[0] * 100}% to ${BANDS[1] * 100}% of staff`
        : `Above ${BANDS[1] * 100}% of staff`;
  const max = Math.max(...l.tiers, 1);
  const table = `<table class="td-t cs-t"><caption>The foreign workers by tier</caption><thead><tr><th scope="col">Tier</th><th scope="col">Workers</th><th scope="col">Levy an hour</th></tr></thead><tbody>${l.tiers
    .map(
      (t, i) =>
        `<tr${t > 0 && i === 2 ? ' class="cd-hot"' : ""}><th scope="row">${label(i)}<span class="td-mini" aria-hidden="true"><span style="width:${((t / max) * 100).toFixed(1)}%"></span></span></th><td>${t.toLocaleString("en-CA")}</td><td>${dollars(l.perHour[i] ?? 0)}<span class="cs-p">${pct(l.rates[i] ?? 0)} of ${dollars(l.wage)}</span></td></tr>`,
    )
    .join("")}</tbody></table>`;
  const gate = l.gateClosed
    ? `<p class="cd-gate shut"><b>New permits paused.</b> At ${l.unemployment}% unemployment, the capacity rule pauses new low-wage permits in this region; the levy applies to permits already held.</p>`
    : `<p class="cd-gate"><b>New permits allowed.</b> At ${l.unemployment}% unemployment, under the ${GATE}% line, new low-wage permits can be issued, with the levy.</p>`;
  return `<h2 class="td-h">${dollars(l.blendedPerHour)} an hour, ${whole(l.yearly)} a year</h2>${steps}${table}${gate}`;
}

const PRESETS: ReadonlyArray<readonly [string, string]> = [
  ["A greenhouse, 80 of 100 foreign", ""],
  ["A food plant, 40 of 200", "staff=200&foreign=40&months=12"],
  ["A restaurant at today's 10% cap", "staff=50&foreign=5&wage=17.60&hours=150&months=12"],
  ["First year of the phase-in", "r1=3.3&r2=6.7&r3=10"],
];

export function renderLevyDemo(
  q: Record<string, string | undefined>,
  opts: { signedIn?: boolean } = {},
): string {
  const l = levy(q);
  const field = (id: string, label: string, value: number | string, hint: string, step = "1") =>
    `<div class="cd-f"><label for="lv-${id}">${esc(label)}</label><input type="number" id="lv-${id}" name="${id}" step="${step}" inputmode="decimal" value="${value}" /><span class="cd-hint">${esc(hint)}</span></div>`;
  const form = `<form class="td-form" method="get" action="${ROUTE}" data-live>
<fieldset><legend>The workplace</legend>
${field("staff", "Staff in all", l.staff, "Everyone employed at the work location")}
${field("foreign", "Low-wage temporary foreign workers", l.foreign, "Greenhouse, nursery and floriculture farms employed 32,271 in 2024")}
${field("wage", "Hourly wage, $", l.wage, "$17.95 for greenhouse and nursery work in Ontario from 1 October 2026", "0.01")}
${field("hours", "Hours a month", l.hours, "173 is 40 hours a week")}
${field("months", "Months a year", l.months, "Up to 8 under the Seasonal Agricultural Worker Program")}
</fieldset>
<fieldset><legend>The rates, % of the wage</legend>
${field("r1", "Up to 10% of staff", Math.round(l.rates[0] * 1000) / 10, "10% in the proposal", "0.1")}
${field("r2", "10% to 30% of staff", Math.round(l.rates[1] * 1000) / 10, "20% in the proposal", "0.1")}
${field("r3", "Above 30% of staff", Math.round(l.rates[2] * 1000) / 10, "30% in the proposal", "0.1")}
</fieldset>
<fieldset><legend>The region</legend>
${field("unemployment", "Unemployment rate, %", l.unemployment, "At 6% or more the capacity rule pauses new low-wage permits", "0.1")}
</fieldset>
<div class="td-go"><button type="submit" class="btn primary" data-demo-go>Work out the levy</button><a class="btn quiet" href="${ROUTE}">Reset</a></div>
<p class="cd-pre">Try: ${PRESETS.map(([lb, qs]) => `<a class="ulink" href="${ROUTE}${qs ? `?${qs}` : ""}">${esc(lb)}</a>`).join(" · ")}</p>
</form>`;
  const body = `<div class="td">
<header class="td-head">${kindLine("Demo", { href: `/proposals/${LEVY_DEMO_SLUG}`, name: "A levy on low-wage foreign hiring" })}
<h1 class="h-display">Low-wage levy worksheet</h1>
<p class="dek">A worksheet for the proposal <a class="ulink" href="/proposals/${LEVY_DEMO_SLUG}">A levy on low-wage foreign hiring</a>. Describe a workplace; the worksheet sorts its foreign workers into tiers, works out the levy, and shows what a local hire could be paid for the same cost.</p>
<p class="td-note"><b>A concept, not government policy.</b> No such levy exists. The starting figures are the published ones the proposal sets out, and nothing you enter is kept.</p>
</header>
<div class="td-grid">${form}<section class="td-out" data-demo-out aria-live="polite" aria-label="The levy for this workplace">${results(l)}</section></div>
<p class="td-foot">How it is worked out: foreign workers up to 10% of staff are charged the first rate, those from 10% to 30% of staff the second, and the rest the third, each as a share of wages paid. The levy per hour is the average over the foreign workers. A local hire's wage for the same cost is the wage plus that average; the employer also pays foreign workers' round-trip transport and provides their housing, which a local hire would not need, so the true gap is larger. <a href="/proposals/${LEVY_DEMO_SLUG}#how-would-the-levy-work">The proposal sets out the rates and the figures.</a></p>
</div>`;
  return shell({
    title: "Low-wage levy worksheet: a demo",
    description:
      "A worksheet for the proposal A levy on low-wage foreign hiring: describe a workplace and see the levy by tier, per hour and per year, and the wage a local hire could be paid for the same cost. A concept, not government policy.",
    path: ROUTE,
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
