// Direct YouTube uploads (2026-12-11, the author: Buffer refused a fourth
// YouTube post in a day, "skip Buffer"). The site uploads to YouTube itself
// with the YouTube Data API: the author makes a Google Cloud OAuth client,
// pastes its ID and secret on Settings, approves once at Google, and the
// tokens are kept encrypted ("youtube_oauth"), refreshed when spent.
//
// An upload is resumable (one POST for the address, then the bytes in pieces of
// CHUNK, each read from R2 as it is sent; a dropped connection asks YouTube what
// it has and goes on from there). A vertical of three
// minutes or less goes up as a Short; anything else as an ordinary video.
// What went up is recorded in the clip's `buffer_sent` beside Buffer's
// networks ({service: "youtube", name: "direct", id}), so every count and
// tag that reads it (youtubeToday, "Sent to YouTube") holds for both.
//
// Two limits apply (YouTube's documentation): the app's own quota, 100
// uploads a day by default with no audit needed for public videos, and the
// channel's own daily limit, unpublished and raised by verifying the channel
// (YouTube Studio, Settings, Channel, Feature eligibility).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import { type ClipRow, clipById } from "./data";
import { FITS_SHORT_SQL, fitsShort } from "./short-fit";

type Fetch = typeof fetch;

export const YT_CALLBACK = "https://canopticon.com/op/admin/clips/youtube/callback";
/** Uploading, reading the channel's videos and comments, and (2026-12-15)
 *  YouTube Analytics' watch time, for the editor's lessons. A key approved
 *  before then lacks the last; Settings offers Reconnect. The plain
 *  `youtube` permission (2026-12-17) lets the site make playlists by story
 *  (yt-playlists.ts); keys approved before it are reconnected the same way. */
export const YT_SCOPES =
  "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube";
/** How many a day the site uploads to the main YouTube channel directly:
 *  three, at least MAIN_GAP_MIN apart, counting uploads made by hand
 *  (2026-12-13, the author: "1-3 spaced out" with a high bar). On 12 December
 *  the main channel took 19 uploads in 25 hours, four of them in 12 minutes;
 *  its Shorts drew 114 to 1,280 views each until the 17th and then 0 and 1,
 *  and the next Short, after a 14-hour pause, drew 312 in under four hours
 *  (YouTube publishes no such limit, so the link is a reading of the data).
 *  It had been 60 (the floodgates), 20 and 10. Google allows the app 100
 *  uploads a day across both channels. */
export const YOUTUBE_DIRECT_PER_DAY = 3;
/** The least time between two uploads to the main channel. */
export const MAIN_GAP_MIN = 180;
/** A second channel (2026-12-12, the author: "a second youtube channel i
 *  would like to post lower scored clips to"): another channel under the
 *  same Google login, connected with the same Google app and chosen on
 *  Google's channel picker, so its key uploads only there. It takes the
 *  cuts scored under YOUTUBE_MIN_SCORE (5 and 6: autopilot posts nothing
 *  under 5) and the 7s and up once the main channel has had its day. */
export const YOUTUBE2_PER_DAY = 40;
/** Channel 3 is Kino Casino's (2026-12-20, kino.ts): its own content, its
 *  own lane (autoKinoYouTube), and nothing else goes there. */
export type Channel = 1 | 2 | 3;
/** Where each channel's key is kept, and the service name its uploads are
 *  recorded under in a clip's record. */
export const secretOf = (c: Channel) =>
  c === 3 ? "youtube3_oauth" : c === 2 ? "youtube2_oauth" : "youtube_oauth";
export const serviceOf = (c: Channel) => (c === 3 ? "youtube3" : c === 2 ? "youtube2" : "youtube");
/** A channel in words. */
export const channelWords = (c: Channel) =>
  c === 3 ? "the Kino Casino channel" : c === 2 ? "the second YouTube channel" : "YouTube";

export interface YouTubeOAuth {
  clientId: string;
  clientSecret: string;
  access: string;
  refresh: string;
  expires: number;
  channel?: string;
  channelId?: string;
}

