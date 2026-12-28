// Published (2026-12-25, step 6 of docs/admin-plan.md): everything that is
// out in one list, with how often it was seen and where it has gone.

import { describe, expect, it } from "vitest";
import { withAddOns } from "../src/addons/state";
import type { Env } from "../src/env";
import { renderPublished, renderPublishedPiece } from "../src/site/pages/published";
import {
  type Out,
  type PublishedData,
  pieceOut,
  seenOf,
  sentOf,
  viewsOf,
} from "../src/site/published-data";
import { sharePieces } from "../src/site/share";
import { pageViews } from "../src/site/traffic";

type Clip = Parameters<typeof seenOf>[0];
const clip = (x: Partial<Clip>) =>
  ({ id: "a".repeat(16), day: "2026-12-20", text: "", ...x }) as Clip;
const out = (x: Partial<Out>): Out => ({
  kind: "clip",
  id: "a".repeat(16),
  title: "A clip",
  type: "Clip",
  date: "2026-12-20",
  site: 0,
  seen: [],
  sent: [],
  ...x,
});
const data = (items: Out[], x: Partial<PublishedData> = {}): PublishedData => ({
  items,
  clips: true,
  traffic: null,
  counted: true,
  email: { ready: 3, readers: 4, blocked: null, lastSentAt: null },
  ...x,
});
const look = (d: PublishedData, a: Partial<Parameters<typeof renderPublished>[1]> = {}) =>
  renderPublished(d, { show: "", sort: "", count: 20, today: "2026-12-25", flash: {}, ...a });

describe("how often a clip was seen", () => {
  it("counts a network once, by its larger number, most first", () => {
    const seen = seenOf(
      clip({
        x_views: 90,
        yt_views: 400,
        net_stats: JSON.stringify({
          twitter: { views: 120 },
          youtube: { views: 380 },
          tiktok: { views: 6282 },
          threads: { views: 0 },
        }),
      }),
    );
    expect(seen).toEqual([
      { net: "tiktok", name: "TikTok", views: 6282 },
      { net: "youtube", name: "YouTube", views: 400 },
      { net: "x", name: "X", views: 120 },
    ]);
    expect(viewsOf(out({ seen, site: 8 }))).toBe(6810);
  });

  it("says where it went, leaving out what failed and what still waits", () => {
    expect(
      sentOf(
        clip({
          x_id: "1",
          buffer_sent: JSON.stringify([
            { service: "tiktok" },
            { service: "instagram", queued: true },
            { service: "failed", name: "Buffer said no" },
            { service: "youtube2" },
            { service: "twitter" },
          ]),
          substack_sent: '{"failed":"no"}',
        }),
      ),
    ).toEqual(["x", "tiktok", "youtube"]);
    expect(sentOf(clip({ buffer_sent: "not json" }))).toEqual([]);
  });
});

describe("how often a page was opened", () => {
  it("is unknown while Google is not connected, and a number once it is", async () => {
    const env = {
      DB: {
        prepare: () => ({
          bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }),
        }),
      },
    } as unknown as Env;
    // Not connected: unknown, never nothing.
    expect(await pageViews(env)).toBeNull();
    const p = sharePieces()[0];
    if (!p) throw new Error("no pieces");
    expect(pieceOut(p, [], null).site).toBeNull();
    expect(pieceOut(p, [], new Map([[p.route, 12]])).site).toBe(12);
  });
});

describe("the page", () => {
  const piece = out({
    kind: "piece",
    id: "/articles/pay-on-proof",
    title: "Pay on proof",
    type: "Essay",
    date: "2026-11-30",
    site: 142,
  });
  const sent = out({
    id: "b".repeat(16),
    title: "Sent one",
    sent: ["x", "tiktok"],
    seen: [{ net: "tiktok", name: "TikTok", views: 900 }],
    site: 4,
  });
  const fresh = out({ id: "c".repeat(16), title: "Fresh one", date: "2026-12-24", site: 0 });

  it("lists everything with its numbers and where it went", () => {
    const html = look(data([fresh, sent, piece]));
    expect(html).toContain("<b>904 views</b>, 900 on TikTok, 4 on the site");
    expect(html).toContain("<b>142 views</b> on the site");
    expect(html).toContain("Sent to X, TikTok");
    expect(html).toContain("Not opened yet");
    expect(html).toContain('href="/admin/published/piece?at=%2Farticles%2Fpay-on-proof"');
    expect(html).toContain(`href="/admin/clips/${"b".repeat(16)}"`);
    expect(html).toContain("3 pieces ready to look at");
  });

  it("narrows, puts the most viewed first, and shows more", () => {
    const only = look(data([fresh, sent, piece]), { show: "unsent" });
    expect(only).toContain("Fresh one");
    expect(only).not.toContain("Sent one");
    // Older than two weeks: not something still to send.
    expect(only).not.toContain("Pay on proof");
    const top = look(data([fresh, piece, sent]), { sort: "views" });
    expect(top.indexOf("Sent one")).toBeLessThan(top.indexOf("Pay on proof"));
    const many = Array.from({ length: 30 }, (_, i) => out({ title: `Clip number ${i}.` }));
    const some = look(data(many));
    expect(some).toContain("20 of 30");
    expect(some).toContain('href="/admin/published?n=60#i20"');
    expect(look(data(many), { count: 60 })).toContain('id="i20"');
  });

  it("says what could not be read, and never calls it nothing", () => {
    const html = look(data([{ ...piece, site: null }], { clips: false, counted: false }));
    expect(html).toContain(
      "Your videos could not be read just now. Views on the site could not be read just now.",
    );
    expect(html).not.toContain("Not opened yet");
  });

  it("follows the add-ons", () => {
    const html = withAddOns(new Set(["social", "email"]), () =>
      look(data([sent]), { show: "unsent" }),
    );
    expect(html).not.toContain("Not sent yet");
    expect(html).not.toContain("Sent to X");
    expect(html).not.toContain("/admin/clips/youtube");
    expect(html).toContain("Sent one");
  });

  it("gives a piece its own page with its posts, its picture and its clips", () => {
    const p = sharePieces().find((x) => x.route === "/articles/pay-on-proof");
    if (!p) throw new Error("no such piece");
    const x = { piece: p, out: piece, share: { accounts: {}, sends: new Map() }, inEmail: true };
    const a = {
      clips: [{ id: "d".repeat(16), title: "The minister on it", day: "2026-12-01", seconds: 70 }],
      picture: "/og/articles/pay-on-proof.png",
      flash: {},
    };
    const html = renderPublishedPiece(x, a);
    expect(html).toContain("Send it out");
    expect(html).toContain("The minister on it");
    expect(html).toContain("this week's email");
    expect(html).toContain('download="canopticon-pay-on-proof.png"');
    expect(withAddOns(new Set(["social"]), () => renderPublishedPiece(x, a))).not.toContain(
      "Send it out",
    );
  });
});
