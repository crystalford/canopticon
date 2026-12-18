// Playlists by story on YouTube (2026-12-17, the author's "go ahead"): every
// upload whose clip has a story goes into that story's playlist on its
// channel, made the first time the story has two uploads there (a playlist of
// one is clutter). A viewer who finishes one clip is offered the rest of the
// story, and a playlist is a page YouTube's search lists on its own.
// Creating playlists needs the broader `youtube` permission (YT_SCOPES); a
// key approved before 17 December lacks it, so Settings offers Reconnect, and
// nothing here runs until a key has it (playlistsGranted).
// Each insert costs 50 units of the app's 10,000 a day.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret } from "../write/stored-key";
import { type Channel, secretOf, serviceOf, youtubeAccess } from "./youtube";

type Fetch = typeof fetch;

export const MANAGE_SCOPE = "https://www.googleapis.com/auth/youtube";
/** A story's playlist is made once it has this many uploads on a channel. */
export const PLAYLIST_MIN = 2;
const API = "https://www.googleapis.com/youtube/v3";

/** Whether a scope list (space-separated) holds the manage permission. Pure. */
export const hasManage = (scopes: string): boolean => scopes.split(/\s+/).includes(MANAGE_SCOPE);

/** Whether a channel's key may make playlists: null when not connected. */
export async function playlistsGranted(env: Env, ch: Channel = 1): Promise<boolean | null> {
  const s = (await getSecret(env, secretOf(ch)).catch(() => null))?.value;
  if (!s) return null;
  try {
    const o = JSON.parse(s) as { scopes?: string };
    return typeof o.scopes === "string" ? hasManage(o.scopes) : false;
  } catch {
    return false;
  }
}

export const storyKey = (story: string) => story.trim().toLowerCase().replace(/\s+/g, " ");

/** The playlist's title: the story's name with a capital, at most 150. Pure. */
export function playlistTitle(story: string): string {
  const t = story.trim().replace(/\s+/g, " ").replace(/[<>]/g, "");
  const c = `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
  return c.length > 150 ? c.slice(0, 150) : c;
}

interface Sent {
  service?: string;
  id?: string;
  pl?: string;
  [k: string]: unknown;
}

const parse = (s: string | null): Sent[] => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** The uploads on a channel, by story, with whether each is in its playlist.
 *  Pure. */
export function uploadsByStory(
  rows: Array<{ id: string; story: string | null; buffer_sent: string | null; day: string }>,
  ch: Channel,
): Map<
  string,
  Array<{ clip: string; video: string; pl: string | null; day: string; story: string }>
> {
  const out = new Map<
    string,
    Array<{ clip: string; video: string; pl: string | null; day: string; story: string }>
  >();
  for (const r of rows) {
    if (!r.story?.trim()) continue;
    for (const s of parse(r.buffer_sent)) {
      if (s.service !== serviceOf(ch) || typeof s.id !== "string" || !s.id) continue;
      const k = storyKey(r.story);
      if ((out.get(k) ?? []).some((x) => x.video === s.id)) continue;
      out.set(k, [
        ...(out.get(k) ?? []),
        {
          clip: r.id,
          video: s.id,
          pl: typeof s.pl === "string" ? s.pl : null,
          day: r.day,
          story: r.story,
        },
      ]);
    }
  }
  return out;
}

async function call(
  access: string,
  path: string,
  body: unknown,
  f: Fetch,
): Promise<{ ok: true; id: string } | { ok: false; reason: string; status?: number }> {
  const res = await f(`${API}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
  if (!res.ok) {
    const t = (await res.text()).replace(/\s+/g, " ").slice(0, 200);
    return {
      ok: false,
      status: res.status,
      reason: /insufficient/i.test(t)
        ? "YouTube needs the playlist permission: press Reconnect on Settings."
        : `YouTube answered ${res.status}: ${t}`,
    };
  }
  const j = (await res.json()) as { id?: string };
  return j.id ? { ok: true, id: j.id } : { ok: false, reason: "YouTube gave no id." };
}

