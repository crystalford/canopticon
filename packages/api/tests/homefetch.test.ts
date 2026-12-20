import { describe, expect, it } from "vitest";
import { credited, setting } from "../src/clips/data";
import { AGENT_PS1, UNINSTALL_PS1, installPs1 } from "../src/clips/fetcher-agent";
import {
  AGENT_VERSION,
  PART_BYTES,
  agentOnline,
  agoWords,
  upcomingWait,
} from "../src/clips/homefetch";
import { PUBLIC_AT_CUT, settingOf, sourceName } from "../src/clips/watch";
import {
  COMMENTARY_CANDIDATES,
  YT_CHANNELS,
  isWorthy,
  newsWorthy,
  parseFeed,
  worthyOn,
  ytFrom,
  ytNote,
} from "../src/clips/ytsrc";
import { fetcherRow } from "../src/site/pages/settings";

const FEED = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
<entry><yt:videoId>abcDEF12345</yt:videoId><title>Prime Minister Carney&#39;s remarks &amp; press conference</title><published>2026-12-11T03:30:00+00:00</published><media:group><media:description>Live from Ottawa.</media:description></media:group></entry>
<entry><yt:videoId>zzzZZZ00000</yt:videoId><title>Coming up this week #shorts</title><published>2026-12-10T15:00:00+00:00</published></entry>
</feed>`;
const ottawa = (d: Date) => new Date(d.getTime() - 5 * 3600_000).toISOString().slice(0, 10);

describe("YouTube sources", () => {
  it("reads a channel's feed, the day in Ottawa", () => {
    const v = parseFeed(FEED, ottawa);
    expect(v).toHaveLength(2);
    expect(v[0]).toMatchObject({
      id: "abcDEF12345",
      title: "Prime Minister Carney's remarks & press conference",
      day: "2026-12-10",
      description: "Live from Ottawa.",
      url: "https://www.youtube.com/watch?v=abcDEF12345",
    });
    expect(v.filter(isWorthy).map((x) => x.id)).toEqual(["abcDEF12345"]);
  });

  it("reads the White House only where someone speaks, and posts it with credit", () => {
    const wh = { source: "wh" };
    for (const t of [
      "Press Briefing by Press Secretary Karoline Leavitt",
      "President Trump Delivers Remarks on the Economy",
      "President Trump Participates in a Bilateral Meeting with the Prime Minister of Canada",
    ])
      expect(worthyOn(wh, { title: t })).toBe(true);
    for (const t of [
      "President Trump and the First Lady Host the Congressional Ball",
      "The First Lady Delivers Remarks at the National Christmas Tree Lighting",
      "White House Holiday Decorations 2026",
    ])
      expect(worthyOn(wh, { title: t })).toBe(false);
    // Other channels keep the plain rule.
    expect(worthyOn({ source: "pmo" }, { title: "Holiday message" })).toBe(true);
    expect(YT_CHANNELS.find((c) => c.source === "wh")?.commentary).toBe(false);
    expect(sourceName("wh")).toBe("The White House");
    expect(setting({ source: "wh", source_title: "x", reasons: "" })).toBe("the White House");
    expect(ytFrom("wh")).toBe("the White House");
    expect(ytNote("wh")).toContain("no copyright");
    expect(credited("On tariffs.", { source: "wh", segments: null })).toBe(
      "On tariffs.\n\nVideo: The White House",
    );
  });

  it("asks the news outlets only for the national story", () => {
    expect(newsWorthy("Stellantis auto plant sale reversed in 3-year deal with Unifor")).toBe(true);
    expect(newsWorthy("Are Carney and Modi moving forward – or ignoring the past?")).toBe(true);
    expect(newsWorthy("Snowy weather blows into Edmonton | CTV Your Morning Edmonton")).toBe(false);
    expect(newsWorthy("16-year-old girl charged with murder in home invasion death")).toBe(false);
  });

  it("puts news outlets' cuts out like any clip, marked as commentary candidates", () => {
    expect([...COMMENTARY_CANDIDATES].sort()).toEqual(["cbc", "ctv", "global"]);
    expect(YT_CHANNELS.find((c) => c.source === "pmo")?.commentary).toBe(false);
    expect(PUBLIC_AT_CUT).toBe("1");
    expect(YT_CHANNELS.find((c) => c.source === "cbc")?.perDay).toBe(3);
  });

  it("names the source on screen, on the page and in every post", () => {
    expect(sourceName("cbc")).toBe("CBC News");
    expect(sourceName("boc")).toBe("Bank of Canada");
    expect(credited("The Governor on rates.", { source: "boc", segments: null })).toBe(
      "The Governor on rates.\n\nVideo: Bank of Canada",
    );
    expect(credited("Carney, per CBC News.", { source: "cbc", segments: null })).toBe(
      "Carney, per CBC News.",
    );
    expect(setting({ source: "pmo", source_title: "x", reasons: "" })).toBe(
      "the Prime Minister's channel",
    );
    expect(settingOf("cbc", "A report")).toContain("The outlet is named on screen");
    expect(ytNote("cbc")).toContain("shown for news reporting with the outlet named");
  });
});

describe("the home downloader", () => {
  it("the agent asks for work, downloads with yt-dlp and uploads equal parts", () => {
    expect(AGENT_PS1).toContain(`$Version = '${AGENT_VERSION}'`);
    expect(AGENT_PS1).toContain(`$PartBytes = ${PART_BYTES}`);
    expect(AGENT_PS1).toContain("/fetcher/next?v=");
    expect(AGENT_PS1).toContain("/fetcher/{1}/part/{2}");
    expect(AGENT_PS1).toContain("Global\\CanopticonFetcher");
    expect(AGENT_PS1).toContain("yt-dlp.exe");
    expect(AGENT_PS1).not.toContain("${");
  });

  it("the installer writes only the key's hex and starts at sign-in without admin rights", () => {
    const s = installPs1("ab12cd'; rm -rf");
    expect(s).toContain("-Value 'ab12cdf'");
    expect(s).toContain("GetFolderPath('Startup')");
    expect(s).not.toContain("Register-ScheduledTask");
    expect(UNINSTALL_PS1).toContain("Canopticon Fetcher.vbs");
  });

  it("says when it last asked for work", () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    expect(agoWords("2026-12-11 11:58:00", now)).toBe("2 minutes ago");
    expect(agoWords(null, now)).toBe("never");
    expect(agentOnline({ seenAt: "2026-12-11 11:58:00" }, now)).toBe(true);
    expect(agentOnline({ seenAt: "2026-12-11 11:00:00" }, now)).toBe(false);
  });

  it("Settings offers to set it up, then shows the install line once", () => {
    const status = {
      seenAt: null,
      version: null,
      queued: 0,
      done: 0,
      failed: 0,
      recent: [],
    };
    const off = fetcherRow({ status, hasToken: false });
    expect(off).toContain('action="/op/admin/fetcher/setup"');
    expect(off).toContain("Set it up");
    const set = fetcherRow({ status, hasToken: true, setup: "deadbeef" });
    expect(set).toContain("fetcher/install.ps1?t=deadbeef");
    expect(set).toContain("Make a new key");
    expect(fetcherRow({ status, hasToken: true })).not.toContain("install.ps1?t=");
  });
});

describe("the agent, version 2", () => {
  it("fetches Deno for yt-dlp and reports yt-dlp's own error", () => {
    expect(AGENT_PS1).toContain("deno-x86_64-pc-windows-msvc.zip");
    expect(AGENT_PS1).toContain('$env:PATH = "$Bin;$env:PATH"');
    expect(AGENT_PS1).toContain("-cmatch '^ERROR'");
  });

  it("skips the French copy of a video", async () => {
    const { looksFrench } = await import("../src/clips/ytsrc");
    expect(looksFrench("Nous avons relevé le taux directeur pour le faire passer à 2,75 %")).toBe(
      true,
    );
    expect(looksFrench("ICYMI: We raised our interest rate to 2.75% - December 2026")).toBe(false);
    expect(looksFrench("Stellantis auto plant sale reversed in 3-year deal with Unifor")).toBe(
      false,
    );
    expect(isWorthy({ title: "Le gouverneur explique la décision sur le taux" })).toBe(false);
  });
});

describe("the agent, version 3 (2026-12-12)", () => {
  it("logs yt-dlp's warnings instead of stopping on the first one", () => {
    // Version 5 runs yt-dlp through one function, Run-Yt.
    const run = AGENT_PS1.slice(AGENT_PS1.indexOf("function Run-Yt"));
    expect(run.indexOf("$ErrorActionPreference = 'Continue'")).toBeGreaterThan(-1);
    expect(run.indexOf("$ErrorActionPreference = 'Continue'")).toBeLessThan(
      run.indexOf("Start-Process -FilePath $yt"),
    );
    expect(run).toContain("-cmatch '^ERROR'");
  });

  it("version 4 (2026-12-16): no download or request can hang the agent", () => {
    const run = AGENT_PS1.slice(AGENT_PS1.indexOf("function Run-Yt"));
    expect(AGENT_VERSION).toBe("5");
    expect(run).toContain("$p.WaitForExit($YtMaxMs)");
    expect(run).toContain("taskkill.exe /T /F /PID $p.Id");
    expect(run).toContain("'--match-filter', '!is_live'");
    expect(run).toContain("'--', $job.url");
    expect(AGENT_PS1).toContain("$YtMaxMs = 90 * 60000");
    expect(AGENT_PS1).toContain("$next = Invoke-RestMethod -TimeoutSec 60");
    expect(AGENT_PS1).not.toMatch(/Invoke-(RestMethod|WebRequest) (?!-TimeoutSec)/);
    expect(upcomingWait("[download] x does not pass filter (!is_live), skipping ..")).toBe(7200);
  });

  it("waits for a livestream or premiere that has not happened, without counting a failure", () => {
    expect(
      upcomingWait("ERROR: [youtube] J3ybTwU2-nQ: This live event will begin in 3 days."),
    ).toBe(3 * 86400 + 5400);
    expect(upcomingWait("ERROR: [youtube] x: This live event will begin in 27 hours.")).toBe(
      27 * 3600 + 5400,
    );
    expect(upcomingWait("ERROR: Premieres in 40 minutes")).toBe(40 * 60 + 5400);
    expect(upcomingWait("ERROR: This live event will begin in a few moments.")).toBe(3600 + 5400);
    expect(upcomingWait("ERROR: Sign in to confirm you're not a bot")).toBeNull();
  });
});
