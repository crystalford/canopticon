// Where clips go, network by network, and the hourly drip (2026-12-12, the
// author: nothing had gone out by morning, posts went two hours apart, the
// page grouped everything as "TikTok, Shorts and Instagram" beside X though
// Bluesky and others were connected; "i don't think we want a daily cap").

import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Outlet } from "../src/clips/outlets";
import {
  SHORTS_PER_DAY,
  TIKTOK_PER_DAY,
  countByNetwork,
  mayPost,
  shortsGapMin,
  youtubeChannel,
} from "../src/clips/queue";
import { secretOf, serviceOf } from "../src/clips/youtube";
import { NETWORK_ICONS, networkIcon } from "../src/site/network-icons";
import { postChips, renderClipsPosting } from "../src/site/pages/clips-admin";
import { youtubeRow } from "../src/site/pages/settings";
import { shareSheet } from "../src/site/pages/share-sheet";
import { SITE_CSS } from "../src/site/styles";

const outlets: Outlet[] = [
  {
    id: "tiktok",
    name: "TikTok",
    via: "Buffer",
    auto: true,
    today: 7,
    limit: 15,
    rule: "Every hourly clip",
  },
  {
    id: "youtube",
    name: "YouTube",
    via: "Direct",
    auto: true,
    today: 3,
    limit: 10,
    rule: "Scored 7 or more",
  },
  {
    id: "instagram",
    name: "Instagram",
    via: "",
    auto: false,
    today: 0,
    limit: null,
    rule: "Every hourly clip",
  },
  {
    id: "bluesky",
    name: "Bluesky",
    via: "Direct",
    auto: true,
    today: 2,
    limit: null,
    rule: "Every hourly clip up to 10 minutes",
  },
  {
    id: "mastodon",
    name: "Mastodon",
    via: "Direct",
    auto: false,
    today: 0,
    limit: null,
    rule: "Every hourly clip up to 10 minutes",
  },
  {
    id: "substack",
    name: "Substack",
    via: "Buffer",
    auto: true,
    today: 1,
    limit: 2,
    rule: "A Note with the piece behind the clip",
  },
];
const m = {
  chosen: [],
  planned: [],
  queue: [],
  candidates: [],
  sources: [],
  spentToday: [],
  spentMonth: 0,
  week: [],
} as never;
const at = (h: number) => new Date(Date.UTC(2026, 11, 12, h + 5)).toISOString();
const line = {
  x: new Map(),
  shorts: new Map([
    [
      "a1",
      {
        pos: 1,
        at: at(7),
        headline: "U.S., Russia and Latvia clash over Sudan sanctions at the UN",
        score: 7,
      },
    ],
    [
      "a2",
      {
        pos: 2,
        at: at(8),
        headline: "Lloyd Axworthy on Carney's control over the Liberal caucus",
        score: 6,
      },
    ],
    [
      "a3",
      {
        pos: 3,
        at: at(9),
        headline: "Wainwright victim's mother and the call for a coroner's inquiry",
        score: 7,
      },
    ],
    ["a4", { pos: 4, at: null, headline: "Later", score: 7 }],
  ]),
};
const next = {
  caps: { x: 1, shorts: SHORTS_PER_DAY },
  x: { clip: null, at: null, today: 1 },
  shorts: { clip: null, at: null, today: 7 },
};

describe("three a day (2026-12-12, evening)", () => {
  it("posts at TikTok's pace (ten a day since the drip), hand posts counted", () => {
    expect(SHORTS_PER_DAY).toBe(10);
    expect(shortsGapMin(SHORTS_PER_DAY)).toBe(96);
    // The spacing below is the old three-a-day one, kept to test mayPost.
    expect(TIKTOK_PER_DAY).toBe(15);
    const gap = shortsGapMin(3);
    const last = Date.parse("2026-12-12T12:00:20Z"); // 7:00:20 am Ottawa
    // 12:30 pm: five and a half hours on, the second goes.
    expect(
      mayPost(new Date("2026-12-12T17:30:05Z"), { postedToday: 1, cap: 3, last, gapMin: gap }),
    ).toBe(true);
    // 10 am: too soon.
    expect(
      mayPost(new Date("2026-12-12T15:00:05Z"), { postedToday: 1, cap: 3, last, gapMin: gap }),
    ).toBe(false);
    // Three already out today, two of them by hand: nothing more.
    expect(
      mayPost(new Date("2026-12-13T02:00:05Z"), { postedToday: 3, cap: 3, last, gapMin: gap }),
    ).toBe(false);
  });

  it("counts today's posts by network, X from its own column", () => {
    const since = Date.parse("2026-12-12T05:00:00Z");
    const rows = [
      {
        buffer_sent: JSON.stringify([
          { service: "tiktok", at: "2026-12-12T09:00:00Z" },
          { service: "youtube", at: "2026-12-12T09:01:00Z" },
          { service: "bluesky", at: "2026-12-11T09:01:00Z" },
        ]),
        x_posted_at: "2026-12-12T15:00:00Z",
      },
      {
        buffer_sent: JSON.stringify([{ service: "failed", at: "2026-12-12T09:00:00Z" }]),
        x_posted_at: null,
      },
      { buffer_sent: "not json", x_posted_at: null },
    ];
    expect(countByNetwork(rows, since)).toEqual({ tiktok: 1, youtube: 1, x: 1 });
  });
});

