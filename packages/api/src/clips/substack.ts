// Substack Notes through Buffer (2026-12-10, the author: Buffer has a
// Substack connection, "a good way to reach other followers for reading …
// showcase our best material paired with a video"). Buffer posts Notes only:
// one video (up to 15 minutes) or one link, and up to 10,000 characters of
// plain text. So a Note is a clip with the reading behind it: the wide
// video, then a few plain lines and one link (2026-12-11, the author found
// the first Notes, the whole top of a piece or the week's post with a link
// under every story, read as spam): what was said (the clip's dek), the
// point of the piece behind it (its newest update when recent, else its
// opening), and the piece's address. A clip with no published piece behind
// it is not posted there: Substack's readers come for reading. At most
// SUBSTACK_PER_DAY a day, the best first, spread out.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type PieceUpdate, article } from "../site/content/store";
import { getSecret } from "../write/stored-key";
import { type BufferChannel, bufferChannels, postToChannel } from "./buffer";
import { HOUSE_SQL, clipById } from "./data";
import { topOf } from "./package";
import { OUTSIDE_MIN_SCORE, ottawaAt, ottawaDay } from "./queue";

/** Notes a day, at most: 16 and an hour apart since 2026-12-12 (the author:
 *  "open the floodgates"; it had been 2, five hours apart). Buffer allows
 *  Substack 100 a day; the posting hours and one piece per three days set
 *  the real pace. */
export const SUBSTACK_PER_DAY = 16;
/** Hours between two Notes from autopilot. */
export const SUBSTACK_GAP_H = 1;
/** A clip goes to Substack only when scored this or more. */
export const SUBSTACK_MIN_SCORE = 7;
/** Notes go out between these hours, Ottawa. */
export const SUBSTACK_FROM = "09:00";
export const SUBSTACK_UNTIL = "21:00";
/** How long the top of the piece may run in a Note before it is cut at a
 *  paragraph. */
export const NOTE_TOP_MAX = 1400;
/** The longest a Note's point (an update or the piece's opening) runs. */
export const NOTE_POINT_MAX = 400;
/** An update this recent leads the Note instead of the piece's opening. */
export const UPDATE_LEAD_DAYS = 14;

export const isSubstack = (c: BufferChannel) => /substack/i.test(c.service);

/** The pieces a clip bears on: its related articles, live. */
export function piecesOf(
  related: string | null,
): Array<{ slug: string; title: string; body: string; updates?: PieceUpdate[] }> {
  let routes: string[] = [];
  try {
    routes = (JSON.parse(related || "[]") as Array<{ route: string }>).map((x) => x.route);
  } catch {}
  const out: Array<{ slug: string; title: string; body: string; updates?: PieceUpdate[] }> = [];
  for (const r of routes) {
    const slug = /^\/articles\/([a-z0-9-]+)$/.exec(r)?.[1];
    const a = slug ? article(slug) : null;
    if (slug && a && !a.withdrawn)
      out.push({
        slug,
        title: a.title,
        body: a.body,
        ...(a.updates ? { updates: a.updates } : {}),
      });
  }
  return out;
}

