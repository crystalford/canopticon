// The tax account (2026-12-22): the proposal "Where your tax goes, line by
// line" laid out as four screens. The program list is Treasury Board's own, so
// the counts here are the proposal's counts; everything the page shows is
// worked out from the query, and nothing is kept.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import {
  INTERNAL,
  LISTED,
  OPEN,
  POOL,
  PROGRAMS,
  SHARE,
  account,
  cash,
  costTo,
  matchAmount,
  matching,
  placedFrom,
} from "../src/site/pages/tax-account";

const env = { LOG_LEVEL: "error" };
const DEMO = "/proposals/your-tax-line-by-line/demo";
const page = async (q = "") => (await app.fetch(new Request(`http://test${DEMO}${q}`), env)).text();

describe("the program list", () => {
  it("is the proposal's count: 794 programs, 72 fixed by law, $463.0 billion", () => {
    expect(PROGRAMS.length).toBe(794);
    expect(PROGRAMS.filter((p) => p.kind === "law").length).toBe(72);
    expect(PROGRAMS.filter((p) => p.kind === "essential").map((p) => p.name)).toEqual([
      "Monitoring and Enforcement for Food Safety and Consumer Protection",
      "Weather and Environmental Observations, Forecasts and Warnings",
      "Censuses",
    ]);
    const total = PROGRAMS.reduce((a, p) => a + p.cost, 0);
    expect((total / 1e9).toFixed(1)).toBe("463.0");
    expect(new Set(PROGRAMS.map((p) => p.code)).size).toBe(PROGRAMS.length);
  });

  it("gives every filer the same share: a fifth of the open budgets over 33 million returns", () => {
    expect(OPEN.every((p) => p.kind === "open" && p.cost > 0)).toBe(true);
    expect((POOL / 1e9).toFixed(1)).toBe("41.3");
    expect(SHARE).toBe(1250);
  });
});

describe("the receipt", () => {
  it("divides a tax bill so the lines add back up to it", () => {
    const tax = 9000;
    const lines = PROGRAMS.reduce((a, p) => a + costTo(tax, p), 0) + (tax * INTERNAL) / LISTED;
    expect(lines).toBeCloseTo(tax, 6);
  });

  it("finds a program by a word of its name or its department", () => {
    expect(matching("weather", "all").map((p) => p.code)).toContain("BGU01");
    expect(matching("statistics canada", "all").length).toBeGreaterThan(1);
    expect(matching("old age security", "open")).toEqual([]);
    expect(matching("old age", "law")[0]?.name).toBe("Old Age Security");
  });

  it("says small amounts in cents", () => {
    expect(cash(0.42)).toBe("42 cents");
    expect(cash(12.449)).toBe("$12.45");
    expect(cash(1577.2)).toBe("$1,577");
    expect(cash(-3)).toBe("−$3.00");
  });

  it("clamps what a reader types", () => {
    const a = account({ tax: "-5", on: "abc", hh: "40", v: "nowhere", m: "x", k: "y" });
    expect([a.tax, a.ontario, a.household, a.view, a.mode, a.filter]).toEqual([
      0,
      0,
      12,
      "receipt",
      "parl",
      "all",
    ]);
  });
});

describe("the say", () => {
  it("takes only open lines, each once, and never more than the share", () => {
    const open = OPEN[0]?.code ?? "";
    const second = OPEN[1]?.code ?? "";
    const law = PROGRAMS.find((p) => p.kind === "law")?.code ?? "";
    expect(placedFrom(`${law}.500`)).toEqual([]);
    expect(placedFrom("BGU01.500")).toEqual([]);
    expect(placedFrom(`${open}.100_${open}.100`).length).toBe(1);
    const all = placedFrom(`${open}.1000_${second}.1000`);
    expect(all.map((x) => x.amount)).toEqual([1000, 250]);
    expect(placedFrom(`${open}.-5_nothing.20_${second}.x`)).toEqual([]);
  });

  it("shows the three ways to use a share, and the lines a reader placed", async () => {
    const code = OPEN[0]?.code ?? "";
    const html = await page(`?v=say&m=own&p=${code}.250`);
    for (const t of [
      "Follow Parliament's budget",
      "Follow the people who chose",
      "Choose line by line",
      "Your lines",
      "$250",
      "$1,000</b> left",
      "If a million people did the same: $250 million more",
    ])
      expect(html, t).toContain(t);
    expect(await page("?v=say")).toContain("These are the eight largest");
    expect(await page("?v=say&m=crowd")).toContain("it gets 80%, its floor");
  });
});