export function authorizeUrl(a: { clientId: string; state: string }): string {
  const q = new URLSearchParams({
    client_id: a.clientId,
    redirect_uri: YT_CALLBACK,
    response_type: "code",
    scope: YT_SCOPES,
    access_type: "offline",
    // Always the account and channel picker, so a second channel under the
    // same login can be chosen (2026-12-12).
    prompt: "select_account consent",
    include_granted_scopes: "true",
    state: a.state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Trade an approval's code, or a refresh token, for tokens. */
export async function tokenRequest(
  client: { clientId: string; clientSecret: string },
  form: Record<string, string>,
  f: Fetch = fetch,
): Promise<
  | { ok: true; access: string; refresh: string; expires: number; scope?: string }
  | { ok: false; reason: string }
> {
  const res = await f("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...form,
      client_id: client.clientId,
      client_secret: client.clientSecret,
    }),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
  if (!res.ok)
    return {
      ok: false,
      reason: `Google answered ${res.status}: ${(await res.text()).slice(0, 200)}`,
    };
  const j = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!j.access_token) return { ok: false, reason: "Google gave no access token" };
  return {
    ok: true,
    access: j.access_token,
    refresh: j.refresh_token ?? "",
    expires: Date.now() + (j.expires_in ?? 3600) * 1000,
    ...(j.scope ? { scope: j.scope } : {}),
  };
}

/** The channel a key belongs to: its id and name. */
export async function channelInfo(
  access: string,
  f: Fetch = fetch,
): Promise<{ id: string; title: string } | null> {
  const res = await f("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { authorization: `Bearer ${access}` },
  }).catch(() => null);
  if (!res?.ok) return null;
  const j = (await res.json()) as {
    items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string } }>;
  };
  const it = j.items?.[0];
  if (!it?.id) return null;
  // The name and the @handle (2026-12-12): Google's account screen can list a
  // channel under an old name, and two channels may share a name, so the
  // handle is what tells them apart.
  const title = it.snippet?.title ?? it.id;
  const handle = it.snippet?.customUrl?.replace(/^@?/, "@");
  return { id: it.id, title: handle ? `${title} (${handle})` : title };
}

/** The connected channel's name. */
export async function channelName(access: string, f: Fetch = fetch): Promise<string | null> {
  return (await channelInfo(access, f))?.title ?? null;
}

/** A live access token, refreshed when within five minutes of running out. */
export async function youtubeAccess(
  env: Env,
  f: Fetch = fetch,
  channel: Channel = 1,
): Promise<{ ok: true; access: string } | { ok: false; reason: string }> {
  const s = await getSecret(env, secretOf(channel));
  if (!s.value)
    return {
      ok: false,
      reason:
        channel === 3
          ? "The Kino Casino channel is not connected."
          : channel === 2
            ? "The second YouTube channel is not connected."
            : "YouTube is not connected.",
    };
  const o = JSON.parse(s.value) as YouTubeOAuth;
  if (o.expires - Date.now() > 5 * 60_000) return { ok: true, access: o.access };
  if (!o.refresh) return { ok: false, reason: "Connect YouTube again: no refresh token was kept." };
  const t = await tokenRequest(o, { grant_type: "refresh_token", refresh_token: o.refresh }, f);
  if (!t.ok) return { ok: false, reason: t.reason };
  // Google keeps the same refresh token unless it sends a new one.
  const next: YouTubeOAuth = { ...o, access: t.access, expires: t.expires };
  if (t.refresh) next.refresh = t.refresh;
  await putSecret(env, secretOf(channel), JSON.stringify(next), s.hint ?? "connected");
  return { ok: true, access: t.access };
}

export const youtubeConnected = async (env: Env, channel: Channel = 1): Promise<boolean> =>
  !!(await getSecret(env, secretOf(channel)).catch(() => ({ value: null }))).value;

/** YouTube refuses < and > in titles and descriptions; a title is at most 100
 *  characters and a description 5,000 bytes. */