/** The top of a piece, cut at a paragraph to fit a Note. */
export function noteTop(body: string, max = NOTE_TOP_MAX): string {
  const top = topOf(body);
  if (top.length <= max) return top;
  const paras = top.split(/\n\n+/);
  let out = "";
  for (const p of paras) {
    if ((out ? out.length + 2 : 0) + p.length > max) break;
    out = out ? `${out}\n\n${p}` : p;
  }
  return out || `${top.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** Inline Markdown out: links to their words, citation marks and emphasis
 *  dropped, spaces collapsed. */
export function plainLine(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "")
    .replace(/\*\*|__|(?<!\w)\*|\*(?!\w)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whole sentences from the start of a text, up to `max` characters (the
 *  first sentence cut at a word when it alone runs over). */
export function sentencesUpTo(text: string, max: number): string {
  if (text.length <= max) return text;
  const parts = text.match(/[^.!?]+[.!?]+["”’)]*\s*/g) ?? [text];
  let out = "";
  for (const p of parts) {
    if ((out + p).trim().length > max) break;
    out += p;
  }
  return out.trim() || `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** A Note's text: what was said, the point of the piece behind it, and the
 *  one address. Plain text, a few lines: the video carries the rest. */
export function noteText(
  clip: { id: string; headline: string | null; dek?: string | null },
  piece: { slug: string; title: string; body: string; updates?: PieceUpdate[] },
  now: Date = new Date(),
): string {
  const said = plainLine(clip.dek ?? "") || plainLine(clip.headline ?? "");
  const since = ottawaDay(new Date(now.getTime() - UPDATE_LEAD_DAYS * 86400_000));
  const latest = (piece.updates ?? [])
    .filter((u) => u.date >= since)
    .sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const opening = noteTop(piece.body).split(/\n\n+/)[0] ?? "";
  const point = sentencesUpTo(plainLine(latest ? latest.text : opening), NOTE_POINT_MAX);
  return [said, point === said ? "" : point, `More: https://canopticon.com/articles/${piece.slug}`]
    .filter(Boolean)
    .join("\n\n");
}

interface SubRow {
  id: string;
  day: string;
  headline: string | null;
  dek: string | null;
  related: string | null;
  post_score: number | null;
  substack_sent: string | null;
}

/** Today's and yesterday's best clips with a published piece behind them,
 *  not on Substack yet; a piece already posted in the last three days is
 *  not posted again. */
export async function substackLane(env: Env, now = new Date()): Promise<SubRow[]> {
  const yesterday = ottawaDay(new Date(now.getTime() - 86400_000));
  const rows = await all<SubRow>(
    env.DB,
    `SELECT id, day, headline, dek, related, post_score, substack_sent FROM clip_moments
     WHERE day >= ? AND status = 'cut' AND public = 1 AND clip_key IS NOT NULL AND substack_sent IS NULL
       AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week') AND clip_end - clip_start <= 900
       AND COALESCE(post_score, 0) >= ${SUBSTACK_MIN_SCORE}
       AND (${HOUSE_SQL} OR COALESCE(post_score, 0) >= ${OUTSIDE_MIN_SCORE})
       AND related LIKE '%/articles/%'
     ORDER BY day DESC, post_score DESC, score DESC LIMIT 30`,
    [yesterday],
  ).catch(() => []);
  const recent = await all<{ related: string | null }>(
    env.DB,
    "SELECT related FROM clip_moments WHERE substack_sent IS NOT NULL AND day >= ?",
    [ottawaDay(new Date(now.getTime() - 3 * 86400_000))],
  ).catch(() => []);
  const used = new Set(recent.flatMap((r) => piecesOf(r.related).map((p) => p.slug)));
  // Today's first, then yesterday's: the query put the newest day first.
  return rows.filter((r) => {
    const p = piecesOf(r.related);
    return p.length > 0 && !p.every((x) => used.has(x.slug));
  });
}

/** Notes sent today and the time of the last one. */
export async function substackToday(
  env: Env,
  now = new Date(),
): Promise<{ n: number; last: number | null }> {
  const rows = await all<{ substack_sent: string }>(
    env.DB,
    "SELECT substack_sent FROM clip_moments WHERE substack_sent IS NOT NULL AND day >= ?",
    [ottawaDay(new Date(now.getTime() - 4 * 86400_000))],
  ).catch(() => []);
  const start = ottawaAt(ottawaDay(now), "00:00").getTime();
  let n = 0;
  let last: number | null = null;
  for (const r of rows) {
    let at = Number.NaN;
    try {
      at = Date.parse((JSON.parse(r.substack_sent) as { at?: string }).at ?? "");
    } catch {}
    if (!Number.isFinite(at)) continue;
    if (at >= start) n++;
    last = last === null ? at : Math.max(last, at);
  }
  return { n, last };
}

/** Posts one clip as a Note, now. */
export async function sendSubstack(
  env: Env,
  id: string,
  f: typeof fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.clip_key) return { ok: false, line: "That clip has not been cut." };
  if (!r.public) return { ok: false, line: "Put the clip on the site first." };
  const piece = piecesOf(r.related ?? null)[0];
  if (!piece)
    return {
      ok: false,
      line: "No published piece is linked to this clip, so it has nothing to read behind it.",
    };
  const token = (await getSecret(env, "buffer_token")).value;
  if (!token) return { ok: false, line: "Buffer is not connected." };
  const list = await bufferChannels(token, f);
  if (!list.ok) return { ok: false, line: `Buffer: ${list.reason}` };
  const ch = list.channels.find(isSubstack);
  if (!ch) return { ok: false, line: "No Substack account in Buffer." };
  const text = noteText({ id, headline: r.headline ?? null, dek: r.dek ?? null }, piece);
  const res = await postToChannel(
    token,
    {
      channelId: ch.id,
      text,
      schedulingType: "automatic",
      mode: "shareNow",
      assets: [
        {
          video: {
            url: `https://canopticon.com/clips/${id}.mp4`,
            metadata: { title: (r.headline ?? "").slice(0, 100) },
          },
        },
      ],
    },
    f,
  );
  if (!res.ok) return { ok: false, line: `Substack: ${res.reason}` };
  await run(env.DB, "UPDATE clip_moments SET substack_sent = ? WHERE id = ?", [
    JSON.stringify({ id: res.id, piece: piece.slug, at: new Date().toISOString() }),
    id,
  ]);
  return { ok: true, line: `Posted to Substack with "${piece.title}" behind it.` };
}

