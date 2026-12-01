// Proposals (2026-11-30): ideas for how something could be done differently,
// each argued from sources, some with a demo. The demo works as a plain form:
// the server does the arithmetic from the query.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allProposals } from "../src/site/content/store";
import { capacity, people } from "../src/site/pages/capacity-demo";
import { levy } from "../src/site/pages/levy-demo";
import { shares } from "../src/site/pages/share-demo";
import { AREAS, money, nationally, taxSplit } from "../src/site/pages/tax-demo";

const env = { LOG_LEVEL: "error" };
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

describe("proposals", () => {
  it("each answers with its page and its twin, and is listed and in the sitemap", async () => {
    expect(allProposals().length).toBeGreaterThan(0);
    const index = await (await get("/proposals")).text();
    const map = await (await get("/sitemap.xml")).text();
    for (const p of allProposals()) {
      const res = await get(`/proposals/${p.slug}`);
      expect(res.status, p.slug).toBe(200);
      const html = await res.text();
      expect(html).toContain('aria-current="page"');
      expect(html).toMatch(/<a href="\/proposals" aria-current="page">/);
      expect(await (await get(`/proposals/${p.slug}.md`)).text()).toContain(`# ${p.title}`);
      expect(index).toContain(`href="/proposals/${p.slug}"`);
      expect(map).toContain(`/proposals/${p.slug}`);
      if (p.demo) {
        expect(html).toContain(`href="/proposals/${p.slug}/demo"`);
        expect((await get(`/proposals/${p.slug}/demo`)).status).toBe(200);
      }
    }
    expect(await (await get("/llms.txt")).text()).toContain("/proposals/");
  });
});

describe("the tax demo", () => {
  it("splits a tax by the 2024–25 shares and the reader's weights", () => {
    const s = taxSplit({ tax: "10,000" });
    expect(Math.round(s.core)).toBe(5659);
    expect(Math.round(s.floor + s.directed)).toBe(4341);
    expect(Math.round(s.directed)).toBe(868);
    expect(s.areas.every((a) => Math.abs(a.share - 0.1) < 1e-9)).toBe(true);
    const one = taxSplit({ tax: "1000", defence: "10", ...zeroOthers("defence") });
    expect(one.areas.find((a) => a.key === "defence")?.share).toBe(1);
  });

  it("names the largest areas only where they stand above the rest", () => {
    expect(nationally(taxSplit({}))).toContain(
      "split evenly, $4.8 billion to each of the 10 areas",
    );
    const two = nationally(taxSplit({ housing: "10", defence: "8" }));
    expect(two).toContain("to housing, ");
    expect(two).toContain("to defence, and the rest");
    expect(two).not.toContain("health research");
    expect(money(47.52e9)).toBe("$47.5 billion");
  });

  it("clamps what it is given, and with every weight at zero follows Parliament", async () => {
    expect(taxSplit({ tax: "-5" }).tax).toBe(0);
    expect(taxSplit({ tax: "abc" }).tax).toBe(10000);
    expect(taxSplit({ defence: "99" }).areas[0]?.points).toBe(10);
    const none = taxSplit(zeroOthers(""));
    expect(none.chose).toBe(false);
    const q = new URLSearchParams(zeroOthers("") as Record<string, string>).toString();
    const html = await (await get(`/proposals/choose-where-your-tax-goes/demo?${q}`)).text();
    expect(html).toContain("follows Parliament's budget");
  });

  it("is labelled a concept on its own page, and works without a script", async () => {
    const html = await (await get("/proposals/choose-where-your-tax-goes/demo?tax=20000")).text();
    expect(html).toContain("A concept, not a government form.");
    expect(html).toContain('<form class="td-form" method="get"');
    expect(html).toContain(money(20000));
    expect(html).not.toMatch(/canada\.ca|Government of Canada/);
  });
});