export function ytText(s: string, max: number): string {
  const t = s.replace(/[<>]/g, "").trim();
  if (new TextEncoder().encode(t).length <= max) return t;
  let out = t;
  while (new TextEncoder().encode(`${out}…`).length > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

export interface UploadMeta {
  title: string;
  description: string;
  tags?: string[];
  /** 25 is News & Politics. */
  categoryId?: string;
  privacy?: "public" | "unlisted" | "private";
}

/** Bytes sent at a time (2026-12-27, the author's 125 MB montage: "Network
 *  connection lost." ten seconds in, twice, sent as one piece). YouTube wants
 *  a multiple of 256 KiB. */
export const CHUNK = 16 * 1024 * 1024;
const TRIES = 6;

/** Send a file to the address YouTube gave, piece by piece. Its last answer,
 *  the video itself, is asked for again when it was lost, so a file that did
 *  arrive is never sent twice. */
export async function sendChunks(
  env: Env,
  key: string,
  size: number,
  where: string,
  f: Fetch = fetch,
  pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
): Promise<{ status: number; text: string }> {
  let at = 0;
  let bad = 0;
  let last = { status: 0, text: "The connection to YouTube kept dropping." };
  let ask = false;
  while (bad < TRIES) {
    try {
      let body: ArrayBuffer | null = null;
      if (!ask) {
        const piece = await env.FILES.get(key, {
          range: { offset: at, length: Math.min(CHUNK, size - at) },
        });
        if (!piece) return { status: 0, text: "The video file is not in storage." };
        body = await piece.arrayBuffer();
      }
      const res = await f(where, {
        method: "PUT",
        redirect: "manual",
        headers: body
          ? {
              "content-type": "video/mp4",
              "content-range": `bytes ${at}-${at + body.byteLength - 1}/${size}`,
            }
          : { "content-range": `bytes */${size}` },
        ...(body ? { body } : {}),
      });
      const text = await res.text();
      if (res.status === 308) {
        // What it has so far: "bytes=0-16777215", or nothing yet.
        const got = /-(\d+)$/.exec(res.headers.get("range") ?? "");
        const next = got ? Number(got[1]) + 1 : 0;
        if (next > at) bad = 0;
        else if (!ask) bad += 1;
        at = next;
        ask = false;
        continue;
      }
      if (res.status < 500 && res.status !== 429) return { status: res.status, text };
      last = { status: res.status, text };
    } catch (e) {
      last = { status: 0, text: (e as Error).message };
    }
    bad += 1;
    ask = true;
    await pause(Math.min(20_000, 1000 * 2 ** bad));
  }
  return last;
}

/** Upload one R2 object to YouTube. */
export async function uploadVideo(
  env: Env,
  key: string,
  meta: UploadMeta,
  f: Fetch = fetch,
  channel: Channel = 1,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const tok = await youtubeAccess(env, f, channel);
  if (!tok.ok) return tok;
  const obj = await env.FILES.head(key);
  if (!obj) return { ok: false, reason: "The video file is not in storage." };
  const body = {
    snippet: {
      title: ytText(meta.title, 100),
      description: ytText(meta.description, 4900),
      tags: meta.tags?.slice(0, 15),
      categoryId: meta.categoryId ?? "25",
      defaultLanguage: "en",
      defaultAudioLanguage: "en",
    },
    status: {
      privacyStatus: meta.privacy ?? "public",
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: false,
    },
  };
  const start = await f(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${tok.access}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-type": "video/mp4",
        "x-upload-content-length": String(obj.size),
      },
      body: JSON.stringify(body),
    },
  ).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
  if (!start.ok) return { ok: false, reason: youtubeError(start.status, await start.text()) };
  const where = start.headers.get("location");
  if (!where) return { ok: false, reason: "YouTube gave no upload address." };
  const { status, text } = await sendChunks(env, key, obj.size, where, f);
  if (status !== 200 && status !== 201)
    return {
      ok: false,
      reason: status
        ? youtubeError(status, text)
        : `The upload to YouTube stopped partway (${text}). Nothing was posted. Try it again.`,
    };
  try {
    const j = JSON.parse(text) as { id?: string };
    if (j.id) return { ok: true, id: j.id };
  } catch {}
  return { ok: false, reason: "YouTube did not say the video's id." };
}

/** Take down uploads with no length: files that did not arrive whole. Each is
 *  asked about first, and one with any length is left alone. */
export async function removeBroken(
  access: string,
  ids: string[],
  f: Fetch = fetch,
): Promise<string[]> {
  const headers = { authorization: `Bearer ${access}` };
  const at = "https://www.googleapis.com/youtube/v3/videos";
  const out: string[] = [];
  for (const id of ids) {
    const res = await f(`${at}?part=status,contentDetails&id=${id}`, { headers });
    const v = (
      (await res.json().catch(() => ({}))) as {
        items?: Array<{
          status?: { uploadStatus?: string };
          contentDetails?: { duration?: string };
        }>;
      }
    ).items?.[0];
    if (!v) out.push(`${id}: not there`);
    else if (
      v.status?.uploadStatus === "processed" ||
      !/^P0D$/.test(v.contentDetails?.duration ?? "")
    )
      out.push(`${id}: left alone, it has a length`);
    else {
      const gone = await f(`${at}?id=${id}`, { method: "DELETE", headers });
      out.push(
        gone.ok ? `${id}: taken down` : `${id}: ${youtubeError(gone.status, await gone.text())}`,
      );
    }
  }
  return out;
}

/** A plain reason from YouTube's error body. */
export function youtubeError(status: number, text: string): string {
  let reason = "";
  try {
    const j = JSON.parse(text) as {
      error?: { message?: string; errors?: Array<{ reason?: string }> };
    };
    reason = j.error?.errors?.[0]?.reason ?? "";
    if (reason === "uploadLimitExceeded")
      return "YouTube says the channel has reached its own daily upload limit. Verifying the channel in YouTube Studio raises it.";
    if (reason === "quotaExceeded")
      return "The app's daily YouTube quota is used up. It resets at midnight Pacific time.";
    if (j.error?.message) return `YouTube answered ${status}: ${j.error.message}`;
  } catch {}
  return `YouTube answered ${status}: ${text.slice(0, 200)}`;
}

/** Whether a clip goes up as a Short (its vertical, three minutes or less)
 *  or as an ordinary video (its wide version). */
export function youtubeForm(
  r: Pick<ClipRow, "vertical_key" | "vertical_s" | "clip_start" | "clip_end">,
): {
  key: "vertical" | "wide";
  short: boolean;
} {
  return r.vertical_key && fitsShort(r)
    ? { key: "vertical", short: true }
    : { key: "wide", short: false };
}

/** Whether an upload should be a Short: asked for, or (no form given) a
 *  clip of three minutes or less that is not the week's programme. */