describe("choosing from what you already paid for", () => {
  it("shows on every program what your own tax put there last year", async () => {
    const first = OPEN[0];
    const second = OPEN[1];
    if (!first || !second) throw new Error("no open programs");
    const html = await page(`?v=say&m=own&tax=9000&p=${first.code}.50`);
    const paid = costTo(9000, first);
    expect(html).toContain(
      `Last year, ${cash(paid)} of your tax went here. With your choice, ${cash(paid + 50)}.`,
    );
    expect(html).toContain(`Last year, ${cash(costTo(9000, second))} of your tax went here.`);
    expect(html).toContain("starting with the ones your tax paid the most into");
    expect(html).toContain("Federal income tax you paid last year");
    expect(await page("?v=say&tax=9000")).toContain("From your tax last year");
  });

  it("offers to match last year on each program, in whole dollars within the share", async () => {
    const first = OPEN[0];
    if (!first) throw new Error("no open programs");
    const same = matchAmount(9000, first);
    expect(same).toBe(Math.round(costTo(9000, first)));
    const html = await page("?v=say&m=own&tax=9000");
    expect(html).toContain(`Match last year, $${same}`);
    expect(html).toContain(`p=${first.code}.${same}`);
    expect(html).toContain('class="ta-last"');
    // A large tax bill cannot put more than the share on one program.
    const big = await page("?v=say&m=own&tax=500000");
    expect(big).toContain("Match last year, $1,250");
    // A program that cost this taxpayer under a dollar has no such button.
    const tiny = await page("?v=say&m=own&tax=20");
    expect(tiny).not.toContain("Match last year");
  });

  it("says nothing about last year when no tax is entered", async () => {
    const html = await page(`?v=say&m=own&tax=0&p=${OPEN[0]?.code}.50`);
    expect(html).not.toContain("Last year,");
    expect(html).toContain("largest first");
  });
});

describe("the page", () => {
  it("is marked a concept and wears no government name of its own", async () => {
    for (const q of ["", "?v=say", "?v=back", "?v=debt"]) {
      const html = await page(q);
      expect(html).toContain("A concept, not a government service.");
      expect(html).toContain('<h1 class="h-display">The tax account</h1>');
      expect(html).not.toMatch(/My Account|Government of Canada|canada\.ca/);
    }
  });

  it("opens on where the tax went, and is kept out of the index once it has a query", async () => {
    const first = await page();
    expect(first).toContain("Where your tax went in 2025–26");
    // The author found "receipt" a metaphor a listener would not follow.
    expect(first.replace(/value="receipt"/g, "")).not.toMatch(/receipt/i);
    expect(first).toContain("All 794 programs, largest first");
    expect(first).toContain("Old Age Security");
    expect(first).not.toContain('content="noindex');
    expect(await page("?tax=20000")).toContain('content="noindex');
    const robots = await (await app.fetch(new Request("http://test/robots.txt"), env)).text();
    expect(robots).toContain(`Disallow: ${DEMO}?`);
  });

  it("carries the ledger and the debt line as the proposal states them", async () => {
    const back = await page("?v=back");
    for (const t of ["$341.1 billion", "$618.3 billion", "$12.2 billion", "end of February 2030"])
      expect(back, t).toContain(t);
    const debt = await page("?v=debt&hh=3");
    for (const t of ["about $940", "about $2,820", "about $31,200", "For your household of 3"])
      expect(debt, t).toContain(t);
  });

  it("is linked from its proposal", async () => {
    const html = await (
      await app.fetch(new Request("http://test/proposals/your-tax-line-by-line"), env)
    ).text();
    expect(html).toContain(`href="${DEMO}"`);
  });
});
