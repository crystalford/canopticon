// The demo for the proposal "A ceiling on any one country's share" (2026-11-30):
// a worksheet, clearly a concept, that applies a uniform ceiling to a year of
// Canada's economic immigration as published. It works as a plain form (the
// server does the arithmetic from the query); /site.js only redraws the results
// as a field changes, from the same server answer. Nothing entered is kept.
//
// The rule as drawn: no country of citizenship takes more than the ceiling's
// share of the year. Places above it are released and, in this worksheet,
// spread over every other country in proportion to its own number (in the
// rule they go to the next-ranked candidates, whoever they are); a country
// pushed over the ceiling by that spread is held at it too, and the rest is
// spread again. "Other countries" stands for many small ones and is never
// held. Figures: IRCC's 2026 Annual Report to Parliament (economic
// admissions, 2025) and Express Entry Year-End Report 2024 (invitations).

import { esc, shell } from "../layout";
import { kindLine } from "./head";

export const SHARE_DEMO_SLUG = "a-ceiling-on-any-one-countrys-share";
const ROUTE = `/proposals/${SHARE_DEMO_SLUG}/demo`;

interface Year {
  key: string;
  label: string;
  what: string;
  source: string;
  total: number;
  rows: ReadonlyArray<readonly [string, number]>;
}

export const YEARS: ReadonlyArray<Year> = [
  {
    key: "econ2025",
    label: "Economic admissions, 2025",
    what: "economic permanent residents admitted",
    source: "IRCC, 2026 Annual Report to Parliament on Immigration",
    total: 225_680,
    rows: [
      ["India", 68_085],
      ["Cameroon", 21_320],
      ["Philippines", 17_360],
      ["Nigeria", 12_210],
      ["France", 11_135],
      ["China", 10_365],
      ["Algeria", 6_595],
      ["Morocco", 5_895],
      ["Ukraine", 5_440],
      ["Tunisia", 4_810],
    ],
  },
  {
    key: "ee2024",
    label: "Express Entry invitations, 2024",
    what: "Express Entry invitations to apply",
    source: "IRCC, Express Entry Year-End Report 2024",
    total: 98_903,
    rows: [
      ["India", 43_004],
      ["Cameroon", 10_141],
      ["Nigeria", 6_696],
      ["China", 3_689],
      ["Philippines", 2_561],
      ["Morocco", 2_227],
      ["Algeria", 1_989],
      ["Iran", 1_982],
      ["Pakistan", 1_785],
      ["France", 1_701],
    ],
  },
];

export interface ShareRow {
  country: string;
  before: number;
  after: number;
  held: boolean;
}

export interface Shares {
  year: Year;
  ceiling: number;
  cap: number;
  released: number;
  rows: ShareRow[];
  other: { before: number; after: number };
}

/** The arithmetic, from the query: a year and a ceiling (5–50%), clamped. */
export function shares(q: Record<string, string | undefined>): Shares {
  const year = YEARS.find((y) => y.key === q.year) ?? (YEARS[0] as Year);
  const raw = Number(String(q.ceiling ?? "").replace(/[,\s%]/g, ""));
  const ceiling =
    Number.isFinite(raw) && String(q.ceiling ?? "").trim() !== ""
      ? Math.min(Math.max(raw, 5), 50)
      : 15;
  const cap = (ceiling / 100) * year.total;
  const names = year.rows.map(([c]) => c);
  const vals = new Map<string, number>(year.rows.map(([c, v]) => [c, v]));
  const otherBefore = year.total - year.rows.reduce((s, [, v]) => s + v, 0);
  vals.set("", otherBefore);
  const held = new Set<string>();
  for (let round = 0; round < names.length; round++) {
    const over = names.filter((c) => !held.has(c) && (vals.get(c) ?? 0) > cap + 1e-9);
    if (!over.length) break;
    let excess = 0;
    for (const c of over) {
      excess += (vals.get(c) ?? 0) - cap;
      vals.set(c, cap);
      held.add(c);
    }
    const free = [...vals.keys()].filter((c) => !held.has(c));
    const sum = free.reduce((s, c) => s + (vals.get(c) ?? 0), 0);
    for (const c of free) vals.set(c, (vals.get(c) ?? 0) + (excess * (vals.get(c) ?? 0)) / sum);
  }
  return {
    year,
    ceiling,
    cap,
    released: year.rows.reduce((s, [, v]) => s + Math.max(0, v - cap), 0),
    rows: year.rows.map(([country, before]) => ({
      country,
      before,
      after: vals.get(country) ?? before,
      held: held.has(country),
    })),
    other: { before: otherBefore, after: vals.get("") ?? otherBefore },
  };
}

const n = (x: number) => Math.round(x).toLocaleString("en-CA");
const pct = (x: number, total: number) => `${((x / total) * 100).toFixed(1)}%`;