export function wantsShort(
  r: Pick<ClipRow, "clip_start" | "clip_end" | "kind" | "vertical_key" | "vertical_s">,
  form?: "short" | "video",
): boolean {
  if (form) return form === "short";
  if (r.kind === "week") return false;
  return fitsShort(r);
}

/** Send one clip to YouTube directly and record it. */
export async function sendYouTube(
  env: Env,
  id: string,
  opts: { form?: "short" | "video"; f?: Fetch; channel?: Channel } = {},
): Promise<{ ok: boolean; line: string; videoId?: string; playlists?: string }> {
  let r = await clipById(env, id);
  if (!r) return { ok: false, line: "No such clip." };
  if (!r.public) return { ok: false, line: "Put the clip on the site first." };
  // A Short needs the vertical (2026-12-20, the author found three clips
  // under two minutes uploaded as ordinary videos: their vertical had not
  // been made, and the upload fell back to the wide file without a word).
  // A clip of three minutes or less with no vertical gets one made first.
  if (wantsShort(r, opts.form) && !r.vertical_key) {
    const { cutVertical } = await import("./watch");
    const made = await cutVertical(env, id, opts.f).catch((e: Error) => ({
      ok: false,
      line: e.message,
    }));
    if (!made.ok)
      return {
        ok: false,
        line: `Not uploaded: the vertical for a Short could not be made (${made.line}).`,
      };
    r = await clipById(env, id);
    if (!r?.vertical_key)
      return { ok: false, line: "Not uploaded: the vertical was not recorded." };
  }
  const auto = youtubeForm(r);
  // "short" asks for the vertical (2026-12-26): past three minutes YouTube
  // shows it as an ordinary video, so it is written up as one.
  const vertical = opts.form ? opts.form === "short" && !!r.vertical_key : auto.short;
  const short = vertical && fitsShort(r);
  const key = vertical ? r.vertical_key : r.clip_key;
  if (!key) return { ok: false, line: "That clip has no video file." };
  const { uploadTitle, uploadDescription } = await import("../site/pages/clips-uploads");
  // A Short carries no address (2026-12-13): YouTube has made links in
  // Shorts descriptions unclickable since August 2023, and the author would
  // rather the site stay out of the videos. Ordinary videos keep theirs.
  // No "Video: <source>" line in posts (2026-12-16, the author: it wastes
  // characters); the source stays burned on screen and in long descriptions.
  const channel: Channel = opts.channel === 3 ? 3 : opts.channel === 2 ? 2 : 1;
  // Kino Casino (kino.ts): the show named and its stream linked, not the
  // House's terms; filed under Entertainment.
  const kino = r.source === "kino";
  const description = kino
    ? kinoDescription(r, short)
    : short
      ? (r.post ?? r.dek ?? "").trim()
      : uploadDescription(r);
  // Quote titles against summary titles (title-test.ts): half the clips
  // with a quote title go up under it.
  const { titleStyle } = await import("./title-test");
  const style = titleStyle(r);
  const title = style === "quote" && r.title_quote ? r.title_quote : uploadTitle(r);
  const up = await uploadVideo(
    env,
    key,
    {
      title,
      description,
      tags: kino ? [r.story ?? "", "Kino Casino"].filter(Boolean) : tagsOf(r),
      ...(kino ? { categoryId: "24" } : {}),
    },
    opts.f,
    channel,
  );
  if (!up.ok) return { ok: false, line: up.reason };
  let before: Array<{ service?: string }> = [];
  try {
    before = JSON.parse(r.buffer_sent || "[]");
  } catch {}
  const merged = [
    ...before.filter(
      (x) => x.service && x.service !== serviceOf(channel) && x.service !== "failed",
    ),
    {
      service: serviceOf(channel),
      name: "direct",
      id: up.id,
      short,
      vertical,
      ...(r.title_quote ? { title: style } : {}),
      at: new Date().toISOString(),
    },
  ];
  await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
    JSON.stringify(merged),
    id,
  ]);
  // Into its story's playlist, once the story has two uploads here.
  const filed = await (await import("./yt-playlists"))
    .fileUpload(env, id, channel, opts.f)
    .catch(() => null);
  return {
    ok: true,
    videoId: up.id,
    ...(filed ? { playlists: filed } : {}),
    line: `Uploaded to ${channelWords(channel)} as ${short ? "a Short" : vertical ? "a vertical video" : "a horizontal video"}: https://youtu.be/${up.id}`,
  };
}

/** A Kino Casino upload's description: what is said, then the show and its
 *  stream (a long video only; a Short's links do nothing). */
