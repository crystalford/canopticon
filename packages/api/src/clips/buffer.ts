// Buffer (2026-12-08, the author's choice for TikTok, YouTube Shorts and
// Instagram Reels): one key posts a clip's vertical version to every short-
// video account connected in Buffer. Buffer fetches the video itself from
// canopticon.com/clips/<id>-v.mp4, so nothing is uploaded from here. Posting
// is by button only (standing rule 4).
//
// API: GraphQL at https://api.buffer.com, a bearer token (Buffer → Settings →
// API). `account { organizations { id } }`, then `channels(input:
// { organizationId })`, then `createPost` with mode shareNow and a video asset
// given by its address. YouTube needs a title and a category (25 is News &
// Politics).

export type Fetch = typeof fetch;

export interface BufferChannel {
  id: string;
  name: string;
  service: string;
}

/** The services a vertical clip goes to. */
export const SHORT_SERVICES = ["tiktok", "youtube", "instagram"] as const;

const API = "https://api.buffer.com";

export async function gql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
  f: Fetch,
): Promise<{ ok: true; data: T } | { ok: false; reason: string }> {
  const res = await f(API, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
  const text = await res.text();
  if (res.status === 429) {
    // Buffer's own request limit (2026-12-21): say which window and when.
    let wait = "";
    try {
      const x = (
        JSON.parse(text) as {
          errors?: Array<{ extensions?: { limitType?: string; retryAfter?: number } }>;
        }
      ).errors?.[0]?.extensions;
      if (x?.retryAfter)
        wait = ` Try again in about ${Math.ceil(x.retryAfter / 60)} minutes${x.limitType ? ` (${x.limitType})` : ""}.`;
    } catch {}
    // Buffer's RateLimit headers say which window and what is left.
    const h = ["retry-after", "ratelimit", "ratelimit-policy"]
      .map((k) => [k, res.headers?.get?.(k)] as const)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join("; ");
    return {
      ok: false,
      reason: `Buffer answered 429: too many requests.${wait}${h ? ` (${h})` : ""}`,
    };
  }
  if (!res.ok) return { ok: false, reason: `Buffer answered ${res.status}: ${text.slice(0, 200)}` };
  let body: { data?: T; errors?: Array<{ message?: string }> };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return { ok: false, reason: "Buffer's answer was not JSON." };
  }
  if (body.errors?.length)
    return { ok: false, reason: body.errors.map((e) => e.message ?? "error").join("; ") };
  if (!body.data) return { ok: false, reason: "Buffer sent no data." };
  return { ok: true, data: body.data };
}

/** Whether Buffer refused for too many requests (its API limit). Pure. */
export function rateLimited(reason: string): boolean {
  return /answered 429|too many requests/i.test(reason);
}

/** The account's channels, for testing a key and for choosing where to post. */
export async function bufferChannels(
  token: string,
  f: Fetch = fetch,
): Promise<{ ok: true; org: string; channels: BufferChannel[] } | { ok: false; reason: string }> {
  const acc = await gql<{ account: { organizations: Array<{ id: string }> } }>(
    token,
    "query { account { organizations { id } } }",
    {},
    f,
  );
  if (!acc.ok) return acc;
  // Every organization on the account (2026-12-10: a newly connected Threads
  // channel did not show when only the first was read).
  const orgs = acc.data.account.organizations.map((o) => o.id).filter(Boolean);
  const org = orgs[0];
  if (!org) return { ok: false, reason: "The Buffer account has no organization." };
  const found: Array<{ id: string; name: string; displayName: string | null; service: string }> =
    [];
  for (const o of orgs) {
    const ch = await gql<{
      channels: Array<{ id: string; name: string; displayName: string | null; service: string }>;
    }>(
      token,
      "query Channels($org: OrganizationId!) { channels(input: { organizationId: $org }) { id name displayName service } }",
      { org: o },
      f,
    );
    if (!ch.ok) {
      if (o === org) return ch;
      continue;
    }
    found.push(...ch.data.channels);
  }
  const ch = { data: { channels: found } };
  return {
    ok: true,
    org,
    channels: ch.data.channels.map((c) => ({
      id: c.id,
      name: c.displayName || c.name,
      service: String(c.service).toLowerCase(),
    })),
  };
}

export const isShort = (c: BufferChannel) =>
  (SHORT_SERVICES as readonly string[]).includes(c.service);

/** The createPost variables for one channel: shared now, the video by its
 *  address, a title where the network asks for one. */
export function postInput(
  channel: BufferChannel,
  text: string,
  videoUrl: string,
  title: string,
  /** The video's length, for Facebook's reel or post. */
  seconds?: number,
): Record<string, unknown> {
  const t = title.slice(0, 100);
  const metadata: Record<string, unknown> = {};
  if (channel.service === "youtube")
    metadata.youtube = { title: t, categoryId: "25", madeForKids: false };
  if (channel.service === "tiktok") metadata.tiktok = { title: t };
  // Instagram and Facebook name the kind of post, Instagram whether it also
  // shows in the feed (Buffer's PostInputMetaData; both required, 2026-12-16).
  if (channel.service === "instagram")
    metadata.instagram = { type: "reel", shouldShareToFeed: true };
  if (channel.service === "facebook")
    metadata.facebook = { type: (seconds ?? 0) > 0 && (seconds ?? 0) <= 90 ? "reel" : "post" };
  return {
    channelId: channel.id,
    text,
    schedulingType: "automatic",
    mode: "shareNow",
    assets: [{ video: { url: videoUrl, metadata: { title: t } } }],
    ...(Object.keys(metadata).length ? { metadata } : {}),
  };
}

const CREATE = `mutation Create($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on PostActionSuccess { post { id } }
    ... on MutationError { message }
  }
}`;

export async function postToChannel(
  token: string,
  input: Record<string, unknown>,
  f: Fetch = fetch,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const r = await gql<{
    createPost: { __typename: string; post?: { id: string }; message?: string };
  }>(token, CREATE, { input }, f);
  if (!r.ok) return r;
  const p = r.data.createPost;
  if (p.__typename === "PostActionSuccess" && p.post?.id) return { ok: true, id: p.post.id };
  return { ok: false, reason: p.message ?? p.__typename };
}
