// A video from a channel the clipper does not watch (2026-12-27, the author:
// "we should find others not in our system because we have a pretty small
// database"). He pastes a YouTube link; YouTube's own oEmbed answer names the
// video and its channel, the home downloader fetches it, and its words go in
// the footage library to be searched and cut by hand. It is filed under
// `web:<channel's name>`, so the outlet is named on every cut. Nothing is
// planned or cut by itself, so no editor call is made for it.

import type { Env } from "../env";
import { one, run } from "../lib/d1";
import type { Word } from "./align";
import { requestFetch } from "./homefetch";
import { ASKED_BY_LINK, LINK_PART_S, channelNamed } from "./ytsrc";

type Fetch = typeof fetch;

/** The outlet's name as it is filed: one line, no colon, at most 60. Pure. */
export const outletOf = (name: string) =>
  name
    .replace(/[:\s]+/g, " ")
    .trim()
    .slice(0, 60) || "YouTube";

export async function askOutside(
  env: Env,
  id: string,
  opts: { day?: string | undefined } = {},
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; source?: string }> {
  if (!/^yt:[\w-]{11}$/.test(id)) return { ok: false, line: "That is not a YouTube video." };
  const url = `https://www.youtube.com/watch?v=${id.slice(3)}`;
  const had = await one<{ title: string; cues_key: string | null }>(
    env.DB,
    "SELECT title, cues_key FROM clip_sources WHERE id = ?",
    [id],
  );
  if (had?.cues_key) return { ok: true, line: `${had.title}: already read.` };
  let title = had?.title;
  let source: string | undefined;
  if (!had) {
    const res = await f(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
    ).catch(() => null);
    const v = (res?.ok ? await res.json().catch(() => null) : null) as {
      title?: string;
      author_name?: string;
    } | null;
    if (!v?.title || !v.author_name)
      return {
        ok: false,
        line: `YouTube did not say what that video is${res ? ` (${res.status})` : ""}. It may be private or removed.`,
      };
    title = v.title.slice(0, 300);
    // A channel that is watched keeps its own name and page.
    source = channelNamed(v.author_name)?.source ?? `web:${outletOf(v.author_name)}`;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(opts.day ?? "")
      ? (opts.day as string)
      : new Date().toISOString().slice(0, 10);
    await run(
      env.DB,
      "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, ?, ?, ?, ?, ?)",
      [id, source, title, day, url, ASKED_BY_LINK],
    );
  } else {
    await run(
      env.DB,
      "UPDATE clip_sources SET status = 'seen', note = ? WHERE id = ? AND status IN ('seen', 'skipped')",
      [ASKED_BY_LINK, id],
    );
  }
  await requestFetch(env, id, url);
  return {
    ok: true,
    line: `${title}: asked for`,
    ...(source ? { source } : {}),
  };
}

/** The next part of a long video heard, kept in R2 after every stretch, so a
 *  check that is stopped loses at most one stretch. */
export async function hearPart(
  env: Env,
  id: string,
  seconds: number,
  hear: (from: number, dur: number) => Promise<Word[]>,
  part = LINK_PART_S,
): Promise<{ done: boolean; to: number; words: Word[] }> {
  const key = `outside/${id}.json`;
  const kept = await env.FILES.get(key).catch(() => null);
  const at = (kept ? JSON.parse(await kept.text()) : { to: 0, words: [] }) as {
    to: number;
    words: Word[];
  };
  const until = Math.min(seconds, at.to + part);
  while (at.to < until) {
    const dur = Math.min(170, until - at.to);
    at.words.push(...(await hear(at.to, dur)));
    at.to += dur;
    await env.FILES.put(key, JSON.stringify(at));
  }
  return { done: at.to >= seconds - 1, to: at.to, words: at.words };
}