export function kinoDescription(
  r: Pick<ClipRow, "post" | "dek" | "background" | "page_url">,
  short: boolean,
): string {
  const top = (r.post ?? r.dek ?? "").trim();
  if (short) return top;
  return [
    top,
    r.background?.trim() ?? "",
    `Clipped from Kino Casino's stream on Kick, with the show's permission.${r.page_url ? ` The full stream: ${r.page_url}` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** A few tags: the story and the speaker. */
export function tagsOf(r: Pick<ClipRow, "story" | "speaker">): string[] {
  return [r.story, r.speaker?.replace(/^(Rt\.?|Hon\.?|The)\s+/g, ""), "Canadian politics"]
    .map((t) => (t ?? "").trim())
    .filter((t) => t && t.length <= 60);
}

/** The week's programme as an ordinary YouTube video (2026-12-11, the
 *  author: "This week in Parliament would be good for YouTube too, but just
 *  not as short … just as a regular video"): once YouTube is connected,
 *  autopilot uploads each week's cut, the wide version, once. A cut whose
 *  upload was tried before (any YouTube job for it) is left for the button. */
export async function autoWeekYouTube(env: Env, now = new Date()): Promise<string[]> {
  if (!(await youtubeConnected(env))) return [];
  const { editOn } = await import("./edits-state");
  if (!(await editOn(env, "week"))) return [];
  const { ottawaDay } = await import("./queue");
  const since = ottawaDay(new Date(now.getTime() - 6 * 86400_000));
  const weeks = await all<{
    id: string;
    headline: string | null;
    source_id: string;
    segments: string | null;
    kind: string;
  }>(
    env.DB,
    `SELECT id, headline, source_id, segments, kind FROM clip_moments
     WHERE kind = 'week' AND status = 'cut' AND public = 1 AND clip_key IS NOT NULL AND day >= ?
       AND COALESCE(buffer_sent, '') NOT LIKE '%"youtube%'
     ORDER BY day DESC LIMIT 2`,
    [since],
  ).catch(() => []);
  for (const w of weeks) {
    const tried = await one<{ id: string }>(
      env.DB,
      "SELECT id FROM admin_jobs WHERE kind = 'youtube' AND target = ? LIMIT 1",
      [w.id],
    ).catch(() => null);
    if (tried) continue;
    const channel: Channel = 1;
    {
      const { mainChannelOpen } = await import("./queue");
      if (!(await mainChannelOpen(env, now)).open) return [];
    }
    const { enqueue } = await import("./jobs");
    await enqueue(env, "youtube", w.id, "Uploading the week's programme to YouTube", {
      args: { form: "video", channel },
      page: `/admin/clips/${w.id}`,
    });
    return [`Autopilot, YouTube: ${w.headline ?? w.id}: uploading as a video.`];
  }
  return [];
}

/** The second channel's own lane (2026-12-12 evening, the author: "the
 *  second youtube channel i want to be more relaxed with … more clips,
 *  because it is the secondary channel"). Until then it took only cuts
 *  scored under 7, or the overflow once the main channel's day was used, and
 *  nearly every cut posted had scored 7, so nothing had reached it. Now it
 *  takes the cuts the main lanes leave: scored YT2_MIN_SCORE up to under
 *  AUTO_MIN_SCORE (quality plus timing; the news channels' too), never one
 *  already on either channel, up to YT2_AUTO_PER_DAY a day, YT2_GAP_MIN
 *  apart, at most YT2_STORY_PER_DAY a story a day, the newest day first and
 *  the best first. */
export const YT2_MIN_SCORE = 6;
export const YT2_AUTO_PER_DAY = 10;
/** Its spacing is the posting hours shared out by its posts a day since the
 *  drip (2026-12-13, clips/drip.ts, which also holds its pace); this was the
 *  fixed gap before. */
export const YT2_GAP_MIN = 110;
export const YT2_STORY_PER_DAY = 2;
/** No bursts on YouTube (2026-12-17): twice a channel's Shorts went flat
 *  after a day of uploads close together (the second channel took about 15
 *  on 16 December, some 20 minutes apart, when today's news was let past the
 *  pace). The second channel now keeps its pace exactly, today's news
 *  included, and never less than this many minutes between two uploads. */
export const YT2_MIN_GAP_MIN = 180;

export interface Yt2Cand {
  id: string;
  day: string;
  story: string | null;
  headline: string | null;
  s: number;
  cut_at?: string | null;
  /** Today's news (rhythm.ts): ahead in the line at the same score. */
  fresh?: boolean;
}

/** Which waiting cut goes next on the second channel, or null: pure. */
export function pickSecond(cands: Yt2Cand[], storiesToday: Map<string, number>): Yt2Cand | null {
  for (const c of cands) {
    const k = (c.story ?? "").trim().toLowerCase();
    if (k && (storiesToday.get(k) ?? 0) >= YT2_STORY_PER_DAY) continue;
    return c;
  }
  return null;
}

/** The second channel's lane: today's uploads to it, the last one's time,
 *  the stories it has had today, its pace and the cuts it may take, in its
 *  order. Shared by autopilot and the Clips page's Up next. */
export async function secondLane(
  env: Env,
  now = new Date(),
): Promise<{
  n: number;
  last: number;
  stories: Map<string, number>;
  pace: import("./drip").Pace;
  cands: Yt2Cand[];
}> {
  const { keptSql, oldestDay, ottawaAt, ottawaDay, recentlyCut } = await import("./queue");
  const today = ottawaDay(now);
  const t = now.getTime();
  // Today's uploads to the second channel: how many, when the last, which stories.
  const midnight = ottawaAt(today, "00:00").getTime();
  const sent = await all<{ story: string | null; buffer_sent: string }>(
    env.DB,
    `SELECT story, buffer_sent FROM clip_moments
     WHERE buffer_sent LIKE '%"youtube2"%' AND (day >= ? OR ${recentlyCut(new Date(t))})`,
    [oldestDay(new Date(t - 3 * 86400_000))],
  ).catch(() => []);
  let n = 0;
  let last = 0;
  const stories = new Map<string, number>();
  for (const r of sent) {
    let at = 0;
    try {
      const e = (JSON.parse(r.buffer_sent) as Array<{ service?: string; at?: string }>).find(
        (x) => x.service === "youtube2",
      );
      at = e?.at ? Date.parse(e.at) : 0;
    } catch {}
    if (at < midnight) continue;
    n++;
    last = Math.max(last, at);
    const k = (r.story ?? "").trim().toLowerCase();
    if (k) stories.set(k, (stories.get(k) ?? 0) + 1);
  }
  const { paces, NEWS_EXTRA, NEWS_SOURCES } = await import("./drip");
  const all2 = await paces(env);
  const pace = all2.youtube2;
  // The cuts the main channel will not take; its own (8 and up) too once
  // the main channel has had today's three (2026-12-13: the catch-all).
  const { mainChannelOpen } = await import("./queue");
  const top = (await mainChannelOpen(env, now)).dayFull ? 99 : all2.youtube.min;
  // The news channels' own footage needs one point more everywhere, on the
  // main channel too, so its 8s come here.
  const news = `COALESCE((SELECT source FROM clip_sources x WHERE x.id = clip_moments.source_id), '') IN (${NEWS_SOURCES.map((k) => `'${k}'`).join(", ")})`;
  const cands = await all<Yt2Cand>(
    env.DB,
    `SELECT id, day, story, headline, cut_at, post_score + COALESCE(post_timing, 0) AS s FROM clip_moments
     WHERE status = 'cut' AND public = 1 AND clip_key IS NOT NULL AND post_score IS NOT NULL AND source_id NOT LIKE 'kick%'
       AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week', 'essay', 'package', 'practice')
       AND post_score + COALESCE(post_timing, 0) >= CASE WHEN ${news} THEN ? ELSE ? END
       AND post_score + COALESCE(post_timing, 0) < CASE WHEN ${news} THEN ? ELSE ? END
       AND COALESCE(buffer_sent, '') NOT LIKE '%"youtube%'
       AND vertical_key IS NOT NULL AND ${FITS_SHORT_SQL}
       AND ${keptSql(now)}
     ORDER BY day DESC, s DESC, score DESC LIMIT 40`,
    [pace.min + NEWS_EXTRA, pace.min, top + NEWS_EXTRA, top],
  ).catch(() => []);
  // Today's news first (rhythm.ts), the rest in the lane's order.
  const { isFresh, laneOrder } = await import("./rhythm");
  const yesterday = ottawaDay(new Date(t - 86400_000));
  for (const c of cands) c.fresh = isFresh(c, today, yesterday, t);
  return { n, last, stories, pace, cands: laneOrder(cands, (c) => c.s, today) };
}

/** When the second channel's next cut may go (null: not today): its
 *  rhythm's gap after its last upload (never set under YT2_MIN_GAP_MIN,
 *  drip.ts `clampPace`), inside its hours, up to the most it posts in a day
 *  (rhythm.ts). */
export async function secondNext(
  _env: Env | null,
  l: Awaited<ReturnType<typeof secondLane>>,
  c: Yt2Cand | null,
  now: Date,
): Promise<{ at: number | null; due: boolean; dayCap: number }> {
  const { ottawaAt, ottawaDay } = await import("./queue");
  const today = ottawaDay(now);
  const from = ottawaAt(today, l.pace.from).getTime();
  const until = ottawaAt(today, l.pace.until).getTime();
  const dayCap = l.pace.perDay;
  if (!c || l.n >= dayCap) return { at: null, due: false, dayCap };
  const free = Math.max(from, l.last ? l.last + (l.pace.gapMin - 5) * 60_000 : 0);
  const at = Math.ceil(Math.max(now.getTime(), free) / 1_800_000) * 1_800_000;
  const t = now.getTime();
  return { at: at <= until ? at : null, due: t >= free && t >= from && t <= until, dayCap };
}

export async function autoSecondYouTube(env: Env, now = new Date()): Promise<string[]> {
  if (!(await youtubeConnected(env, 2))) return [];
  const { claim } = await import("./queue");
  // One upload at a time: wait while a YouTube job is queued or running.
  const busy = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM admin_jobs WHERE kind = 'youtube' AND status IN ('queued', 'running') LIMIT 1",
  ).catch(() => null);
  if (busy) return [];
  const lane = await secondLane(env, now);
  if (lane.pace.perDay <= 0) return [];
  // The brake (yt-brake.ts): paused while Shorts draw no views, then one new
  // cut as a test, and only cuts made since once it opens again.
  const brake = await import("./yt-brake");
  const g = await brake.gate(env, 2, now);
  if (!g.may) return [];
  lane.cands = brake.afterSince(lane.cands, g.since);
  const c = pickSecond(lane.cands, lane.stories);
  if (!c) return [];
  // Its rhythm (rhythm.ts): the next free time is now or past, inside its hours.
  const next = await secondNext(env, lane, c, now);
  if (!next.due) return [];
  if (!(await claim(env, "lane:youtube2", 10))) return [];
  const { enqueue } = await import("./jobs");
  await enqueue(env, "youtube", c.id, "Uploading a clip to the second YouTube channel", {
    args: { channel: 2 },
    page: `/admin/clips/${c.id}`,
  });
  if (g.testing) await brake.markTest(env, 2, c.id, now);
  return [
    `Autopilot, second YouTube channel${g.testing ? " (a test after a pause)" : ""}: ${c.headline ?? c.id}: uploading.`,
  ];
}

/** How the clips on YouTube did (2026-12-12, the author: "can you actually
 *  see like analytics from our youtube … anything that could make us
 *  smarter"): each uploaded clip's views, likes and comments, read from the
 *  Data API's statistics (one quota unit for up to 50 videos), for two weeks
 *  after upload and at most every six hours. Both channels' uploads are
 *  read; a clip on both is added up. */
export async function readBackYouTube(env: Env, f: Fetch = fetch): Promise<string> {
  const rows = await all<{ id: string; buffer_sent: string }>(
    env.DB,
    `SELECT id, buffer_sent FROM clip_moments
     WHERE buffer_sent LIKE '%"youtube%' AND day >= date('now', '-14 day')
       AND (yt_checked_at IS NULL OR yt_checked_at < datetime('now', '-6 hour'))
     LIMIT 50`,
  ).catch(() => []);
  const videos = new Map<string, string[]>();
  for (const r of rows) {
    try {
      const ids = (JSON.parse(r.buffer_sent) as Array<{ service?: string; id?: string }>)
        .filter((x) => (x.service === "youtube" || x.service === "youtube2") && x.id)
        .map((x) => x.id as string);
      if (ids.length) videos.set(r.id, ids);
    } catch {}
  }
  if (!videos.size) return "No YouTube uploads to read back.";
  let access = await youtubeAccess(env, f, 1);
  if (!access.ok) access = await youtubeAccess(env, f, 2);
  if (!access.ok) return `YouTube read-back: ${access.reason}`;
  const all_ = [...videos.values()].flat();
  const res = await f(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${all_.map(encodeURIComponent).join(",")}`,
    { headers: { authorization: `Bearer ${access.access}` } },
  );
  if (!res.ok) return `YouTube read-back: ${res.status}`;
  const body = (await res.json()) as {
    items?: Array<{ id: string; statistics?: Record<string, string> }>;
  };
  const stats = statsById(body.items ?? []);
  let done = 0;
  for (const [clip, ids] of videos) {
    const s = sumStats(ids, stats);
    if (!s) continue;
    await run(
      env.DB,
      "UPDATE clip_moments SET yt_views = ?, yt_likes = ?, yt_comments = ?, yt_checked_at = CURRENT_TIMESTAMP WHERE id = ?",
      [s.views, s.likes, s.comments, clip],
    );
    done++;
  }
  return `Read back ${done} clips from YouTube.`;
}

