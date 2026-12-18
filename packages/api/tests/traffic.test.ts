// Site traffic from Google Analytics (2026-12-17, site/traffic.ts,
// site/pages/traffic.ts).

import { describe, expect, it } from "vitest";
import { gaRow } from "../src/site/pages/settings";
import { dailyBars, renderTraffic } from "../src/site/pages/traffic";
import {
  GA_SCOPE,
  change,
  cleanTitle,
  fillDays,
  gaAuthorizeUrl,
  googleWhy,
  pickProperty,
  reportRequests,
  shapeReport,
} from "../src/site/traffic";

const row = (dims: string[], mets: number[]) => ({
  dimensionValues: dims.map((value) => ({ value })),
  metricValues: mets.map((m) => ({ value: String(m) })),
});

describe("reading Google Analytics", () => {
  it("asks for read-only Analytics and Search Console, through the registered callback", () => {
    const u = new URL(
      gaAuthorizeUrl({ clientId: "id", state: "s", callback: "https://canopticon.com/cb" }),
    );
    expect(u.searchParams.get("scope")).toBe(
      `${GA_SCOPE} https://www.googleapis.com/auth/webmasters https://www.googleapis.com/auth/bigquery.readonly`,
    );
    expect(GA_SCOPE).toContain("analytics.readonly");
    expect(u.searchParams.get("redirect_uri")).toBe("https://canopticon.com/cb");
    expect(u.searchParams.get("access_type")).toBe("offline");
  });

  it("picks the site's property, else the only one", () => {
    const a = { id: "properties/1", name: "Old blog", account: "Chris" };
    const b = { id: "properties/2", name: "canopticon.com", account: "Chris" };
    expect(pickProperty([a, b])?.id).toBe("properties/2");
    expect(pickProperty([a])?.id).toBe("properties/1");
    expect(pickProperty([a, { ...a, id: "properties/3", name: "Shop" }])).toBeNull();
  });

  it("names the API to switch on when Google says it is off", () => {
    expect(
      googleWhy(403, "Google Analytics Data API has not been used in project 1 SERVICE_DISABLED"),
    ).toContain("Google Analytics Data API is switched off");
    expect(googleWhy(403, "analyticsadmin.googleapis.com SERVICE_DISABLED")).toContain("Admin API");
  });

  it("compares the same number of days before", () => {
    const [tot, daily] = reportRequests(7) as Array<{
      dateRanges: Array<{ startDate: string; endDate: string }>;
    }>;
    expect(tot?.dateRanges).toEqual([
      { startDate: "6daysAgo", endDate: "today", name: "now" },
      { startDate: "13daysAgo", endDate: "7daysAgo", name: "before" },
    ]);
    expect(daily?.dateRanges).toHaveLength(1);
  });

  it("shapes the report: totals by range, pages merged by path, titles cleaned", () => {
    const r = shapeReport(
      { property: "properties/2", propertyName: "canopticon.com", days: 7, now: 3, at: "x" },
      [
        {
          rows: [
            row(["now"], [100, 60, 140, 400, 9000, 0.6]),
            row(["before"], [80, 50, 110, 300, 7000, 0.5]),
          ],
        },
        { rows: [row(["20261216"], [40, 120]), row(["20261217"], [60, 280])] },
        {
          rows: [
            row(["/articles/a", "Ottawa's grants to business | Canopticon"], [200, 90]),
            row(["/articles/a", "Old title"], [10, 5]),
            row(["/", "Canopticon"], [150, 70]),
          ],
        },
        { rows: [row(["Organic Social"], [70, 50]), row(["Direct"], [40, 30])] },
        { rows: [row(["t.co"], [30, 25])] },
      ],
      { rows: [row(["Canada"], [80])] },
    );
    expect(r.totals.users).toBe(100);
    expect(r.before.users).toBe(80);
    expect(r.totals.engagedPerUser).toBe(90);
    expect(r.pages[0]).toEqual({
      path: "/articles/a",
      title: "Ottawa's grants to business",
      views: 210,
      users: 90,
    });
    expect(r.daily[1]).toEqual({ date: "2026-12-17", users: 60, views: 280 });
    expect(r.channels[0]?.name).toBe("Organic Social");
    expect(r.countries[0]).toEqual({ name: "Canada", users: 80 });
    expect(cleanTitle("Canopticon — The record")).toBe("The record");
  });

  it("fills the days with no visits", () => {
    const d = fillDays([{ date: "2026-12-16", users: 5, views: 9 }], 3, "2026-12-17");
    expect(d.map((x) => x.date)).toEqual(["2026-12-15", "2026-12-16", "2026-12-17"]);
    expect(d[0]?.users).toBe(0);
  });

  it("says the change against the period before", () => {
    expect(change(120, 100)).toBe(20);
    expect(change(5, 0)).toBeNull();
  });
});

describe("the Traffic page and its setting", () => {
  it("sends the author to Settings until it is connected", () => {
    const h = renderTraffic({ report: null, connected: false, days: 28, flash: {} });
    expect(h).toContain("Connect Google Analytics");
    expect(h).toContain("/admin/settings#traffic");
  });

  it("shows the numbers, the day chart and the pages", () => {
    const report = shapeReport(
      {
        property: "properties/2",
        propertyName: "canopticon.com",
        days: 7,
        now: 4,
        at: new Date().toISOString(),
      },
      [
        {
          rows: [
            row(["now"], [100, 60, 140, 400, 9000, 0.6]),
            row(["before"], [50, 40, 70, 200, 4000, 0.5]),
          ],
        },
        { rows: [row(["20261217"], [60, 280])] },
        { rows: [row(["/articles/a", "A piece"], [200, 90])] },
        { rows: [] },
        { rows: [] },
      ],
      null,
    );
    const h = renderTraffic({ report, connected: true, days: 7, flash: {} });
    expect(h).toContain("up 100% on the period before");
    expect(h).toContain("A piece");
    expect(h).toContain('aria-current="page">7 days');
    expect(dailyBars(report.daily)).toContain("60 visitors");
  });

  it("writes out every step before Connect, and offers the property choice", () => {
    const off = gaRow(null, true);
    expect(off).toContain("Google Analytics Data API");
    expect(off).toContain("Google Analytics Admin API");
    expect(off).toContain("/op/admin/ga/start");
    expect(gaRow(null, false)).toContain("Connect YouTube first");
    const on = gaRow(
      {
        property: null,
        propertyName: null,
        properties: [
          { id: "properties/1", name: "A", account: "x" },
          { id: "properties/2", name: "B", account: "x" },
        ],
      },
      true,
    );
    const none = gaRow(
      { property: null, propertyName: null, properties: [], error: "Admin API off" },
      true,
    );
    expect(none).toContain("Look again");
    expect(none).toContain("Google Analytics Admin API");
    expect(none).toContain("Google said: Admin API off");
    expect(none).not.toContain("Connect Google Analytics</button>");
    expect(none).not.toContain("Read this one");
    expect(on).toContain("/op/admin/ga/property");
    expect(on).toContain("Choose which property");
  });
});
