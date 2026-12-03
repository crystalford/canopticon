// The accounts Send it out can post to (2026-12-03): Bluesky and Mastodon,
// the two networks whose posting APIs are open to anyone with an account.
// Each is connected by pasting a key on /admin/share: tested at once, stored
// encrypted in operator_secrets (write/stored-key.ts), never shown again.
// A post is made only when the author presses its button (standing rule 4).
//
// Every network call takes a `fetch` so the tests can stand in for it.

import type { Env } from "../env";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { BLUESKY_LIMIT, MASTODON_LIMIT, countedLength, graphemes, linkFacets } from "./share";

export type Channel = "bluesky" | "mastodon";
export const CHANNELS: ReadonlyArray<{ id: Channel; name: string }> = [
  { id: "bluesky", name: "Bluesky" },
  { id: "mastodon", name: "Mastodon" },
];
export const isChannel = (s: string): s is Channel => s === "bluesky" || s === "mastodon";

const SECRET: Record<Channel, string> = { bluesky: "share_bluesky", mastodon: "share_mastodon" };
const BSKY = "https://bsky.social";

type Fetch = typeof fetch;
export type Outcome = { ok: true; url: string; as: string } | { ok: false; reason: string };

/** Which accounts are connected, by the name each page may show. */
export async function connected(env: Env): Promise<Partial<Record<Channel, string>>> {
  const rows = await env.DB.prepare("SELECT name, hint FROM operator_secrets WHERE name IN (?, ?)")
    .bind(SECRET.bluesky, SECRET.mastodon)
    .all<{ name: string; hint: string }>()
    .then((r) => r.results ?? [])
    .catch(() => []);
  const out: Partial<Record<Channel, string>> = {};
  for (const r of rows) {
    if (r.name === SECRET.bluesky) out.bluesky = r.hint;
    if (r.name === SECRET.mastodon) out.mastodon = r.hint;
  }
  return out;
}

export async function disconnect(env: Env, channel: Channel): Promise<void> {
  await dropSecret(env, SECRET[channel]);
}

const said = async (res: Response): Promise<string> => {
  const text = await res.text().catch(() => "");
  try {
    const j = JSON.parse(text) as { message?: string; error?: string };
    return `${res.status} ${j.message ?? j.error ?? ""}`.trim();
  } catch {
    return `${res.status} ${text.slice(0, 120)}`.trim();
  }
};

// ---- Bluesky -------------------------------------------------------------------

interface BlueskyKey {
  identifier: string;
  password: string;
}
interface BlueskySession {
  accessJwt: string;
  did: string;
  handle: string;
}