/** The story's playlist on a channel, made if it has none yet. */
async function ensurePlaylist(
  env: Env,
  ch: Channel,
  story: string,
  access: string,
  f: Fetch,
): Promise<{ ok: true; id: string; made: boolean } | { ok: false; reason: string }> {
  const k = storyKey(story);
  const had = await one<{ playlist_id: string }>(
    env.DB,
    "SELECT playlist_id FROM yt_playlists WHERE channel = ? AND story_key = ?",
    [ch, k],
  ).catch(() => null);
  if (had?.playlist_id) return { ok: true, id: had.playlist_id, made: false };
  const title = playlistTitle(story);
  const made = await call(
    access,
    "playlists?part=snippet,status",
    {
      snippet: {
        title,
        description: `Clips on ${title}, in the order they were posted. The full exchanges, their background and what the record shows: https://canopticon.com/videos`,
        defaultLanguage: "en",
      },
      status: { privacyStatus: "public" },
    },
    f,
  );
  if (!made.ok) return made;
  await run(
    env.DB,
    "INSERT OR REPLACE INTO yt_playlists (channel, story_key, title, playlist_id, created_at) VALUES (?, ?, ?, ?, datetime('now'))",
    [ch, k, title, made.id],
  );
  return { ok: true, id: made.id, made: true };
}

/** Marks a clip's upload on a channel as filed in a playlist. */
async function markFiled(env: Env, clip: string, ch: Channel, video: string, pl: string) {
  const row = await one<{ buffer_sent: string | null }>(
    env.DB,
    "SELECT buffer_sent FROM clip_moments WHERE id = ?",
    [clip],
  );
  const sent = parse(row?.buffer_sent ?? null).map((s) =>
    s.service === serviceOf(ch) && s.id === video ? { ...s, pl } : s,
  );
  await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
    JSON.stringify(sent),
    clip,
  ]);
}

/** Files every upload of the last `days` days on a channel in its story's
 *  playlist, once the story has two there; at most `max` inserts a run. */
export async function filePlaylists(
  env: Env,
  ch: Channel,
  opts: { days?: number; max?: number; f?: Fetch; story?: string } = {},
): Promise<string> {
  const f = opts.f ?? fetch;
  if ((await playlistsGranted(env, ch)) !== true)
    return `Playlists, channel ${ch}: waiting for Reconnect on Settings.`;
  const rows = await all<{
    id: string;
    story: string | null;
    buffer_sent: string | null;
    day: string;
  }>(
    env.DB,
    `SELECT id, story, buffer_sent, day FROM clip_moments
      WHERE story IS NOT NULL AND story != '' AND buffer_sent LIKE ?
        AND day >= date('now', ?)
        ${opts.story ? "AND lower(trim(story)) = ?" : ""}
      ORDER BY day, created_at`,
    [
      `%"${serviceOf(ch)}"%`,
      `-${Math.max(1, opts.days ?? 30)} day`,
      ...(opts.story ? [storyKey(opts.story)] : []),
    ],
  );
  const groups = uploadsByStory(rows, ch);
  let inserts = 0;
  const max = opts.max ?? 20;
  let filed = 0;
  let made = 0;
  let gone = 0;
  for (const [, list] of groups) {
    if (list.filter((x) => x.pl !== "gone").length < PLAYLIST_MIN) continue;
    const todo = list.filter((x) => !x.pl);
    if (!todo.length) continue;
    if (inserts >= max) break;
    const access = await youtubeAccess(env, f, ch);
    if (!access.ok) return `Playlists, channel ${ch}: ${access.reason}`;
    const first = list[0];
    if (!first) continue;
    const pl = await ensurePlaylist(env, ch, first.story, access.access, f);
    if (!pl.ok) return `Playlists, channel ${ch}: ${pl.reason}`;
    if (pl.made) {
      made++;
      inserts++;
    }
    for (const x of todo) {
      if (inserts >= max) break;
      const added = await call(
        access.access,
        "playlistItems?part=snippet",
        {
          snippet: { playlistId: pl.id, resourceId: { kind: "youtube#video", videoId: x.video } },
        },
        f,
      );
      inserts++;
      // A video deleted from the channel (404) is marked and skipped; one
      // already in the playlist (409) counts as filed.
      if (!added.ok && added.status === 404) {
        await markFiled(env, x.clip, ch, x.video, "gone");
        gone++;
        continue;
      }
      if (!added.ok && added.status !== 409) return `Playlists, channel ${ch}: ${added.reason}`;
      await markFiled(env, x.clip, ch, x.video, pl.id);
      filed++;
    }
  }
  return `Playlists, channel ${ch}: ${filed} filed${made ? `, ${made} made` : ""}${gone ? `, ${gone} deleted from YouTube skipped` : ""}.`;
}

/** After an upload: file it if its story now has two on that channel. */
export async function fileUpload(env: Env, clipId: string, ch: Channel, f: Fetch = fetch) {
  const r = await one<{ story: string | null }>(
    env.DB,
    "SELECT story FROM clip_moments WHERE id = ?",
    [clipId],
  ).catch(() => null);
  if (!r?.story?.trim()) return null;
  return filePlaylists(env, ch, { days: 60, max: 6, f, story: r.story }).catch(
    (e: Error) => `Playlists: ${e.message}`,
  );
}