describe("where clips go, on the Posting page", () => {
  const html = renderClipsPosting({
    m,
    claude: true,
    apify: null,
    x: "canoptics",
    buffer: true,
    autopilot: true,
    next,
    line,
    outlets,
    upNext: [
      {
        net: "tiktok",
        today: 2,
        pace: { perDay: 10, min: 6 },
        waiting: 4,
        next: { id: "c1", headline: "Joly on the plant", score: 8, at: "2026-12-14T14:00:00.000Z" },
      },
      {
        net: "bluesky",
        today: 6,
        pace: { perDay: 6, min: 7 },
        waiting: 1,
        next: { id: "c2", headline: "Ford on tariffs", score: 7, at: null },
      },
      { net: "threads", today: 0, pace: { perDay: 8, min: 6 }, waiting: 0, next: null },
    ],
    flash: {},
  } as never);

  it("shows one hourly lane, X apart, and every network with its logo", () => {
    expect(html).toContain("Every hour");
    expect(html).not.toContain("TikTok, Shorts and Instagram");
    expect(html).toContain("Where clips go");
    for (const o of outlets) expect(html).toContain(`<strong>${o.name}</strong>`);
    expect(html).toContain("7 of 15 today");
    expect(html).toContain("Connect");
    expect(html).toContain("By hand");
    expect(html).not.toContain('name="shorts" min=');
    // TikTok's own lane leads since the drip, each network at its own pace.
    // Up next (2026-12-14): a row for every network autopilot reaches, X too.
    expect(html).toContain("<h3>Up next</h3>");
    expect(html.match(/class="un-row"/g)?.length).toBe(4);
    expect(html).toContain("Joly on the plant");
    expect(html).toContain("2 of 10");
    expect(html).toContain("4 waiting");
    expect(html).toContain('<span class="un-at off">Tomorrow</span>');
    expect(html.match(/un-at off">Tomorrow/g)?.length).toBe(1);
    expect(html).toContain("Nothing waiting it can take");
    expect(html).toContain("each network's posts a day and lowest score");
    // The networks and the pace fold away under one line (2026-12-13).
    expect(html).toContain('<details class="ap-fold" id="nets">');
    expect(html).toContain('id="pace"');
  });

  it("draws every network's logo", () => {
    for (const id of [
      "x",
      "tiktok",
      "youtube",
      "instagram",
      "threads",
      "bluesky",
      "mastodon",
      "facebook",
      "linkedin",
      "substack",
    ])
      expect(NETWORK_ICONS[id]?.path.length).toBeGreaterThan(50);
    expect(networkIcon("nope")).toBe("");
    if (process.env.PREVIEW_OUT)
      writeFileSync(
        process.env.PREVIEW_OUT,
        `<!doctype html><meta charset="utf-8"><style>${SITE_CSS}</style><body style="padding:24px;background:#f6f7f9">${html.slice(html.indexOf('<section class="adm-card ap'), html.indexOf("</section>", html.indexOf('<section class="adm-card ap')) + 10)}</body>`,
      );
  });
});

describe("a second YouTube channel (2026-12-12)", () => {
  const base = {
    only: null,
    sent: false,
    main: true,
    second: true,
    mainFull: false,
    secondFull: false,
    high: true,
  } as const;

  it("sends 8s and up to the main channel and the rest to the second", () => {
    expect(youtubeChannel(base).channel).toBe(1);
    expect(youtubeChannel({ ...base, high: false }).channel).toBe(2);
    expect(youtubeChannel({ ...base, mainFull: true }).channel).toBe(2);
    expect(youtubeChannel({ ...base, mainFull: true, secondFull: true }).channel).toBeNull();
    expect(youtubeChannel({ ...base, sent: true }).channel).toBeNull();
    expect(youtubeChannel({ ...base, second: false, high: false }).line).toContain("scored");
    expect(youtubeChannel({ ...base, only: 2, high: true }).channel).toBe(2);
    expect(youtubeChannel({ ...base, only: 1, second: false }).channel).toBe(1);
  });

  it("keeps each channel's key and record apart", () => {
    expect(secretOf(1)).toBe("youtube_oauth");
    expect(secretOf(2)).toBe("youtube2_oauth");
    expect(serviceOf(2)).toBe("youtube2");
    expect(networkIcon("youtube2")).toContain(NETWORK_ICONS.youtube?.hex ?? "x");
  });

  it("offers the second channel on Settings once the main one is connected", () => {
    expect(youtubeRow(null)).not.toContain("Connect a second channel");
    const off = youtubeRow("Canopticon");
    expect(off).toContain("Connect a second channel");
    expect(off).toContain('name="second" value="1"');
    const on = youtubeRow("Canopticon", "thecanopticon");
    expect(on).toContain("thecanopticon");
    expect(on).toContain('value="youtube2_oauth"');
  });
});

describe("the posting strip (2026-12-12)", () => {
  const clip = {
    id: "abcdefabcdefabcd",
    kind: "clip",
    status: "cut",
    clip_key: "clips/a.mp4",
    vertical_key: "clips/a-v.mp4",
    clip_start: 0,
    clip_end: 90,
    public: 1,
    buffer_sent: JSON.stringify([
      { service: "tiktok", at: "2026-12-12T09:00:00Z" },
      { service: "youtube", name: "direct", id: "abc123", at: "2026-12-12T09:00:00Z" },
    ]),
    headline: "A clip",
  } as never;
  const args = {
    m,
    claude: true,
    apify: null,
    x: "canoptics",
    buffer: true,
    youtube: "canopticon",
    youtube2: "CANOPTICON (@thecanopticon)",
    networks: { bluesky: "me.bsky.social" },
    outlets: [
      { id: "tiktok", name: "TikTok", via: "Buffer", auto: true, today: 0, limit: 15, rule: "" },
      { id: "substack", name: "Substack", via: "Buffer", auto: true, today: 0, limit: 2, rule: "" },
    ],
    flash: {},
  } as never;

  it("shows sent networks as sent, offers the rest with their logos, hides the unconnected", () => {
    const { chips } = postChips(clip, args);
    const by = Object.fromEntries(chips.map((c) => [c.id, c.state]));
    expect(by).toEqual({
      x: "go",
      tiktok: "sent",
      youtube: "sent",
      bluesky: "go",
    });
    expect(chips.find((c) => c.id === "youtube")?.href).toBe("https://youtu.be/abc123");
    const html = shareSheet(clip, args, { back: "" });
    // Each video goes to one channel (2026-12-29).
    expect(html).toContain("It is on YouTube 1. Each video goes to one channel.");
    expect(html).toContain("YouTube 2");
    expect(html).toContain("Queue it");
    expect(html).not.toContain("Instagram");
    expect(html.match(/class="vsh-p"/g)?.length).toBe(5);
  });

  it("hands over the video while Buffer refuses posts (2026-12-22)", () => {
    const unsent = { ...(clip as object), buffer_sent: null, post: 'He said "no"' } as never;
    const rest = {
      ...(args as object),
      outlets: [
        {
          id: "tiktok",
          name: "TikTok",
          via: "Buffer",
          auto: true,
          today: 0,
          limit: 15,
          rule: "",
          resting: "2027-01-08T02:00:00Z",
        },
      ],
    } as never;
    expect(postChips(unsent, rest).chips.find((c) => c.id === "tiktok")?.state).toBe("hand");
    const html = shareSheet(unsent, rest, { back: "" });
    expect(html).toContain("By hand");
    expect(html).toContain('href="/clips/abcdefabcdefabcd-v.mp4"');
    expect(html).toContain('data-share-text="He said &quot;no&quot;"');
  });

  it("offers the vertical when a Buffer network needs it", () => {
    const flat = { ...(clip as object), vertical_key: null, buffer_sent: null } as never;
    const out = postChips(flat, args);
    expect(out.vertical).toBe(true);
    expect(out.chips.some((c) => c.id === "tiktok")).toBe(false);
  });
});

describe("the main YouTube channel's pace (2026-12-13)", () => {
  const H = 3600_000;
  const day = Date.parse("2026-12-13T05:00:00Z");
  it("takes three a day, three hours apart, hand uploads counted", async () => {
    const { mainRoom } = await import("../src/clips/queue");
    expect(mainRoom([], day + 10 * H, day, 3, 180).open).toBe(true);
    const soon = mainRoom([day + 9 * H], day + 10 * H, day, 3, 180);
    expect(soon.open).toBe(false);
    expect(soon.nextAt).toBe(day + 12 * H);
    expect(mainRoom([day + 6 * H], day + 10 * H, day, 3, 180).open).toBe(true);
    const full = mainRoom([day + 1 * H, day + 4 * H, day + 7 * H], day + 12 * H, day, 3, 180);
    expect(full.open).toBe(false);
    expect(full.nextAt).toBe(day + 24 * H);
    // Yesterday's evening uploads count toward the gap, not today's three.
    expect(mainRoom([day - 1 * H], day + 1 * H, day, 3, 180).open).toBe(false);
    expect(mainRoom([day - 4 * H, day - 2 * H, day - 1.5 * H], day + 2 * H, day, 3, 180).open).toBe(
      true,
    );
  });
  it("sends a clip to the second channel while the main one waits, and says why", async () => {
    const { youtubeChannel } = await import("../src/clips/queue");
    const base = {
      only: null,
      sent: false,
      main: true,
      second: true,
      secondFull: false,
      high: true,
    };
    expect(youtubeChannel({ ...base, mainFull: true, mainWhy: "Wait." }).channel).toBe(2);
    expect(
      youtubeChannel({ ...base, second: false, mainFull: true, mainWhy: "Wait." }).line,
    ).toContain("Wait.");
    expect(youtubeChannel({ ...base, only: 1, mainFull: true, mainWhy: "Wait." }).line).toBe(
      "Wait.",
    );
  });
});
