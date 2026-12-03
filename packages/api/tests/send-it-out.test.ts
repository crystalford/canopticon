// Send it out (2026-12-03): /admin/share offers each new piece as a post
// written from its own title and sentence (no model), posts it to a connected
// Bluesky or Mastodon account when a button is pressed, and opens the other
// networks with it filled in. The deploy tells the feed hub and saves changed
// pieces to the Internet Archive.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import app from "../src/index";
import { fields } from "../src/site/content/store";
import { HUB } from "../src/site/feeds";
import { shareCard } from "../src/site/pages/admin";
import { SHARE_PAGE, renderShare } from "../src/site/pages/share";
import { SITE_JS } from "../src/site/script";
import {
  HN_TITLE,
  type SharePiece,
  X_LIMIT,
  countedLength,
  firstSentence,
  graphemes,
  hnTitle,
  intents,
  linkFacets,
  longPost,
  recentPieces,
  sharePieces,
  shortPost,
  withoutLink,
} from "../src/site/share";
import {
  connectBluesky,
  connectMastodon,
  connected,
  mastodonHost,
  postBluesky,
  postMastodon,
} from "../src/site/share-accounts";
import { type ShareModel, openPieces, sentPieces } from "../src/site/share-data";
import { topicSlug } from "../src/site/theme";

const env = { ANTHROPIC_API_KEY: "test", LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

const piece = (over: Partial<SharePiece> = {}): SharePiece => ({
  route: "/articles/a-piece",
  url: "https://canopticon.com/articles/a-piece",
  title: "A piece: what the figures count",
  label: "Brief",
  topic: "Health",
  date: "2026-12-02",
  sentence: "One sentence that says what the piece found.",
  ...over,
});

/** operator_secrets, as much of D1 as the accounts use. */
function secretsDb() {
  const rows = new Map<string, { ciphertext: string; iv: string; hint: string }>();
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) {
          args = a;
          return stmt;
        },
        async first() {
          return rows.get(String(args[0])) ?? null;
        },
        async all() {
          return {
            results: [...rows.entries()]
              .filter(([name]) => args.includes(name))
              .map(([name, r]) => ({ name, hint: r.hint })),
          };
        },
        async run() {
          if (/^INSERT INTO operator_secrets/.test(sql))
            rows.set(String(args[0]), {
              ciphertext: String(args[1]),
              iv: String(args[2]),
              hint: String(args[3]),
            });
          if (/^DELETE FROM operator_secrets/.test(sql)) rows.delete(String(args[0]));
          return { success: true };
        },
      };
      return stmt;
    },
  };
  return { rows, env: { DB: db, SESSION_SECRET: "a-session-secret" } as unknown as Env };
}

interface Seen {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

/** A network that answers from a table and records what it was asked. */
function network(answers: Record<string, { status?: number; json?: unknown; bytes?: number }>) {
  const seen: Seen[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body;
    seen.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof body === "string" ? JSON.parse(body) : body,
    });
    const key = Object.keys(answers).find((k) => url.includes(k));
    const a = key ? answers[key] : undefined;
    if (!a) return new Response("not found", { status: 404 });
    if (a.bytes)
      return new Response(new Uint8Array(a.bytes), {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    return new Response(JSON.stringify(a.json ?? {}), { status: a.status ?? 200 });
  }) as typeof fetch;
  return { f, seen };
}

