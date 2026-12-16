// Posting clips straight to more networks (2026-12-11, the author: "add the
// other social networks … give me exact instructions on how to do it for
// each … in the system itself"). Each network is connected on Settings,
// its keys or tokens kept encrypted (`social_<network>`), and a clip goes to
// it as a background job (`social`), recorded in the clip's `buffer_sent`
// as `{service: <network>, name: "direct", id, url, at}`, so every "Sent to"
// tag counts it.
//
// - Instagram (Instagram Login, graph.instagram.com): a Reel from the
//   vertical at its public address; a container, polled until FINISHED,
//   then published. Needs a professional account. A Meta app in
//   development mode lets its own testers post without App Review.
// - Facebook (Facebook Login, a Page): a Reel (3 to 90 seconds, the
//   vertical) or a Page video (the wide version), both from the clip's
//   public address.
// - Threads (graph.threads.net): a video post up to five minutes.
// - Bluesky: the video uploaded to Bluesky's video service with the app
//   password already kept for sharing pieces, then a post embedding it.
// - Mastodon: the video uploaded as media with the access token kept for
//   sharing pieces, then a status.
// - LinkedIn ("Share on LinkedIn", self-serve, w_member_social): the video
//   uploaded in the parts LinkedIn names, then a post on the member's own
//   profile. Its token lasts 60 days and cannot be refreshed: reconnect.
//
// TikTok is left with Buffer: TikTok keeps every unaudited app's posts
// private and its guidelines turn down tools that post only to their own
// accounts. Rumble publishes no upload API.

