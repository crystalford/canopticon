// Posting a clip to X (2026-12-08). Two ways to be let in:
//  - OAuth 2.0 (apps made since X turned off OAuth 1.0a for new apps; it
//    retires OAuth 1.0a for all on 31 March 2027): the author pastes his app's
//    Client ID and Secret on Settings, approves on X, and the access token and
//    its refresh token are kept encrypted ("x_oauth2"), refreshed when spent;
//  - OAuth 1.0a, the four keys of an older app ("x_keys").
// Clips go out by the author's button or the queue he approved (queue.ts).
//
// Flow: initialize an upload, append the MP4 in 4 MB pieces, finalize, wait
// for X to finish processing, then create the post with the media attached.
// X charges per request on its pay-per-use plan; a post with a link costs
// more and X shows linked posts to fewer people, so the post carries no link.

/** An older app's four keys (OAuth 1.0a), or a user access token (OAuth 2.0). */
export type XKeys =
  | { apiKey: string; apiSecret: string; token: string; tokenSecret: string }
  | { bearer: string };

/** What OAuth 2.0 keeps: the app's client and the user's tokens. */
export interface XOAuth2 {
  clientId: string;
  clientSecret: string;
  access: string;
  refresh: string;
  /** Milliseconds since 1970 when the access token stops working. */
  expires: number;
}

/** What the clipper asks X to let it do: post, upload video, read its own
 *  posts' numbers, and keep going without asking again. */
export const X_SCOPES = "tweet.read tweet.write users.read media.write offline.access";

const b64url = (b: Uint8Array) =>
  btoa(String.fromCharCode(...b))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** A PKCE verifier and its S256 challenge. */
export async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return { verifier, challenge: b64url(hash) };
}

export function authorizeUrl(a: {
  clientId: string;
  redirect: string;
  state: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: a.clientId,
    redirect_uri: a.redirect,
    scope: X_SCOPES,
    state: a.state,
    code_challenge: a.challenge,
    code_challenge_method: "S256",
  });
  return `https://x.com/i/oauth2/authorize?${q}`;
}

/** Trade an approval's code, or a refresh token, for tokens. */
export async function tokenRequest(
  client: { clientId: string; clientSecret: string },
  form: Record<string, string>,
  f: Fetch = fetch,
): Promise<
  { ok: true; access: string; refresh: string; expires: number } | { ok: false; reason: string }
> {
  const res = await f(`${X_API}/2/oauth2/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${btoa(`${client.clientId}:${client.clientSecret}`)}`,
    },
    body: new URLSearchParams({ ...form, client_id: client.clientId }),
  });
  if (!res.ok)
    return { ok: false, reason: `X answered ${res.status}: ${(await res.text()).slice(0, 200)}` };
  const j = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!j.access_token) return { ok: false, reason: "X gave no access token" };
  return {
    ok: true,
    access: j.access_token,
    refresh: j.refresh_token ?? "",
    expires: Date.now() + (j.expires_in ?? 7200) * 1000,
  };
}

export const X_API = "https://api.x.com";

type Fetch = typeof fetch;

const enc = (s: string) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

async function hmacSha1(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)));
  return btoa(String.fromCharCode(...sig));
}

/** The OAuth 1.0a Authorization header. Only query parameters are signed:
 *  JSON and multipart bodies are not part of the signature base. */
export async function oauthHeader(
  keys: { apiKey: string; apiSecret: string; token: string; tokenSecret: string },
  method: string,
  url: string,
  nonce = crypto.randomUUID().replace(/-/g, ""),
  timestamp = Math.floor(Date.now() / 1000).toString(),
): Promise<string> {
  const u = new URL(url);
  const oauth: Record<string, string> = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: keys.token,
    oauth_version: "1.0",
  };
  const params: Array<[string, string]> = [...Object.entries(oauth), ...u.searchParams.entries()];
  const paramStr = params
    .map(([k, v]) => [enc(k), enc(v)] as const)
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const base = `${method.toUpperCase()}&${enc(`${u.origin}${u.pathname}`)}&${enc(paramStr)}`;
  const sig = await hmacSha1(`${enc(keys.apiSecret)}&${enc(keys.tokenSecret)}`, base);
  return `OAuth ${Object.entries({ ...oauth, oauth_signature: sig })
    .map(([k, v]) => `${enc(k)}="${enc(v)}"`)
    .join(", ")}`;
}