/** The week's post as a Note: its title, its opening paragraph and the
 *  stories it covers, one to a line, with no links (the video is attached). */
export function weekNoteText(post: string): string {
  const lines = post.split("\n").map((l) => l.trim());
  const title = (lines.find((l) => /^#\s/.test(l)) ?? "").replace(/^#\s+/, "");
  const intro = lines.find((l) => l && !/^#/.test(l) && !/https?:\/\//.test(l)) ?? "";
  const stories = lines.filter((l) => /^##\s/.test(l)).map((l) => `– ${l.replace(/^##\s+/, "")}`);
  return [title, plainLine(intro), stories.length ? `This week:\n${stories.join("\n")}` : ""]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 2000);
}

/** This week in Parliament as a Note: the whole programme's video with the
 *  week's written post. */
export async function sendWeekNote(
  env: Env,
  id: string,
  f: typeof fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.clip_key || r.kind !== "week") return { ok: false, line: "That is not a cut week." };
  const w = await one<{ post: string }>(env.DB, "SELECT post FROM clip_weeks WHERE clip_id = ?", [
    id,
  ]);
  if (!w) return { ok: false, line: "The week's post is missing." };
  const token = (await getSecret(env, "buffer_token")).value;
  if (!token) return { ok: false, line: "Buffer is not connected." };
  const list = await bufferChannels(token, f);
  if (!list.ok) return { ok: false, line: `Buffer: ${list.reason}` };
  const ch = list.channels.find(isSubstack);
  if (!ch) return { ok: false, line: "No Substack account in Buffer." };
  const res = await postToChannel(
    token,
    {
      channelId: ch.id,
      text: weekNoteText(w.post),
      schedulingType: "automatic",
      mode: "shareNow",
      assets: [
        {
          video: {
            url: `https://canopticon.com/clips/${id}.mp4`,
            metadata: { title: (r.headline ?? "").slice(0, 100) },
          },
        },
      ],
    },
    f,
  );
  if (!res.ok) return { ok: false, line: `Substack: ${res.reason}` };
  await run(env.DB, "UPDATE clip_moments SET substack_sent = ? WHERE id = ?", [
    JSON.stringify({ id: res.id, piece: null, at: new Date().toISOString() }),
    id,
  ]);
  return { ok: true, line: "Posted the week to Substack." };
}

/** Autopilot's Substack lane: one Note a run at most, the day's best clip
 *  with a piece behind it, SUBSTACK_PER_DAY a day, SUBSTACK_GAP_H apart,
 *  between SUBSTACK_FROM and SUBSTACK_UNTIL. */
export async function autoSubstack(env: Env, now = new Date()): Promise<string[]> {
  const today = ottawaDay(now);
  const t = now.getTime();
  if (t < ottawaAt(today, SUBSTACK_FROM).getTime() || t > ottawaAt(today, SUBSTACK_UNTIL).getTime())
    return [];
  const sofar = await substackToday(env, now);
  if (sofar.n >= SUBSTACK_PER_DAY) return [];
  if (sofar.last !== null && t - sofar.last < SUBSTACK_GAP_H * 3600_000) return [];
  // The week's programme first, once it is cut.
  const week = await one<{ id: string; headline: string | null }>(
    env.DB,
    "SELECT id, headline FROM clip_moments WHERE kind = 'week' AND status = 'cut' AND public = 1 AND substack_sent IS NULL AND day >= ? ORDER BY day DESC LIMIT 1",
    [ottawaDay(new Date(now.getTime() - 2 * 86400_000))],
  ).catch(() => null);
  if (week) {
    const r = await sendWeekNote(env, week.id);
    if (!r.ok && /^(No Substack account|Buffer is not connected|Buffer:)/.test(r.line)) return [];
    if (!r.ok)
      await run(env.DB, "UPDATE clip_moments SET substack_sent = ? WHERE id = ?", [
        JSON.stringify({ failed: r.line, at: null }),
        week.id,
      ]);
    return [`Autopilot, Substack: ${week.headline ?? week.id}: ${r.line}`];
  }
  const [c] = await substackLane(env, now);
  if (!c) return [];
  const r = await sendSubstack(env, c.id);
  // Not connected: nothing to mark; try again when it is.
  if (!r.ok && /^(No Substack account|Buffer is not connected|Buffer:)/.test(r.line)) return [];
  if (!r.ok)
    await run(env.DB, "UPDATE clip_moments SET substack_sent = ? WHERE id = ?", [
      JSON.stringify({ failed: r.line, at: null }),
      c.id,
    ]);
  return [`Autopilot, Substack: ${c.headline ?? c.id}: ${r.line}`];
}