import type { Env } from "../env";
import { run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import { type ClipRow, clipById } from "./data";

type Fetch = typeof fetch;

export type Network = "instagram" | "facebook" | "threads" | "bluesky" | "mastodon" | "linkedin";

export interface NetworkInfo {
  id: Network;
  name: string;
  /** The longest clip it takes, in seconds. */
  maxS: number;
  /** Connected by an approval at the network (OAuth) or by the sharing keys. */
  connect: "oauth" | "share";
}

export const NETWORKS: readonly NetworkInfo[] = [
  { id: "instagram", name: "Instagram", maxS: 900, connect: "oauth" },
  { id: "facebook", name: "Facebook", maxS: 1200, connect: "oauth" },
  { id: "threads", name: "Threads", maxS: 300, connect: "oauth" },
  { id: "bluesky", name: "Bluesky", maxS: 600, connect: "share" },
  { id: "mastodon", name: "Mastodon", maxS: 600, connect: "share" },
  { id: "linkedin", name: "LinkedIn", maxS: 600, connect: "oauth" },
];

export const isNetwork = (s: string): s is Network => NETWORKS.some((n) => n.id === s);
export const networkInfo = (n: Network) => NETWORKS.find((x) => x.id === n) as NetworkInfo;

export const SOCIAL_CALLBACK = (n: Network) =>
  `https://canopticon.com/op/admin/social/${n}/callback`;

/** What is kept for an OAuth network. */
export interface SocialOAuth {
  clientId: string;
  clientSecret: string;
  token: string;
  /** Milliseconds; 0 when it does not run out. */
  expires: number;
  /** The account or Page posted to: an id and a name. */
  account: string;
  name: string;
  /** Facebook: the Page's own token. */
  pageToken?: string;
  /** Autopilot posts here too. */
  auto?: boolean;
}

const secretOf = (n: Network) => `social_${n}`;

export async function socialKeys(env: Env, n: Network): Promise<SocialOAuth | null> {
  const s = await getSecret(env, secretOf(n));
  if (!s.value) return null;
  try {
    return JSON.parse(s.value) as SocialOAuth;
  } catch {
    return null;
  }
}

export async function saveSocial(env: Env, n: Network, k: SocialOAuth) {
  return putSecret(env, secretOf(n), JSON.stringify(k), k.name || "connected");
}

/** Which networks are connected directly, by the name each shows. Bluesky
 *  and Mastodon count once their sharing keys are kept (their own
 *  `social_<network>` holds only `{auto}`). */
export async function connectedNetworks(env: Env): Promise<Partial<Record<Network, string>>> {
  const out: Partial<Record<Network, string>> = {};
  for (const n of NETWORKS) {
    // Bluesky and Mastodon use the keys kept for sharing pieces.
    const name = n.connect === "share" ? `share_${n.id}` : secretOf(n.id);
    const s = await getSecret(env, name).catch(() => ({ value: null, hint: null }));
    if (s.value) out[n.id] = s.hint ?? "connected";
  }
  return out;
}

/** Whether autopilot posts to a network too (switched on Settings). */
/** Autopilot posts to a connected network unless it was switched off
 *  (2026-12-12, the author: "i don't want to have to manually do that all
 *  the time"; it had been off until switched on, so Bluesky, connected,
 *  got nothing). Callers check the network is connected. */
export async function autoOn(env: Env, n: Network): Promise<boolean> {
  const s = await getSecret(env, secretOf(n)).catch(() => ({ value: null }));
  if (!s.value) return true;
  try {
    return (JSON.parse(s.value) as { auto?: boolean }).auto !== false;
  } catch {
    return true;
  }
}

export async function setAuto(env: Env, n: Network, on: boolean): Promise<void> {
  const s = await getSecret(env, secretOf(n));
  let v: Record<string, unknown> = {};
  try {
    v = s.value ? (JSON.parse(s.value) as Record<string, unknown>) : {};
  } catch {}
  v.auto = on;
  await putSecret(env, secretOf(n), JSON.stringify(v), s.hint ?? (on ? "auto" : "off"));
}

// ---- OAuth: the approval addresses and the token trades ----------------------

const META_V = "v21.0";

export function authorizeUrl(n: Network, clientId: string, state: string): string {
  const redirect = SOCIAL_CALLBACK(n);
  if (n === "instagram")
    return `https://www.instagram.com/oauth/authorize?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect,
      response_type: "code",
      scope: "instagram_business_basic,instagram_business_content_publish",
      state,
    })}`;
  if (n === "threads")
    return `https://threads.net/oauth/authorize?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect,
      response_type: "code",
      scope: "threads_basic,threads_content_publish",
      state,
    })}`;
  if (n === "facebook")
    return `https://www.facebook.com/${META_V}/dialog/oauth?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect,
      response_type: "code",
      scope: "pages_show_list,pages_read_engagement,pages_manage_posts,business_management",
      state,
    })}`;
  return `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    scope: "openid profile w_member_social",
    state,
  })}`;
}

type Done<T> = ({ ok: true } & T) | { ok: false; reason: string };

async function said(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const j = JSON.parse(text) as {
      error?: { message?: string } | string;
      error_message?: string;
      error_description?: string;
      message?: string;
    };
    const e =
      (typeof j.error === "object" ? j.error?.message : j.error) ??
      j.error_message ??
      j.error_description ??
      j.message;
    if (e) return `${res.status}: ${e}`;
  } catch {}
  return `${res.status}: ${text.slice(0, 200)}`;
}

const form = (o: Record<string, string>) => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(o),
});