export interface YtStats {
  views: number;
  likes: number;
  comments: number;
}

export function statsById(
  items: Array<{ id: string; statistics?: Record<string, string> }>,
): Map<string, YtStats> {
  const out = new Map<string, YtStats>();
  for (const it of items) {
    const s = it.statistics ?? {};
    out.set(it.id, {
      views: Number(s.viewCount ?? 0) || 0,
      likes: Number(s.likeCount ?? 0) || 0,
      comments: Number(s.commentCount ?? 0) || 0,
    });
  }
  return out;
}

/** A clip's numbers across its uploads, or null when YouTube returned none
 *  (a video taken down or not yet processed). */
export function sumStats(ids: string[], stats: Map<string, YtStats>): YtStats | null {
  const got = ids.map((i) => stats.get(i)).filter((x): x is YtStats => !!x);
  if (!got.length) return null;
  return got.reduce(
    (a, b) => ({
      views: a.views + b.views,
      likes: a.likes + b.likes,
      comments: a.comments + b.comments,
    }),
    { views: 0, likes: 0, comments: 0 },
  );
}

/** What the editor is told about how recent clips did on YouTube
 *  (2026-12-12): the eight most watched and the six least watched of the
 *  last two weeks' uploads a day old or more, each with the score it was
 *  given, so its posting scores lean toward what people watched. */