async function call(
  keys: XKeys,
  method: string,
  url: string,
  init: { body?: BodyInit; json?: unknown } = {},
  f: Fetch = fetch,
): Promise<Response> {
  const headers: Record<string, string> = {
    authorization:
      "bearer" in keys ? `Bearer ${keys.bearer}` : await oauthHeader(keys, method, url),
  };
  let body = init.body;
  if (init.json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  return f(url, { method, headers, ...(body !== undefined ? { body } : {}) });
}

/** Whose account the keys post as, or why they do not work. */
export async function whoAmI(
  keys: XKeys,
  f: Fetch = fetch,
): Promise<{ ok: true; handle: string } | { ok: false; reason: string }> {
  const res = await call(keys, "GET", `${X_API}/2/users/me`, {}, f);
  if (!res.ok)
    return { ok: false, reason: `X answered ${res.status}: ${(await res.text()).slice(0, 200)}` };
  const j = (await res.json()) as { data?: { username?: string } };
  return j.data?.username
    ? { ok: true, handle: j.data.username }
    : { ok: false, reason: "X did not say whose keys these are" };
}

const CHUNK = 4 * 1024 * 1024;

export async function postVideo(
  keys: XKeys,
  mp4: ArrayBuffer,
  text: string,
  f: Fetch = fetch,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<{ ok: true; url: string; id: string } | { ok: false; reason: string }> {
  const init = await call(
    keys,
    "POST",
    `${X_API}/2/media/upload/initialize`,
    {
      json: { media_type: "video/mp4", total_bytes: mp4.byteLength, media_category: "tweet_video" },
    },
    f,
  );
  if (!init.ok)
    return {
      ok: false,
      reason: `upload start: X answered ${init.status}: ${(await init.text()).slice(0, 200)}`,
    };
  const mediaId = ((await init.json()) as { data?: { id?: string } }).data?.id;
  if (!mediaId) return { ok: false, reason: "upload start: no media id" };
  for (let i = 0; i * CHUNK < mp4.byteLength; i++) {
    const form = new FormData();
    form.append("segment_index", String(i));
    form.append("media", new Blob([mp4.slice(i * CHUNK, (i + 1) * CHUNK)], { type: "video/mp4" }));
    const r = await call(
      keys,
      "POST",
      `${X_API}/2/media/upload/${mediaId}/append`,
      { body: form },
      f,
    );
    if (!r.ok)
      return {
        ok: false,
        reason: `upload part ${i}: X answered ${r.status}: ${(await r.text()).slice(0, 200)}`,
      };
  }
  const fin = await call(keys, "POST", `${X_API}/2/media/upload/${mediaId}/finalize`, {}, f);
  if (!fin.ok)
    return {
      ok: false,
      reason: `upload finish: X answered ${fin.status}: ${(await fin.text()).slice(0, 200)}`,
    };
  let info = (
    (await fin.json()) as {
      data?: { processing_info?: { state?: string; check_after_secs?: number } };
    }
  ).data?.processing_info;
  for (let tries = 0; info && info.state !== "succeeded" && tries < 30; tries++) {
    if (info.state === "failed") return { ok: false, reason: "X could not process the video" };
    await wait(Math.max(1, info.check_after_secs ?? 2) * 1000);
    const st = await call(
      keys,
      "GET",
      `${X_API}/2/media/upload?command=STATUS&media_id=${mediaId}`,
      {},
      f,
    );
    if (!st.ok) return { ok: false, reason: `processing check: X answered ${st.status}` };
    info = (
      (await st.json()) as {
        data?: { processing_info?: { state?: string; check_after_secs?: number } };
      }
    ).data?.processing_info;
  }
  const post = await call(
    keys,
    "POST",
    `${X_API}/2/tweets`,
    { json: { text, media: { media_ids: [mediaId] } } },
    f,
  );
  if (!post.ok)
    return {
      ok: false,
      reason: `post: X answered ${post.status}: ${(await post.text()).slice(0, 200)}`,
    };
  const id = ((await post.json()) as { data?: { id?: string } }).data?.id;
  if (!id) return { ok: false, reason: "post: no id came back" };
  return { ok: true, id, url: `https://x.com/i/status/${id}` };
}

/** Views, reposts, replies and likes of posts already made, for learning
 *  which picks worked. Impressions come with the owner's own keys. */
export async function metrics(
  keys: XKeys,
  ids: string[],
  f: Fetch = fetch,
): Promise<Map<string, { views: number | null; reposts: number; replies: number; likes: number }>> {
  const out = new Map<
    string,
    { views: number | null; reposts: number; replies: number; likes: number }
  >();
  if (!ids.length) return out;
  const url = `${X_API}/2/tweets?ids=${ids.slice(0, 100).join(",")}&tweet.fields=public_metrics,non_public_metrics`;
  const res = await call(keys, "GET", url, {}, f);
  if (!res.ok) return out;
  const j = (await res.json()) as {
    data?: Array<{
      id: string;
      public_metrics?: {
        retweet_count?: number;
        reply_count?: number;
        like_count?: number;
        impression_count?: number;
      };
      non_public_metrics?: { impression_count?: number };
    }>;
  };
  for (const t of j.data ?? []) {
    out.set(t.id, {
      views: t.non_public_metrics?.impression_count ?? t.public_metrics?.impression_count ?? null,
      reposts: t.public_metrics?.retweet_count ?? 0,
      replies: t.public_metrics?.reply_count ?? 0,
      likes: t.public_metrics?.like_count ?? 0,
    });
  }
  return out;
}