describe("the capacity demo", () => {
  it("works out the housing room, the vacancy check and the cap from the published figures", () => {
    const c = capacity({});
    expect(Math.round(c.room)).toBe(519060);
    expect(c.factor).toBe(1);
    expect(people(c.cap)).toBe("519,000");
    expect(c.gateClosed).toBe(true);
    const tight = capacity({ vacancy: "2.2" });
    expect(Math.round(tight.cap)).toBe(380644);
    expect(Math.round(capacity({ completions: "256000" }).cap)).toBe(469860);
    expect(people(1_270_000)).toBe("1.27 million");
  });

  it("clamps what it is given and opens the gate below 6%", async () => {
    expect(capacity({ completions: "-5" }).completions).toBe(0);
    expect(capacity({ completions: "abc" }).completions).toBe(276000);
    expect(capacity({ completions: "10000", held: "65000" }).cap).toBe(0);
    expect(capacity({ unemployment: "5.9" }).gateClosed).toBe(false);
    const html = await (await get("/proposals/set-intake-by-capacity/demo?vacancy=2.2")).text();
    expect(html).toContain("A concept, not government policy.");
    expect(html).toContain('<form class="td-form" method="get"');
    expect(html).toContain("381,000");
    expect(html).not.toMatch(/canada\.ca|Government of Canada/);
  });
});

describe("the country share demo", () => {
  it("holds a country at the ceiling and releases the rest, as the proposal says", () => {
    const s = shares({});
    expect(s.ceiling).toBe(15);
    expect(Math.round(s.cap)).toBe(33852);
    expect(Math.round(s.released)).toBe(34233);
    expect(s.rows.filter((r) => r.held).map((r) => r.country)).toEqual(["India"]);
    expect(Math.round(shares({ ceiling: "25" }).released)).toBe(11665);
    expect(Math.round(shares({ ceiling: "20" }).released)).toBe(22949);
    const total = s.rows.reduce((t, r) => t + r.after, 0) + s.other.after;
    expect(Math.round(total)).toBe(225680);
  });

  it("holds a second country the spread pushes over, and clamps what it is given", async () => {
    const ee = shares({ year: "ee2024" });
    expect(ee.rows.filter((r) => r.held).map((r) => r.country)).toEqual(["India", "Cameroon"]);
    for (const r of ee.rows) expect(r.after).toBeLessThanOrEqual(ee.cap + 1e-6);
    expect(shares({ ceiling: "1" }).ceiling).toBe(5);
    expect(shares({ ceiling: "abc" }).ceiling).toBe(15);
    expect(shares({ ceiling: "40" }).released).toBe(0);
    const html = await (
      await get("/proposals/a-ceiling-on-any-one-countrys-share/demo?ceiling=20")
    ).text();
    expect(html).toContain("A concept, not government policy.");
    expect(html).toContain("22,949");
    expect(html).not.toMatch(/canada\.ca|Government of Canada/);
  });
});

describe("the levy demo", () => {
  it("tiers the greenhouse as the proposal says", () => {
    const l = levy({});
    expect(l.tiers).toEqual([10, 20, 50]);
    expect(l.blended).toBeCloseTo(0.25, 10);
    expect(l.perHour).toEqual([1.8, 3.59, 5.39]);
    expect(l.blendedPerHour).toBe(4.49);
    expect(l.localWage).toBe(22.44);
    expect(Math.round(l.yearly / 1000)).toBe(497);
    const plant = levy({ staff: "200", foreign: "40" });
    expect(plant.tiers).toEqual([20, 20, 0]);
    expect(plant.blendedPerHour).toBe(2.69);
  });

  it("clamps what it is given and pauses permits at 6%", async () => {
    expect(levy({ foreign: "500", staff: "100" }).foreign).toBe(100);
    expect(levy({ foreign: "0" }).blended).toBe(0);
    expect(levy({ staff: "abc" }).staff).toBe(100);
    expect(levy({ unemployment: "6" }).gateClosed).toBe(true);
    expect(levy({}).gateClosed).toBe(false);
    const html = await (await get("/proposals/a-levy-on-low-wage-foreign-hiring/demo")).text();
    expect(html).toContain("A concept, not government policy.");
    expect(html).toContain("$22.44");
    expect(html).not.toMatch(/canada\.ca|Government of Canada/);
  });
});

function zeroOthers(keep: string): Record<string, string> {
  return Object.fromEntries(AREAS.filter(([k]) => k !== keep).map(([k]) => [k, "0"]));
}