export async function youtubeLessons(env: Env): Promise<string[]> {
  const rows = await all<{
    headline: string | null;
    post_score: number | null;
    yt_views: number;
    yt_likes: number | null;
    clip_start: number | null;
    clip_end: number | null;
    title: string | null;
  }>(
    env.DB,
    `SELECT m.headline, m.post_score, m.yt_views, m.yt_likes, m.clip_start, m.clip_end, s.title
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.yt_views IS NOT NULL AND m.day >= date('now', '-14 day') AND m.day <= date('now', '-1 day')
     ORDER BY m.yt_views DESC LIMIT 200`,
  ).catch(() => []);
  return lessonLines(rows);
}

export function lessonLines(
  rows: Array<{
    headline: string | null;
    post_score: number | null;
    yt_views: number;
    yt_likes: number | null;
    clip_start: number | null;
    clip_end: number | null;
    title: string | null;
  }>,
): string[] {
  if (rows.length < 4) return [];
  const sorted = [...rows].sort((a, b) => b.yt_views - a.yt_views);
  const top = sorted.slice(0, 8);
  const bottom = sorted.slice(Math.max(8, sorted.length - 6));
  const line = (r: (typeof rows)[number]) => {
    const len =
      r.clip_end != null && r.clip_start != null ? Math.round(r.clip_end - r.clip_start) : null;
    const mmss = len != null ? `${Math.floor(len / 60)}:${String(len % 60).padStart(2, "0")}` : "?";
    return `${r.yt_views.toLocaleString("en-CA")} views, ${r.yt_likes ?? 0} likes, scored ${r.post_score ?? "?"}, ${mmss}, ${r.title ?? "?"}: ${r.headline ?? ""}`;
  };
  return [
    "Most watched:",
    ...top.map((r) => `- ${line(r)}`),
    ...(bottom.length ? ["Least watched:", ...bottom.map((r) => `- ${line(r)}`)] : []),
  ];
}

