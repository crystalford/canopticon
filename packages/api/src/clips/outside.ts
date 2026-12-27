// A video from a channel the clipper does not watch (2026-12-27, the author:
// "we should find others not in our system because we have a pretty small
// database"; TikTok too since the same day, for his answers to videos there).
// He pastes a link; YouTube's or TikTok's own oEmbed answer names the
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

/** The day a TikTok video was posted: its number starts with the second it was
 *  made. Pure. */
export const tiktokDay = (id: string) =>
  new Date(Number(BigInt(id) >> 32n) * 1000).toISOString().slice(0, 10);

/** A TikTok caption as a title: its hashtags dropped from the end. Pure. */
export const captionTitle = (s: string) =>
  s
    .replace(/(?:\s*#[\p{L}\p{N}_]+)+\s*$/u, "")
    .replace(/\s+/g, " ")
    .trim();

export async function askOutside(
  env: Env,
  id: string,
  opts: { day?: string | undefined; link?: string | undefined; name?: string | undefined } = {},
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; source?: string }> {
  const tiktok = /^tt:\d{15,20}$/.test(id);
  if (!tiktok && !/^yt:[\w-]{11}$/.test(id))
    return { ok: false, line: "That is not a YouTube or TikTok video." };
  const site = tiktok ? "TikTok" : "YouTube";
  // TikTok's address needs the account's name; the link has it.
  const who = /tiktok\.com\/(@[\w.-]+)\//i.exec(opts.link ?? "")?.[1] ?? "@_";
  const url = tiktok
    ? `https://www.tiktok.com/${who}/video/${id.slice(3)}`
    : `https://www.youtube.com/watch?v=${id.slice(3)}`;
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
      tiktok
        ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
        : `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
    ).catch(() => null);
    const v = (res?.ok ? await res.json().catch(() => null) : null) as {
      title?: string;
      author_name?: string;
    } | null;
    // TikTok does not always answer a server. The link names the account, and
    // the home downloader will say if the video is not there.
    const by = opts.name?.trim() || v?.author_name || (tiktok && who !== "@_" ? who : "");
    if (!by || (!v?.title && !tiktok))
      return {
        ok: false,
        line: `${site} did not say what that video is${res ? ` (${res.status})` : ""}. It may be private or removed.`,
      };
    title = (tiktok ? captionTitle(v?.title ?? "") || `A TikTok by ${by}` : (v?.title ?? "")).slice(
      0,
      300,
    );
    // A channel that is watched keeps its own name and page.
    source = channelNamed(by)?.source ?? `web:${outletOf(by)}`;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(opts.day ?? "")
      ? (opts.day as string)
      : tiktok
        ? tiktokDay(id.slice(3))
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