/** Trade the approval's code for a lasting token and name the account. */
export async function finishConnect(
  n: Network,
  client: { clientId: string; clientSecret: string },
  code: string,
  f: Fetch = fetch,
): Promise<Done<{ keys: SocialOAuth }>> {
  const base = { clientId: client.clientId, clientSecret: client.clientSecret };
  const redirect_uri = SOCIAL_CALLBACK(n);
  if (n === "instagram") {
    const r = await f(
      "https://api.instagram.com/oauth/access_token",
      form({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        grant_type: "authorization_code",
        redirect_uri,
        code,
      }),
    );
    if (!r.ok) return { ok: false, reason: `Instagram ${await said(r)}` };
    const short = (await r.json()) as { access_token?: string };
    const l = await f(
      `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: client.clientSecret, access_token: short.access_token ?? "" })}`,
    );
    if (!l.ok) return { ok: false, reason: `Instagram ${await said(l)}` };
    const long = (await l.json()) as { access_token: string; expires_in?: number };
    const me = await f(
      `https://graph.instagram.com/me?fields=user_id,username&access_token=${long.access_token}`,
    );
    if (!me.ok) return { ok: false, reason: `Instagram ${await said(me)}` };
    const who = (await me.json()) as { user_id?: string; id?: string; username?: string };
    return {
      ok: true,
      keys: {
        ...base,
        token: long.access_token,
        expires: Date.now() + (long.expires_in ?? 5_184_000) * 1000,
        account: String(who.user_id ?? who.id ?? ""),
        name: `@${who.username ?? "instagram"}`,
      },
    };
  }
  if (n === "threads") {
    const r = await f(
      "https://graph.threads.net/oauth/access_token",
      form({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        grant_type: "authorization_code",
        redirect_uri,
        code,
      }),
    );
    if (!r.ok) return { ok: false, reason: `Threads ${await said(r)}` };
    const short = (await r.json()) as { access_token?: string; user_id?: string | number };
    const l = await f(
      `https://graph.threads.net/access_token?${new URLSearchParams({ grant_type: "th_exchange_token", client_secret: client.clientSecret, access_token: short.access_token ?? "" })}`,
    );
    if (!l.ok) return { ok: false, reason: `Threads ${await said(l)}` };
    const long = (await l.json()) as { access_token: string; expires_in?: number };
    const me = await f(
      `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${long.access_token}`,
    );
    const who = me.ok ? ((await me.json()) as { id?: string; username?: string }) : {};
    return {
      ok: true,
      keys: {
        ...base,
        token: long.access_token,
        expires: Date.now() + (long.expires_in ?? 5_184_000) * 1000,
        account: String(who.id ?? short.user_id ?? ""),
        name: `@${who.username ?? "threads"}`,
      },
    };
  }
  if (n === "facebook") {
    const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
    const r = await f(
      `https://graph.facebook.com/${META_V}/oauth/access_token?${q({ client_id: client.clientId, client_secret: client.clientSecret, redirect_uri, code })}`,
    );
    if (!r.ok) return { ok: false, reason: `Facebook ${await said(r)}` };
    const short = (await r.json()) as { access_token: string };
    const l = await f(
      `https://graph.facebook.com/${META_V}/oauth/access_token?${q({ grant_type: "fb_exchange_token", client_id: client.clientId, client_secret: client.clientSecret, fb_exchange_token: short.access_token })}`,
    );
    if (!l.ok) return { ok: false, reason: `Facebook ${await said(l)}` };
    const long = (await l.json()) as { access_token: string };
    // A Page token from a lasting user token does not run out.
    const pages = await f(
      `https://graph.facebook.com/${META_V}/me/accounts?fields=id,name,access_token&access_token=${long.access_token}`,
    );
    if (!pages.ok) return { ok: false, reason: `Facebook ${await said(pages)}` };
    const list = (
      (await pages.json()) as {
        data?: Array<{ id: string; name: string; access_token: string }>;
      }
    ).data;
    const page = list?.[0];
    if (!page)
      return {
        ok: false,
        reason:
          "Facebook found no Page you manage. Make a Page first, and choose it when Facebook asks which Pages the app may use.",
      };
    return {
      ok: true,
      keys: {
        ...base,
        token: long.access_token,
        expires: 0,
        account: page.id,
        name: page.name,
        pageToken: page.access_token,
      },
    };
  }
  // LinkedIn
  const r = await f(
    "https://www.linkedin.com/oauth/v2/accessToken",
    form({
      grant_type: "authorization_code",
      code,
      redirect_uri,
      client_id: client.clientId,
      client_secret: client.clientSecret,
    }),
  );
  if (!r.ok) return { ok: false, reason: `LinkedIn ${await said(r)}` };
  const t = (await r.json()) as { access_token: string; expires_in?: number };
  const me = await f("https://api.linkedin.com/v2/userinfo", {
    headers: { authorization: `Bearer ${t.access_token}` },
  });
  if (!me.ok) return { ok: false, reason: `LinkedIn ${await said(me)}` };
  const who = (await me.json()) as { sub: string; name?: string };
  return {
    ok: true,
    keys: {
      ...base,
      token: t.access_token,
      expires: Date.now() + (t.expires_in ?? 5_184_000) * 1000,
      account: `urn:li:person:${who.sub}`,
      name: who.name ?? "LinkedIn",
    },
  };
}