/** The results: the ceiling, what it releases, and every country before and after. */
function results(s: Shares): string {
  const t = s.year.total;
  const top = [...s.rows].sort((a, b) => b.before - a.before)[0] as ShareRow;
  const next = [...s.rows].sort((a, b) => b.after - a.after).find((r) => !r.held);
  const heldNames = s.rows.filter((r) => r.held).map((r) => r.country);
  const steps = `<dl class="td-leg cd-steps">
<div><dt><span class="td-sw td-core" aria-hidden="true"></span>Largest share now</dt><dd><b>${pct(top.before, t)}</b><span>${esc(top.country)}, ${n(top.before)} of ${n(t)} ${esc(s.year.what)}</span></dd></div>
<div><dt><span class="td-sw td-floor" aria-hidden="true"></span>The ceiling</dt><dd><b>${s.ceiling}%</b><span>${n(s.cap)} places for any one country</span></dd></div>
<div><dt><span class="td-sw td-you" aria-hidden="true"></span>Places released</dt><dd><b>${n(s.released)}</b><span>${s.released > 0 ? `${pct(s.released, t)} of the year, offered to the next-ranked candidates from other countries` : "no country is over the ceiling"}</span></dd></div>
</dl>`;
  const max = Math.max(...s.rows.map((r) => Math.max(r.before, r.after)), 1);
  const row = (name: string, before: number, after: number, hot: boolean, bar: boolean) =>
    `<tr${hot ? ' class="cd-hot"' : ""}><th scope="row">${esc(name)}${bar ? `<span class="td-mini" aria-hidden="true"><span style="width:${((after / max) * 100).toFixed(1)}%"></span></span>` : ""}</th><td>${n(before)}<span class="cs-p">${pct(before, t)}</span></td><td>${n(after)}<span class="cs-p">${pct(after, t)}</span></td></tr>`;
  const table = `<table class="td-t cs-t"><caption>Each country before and after the ceiling</caption><thead><tr><th scope="col">Country</th><th scope="col">Now</th><th scope="col">Under the ceiling</th></tr></thead><tbody>${s.rows
    .map((r) => row(r.country, r.before, r.after, r.held, true))
    .join(
      "",
    )}${row("Other countries", s.other.before, s.other.after, false, false)}</tbody></table>`;
  const note =
    heldNames.length > 1
      ? `<p class="cd-gate shut"><b>${["", "One", "Two", "Three", "Four"][heldNames.length] ?? heldNames.length} countries held at the ceiling.</b> ${esc(heldNames.slice(1).join(" and "))} rose to it as places released by ${esc(heldNames[0])} were spread, so ${heldNames.length > 2 ? "they were" : "it was"} held there too.</p>`
      : heldNames.length === 1 && next
        ? `<p class="cd-gate shut"><b>One country held at the ceiling.</b> The next largest, ${esc(next.country)}, would stand at ${pct(next.after, t)}.</p>`
        : `<p class="cd-gate"><b>No country held.</b> Every country is under ${s.ceiling}% already.</p>`;
  return `<h2 class="td-h">A ceiling of ${s.ceiling}% releases ${n(s.released)} places</h2>${steps}${table}${note}`;
}

const PRESETS: ReadonlyArray<readonly [string, string]> = [
  ["15% (the proposal)", ""],
  ["Year one, 25%", "ceiling=25"],
  ["Quebec's 25% on 2024 invitations", "year=ee2024&ceiling=25"],
  ["The US's 7%", "ceiling=7"],
];

export function renderShareDemo(
  q: Record<string, string | undefined>,
  opts: { signedIn?: boolean } = {},
): string {
  const s = shares(q);
  const radios = YEARS.map(
    (y) =>
      `<label class="cs-r"><input type="radio" name="year" value="${y.key}"${y.key === s.year.key ? " checked" : ""} /> ${esc(y.label)}</label>`,
  ).join("");
  const form = `<form class="td-form" method="get" action="${ROUTE}" data-live>
<fieldset><legend>The year</legend><div class="cs-set">${radios}</div></fieldset>
<fieldset><legend>The ceiling</legend>
<div class="cd-f"><label for="cs-ceiling">Largest share any one country may take, %</label><input type="number" id="cs-ceiling" name="ceiling" min="5" max="50" step="1" inputmode="decimal" value="${s.ceiling}" /><span class="cd-hint">15% in the proposal, reached over three years from 25%. The US uses 7% for employment green cards; Quebec used 25% of each draw.</span></div>
</fieldset>
<div class="td-go"><button type="submit" class="btn primary" data-demo-go>Apply the ceiling</button><a class="btn quiet" href="${ROUTE}">Reset</a></div>
<p class="cd-pre">Try: ${PRESETS.map(([l, qs]) => `<a class="ulink" href="${ROUTE}${qs ? `?${qs}` : ""}">${esc(l)}</a>`).join(" · ")}</p>
</form>`;
  const body = `<div class="td">
<header class="td-head">${kindLine("Demo", { href: `/proposals/${SHARE_DEMO_SLUG}`, name: "A ceiling on any one country's share" })}
<h1 class="h-display">Country share worksheet</h1>
<p class="dek">A worksheet for the proposal <a class="ulink" href="/proposals/${SHARE_DEMO_SLUG}">A ceiling on any one country's share</a>. Choose a year of Canada's economic immigration and a ceiling; the worksheet holds every country to it and shows where each would stand.</p>
<p class="td-note"><b>A concept, not government policy.</b> No such federal rule exists. The figures are IRCC's published ones, and nothing you enter is kept.</p>
</header>
<div class="td-grid">${form}<section class="td-out" data-demo-out aria-live="polite" aria-label="Each country under the ceiling">${results(s)}</section></div>
<p class="td-foot">How it is worked out: a country above the ceiling is held at it, and the places it releases are spread over every other country in proportion to its own number; a country pushed over the ceiling by that spread is held too, and the rest is spread again. Under the rule the places would go to the next-ranked candidates in each draw, whatever their country, so the spread is an assumption, and which countries gain would depend on who is next in the ranking. "Other countries" stands for every country outside the published top ten. Sources: ${esc(s.year.source)}. <a href="/proposals/${SHARE_DEMO_SLUG}#how-would-the-ceiling-work">The proposal sets out the rule and its figures.</a></p>
</div>`;
  return shell({
    title: "Country share worksheet: a demo",
    description:
      "A worksheet for the proposal A ceiling on any one country's share: choose a year of Canada's economic immigration and a ceiling, and see each country's share before and after. A concept, not government policy.",
    path: ROUTE,
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
