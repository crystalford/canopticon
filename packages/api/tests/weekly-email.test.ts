// Making the site subscribable (2026-12-01): follow by kind as well as topic,
// a weekly email built from what was published (sent by a button in Admin,
// never on a schedule), feeds filtered by kind, a privacy page, and a support
// button that stays hidden until its address is set.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "../src/index";
import { cannotSend, sendDigests } from "../src/lib/email";
import {
  type DigestItem,
  FOLLOW_KINDS,
  cleanKinds,
  digestHtml,
  digestSubject,
  digestText,
  followItems,
  kindsPhrase,
  nextDigest,
  subscriberLinks,
  wants,
} from "../src/site/digest";
import { type DigestModel, perReader } from "../src/site/digest-data";
import { feedItems } from "../src/site/feeds";
import { SUPPORT_URL } from "../src/site/layout";
import { digestCard } from "../src/site/pages/admin";
import { consentWording, feedAddress, renderFollow } from "../src/site/pages/follow";

const env = { ANTHROPIC_API_KEY: "test", LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

const item = (over: Partial<DigestItem>): DigestItem => ({
  follow: "essay",
  label: "Essay",
  topic: "Housing",
  title: "A title",
  summary: "A summary.",
  url: "https://canopticon.com/articles/a",
  date: "2026-11-30",
  ...over,
});

describe("following by kind", () => {
  it("keeps only known kinds, in the page's order, and names them", () => {
    expect(cleanKinds(["method", "nope", "theory"])).toEqual(["theory", "method"]);
    expect(kindsPhrase([])).toBe("");
    expect(kindsPhrase(["news"])).toBe("news");
    expect(kindsPhrase(["method", "theory"])).toBe("theories and methods");
    expect(kindsPhrase(["method", "theory", "news"])).toBe("3 kinds of piece");
  });

  it("words the consent for topics, kinds or both, unchanged when nothing is picked", () => {
    expect(consentWording([])).toContain("covering anything on the site.");
    expect(consentWording([], ["method"])).toContain("covering methods.");
    expect(consentWording(["Housing", "Economics"], ["news"])).toContain(
      "covering news in 2 fields.",
    );
  });

  it("gives the combined feed's address with kinds", () => {
    expect(feedAddress([])).toBe("canopticon.com/feed.xml");
    expect(feedAddress(["Housing"])).toBe("canopticon.com/feeds/housing.xml");
    expect(feedAddress([], ["method"])).toBe("canopticon.com/feed.xml?k=method");
    expect(feedAddress(["Housing"], ["news", "theory"])).toBe(
      "canopticon.com/feed.xml?t=housing&k=theory,news",
    );
  });

  it("shows a box for every kind on Follow, ticked from the address", () => {
    const page = renderFollow({ kinds: ["method"] });
    for (const k of FOLLOW_KINDS) expect(page).toContain(`data-kind="${k.id}"`);
    expect(page).toMatch(/value="method" checked/);
    expect(page).toContain("covering methods.");
    expect(page).toContain('href="/privacy"');
  });

  it("files every piece under a kind, news and methods included", () => {
    const all = followItems();
    const kinds = new Set(all.map((i) => i.follow));
    for (const k of ["theory", "method", "news", "essay", "research", "proposal"]) {
      expect(kinds.has(k as never), k).toBe(true);
    }
    expect(all.every((i, n) => n === 0 || (all[n - 1]?.date ?? "") >= i.date)).toBe(true);
  });

  it("filters a reader's pieces by topic and kind, nothing picked meaning all", () => {
    const a = item({ follow: "method", topic: "Housing" });
    expect(wants(a, { topics: [], kinds: [] })).toBe(true);
    expect(wants(a, { topics: ["Housing"], kinds: ["method"] })).toBe(true);
    expect(wants(a, { topics: ["Economics"], kinds: [] })).toBe(false);
    expect(wants(a, { topics: [], kinds: ["news"] })).toBe(false);
  });

  it("serves feeds narrowed to a kind, with methods and proposals in them", async () => {
    const methods = feedItems([], ["method"]);
    expect(methods.length).toBeGreaterThan(0);
    expect(methods.every((i) => i.kind === "Method")).toBe(true);
    expect(feedItems([], ["proposal"]).length).toBeGreaterThan(0);
    const res = await get("/feed.xml?k=method");
    const xml = await res.text();
    expect(xml).toContain("(method)</title>");
    expect(xml).toContain("feed.xml?k=method");
  });
});

describe("the weekly email", () => {
  const items = [
    item({ url: "u1", date: "2026-11-30", title: "Newest" }),
    item({ url: "u2", date: "2026-11-26" }),
    item({ url: "u3", date: "2026-11-10" }),
  ];

  it("carries the past week before the first send, and never repeats a piece", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(nextDigest(now, null, new Set(), items).map((i) => i.url)).toEqual(["u1", "u2"]);
    expect(
      nextDigest(now, "2026-11-29T10:00:00Z", new Set(["u2"]), items).map((i) => i.url),
    ).toEqual(["u1"]);
  });

  it("names the newest piece in the subject and gives every link a reader needs", () => {
    expect(digestSubject(items.slice(0, 2))).toBe("Canopticon: Newest, and 1 more");
    const links = subscriberLinks("a+b@c.co", "tok");
    const text = digestText(items, links);
    expect(text).toContain("unsubscribe?token=tok");
    expect(text).toContain("follow?email=a%2Bb%40c.co");
    const html = digestHtml([item({ title: "<b>x</b>" })], links);
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("Unsubscribe");
  });

  it("sends nothing without a key and a mailing address", async () => {
    expect(cannotSend({} as never)).toMatch(/RESEND_API_KEY/);
    expect(cannotSend({ RESEND_API_KEY: "k" } as never)).toMatch(/MAILING_ADDRESS/);
    const r = await sendDigests({} as never, [
      { to: "a@b.co", subject: "s", text: "t", html: "<body></body>", unsubscribe: "u" },
    ]);
    expect(r).toMatchObject({ sent: 0, failed: 1 });
  });

  it("sends each reader only what they picked, and skips readers with nothing", () => {
    const m: DigestModel = {
      items: [item({ url: "a", follow: "method" }), item({ url: "b", follow: "news" })],
      subscribers: [
        { email: "x@y.co", unsubscribeToken: "1", topics: [], kinds: ["method"] },
        { email: "z@y.co", unsubscribeToken: "2", topics: ["Economics"], kinds: [] },
      ],
      pending: 1,
      lastSentAt: null,
      blocked: null,
    };
    const r = perReader(m);
    expect(r).toHaveLength(1);
    expect(r[0]?.items.map((i) => i.url)).toEqual(["a"]);
    expect(digestCard(m)).toContain("2 new pieces for 1 reader");
    expect(digestCard({ ...m, blocked: "no RESEND_API_KEY — nothing was sent" })).toContain(
      "Can't send yet: no RESEND_API_KEY",
    );
  });
});

describe("privacy and support", () => {
  it("serves a privacy page linked from the footer", async () => {
    const res = await get("/privacy");
    expect(res.status).toBe(200);
    const page = await res.text();
    expect(page).toContain("Google Analytics");
    expect(page).toContain("Resend");
    expect((await (await get("/")).text()).includes('href="/privacy"')).toBe(true);
  });

  it("shows no support button until its address is set", () => {
    if (!SUPPORT_URL) expect(renderFollow()).not.toContain("Buy me a coffee");
    else expect(renderFollow()).toContain(SUPPORT_URL);
  });
});

// Both email settings are GitHub secrets the deploy passes to the Worker
// (2026-12-03): before this the site could read them and nothing set them.
describe("the email settings reach the site", () => {
  it("pushes the Resend key and the mailing address on deploy, when they are set", () => {
    const deploy = readFileSync(
      new URL("../../../.github/workflows/deploy-api.yml", import.meta.url),
      "utf8",
    );
    for (const name of ["RESEND_API_KEY", "MAILING_ADDRESS"]) {
      expect(deploy).toContain(`${name}: \${{ secrets.${name} }}`);
      expect(deploy).toContain(`wrangler secret put ${name}`);
    }
  });
});