/** Instagram's and Threads' tokens last 60 days and are refreshed when less
 *  than ten days remain; LinkedIn's cannot be. */
export async function freshToken(
  env: Env,
  n: Network,
  k: SocialOAuth,
  f: Fetch = fetch,
): Promise<Done<{ token: string }>> {
  const left = k.expires ? k.expires - Date.now() : Number.POSITIVE_INFINITY;
  if (left <= 0)
    return {
      ok: false,
      reason: `${networkInfo(n).name}'s connection ran out. Connect it again on Settings.`,
    };
  if (left > 10 * 86400_000 || (n !== "instagram" && n !== "threads"))
    return { ok: true, token: k.token };
  const url =
    n === "instagram"
      ? `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${k.token}`
      : `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${k.token}`;
  const r = await f(url);
  if (!r.ok) return { ok: true, token: k.token };
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) return { ok: true, token: k.token };
  await saveSocial(env, n, {
    ...k,
    token: j.access_token,
    expires: Date.now() + (j.expires_in ?? 5_184_000) * 1000,
  });
  return { ok: true, token: j.access_token };
}

// ---- Posting ------------------------------------------------------------------

export interface Posted {
  id: string;
  url: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Which file a network takes, and its public address. */
export function fileFor(
  n: Network,
  r: Pick<ClipRow, "id" | "vertical_key" | "clip_key" | "clip_start" | "clip_end">,
): Done<{ key: string; url: string; vertical: boolean; seconds: number }> {
  const seconds = Math.max(0, (r.clip_end ?? 0) - (r.clip_start ?? 0));
  const info = networkInfo(n);
  if (seconds > info.maxS)
    return {
      ok: false,
      reason: `${info.name} takes ${Math.round(info.maxS / 60)} minutes at most; this clip is longer.`,
    };
  // LinkedIn and a Facebook Page video take the wide version; Facebook takes
  // a Reel from the vertical only up to 90 seconds.
  const wantWide = n === "linkedin" || (n === "facebook" && seconds > 90);
  const vertical = !wantWide && !!r.vertical_key;
  const key = vertical ? r.vertical_key : r.clip_key;
  if (!key) return { ok: false, reason: "That clip has no video file." };
  if (n === "instagram" && !vertical)
    return { ok: false, reason: "Instagram takes the vertical version: make it first." };
  return {
    ok: true,
    key,
    vertical,
    seconds,
    url: `https://canopticon.com/clips/${r.id}${vertical ? "-v" : ""}.mp4`,
  };
}

async function postInstagram(
  k: SocialOAuth,
  token: string,
  videoUrl: string,
  caption: string,
  f: Fetch,
): Promise<Done<Posted>> {
  const G = `https://graph.instagram.com/${META_V}`;
  const c = await f(
    `${G}/${k.account}/media`,
    form({
      media_type: "REELS",
      video_url: videoUrl,
      caption: caption.slice(0, 2200),
      share_to_feed: "true",
      access_token: token,
    }),
  );
  if (!c.ok) return { ok: false, reason: `Instagram ${await said(c)}` };
  const cid = ((await c.json()) as { id: string }).id;
  for (let i = 0; i < 30; i++) {
    await sleep(10_000);
    const s = await f(`${G}/${cid}?fields=status_code,status&access_token=${token}`);
    const j = (await s.json().catch(() => ({}))) as { status_code?: string; status?: string };
    if (j.status_code === "FINISHED") break;
    if (j.status_code === "ERROR" || j.status_code === "EXPIRED")
      return {
        ok: false,
        reason: `Instagram could not process the video: ${j.status ?? j.status_code}`,
      };
    if (i === 29)
      return { ok: false, reason: "Instagram was still processing after five minutes." };
  }
  const p = await f(
    `${G}/${k.account}/media_publish`,
    form({ creation_id: cid, access_token: token }),
  );
  if (!p.ok) return { ok: false, reason: `Instagram ${await said(p)}` };
  const id = ((await p.json()) as { id: string }).id;
  const link = await f(`${G}/${id}?fields=permalink&access_token=${token}`)
    .then((r) => r.json() as Promise<{ permalink?: string }>)
    .catch(() => ({}) as { permalink?: string });
  return { ok: true, id, url: link.permalink ?? "https://www.instagram.com/" };
}

async function postThreads(
  k: SocialOAuth,
  token: string,
  videoUrl: string,
  text: string,
  f: Fetch,
): Promise<Done<Posted>> {
  const G = "https://graph.threads.net/v1.0";
  const c = await f(
    `${G}/${k.account}/threads`,
    form({
      media_type: "VIDEO",
      video_url: videoUrl,
      text: text.slice(0, 500),
      access_token: token,
    }),
  );
  if (!c.ok) return { ok: false, reason: `Threads ${await said(c)}` };
  const cid = ((await c.json()) as { id: string }).id;
  for (let i = 0; i < 30; i++) {
    await sleep(10_000);
    const s = await f(`${G}/${cid}?fields=status,error_message&access_token=${token}`);
    const j = (await s.json().catch(() => ({}))) as { status?: string; error_message?: string };
    if (j.status === "FINISHED") break;
    if (j.status === "ERROR" || j.status === "EXPIRED")
      return {
        ok: false,
        reason: `Threads could not process the video: ${j.error_message ?? j.status}`,
      };
    if (i === 29) return { ok: false, reason: "Threads was still processing after five minutes." };
  }
  const p = await f(
    `${G}/${k.account}/threads_publish`,
    form({ creation_id: cid, access_token: token }),
  );
  if (!p.ok) return { ok: false, reason: `Threads ${await said(p)}` };
  const id = ((await p.json()) as { id: string }).id;
  const link = await f(`${G}/${id}?fields=permalink&access_token=${token}`)
    .then((r) => r.json() as Promise<{ permalink?: string }>)
    .catch(() => ({}) as { permalink?: string });
  return { ok: true, id, url: link.permalink ?? "https://www.threads.net/" };
}

async function postFacebook(
  k: SocialOAuth,
  file: { url: string; vertical: boolean; seconds: number },
  text: string,
  title: string,
  f: Fetch,
): Promise<Done<Posted>> {
  const G = `https://graph.facebook.com/${META_V}`;
  const token = k.pageToken ?? k.token;
  if (file.vertical && file.seconds >= 3 && file.seconds <= 90) {
    const s = await f(
      `${G}/${k.account}/video_reels`,
      form({ upload_phase: "start", access_token: token }),
    );
    if (!s.ok) return { ok: false, reason: `Facebook ${await said(s)}` };
    const { video_id } = (await s.json()) as { video_id: string };
    const up = await f(`https://rupload.facebook.com/video-upload/${META_V}/${video_id}`, {
      method: "POST",
      headers: { authorization: `OAuth ${token}`, file_url: file.url },
    });
    if (!up.ok) return { ok: false, reason: `Facebook upload ${await said(up)}` };
    const fin = await f(
      `${G}/${k.account}/video_reels`,
      form({
        upload_phase: "finish",
        video_id,
        video_state: "PUBLISHED",
        description: text.slice(0, 2200),
        access_token: token,
      }),
    );
    if (!fin.ok) return { ok: false, reason: `Facebook ${await said(fin)}` };
    return { ok: true, id: video_id, url: `https://www.facebook.com/reel/${video_id}` };
  }
  const v = await f(
    `${G}/${k.account}/videos`,
    form({
      file_url: file.url,
      description: text.slice(0, 5000),
      title: title.slice(0, 250),
      access_token: token,
    }),
  );
  if (!v.ok) return { ok: false, reason: `Facebook ${await said(v)}` };
  const id = ((await v.json()) as { id: string }).id;
  return { ok: true, id, url: `https://www.facebook.com/watch/?v=${id}` };
}

/** The LinkedIn API version sent with each request (they are kept a year). */
export const LINKEDIN_VERSION = "202610";

async function postLinkedIn(
  env: Env,
  k: SocialOAuth,
  token: string,
  key: string,
  text: string,
  title: string,
  f: Fetch,
): Promise<Done<Posted>> {
  const head = {
    authorization: `Bearer ${token}`,
    "linkedin-version": LINKEDIN_VERSION,
    "x-restli-protocol-version": "2.0.0",
    "content-type": "application/json",
  };
  const head0 = await env.FILES.head(key);
  if (!head0) return { ok: false, reason: "The video file is not in storage." };
  const init = await f("https://api.linkedin.com/rest/videos?action=initializeUpload", {
    method: "POST",
    headers: head,
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: k.account,
        fileSizeBytes: head0.size,
        uploadCaptions: false,
        uploadThumbnail: false,
      },
    }),
  });
  if (!init.ok) return { ok: false, reason: `LinkedIn ${await said(init)}` };
  const v = (
    (await init.json()) as {
      value: {
        video: string;
        uploadToken?: string;
        uploadInstructions: Array<{ uploadUrl: string; firstByte: number; lastByte: number }>;
      };
    }
  ).value;
  const etags: string[] = [];
  for (const part of v.uploadInstructions) {
    const length = part.lastByte - part.firstByte + 1;
    const obj = await env.FILES.get(key, { range: { offset: part.firstByte, length } });
    if (!obj) return { ok: false, reason: "The video file could not be read." };
    const put = await f(part.uploadUrl, {
      method: "PUT",
      headers: { "content-type": "application/octet-stream", "content-length": String(length) },
      body: await obj.arrayBuffer(),
    });
    if (!put.ok) return { ok: false, reason: `LinkedIn upload ${await said(put)}` };
    etags.push(put.headers.get("etag") ?? "");
  }
  const fin = await f("https://api.linkedin.com/rest/videos?action=finalizeUpload", {
    method: "POST",
    headers: head,
    body: JSON.stringify({
      finalizeUploadRequest: {
        video: v.video,
        uploadToken: v.uploadToken ?? "",
        uploadedPartIds: etags,
      },
    }),
  });
  if (!fin.ok) return { ok: false, reason: `LinkedIn ${await said(fin)}` };
  for (let i = 0; i < 30; i++) {
    await sleep(10_000);
    const s = await f(`https://api.linkedin.com/rest/videos/${encodeURIComponent(v.video)}`, {
      headers: head,
    });
    const j = (await s.json().catch(() => ({}))) as { status?: string };
    if (j.status === "AVAILABLE") break;
    if (j.status === "PROCESSING_FAILED")
      return { ok: false, reason: "LinkedIn could not process the video." };
    if (i === 29) return { ok: false, reason: "LinkedIn was still processing after five minutes." };
  }
  const post = await f("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: head,
    body: JSON.stringify({
      author: k.account,
      commentary: text.slice(0, 3000).replace(/([()[\]{}@#*_~<>|\\])/g, "\\$1"),
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      content: { media: { id: v.video, title: title.slice(0, 200) } },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });
  if (!post.ok) return { ok: false, reason: `LinkedIn ${await said(post)}` };
  const id = post.headers.get("x-restli-id") ?? post.headers.get("x-linkedin-id") ?? v.video;
  return { ok: true, id, url: `https://www.linkedin.com/feed/update/${id}/` };
}

async function postBluesky(
  env: Env,
  key: string,
  text: string,
  vertical: boolean,
  f: Fetch,
): Promise<Done<Posted>> {
  const stored = await getSecret(env, "share_bluesky");
  if (!stored.value) return { ok: false, reason: "Bluesky is not connected (Settings, Accounts)." };
  const cred = JSON.parse(stored.value) as { identifier: string; password: string };
  const s = await f("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cred),
  });
  if (!s.ok) return { ok: false, reason: `Bluesky sign-in ${await said(s)}` };
  const sess = (await s.json()) as {
    accessJwt: string;
    did: string;
    handle: string;
    didDoc?: { service?: Array<{ id?: string; serviceEndpoint?: string }> };
  };
  const pds =
    sess.didDoc?.service?.find((x) => x.id === "#atproto_pds")?.serviceEndpoint ??
    "https://bsky.social";
  const aud = `did:web:${new URL(pds).host}`;
  const sa = await f(
    `${pds}/xrpc/com.atproto.server.getServiceAuth?${new URLSearchParams({ aud, lxm: "com.atproto.repo.uploadBlob", exp: String(Math.floor(Date.now() / 1000) + 1800) })}`,
    { headers: { authorization: `Bearer ${sess.accessJwt}` } },
  );
  if (!sa.ok) return { ok: false, reason: `Bluesky ${await said(sa)}` };
  const svc = ((await sa.json()) as { token: string }).token;
  const obj = await env.FILES.get(key);
  if (!obj) return { ok: false, reason: "The video file is not in storage." };
  if (obj.size > 100 * 1024 * 1024) return { ok: false, reason: "Bluesky takes 100 MB at most." };
  const up = await f(
    `https://video.bsky.app/xrpc/app.bsky.video.uploadVideo?${new URLSearchParams({ did: sess.did, name: `${crypto.randomUUID()}.mp4` })}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${svc}`,
        "content-type": "video/mp4",
        "content-length": String(obj.size),
      },
      body: obj.body,
    },
  );
  const uj = (await up.json().catch(() => ({}))) as {
    jobId?: string;
    jobStatus?: { jobId?: string };
    error?: string;
    message?: string;
  };
  const jobId = uj.jobId ?? uj.jobStatus?.jobId;
  if (!jobId)
    return { ok: false, reason: `Bluesky upload ${up.status}: ${uj.message ?? uj.error ?? ""}` };
  let blob: unknown = null;
  for (let i = 0; i < 40; i++) {
    await sleep(6_000);
    const st = await f(`https://video.bsky.app/xrpc/app.bsky.video.getJobStatus?jobId=${jobId}`);
    const j = (await st.json().catch(() => ({}))) as {
      jobStatus?: { state?: string; blob?: unknown; error?: string };
    };
    if (j.jobStatus?.blob) {
      blob = j.jobStatus.blob;
      break;
    }
    if (j.jobStatus?.state === "JOB_STATE_FAILED")
      return {
        ok: false,
        reason: `Bluesky could not process the video: ${j.jobStatus.error ?? ""}`,
      };
  }
  if (!blob) return { ok: false, reason: "Bluesky was still processing after four minutes." };
  const chars = [...new Intl.Segmenter().segment(text)].map((x) => x.segment);
  const post = await f(`${pds}/xrpc/com.atproto.repo.createRecord`, {
    method: "POST",
    headers: { authorization: `Bearer ${sess.accessJwt}`, "content-type": "application/json" },
    body: JSON.stringify({
      repo: sess.did,
      collection: "app.bsky.feed.post",
      record: {
        $type: "app.bsky.feed.post",
        text: chars.length > 300 ? `${chars.slice(0, 299).join("")}…` : text,
        createdAt: new Date().toISOString(),
        embed: {
          $type: "app.bsky.embed.video",
          video: blob,
          aspectRatio: vertical ? { width: 1080, height: 1920 } : { width: 1280, height: 720 },
        },
      },
    }),
  });
  if (!post.ok) return { ok: false, reason: `Bluesky ${await said(post)}` };
  const { uri } = (await post.json()) as { uri: string };
  const rkey = uri.split("/").pop() ?? "";
  return { ok: true, id: uri, url: `https://bsky.app/profile/${sess.handle}/post/${rkey}` };
}