async function blueskySession(key: BlueskyKey, f: Fetch): Promise<BlueskySession | string> {
  const res = await f(`${BSKY}/xrpc/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(key),
  });
  if (!res.ok) return await said(res);
  return (await res.json()) as BlueskySession;
}

/** Connect a Bluesky account with an app password. One sign-in is made to
 *  check it; a password Bluesky refuses is not kept. */
export async function connectBluesky(
  env: Env,
  handle: string,
  password: string,
  f: Fetch = fetch,
): Promise<Outcome> {
  const identifier = handle.trim().replace(/^@/, "").toLowerCase();
  const pass = password.trim();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(identifier))
    return {
      ok: false,
      reason: "That does not look like a Bluesky handle (for example name.bsky.social).",
    };
  if (!/^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/.test(pass))
    return {
      ok: false,
      reason:
        "That does not look like an app password (four groups of four, like abcd-efgh-ijkl-mnop). Use an app password, never the account's own.",
    };
  const session = await blueskySession({ identifier, password: pass }, f).catch(
    (e) => `could not reach Bluesky (${String(e).slice(0, 80)})`,
  );
  if (typeof session === "string")
    return { ok: false, reason: `Bluesky refused that sign-in (${session}). Nothing was saved.` };
  const saved = await putSecret(
    env,
    SECRET.bluesky,
    JSON.stringify({ identifier, password: pass }),
    `@${session.handle}`,
  );
  if (!saved.ok) return saved;
  return { ok: true, url: `https://bsky.app/profile/${session.handle}`, as: `@${session.handle}` };
}

export interface PostInput {
  /** The words of the post. On Bluesky the piece's link rides in the card. */
  text: string;
  /** The piece. */
  url: string;
  title: string;
  description: string;
  /** The piece's share card, drawn by the site, for Bluesky's link card. */
  cardUrl?: string | undefined;
}

/** Bluesky takes a card image up to 1 MB. */
const CARD_MAX = 950_000;

async function blueskyThumb(
  session: BlueskySession,
  cardUrl: string | undefined,
  f: Fetch,
): Promise<unknown | undefined> {
  if (!cardUrl) return undefined;
  try {
    const img = await f(cardUrl);
    if (!img.ok) return undefined;
    const bytes = await img.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > CARD_MAX) return undefined;
    const up = await f(`${BSKY}/xrpc/com.atproto.repo.uploadBlob`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${session.accessJwt}`,
        "content-type": img.headers.get("content-type") ?? "image/png",
      },
      body: bytes,
    });
    if (!up.ok) return undefined;
    return ((await up.json()) as { blob?: unknown }).blob;
  } catch {
    // The card is a nicety: a post without its picture is still the post.
    return undefined;
  }
}

export async function postBluesky(env: Env, input: PostInput, f: Fetch = fetch): Promise<Outcome> {
  const text = input.text.trim();
  if (!text) return { ok: false, reason: "The post is empty." };
  if (graphemes(text) > BLUESKY_LIMIT)
    return {
      ok: false,
      reason: `Bluesky takes ${BLUESKY_LIMIT} characters; this post is ${graphemes(text)} without its link. Shorten it and post again.`,
    };
  const key = await getSecret(env, SECRET.bluesky);
  if (!key.value)
    return { ok: false, reason: "Bluesky is not connected. Connect it under Accounts." };
  const session = await blueskySession(JSON.parse(key.value) as BlueskyKey, f).catch(
    (e) => `could not reach Bluesky (${String(e).slice(0, 80)})`,
  );
  if (typeof session === "string")
    return { ok: false, reason: `Bluesky refused the sign-in (${session}).` };
  const thumb = await blueskyThumb(session, input.cardUrl, f);
  const facets = linkFacets(text);
  const record = {
    $type: "app.bsky.feed.post",
    text,
    createdAt: new Date().toISOString(),
    langs: ["en"],
    ...(facets.length ? { facets } : {}),
    embed: {
      $type: "app.bsky.embed.external",
      external: {
        uri: input.url,
        title: input.title,
        description: input.description,
        ...(thumb ? { thumb } : {}),
      },
    },
  };
  const res = await f(`${BSKY}/xrpc/com.atproto.repo.createRecord`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${session.accessJwt}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post", record }),
  }).catch(() => null);
  if (!res) return { ok: false, reason: "Could not reach Bluesky. Nothing was posted." };
  if (!res.ok) return { ok: false, reason: `Bluesky did not take the post (${await said(res)}).` };
  const { uri } = (await res.json()) as { uri: string };
  const rkey = uri.split("/").pop() ?? "";
  return {
    ok: true,
    url: `https://bsky.app/profile/${session.handle}/post/${rkey}`,
    as: `@${session.handle}`,
  };
}

// ---- Mastodon ------------------------------------------------------------------

interface MastodonKey {
  host: string;
  token: string;
}

/** A server's name, as typed or pasted with its address around it. */
export function mastodonHost(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^@?[^@/\s]+@/, "")
    .replace(/\/.*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && !/^\d+(\.\d+){3}$/.test(host) ? host : null;
}

/** Connect a Mastodon account with an access token (Preferences → Development
 *  → New application, scope write:statuses). One call checks whose it is. */
export async function connectMastodon(
  env: Env,
  server: string,
  token: string,
  f: Fetch = fetch,
): Promise<Outcome> {
  const host = mastodonHost(server);
  const tok = token.trim();
  if (!host)
    return {
      ok: false,
      reason: "That does not look like a Mastodon server (for example mastodon.social).",
    };
  if (!/^[A-Za-z0-9_-]{20,}$/.test(tok))
    return { ok: false, reason: "That does not look like an access token. Nothing was saved." };
  const res = await f(`https://${host}/api/v1/accounts/verify_credentials`, {
    headers: { authorization: `Bearer ${tok}` },
  }).catch(() => null);
  if (!res) return { ok: false, reason: `Could not reach ${host}. Nothing was saved.` };
  if (!res.ok)
    return {
      ok: false,
      reason: `${host} refused that token (${await said(res)}). Nothing was saved.`,
    };
  const me = (await res.json()) as { acct?: string; username?: string; url?: string };
  const as = `@${me.username ?? me.acct ?? "you"}@${host}`;
  const saved = await putSecret(env, SECRET.mastodon, JSON.stringify({ host, token: tok }), as);
  if (!saved.ok) return saved;
  return { ok: true, url: me.url ?? `https://${host}`, as };
}

export async function postMastodon(env: Env, input: PostInput, f: Fetch = fetch): Promise<Outcome> {
  const text = input.text.trim();
  if (!text) return { ok: false, reason: "The post is empty." };
  if (countedLength(text) > MASTODON_LIMIT)
    return {
      ok: false,
      reason: `Mastodon takes ${MASTODON_LIMIT} characters; this post is ${countedLength(text)}. Shorten it and post again.`,
    };
  const stored = await getSecret(env, SECRET.mastodon);
  if (!stored.value)
    return { ok: false, reason: "Mastodon is not connected. Connect it under Accounts." };
  const key = JSON.parse(stored.value) as MastodonKey;
  const res = await f(`https://${key.host}/api/v1/statuses`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key.token}`,
      "content-type": "application/json",
      // The same post pressed twice is made once.
      "idempotency-key": await digest(`${key.host}\n${text}`),
    },
    body: JSON.stringify({ status: text, visibility: "public", language: "en" }),
  }).catch(() => null);
  if (!res) return { ok: false, reason: `Could not reach ${key.host}. Nothing was posted.` };
  if (!res.ok)
    return { ok: false, reason: `${key.host} did not take the post (${await said(res)}).` };
  const made = (await res.json()) as { url?: string };
  return { ok: true, url: made.url ?? `https://${key.host}`, as: stored.hint ?? key.host };
}

async function digest(s: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const post = (
  env: Env,
  channel: Channel,
  input: PostInput,
  f: Fetch = fetch,
): Promise<Outcome> =>
  channel === "bluesky" ? postBluesky(env, input, f) : postMastodon(env, input, f);
