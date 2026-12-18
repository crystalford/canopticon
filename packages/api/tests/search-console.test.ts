import { describe, expect, it } from "vitest";
import { scRow } from "../src/site/pages/settings";
import { searchSection } from "../src/site/pages/traffic";
import {
  inspectUrlOf,
  inspectionWords,
  periods,
  pickSite,
  rowsOf,
  scGranted,
  scWhy,
  shapeSitemaps,
} from "../src/site/search-console";
import { gaAuthorizeUrl } from "../src/site/traffic";

describe("Search Console", () => {
  it("asks Google for Search Console with Analytics", () => {
    const u = new URL(gaAuthorizeUrl({ clientId: "c", state: "s", callback: "https://x/cb" }));
    expect(u.searchParams.get("scope")).toContain("analytics.readonly");
    expect(u.searchParams.get("scope")).toContain("auth/webmasters");
  });

  it("knows a key approved before it lacks Search Console", () => {
    expect(scGranted(null)).toBe(false);
    expect(scGranted({ clientId: "", clientSecret: "", access: "", refresh: "", expires: 0 })).toBe(
      false,
    );
    expect(
      scGranted({
        clientId: "",
        clientSecret: "",
        access: "",
        refresh: "",
        expires: 0,
        scope:
          "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters",
      }),
    ).toBe(true);
  });

  it("picks canopticon.com's verified property, the domain one first", () => {
    expect(
      pickSite([
        { url: "https://canopticon.com/", permission: "siteOwner" },
        { url: "sc-domain:canopticon.com", permission: "siteOwner" },
      ])?.url,
    ).toBe("sc-domain:canopticon.com");
    expect(pickSite([{ url: "https://canopticon.com/", permission: "siteUnverifiedUser" }])).toBe(
      null,
    );
    expect(pickSite([{ url: "https://other.com/", permission: "siteOwner" }])).toBe(null);
  });

  it("dates the two periods", () => {
    expect(periods(7, "2026-12-17")).toEqual({
      start: "2026-12-11",
      end: "2026-12-17",
      bStart: "2026-12-04",
      bEnd: "2026-12-10",
    });
  });

  it("makes page addresses site-relative", () => {
    expect(
      rowsOf({ rows: [{ keys: ["https://canopticon.com/articles/x"], clicks: 3 }] })[0],
    ).toMatchObject({ key: "/articles/x", clicks: 3 });
  });

  it("lists our sitemaps first, with their counts", () => {
    const s = shapeSitemaps({
      sitemap: [
        { path: "https://canopticon.com/other.xml" },
        {
          path: "https://canopticon.com/video-sitemap.xml",
          contents: [{ submitted: "297", indexed: "40" }],
          errors: "1",
        },
        { path: "https://canopticon.com/sitemap.xml", contents: [{ submitted: "449" }] },
      ],
    });
    expect(s.map((m) => m.path.split("/").pop())).toEqual([
      "sitemap.xml",
      "video-sitemap.xml",
      "other.xml",
    ]);
    expect(s[1]).toMatchObject({ submitted: 297, indexed: 40, errors: 1 });
    expect(s[0]?.indexed).toBe(null);
  });

  it("takes only canopticon.com addresses to check", () => {
    expect(inspectUrlOf("/videos")).toBe("https://canopticon.com/videos");
    expect(inspectUrlOf("https://www.canopticon.com/a?b=1")).toBe("https://canopticon.com/a?b=1");
    expect(inspectUrlOf("https://evil.com/a")).toBe(null);
    expect(inspectUrlOf("")).toBe(null);
  });

  it("says what Google knows about a page in a sentence", () => {
    expect(
      inspectionWords({
        url: "https://canopticon.com/videos",
        verdict: "NEUTRAL",
        coverage: "Discovered - currently not indexed",
        lastCrawl: null,
        googleCanonical: null,
        userCanonical: null,
        robots: "",
        fetch: "",
      }),
    ).toBe("/videos is not on Google: Discovered - currently not indexed; never crawled.");
  });

  it("names the API to switch on", () => {
    expect(scWhy(403, "SERVICE_DISABLED searchconsole.googleapis.com")).toContain(
      "Google Search Console API",
    );
  });

  it("shows the report, the sitemaps and the page check", () => {
    const zero = { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const html = searchSection({
      ok: true,
      site: "sc-domain:canopticon.com",
      days: 28,
      start: "2026-11-20",
      end: "2026-12-17",
      totals: { clicks: 120, impressions: 4000, ctr: 0.03, position: 14.2 },
      before: { clicks: 100, impressions: 3000, ctr: 0.033, position: 16 },
      queries: [{ key: "telesat carney", clicks: 5, impressions: 50, ctr: 0.1, position: 3 }],
      pages: [{ key: "/videos", clicks: 9, impressions: 90, ctr: 0.1, position: 5 }],
      video: zero,
      videoPages: [],
      discover: zero,
      news: zero,
      sitemaps: [],
    });
    expect(html).toContain("From Google Search");
    expect(html).toContain("telesat carney");
    expect(html).toContain("up 20%");
    expect(html).toContain("higher than 16.0");
    expect(html).toContain("video-sitemap.xml");
    expect(html).toContain("Send to Google");
    expect(html).toContain('action="/op/admin/sc/inspect"');
  });

  it("asks for a reconnect when the key predates Search Console", () => {
    const html = searchSection({ ok: false, reason: "Reconnect.", needs: "reconnect" });
    expect(html).toContain("Add Search Console on Settings");
    expect(scRow(undefined)).toContain("Reconnect Google");
    expect(scRow({ granted: true, site: null, error: "nope" })).toContain("Look again");
    expect(scRow({ granted: true, site: "sc-domain:canopticon.com", error: null })).toContain(
      "is connected",
    );
  });
});