async function postMastodon(env: Env, key: string, text: string, f: Fetch): Promise<Done<Posted>> {
  const stored = await getSecret(env, "share_mastodon");
  if (!stored.value)
    return { ok: false, reason: "Mastodon is not connected (Settings, Accounts)." };
  const m = JSON.parse(stored.value) as { host: string; token: string };
  const obj = await env.FILES.get(key);
  if (!obj) return { ok: false, reason: "The video file is not in storage." };
  if (obj.size > 99 * 1024 * 1024)
    return { ok: false, reason: "Mastodon takes about 99 MB at most." };
  const fd = new FormData();
  fd.append("file", new File([await obj.arrayBuffer()], "clip.mp4", { type: "video/mp4" }));
  const up = await f(`https://${m.host}/api/v2/media`, {
    method: "POST",
    headers: { authorization: `Bearer ${m.token}` },
    body: fd,
  });
  if (!up.ok && up.status !== 202)
    return { ok: false, reason: `Mastodon upload ${await said(up)}` };
  const media = (await up.json()) as { id: string; url?: string | null };
  for (let i = 0; i < 30 && !media.url; i++) {
    await sleep(6_000);
    const s = await f(`https://${m.host}/api/v1/media/${media.id}`, {
      headers: { authorization: `Bearer ${m.token}` },
    });
    if (s.status === 200) media.url = ((await s.json()) as { url?: string }).url ?? null;
  }
  const st = await f(`https://${m.host}/api/v1/statuses`, {
    method: "POST",
    headers: { authorization: `Bearer ${m.token}`, "content-type": "application/json" },
    body: JSON.stringify({
      status: text.slice(0, 500),
      media_ids: [media.id],
      visibility: "public",
    }),
  });
  if (!st.ok) return { ok: false, reason: `Mastodon ${await said(st)}` };
  const j = (await st.json()) as { id: string; url: string };
  return { ok: true, id: j.id, url: j.url };
}