/** The Kino Casino channel's lane (2026-12-20, kino.ts): Kino's cuts only,
 *  scored at its bar or more, best first, newest day first among equals,
 *  one upload a gap apart inside its hours. A cut of three minutes or less
 *  with a vertical goes up as a Short, anything longer as a video. */
export async function autoKinoYouTube(env: Env, now = new Date()): Promise<string[]> {
  if (!(await youtubeConnected(env, 3))) return [];
  const { kinoPace } = await import("./kino");
  const pace = await kinoPace(env);
  if (pace.gapMin <= 0) return [];
  const { ottawaAt, ottawaDay } = await import("./queue");
  const day = ottawaDay(now);
  const from = ottawaAt(day, pace.from).getTime();
  const until = ottawaAt(day, pace.until).getTime();
  const t = now.getTime();
  if (t < from || t > until) return [];
  const busy = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM admin_jobs WHERE kind = 'youtube' AND status IN ('queued', 'running') LIMIT 1",
  ).catch(() => null);
  if (busy) return [];
  const sent = await all<{ buffer_sent: string }>(
    env.DB,
    "SELECT buffer_sent FROM clip_moments WHERE buffer_sent LIKE '%\"youtube3\"%' AND COALESCE(cut_at, created_at) >= datetime('now', '-30 days')",
  ).catch(() => []);
  let last = 0;
  for (const r of sent) {
    try {
      for (const x of JSON.parse(r.buffer_sent) as Array<{ service?: string; at?: string }>)
        if (x.service === "youtube3" && x.at) last = Math.max(last, Date.parse(x.at));
    } catch {}
  }
  if (last && t - last < (pace.gapMin - 5) * 60_000) return [];
  const c = await one<{ id: string; headline: string | null }>(
    env.DB,
    `SELECT id, headline FROM clip_moments
     WHERE status = 'cut' AND public = 1 AND clip_key IS NOT NULL AND source_id LIKE 'kick%'
       AND COALESCE(post_score, 0) >= ? AND COALESCE(buffer_sent, '') NOT LIKE '%"youtube3"%'
       AND COALESCE(cut_at, created_at) >= datetime('now', '-14 days')
     ORDER BY post_score DESC, day DESC, cut_at DESC LIMIT 1`,
    [pace.min],
  ).catch(() => null);
  if (!c) return [];
  const { claim } = await import("./queue");
  if (!(await claim(env, "lane:youtube3", 10))) return [];
  const { enqueue } = await import("./jobs");
  await enqueue(env, "youtube", c.id, "Uploading a clip to the Kino Casino channel", {
    args: { channel: 3 },
    page: `/admin/clips/${c.id}`,
  });
  return [`Autopilot, Kino Casino channel: ${c.headline ?? c.id}: uploading.`];
}