const BSKY_OK = {
  createSession: { json: { accessJwt: "jwt-1", did: "did:plc:abc", handle: "chris.bsky.social" } },
  uploadBlob: { json: { blob: { $type: "blob", ref: { $link: "bafy" }, mimeType: "image/png" } } },
  createRecord: { json: { uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz", cid: "c" } },
  "/card/": { bytes: 2048 },
};

describe("the posts", () => {
  const all = sharePieces();

  it("offers every followable piece, each with its address on the site", () => {
    expect(all.length).toBeGreaterThan(100);
    for (const p of all) {
      expect(p.url).toBe(`https://canopticon.com${p.route}`);
      expect(p.route).toMatch(/^\/(articles|papers|theories|methods|proposals|p)\//);
    }
  });

  it("writes a short post that fits X, carries the link, and never cuts a sentence", () => {
    for (const p of all) {
      const post = shortPost(p);
      expect(countedLength(post), p.route).toBeLessThanOrEqual(X_LIMIT);
      expect(post.endsWith(p.url), p.route).toBe(true);
      const words = withoutLink(post, p.url);
      // What stands above the link is the title, the sentence (whole, or its
      // first sentence whole), or both.
      const parts = words.split("\n\n");
      for (const part of parts) {
        expect(
          [p.title, p.title.split(/: /)[0], p.sentence, firstSentence(p.sentence)].includes(part),
          `${p.route}: ${part}`,
        ).toBe(true);
      }
    }
  });

  it("uses the sentence where it fits, its first sentence where the summary runs long", () => {
    expect(shortPost(piece())).toBe(
      "A piece: what the figures count\n\nOne sentence that says what the piece found.\n\nhttps://canopticon.com/articles/a-piece",
    );
    const long = piece({
      sentence:
        `The first sentence, which is short enough to stand alone here. ${"More follows. ".repeat(30)}`.trim(),
    });
    expect(shortPost(long)).toContain(
      "The first sentence, which is short enough to stand alone here.",
    );
    expect(shortPost(long)).not.toContain("More follows");
    const none = piece({ sentence: "" });
    expect(shortPost(none)).toBe(`${none.title}\n\n${none.url}`);
  });

  it("counts a link as 23 characters, and characters as a reader would", () => {
    expect(countedLength("a https://canopticon.com/articles/a-very-long-address-indeed b")).toBe(
      27,
    );
    expect(graphemes("é👍🏽")).toBe(2);
  });

  it("gives Hacker News a title it shows whole, and a longer post for LinkedIn", () => {
    const p = piece({
      title: `A subject of some length: ${"a long explanation of it ".repeat(5)}`.trim(),
    });
    expect(hnTitle(p)).toBe("A subject of some length");
    expect(hnTitle(piece()).length).toBeLessThanOrEqual(HN_TITLE);
    expect(longPost(piece())).toBe(
      "A piece: what the figures count\n\nOne sentence that says what the piece found.\n\nhttps://canopticon.com/articles/a-piece",
    );
  });

  it("opens each network's own submit page with the piece filled in", () => {
    const p = piece();
    const by = new Map(intents(p).map((i) => [i.id, new URL(i.href)]));
    expect(by.get("x")?.host).toBe("x.com");
    expect(by.get("x")?.searchParams.get("text")).toBe(shortPost(p));
    expect(by.get("threads")?.searchParams.get("text")).toBe(shortPost(p));
    expect(by.get("linkedin")?.searchParams.get("url")).toBe(p.url);
    expect(by.get("reddit")?.searchParams.get("url")).toBe(p.url);
    expect(by.get("reddit")?.searchParams.get("title")).toBe(p.title);
    expect(by.get("hn")?.host).toBe("news.ycombinator.com");
    expect(by.get("hn")?.searchParams.get("u")).toBe(p.url);
    expect(intents(p).find((i) => i.id === "email")?.href).toMatch(/^mailto:\?subject=A%20piece/);
  });

  it("marks a link by its bytes, and takes the piece's link out for Bluesky's card", () => {
    const text = "Café: see https://canopticon.com/a. Done";
    const [f] = linkFacets(text);
    const bytes = new TextEncoder().encode(text);
    expect(new TextDecoder().decode(bytes.slice(f?.index.byteStart, f?.index.byteEnd))).toBe(
      "https://canopticon.com/a",
    );
    expect(withoutLink(shortPost(piece()), piece().url)).toBe(
      "A piece: what the figures count\n\nOne sentence that says what the piece found.",
    );
  });
});

describe("the accounts", () => {
  it("refuses what is plainly not a handle or an app password, without asking Bluesky", async () => {
    const { env } = secretsDb();
    const { f, seen } = network(BSKY_OK);
    expect((await connectBluesky(env, "not a handle", "abcd-efgh-ijkl-mnop", f)).ok).toBe(false);
    // The account's own password is never accepted: only an app password.
    expect((await connectBluesky(env, "chris.bsky.social", "MyRealPassword1!", f)).ok).toBe(false);
    expect(seen).toHaveLength(0);
  });

  it("tests a Bluesky app password at once, keeps it encrypted, and shows only the handle", async () => {
    const { env, rows } = secretsDb();
    const { f, seen } = network(BSKY_OK);
    const r = await connectBluesky(env, "@Chris.bsky.social", "abcd-efgh-ijkl-mnop", f);
    expect(r).toMatchObject({ ok: true, as: "@chris.bsky.social" });
    expect(seen[0]?.url).toBe("https://bsky.social/xrpc/com.atproto.server.createSession");
    expect(seen[0]?.body).toEqual({
      identifier: "chris.bsky.social",
      password: "abcd-efgh-ijkl-mnop",
    });
    const row = rows.get("share_bluesky");
    expect(row?.hint).toBe("@chris.bsky.social");
    expect(JSON.stringify(row)).not.toContain("abcd-efgh");
    expect(await connected(env)).toEqual({ bluesky: "@chris.bsky.social" });
  });

  it("does not keep a password Bluesky refuses", async () => {
    const { env, rows } = secretsDb();
    const { f } = network({
      createSession: { status: 401, json: { message: "Invalid identifier or password" } },
    });
    const r = await connectBluesky(env, "chris.bsky.social", "abcd-efgh-ijkl-mnop", f);
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.reason).toContain("Invalid identifier or password");
    expect(rows.size).toBe(0);
  });

  it("posts to Bluesky: the words, the link as a card with the site's picture", async () => {
    const { env } = secretsDb();
    const { f, seen } = network(BSKY_OK);
    await connectBluesky(env, "chris.bsky.social", "abcd-efgh-ijkl-mnop", f);
    seen.length = 0;
    const p = piece();
    const r = await postBluesky(
      env,
      {
        text: withoutLink(shortPost(p), p.url),
        url: p.url,
        title: p.title,
        description: p.sentence,
        cardUrl: "https://canopticon.com/card/articles/a-piece.png",
      },
      f,
    );
    expect(r).toEqual({
      ok: true,
      url: "https://bsky.app/profile/chris.bsky.social/post/3kxyz",
      as: "@chris.bsky.social",
    });
    const made = seen.find((s) => s.url.endsWith("createRecord"));
    expect(made?.headers.authorization).toBe("Bearer jwt-1");
    const body = made?.body as {
      repo: string;
      collection: string;
      record: { text: string; embed: { external: Record<string, unknown> }; facets?: unknown };
    };
    expect(body.repo).toBe("did:plc:abc");
    expect(body.collection).toBe("app.bsky.feed.post");
    expect(body.record.text).not.toContain("https://");
    expect(body.record.facets).toBeUndefined();
    expect(body.record.embed.external).toMatchObject({ uri: p.url, title: p.title });
    expect(body.record.embed.external.thumb).toBeTruthy();
  });

  it("still posts when the picture cannot be had, and refuses a post that is too long", async () => {
    const { env } = secretsDb();
    const { f, seen } = network({ ...BSKY_OK, "/card/": { status: 500 } });
    await connectBluesky(env, "chris.bsky.social", "abcd-efgh-ijkl-mnop", f);
    const p = piece();
    const input = { text: "Words.", url: p.url, title: p.title, description: p.sentence };
    expect(
      (await postBluesky(env, { ...input, cardUrl: "https://canopticon.com/card/x.png" }, f)).ok,
    ).toBe(true);
    seen.length = 0;
    const long = await postBluesky(env, { ...input, text: "x".repeat(301) }, f);
    expect(long.ok).toBe(false);
    expect(seen).toHaveLength(0);
    const { env: empty } = secretsDb();
    const not = await postBluesky(empty, input, f);
    expect(not.ok ? "" : not.reason).toContain("not connected");
  });

  it("reads a Mastodon server from what is typed, and never an address by number", () => {
    expect(mastodonHost("mastodon.social")).toBe("mastodon.social");
    expect(mastodonHost("https://Mastodon.Social/@chris")).toBe("mastodon.social");
    expect(mastodonHost("@chris@hachyderm.io")).toBe("hachyderm.io");
    expect(mastodonHost("127.0.0.1")).toBeNull();
    expect(mastodonHost("localhost")).toBeNull();
  });

  it("connects and posts to Mastodon with the token, once for the same words", async () => {
    const { env, rows } = secretsDb();
    const token = "tok_abcdefghijklmnopqrstuvwxyz0123456789";
    const { f, seen } = network({
      verify_credentials: { json: { username: "chris", url: "https://mastodon.social/@chris" } },
      "/api/v1/statuses": { json: { url: "https://mastodon.social/@chris/1" } },
    });
    const c = await connectMastodon(env, "mastodon.social", token, f);
    expect(c).toMatchObject({ ok: true, as: "@chris@mastodon.social" });
    expect(JSON.stringify(rows.get("share_mastodon"))).not.toContain(token);
    const p = piece();
    const input = { text: shortPost(p), url: p.url, title: p.title, description: p.sentence };
    const a = await postMastodon(env, input, f);
    const b = await postMastodon(env, input, f);
    expect(a).toMatchObject({ ok: true, url: "https://mastodon.social/@chris/1" });
    const posts = seen.filter((s) => s.method === "POST");
    expect(posts[0]?.url).toBe("https://mastodon.social/api/v1/statuses");
    expect(posts[0]?.headers.authorization).toBe(`Bearer ${token}`);
    expect((posts[0]?.body as { status: string }).status).toBe(shortPost(p));
    expect(posts[0]?.headers["idempotency-key"]).toBe(posts[1]?.headers["idempotency-key"]);
    expect(b.ok).toBe(true);
  });
});

describe("the page", () => {
  const now = new Date("2026-12-03T12:00:00Z");
  const fresh = recentPieces(now);
  const model = (over: Partial<ShareModel> = {}): ShareModel => ({
    accounts: {},
    sends: new Map(),
    ...over,
  });

  it("is the operator's alone", async () => {
    expect((await get("/admin/share")).status).toBe(401);
  });

  it("lists new pieces with a post each, and the networks to open", () => {
    expect(fresh.length).toBeGreaterThan(0);
    const html = renderShare(model(), {}, { now });
    const first = fresh[0] as SharePiece;
    expect(html).toContain("Send it out");
    expect(html).toContain(first.title.replace(/&/g, "&amp;").replace(/'/g, "&#39;").slice(0, 20));
    expect((html.match(/<article class="sh-p"/g) ?? []).length).toBe(
      Math.min(fresh.length, SHARE_PAGE),
    );
    for (const name of ["X", "LinkedIn", "Threads", "Reddit", "Hacker News", "Email"])
      expect(html).toContain(`>${name}</a>`);
    // With no account connected there is nothing to post to from here.
    expect(html).not.toContain("Post to Bluesky");
    expect(html).toContain("Connect and test");
    expect(html).toContain('name="robots" content="noindex');
  });

  it("offers Post once an account is connected, and says what was posted", () => {
    const first = fresh[0] as SharePiece;
    const html = renderShare(
      model({
        accounts: { bluesky: "@chris.bsky.social" },
        sends: new Map([
          [
            first.route,
            [
              {
                channel: "bluesky",
                url: "https://bsky.app/profile/x/post/1",
                at: "2026-12-03T10:00:00Z",
              },
            ],
          ],
        ]),
      }),
      {},
      { now },
    );
    expect(html).toContain("posts as <code>@chris.bsky.social</code>");
    expect(html).toContain("Post to Bluesky again");
    expect(html).toContain("Posted to Bluesky");
    expect(html).not.toContain("Post to Mastodon");
  });

  it("folds a piece marked as sent, and counts only the rest for Admin", () => {
    const first = fresh[0] as SharePiece;
    const m = model({
      sends: new Map([[first.route, [{ channel: "done", url: null, at: "2026-12-03T10:00:00Z" }]]]),
    });
    expect(openPieces(m, now).some((p) => p.route === first.route)).toBe(false);
    expect(openPieces(m, now)).toHaveLength(fresh.length - 1);
    expect(sentPieces(m).map((p) => p.route)).toEqual([first.route]);
    expect(renderShare(m, {}, { now })).toContain("Put it back");
    expect(shareCard(0)).toBe("");
    expect(shareCard(undefined)).toBe("");
    expect(shareCard(3)).toContain("3 new pieces have a post ready");
    expect(shareCard(1)).toContain("1 new piece has a post ready");
  });

  it("keeps the count and the links in step with an edited post", () => {
    expect(() => new Function(SITE_JS)).not.toThrow();
    expect(SITE_JS).toContain("data-intent");
    expect(SITE_JS).toContain('"value" in el ? el.value : el.textContent');
  });
});

describe("on deploy", () => {
  const deploy = readFileSync(
    new URL("../../../.github/workflows/deploy-api.yml", import.meta.url),
    "utf8",
  );

  it("tells the hub the feeds name, for the main feeds and each field's", async () => {
    expect(deploy).toContain("hub.mode=publish");
    expect(deploy).toContain(HUB);
    const xml = await (await get("/feed.xml")).text();
    expect(xml).toContain(`<atom:link rel="hub" href="${HUB}"/>`);
    // The step builds each field's feed address with the site's own rule.
    expect(deploy).toContain(
      'toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")',
    );
    for (const f of fields()) {
      const res = await get(`/feeds/${topicSlug(f.name)}.xml`);
      expect(res.status, f.name).toBe(200);
    }
  });

  it("asks the Internet Archive to save each changed piece, and cannot fail the deploy", () => {
    const step = deploy.slice(deploy.indexOf("Tell feed readers, and save changed pieces"));
    expect(step).toContain("continue-on-error: true");
    expect(step).toContain("https://web.archive.org/save/$u");
    expect(deploy).toContain('piece "/theories/$slug"');
    expect(deploy).toContain('piece "/p/$slug"');
  });
});