/** Post one clip to one network now, and record it. */
export async function postClipTo(
  env: Env,
  id: string,
  n: Network,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r) return { ok: false, line: "No such clip." };
  if (!r.public) return { ok: false, line: "Put the clip on the site first." };
  const file = fileFor(n, r);
  if (!file.ok) return { ok: false, line: file.reason };
  // No "Video: <source>" line in posts (2026-12-16, the author: it wastes
  // characters); the source stays burned on screen and in long descriptions.
  const text = (r.post ?? r.quote ?? "").trim();
  const withLink = `${text}\n\nhttps://canopticon.com/clips/${r.id}`;
  const title = r.headline?.trim() || "A clip";
  let res: Done<Posted>;
  if (n === "bluesky") res = await postBluesky(env, file.key, text, file.vertical, f);
  else if (n === "mastodon") res = await postMastodon(env, file.key, withLink, f);
  else {
    const k = await socialKeys(env, n);
    if (!k) return { ok: false, line: `${networkInfo(n).name} is not connected.` };
    const t = await freshToken(env, n, k, f);
    if (!t.ok) return { ok: false, line: t.reason };
    res =
      n === "instagram"
        ? await postInstagram(k, t.token, file.url, text, f)
        : n === "threads"
          ? await postThreads(k, t.token, file.url, text, f)
          : n === "facebook"
            ? await postFacebook(k, file, withLink, title, f)
            : await postLinkedIn(env, k, t.token, file.key, withLink, title, f);
  }
  if (!res.ok) return { ok: false, line: res.reason };
  const fresh = await clipById(env, id);
  let before: Array<{ service?: string }> = [];
  try {
    before = JSON.parse(fresh?.buffer_sent || "[]");
  } catch {}
  const merged = [
    ...before.filter((x) => x.service && x.service !== n && x.service !== "failed"),
    { service: n, name: "direct", id: res.id, url: res.url, at: new Date().toISOString() },
  ];
  await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
    JSON.stringify(merged),
    id,
  ]);
  return { ok: true, line: `Posted to ${networkInfo(n).name}: ${res.url}` };
}

/** Networks connected directly that a clip has not gone to yet and can take. */
export function openNetworks(
  r: Pick<ClipRow, "id" | "vertical_key" | "clip_key" | "clip_start" | "clip_end" | "buffer_sent">,
  connected: Partial<Record<Network, string>>,
): Network[] {
  let sent: Array<{ service?: string }> = [];
  try {
    sent = JSON.parse(r.buffer_sent || "[]");
  } catch {}
  const gone = new Set(sent.map((x) => x.service));
  return NETWORKS.filter((n) => connected[n.id] && !gone.has(n.id) && fileFor(n.id, r).ok).map(
    (n) => n.id,
  );
}
