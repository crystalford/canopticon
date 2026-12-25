// Admin, started over (2026-12-08): one frame with places down the left; an
// Overview of what ran and what it made; every connection on Settings; the
// desk at Writing; no processing queue.

import { describe, expect, it } from "vitest";
import type { Home } from "../src/site/admin-home";
import { ADMIN_PLACES, adminFrame } from "../src/site/pages/admin-frame";
import { renderOverview } from "../src/site/pages/admin-overview";
import { renderSettings } from "../src/site/pages/settings";

describe("Admin's frame", () => {
  it("lists every place once and marks the current one", () => {
    const html = adminFrame("published", "<p>x</p>");
    for (const p of ADMIN_PLACES) expect(html).toContain(`href="${p.href}"`);
    expect(html).toContain('<a href="/admin/clips" class="adm-l on" aria-current="page"');
    expect((html.match(/aria-current/g) ?? []).length).toBe(1);
  });
});

describe("Overview", () => {
  const clip = {
    id: "601753632f514b2d",
    day: "2026-12-08",
    source: "parlvu",
    source_title: "Question Period for HoC Sitting No. 181",
    reasons: "[]",
    speaker: "Mélanie Joly",
    headline: "Joly on Stellantis and the Brampton jobs",
    dek: "A Conservative asked what Ottawa will recover.",
    clip_key: "clips/601753632f514b2d.mp4",
    x_url: null,
  } as never;

  const home = (o: Partial<Home> = {}): Home => ({
    today: "2026-12-08",
    autopilot: true,
    x: "canoptics",
    buffer: true,
    next: null,
    line: null,
    spentCents: 123,
    monthCents: 4567,
    work: null,
    best: [clip],
    stories: [],
    toUpload: 0,
    stale: [],
    activity: [],
    ...o,
  });

  it("shows the status strip, the best clips, what is coming up and the log by day, newest first", () => {
    const html = renderOverview({
      home: home({
        activity: [
          {
            at: "2026-12-08T22:41:00Z",
            kind: "clip",
            text: "Cut and put on the site: Joly",
            href: "/clips/601753632f514b2d",
          },
          { at: "2026-12-07", kind: "publish", text: "Published A piece", href: "/articles/a" },
        ],
      }),
      waiting: 0,
      now: new Date("2026-12-08T23:00:00Z"),
    });
    expect(html).toContain("<h1>What ran</h1>");
    expect(html).toContain("Joly on Stellantis and the Brampton jobs");
    expect(html).toContain("$1.23");
    expect(html).toContain("Nothing waits on you");
    expect(html).toContain("Coming up");
    expect(html.indexOf("8 December 2026")).toBeLessThan(html.indexOf("7 December 2026"));
    expect(html).toContain("5:41 pm");
  });

  it("lists what needs a decision, with a way to act on each", () => {
    const html = renderOverview({
      home: home({
        autopilot: false,
        buffer: false,
        best: [],
        toUpload: 4,
        stories: [{ story: "Bail reform", clips: 3, best: 8 }],
        activity: [],
      }),
      waiting: 2,
    });
    expect(html).toContain("Autopilot is paused");
    expect(html).toContain("Turn it on");
    expect(html).toContain("Bail reform");
    expect(html).toContain('href="/admin/clips/uploads"');
    expect(html).toContain("Buffer not connected");
    expect(html).toContain("Uploads waiting to publish");
    expect(html).toContain("Nothing has run in the last two weeks.");
  });
});

describe("Settings", () => {
  it("holds every connection: Claude, X, Apify, Bluesky, Mastodon and email", () => {
    const html = renderSettings({
      claude: true,
      apify: null,
      x: null,
      buffer: null,
      accounts: {},
      email: { key: false, address: false },
      flash: {},
    });
    expect(html).toContain('action="/op/admin/clips/x/start"');
    expect(html).toContain('action="/op/admin/clips/keys/apify"');
    expect(html).toContain('href="/admin/claude"');
    expect(html).toContain("Bluesky");
    expect(html).toContain("Mastodon");
    expect(html).toContain("the Resend key and a mailing address are missing");
    expect(html).toContain('action="/op/admin/clips/keys/buffer"');
    expect(html).toContain('<a href="/admin/add-ons" class="adm-l on"');
  });

  it("says who X posts as once connected", () => {
    const html = renderSettings({
      claude: true,
      apify: null,
      x: "CANOPTIC0N",
      buffer: "tiktok:canopticon, youtube:Canopticon",
      accounts: {},
      email: { key: true, address: true },
      flash: { done: "X is connected as @CANOPTIC0N." },
    });
    expect(html).toContain("posts as <code>@CANOPTIC0N</code>");
    expect(html).toContain("X is connected as @CANOPTIC0N.");
    expect(html).toContain("sends through Resend");
    expect(html).toContain("Buffer</strong> is connected: tiktok:canopticon, youtube:Canopticon");
  });
});

describe("Buffer", () => {
  it("shares the vertical now, with a title and category for YouTube", async () => {
    const { postInput, isShort } = await import("../src/clips/buffer");
    const yt = { id: "c1", name: "Canopticon", service: "youtube" };
    const input = postInput(
      yt,
      "Joly on Stellantis.",
      "https://canopticon.com/clips/a-v.mp4",
      "Joly on Stellantis",
    );
    expect(input).toMatchObject({
      channelId: "c1",
      mode: "shareNow",
      schedulingType: "automatic",
      assets: [{ video: { url: "https://canopticon.com/clips/a-v.mp4" } }],
      metadata: { youtube: { title: "Joly on Stellantis", categoryId: "25", madeForKids: false } },
    });
    expect(isShort({ id: "x", name: "x", service: "twitter" })).toBe(false);
    expect(isShort({ id: "t", name: "t", service: "tiktok" })).toBe(true);
  });

  it("reads the channels through the account's organization", async () => {
    const { bufferChannels } = await import("../src/clips/buffer");
    const calls: string[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      const q = String(JSON.parse(String(init.body)).query);
      calls.push(q);
      const data = q.includes("account")
        ? { account: { organizations: [{ id: "org1" }] } }
        : { channels: [{ id: "c1", name: "canopticon", displayName: null, service: "TIKTOK" }] };
      return new Response(JSON.stringify({ data }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await bufferChannels("k", f);
    expect(r).toEqual({
      ok: true,
      org: "org1",
      channels: [{ id: "c1", name: "canopticon", service: "tiktok" }],
    });
    expect(calls).toHaveLength(2);
  });
});

describe("Admin's places, consolidated (2026-12-11)", () => {
  it("has its places, each with its own pages as tabs", async () => {
    const { TAB_GROUPS, clipsTabs, clipsFilter } = await import("../src/site/pages/clips-tabs");
    expect(ADMIN_PLACES.map((p) => p.name)).toEqual([
      "Home",
      "Stories",
      "Search",
      "Published",
      "Settings",
    ]);
    const labels = (g: keyof typeof TAB_GROUPS) => TAB_GROUPS[g].map((t) => t.label);
    expect(labels("stories")).toEqual([
      "Stories",
      "Coming up",
      "Video ideas",
      "Videos",
      "Practice",
    ]);
    expect(labels("search")).toEqual(["Everything", "What was paid", "What was said"]);
    expect(labels("published")).toEqual(["Clips", "Posts", "Weekly email", "Visitors", "YouTube"]);
    expect(labels("settings")).toEqual(["Add-ons", "Accounts", "Clip sources", "Brand"]);
    // Each place opens on its first tab.
    for (const [place, tabs] of Object.entries(TAB_GROUPS))
      expect(ADMIN_PLACES.find((p) => p.id === place)?.href, place).toBe(tabs[0]?.href);
    // To upload and This week light Clips; nothing points off to the site.
    expect(clipsTabs("upload")).toContain('href="/admin/clips" class="ctab on"');
    expect(clipsTabs("week")).toContain('href="/admin/clips" class="ctab on"');
    expect(clipsTabs("today")).not.toContain("/videos");
    expect(clipsFilter("upload")).toContain('href="/admin/clips/uploads" class="cf-o on"');
  });
});
