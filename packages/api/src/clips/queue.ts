// Posting on a schedule (2026-12-08, the author's ask: the editor cuts a dozen
// clips a day, too many to post at once; "a newsroom system that kind of
// figures that out for me", without logging in to press post, and never
// twenty clips at once).
//
// Same day only (2026-12-09, the author: "we can't really be posting
// yesterday's video the next day"): with autopilot on, a clip goes out on X
// and as a short only on the Ottawa day it was recorded, and as soon as it
// is cut. Each check gives today's best clips not yet out the next free
// times today: the first a few minutes away, then one an hour (X_GAP_MIN),
// four a day at most (X_PER_DAY, counting posts made by hand), none before
// 7 am or after 11 pm. A clip still queued when its day is over comes off
// the queue (it can still be posted by hand). The best two shorts of the day
// go to Buffer to post at once, an hour apart, one a check. Anything queued
// can be held (it is then never queued again) or posted at once by hand.
// Autopilot off, nothing is queued but by a button.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { bufferChannels, isShort, postInput, postToChannel } from "./buffer";
import { clipById, clipTitle } from "./data";
import { spend, xKeys } from "./watch";
import { postVideo } from "./x";

/** Clips on X a day, at most, and the time between them. */
export const X_PER_DAY = 4;
export const X_GAP_MIN = 60;
/** The Ottawa hours clips may go out in. */
export const POST_FROM = "07:00";
export const POST_UNTIL = "23:00";

/** Shorts sent to Buffer a day, at most, an hour apart. */
export const SHORTS_PER_DAY = 2;
export const SHORTS_GAP_MIN = 60;

/** A clip taken off the queue by hand: never queued again by autopilot. */
export const HELD = "held";

/** Longest video X takes from an ordinary account. */
export const X_MAX_S = 140;

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "2026-12-09 09:00" for a moment, in Ottawa time. */
export function ottawaClock(d: Date): string {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** The moment an Ottawa date and clock time names. */
export function ottawaAt(ymd: string, hhmm: string): Date {
  for (const off of [5, 4]) {
    const d = new Date(`${ymd}T${hhmm}:00Z`);
    d.setUTCHours(d.getUTCHours() + off);
    if (ottawaClock(d) === `${ymd} ${hhmm}`) return d;
  }
  // A clock time the change to daylight time skips: an hour later.
  const d = new Date(`${ymd}T${hhmm}:00Z`);
  d.setUTCHours(d.getUTCHours() + 4);
  return d;
}

/** Today's Ottawa date, "2026-12-09". */
export const ottawaDay = (d: Date) => ottawaClock(d).slice(0, 10);

/** The next `n` free times today: the first five minutes from now (or an
 *  hour after the last one taken or posted today), then one an hour, within
 *  today's posting hours and under the day's cap. `used` is the times
 *  already queued or posted today. */
export function nextSlots(now: Date, used: Iterable<string>, n: number): Date[] {
  const today = ottawaDay(now);
  const times = [...used]
    .map((t) => new Date(t))
    .filter((d) => !Number.isNaN(d.getTime()) && ottawaDay(d) === today)
    .map((d) => d.getTime());
  const room = Math.max(0, X_PER_DAY - times.length);
  const gap = X_GAP_MIN * 60_000;
  const from = ottawaAt(today, POST_FROM).getTime();
  const until = ottawaAt(today, POST_UNTIL).getTime();
  let at = Math.max(now.getTime() + 5 * 60_000, from, ...times.map((t) => t + gap));
  // Round up to the next five minutes, so times read cleanly.
  at = Math.ceil(at / 300_000) * 300_000;
  const out: Date[] = [];
  while (out.length < Math.min(n, room) && at <= until) {
    out.push(new Date(at));
    at += gap;
  }
  return out;
}

/** A slot in words: "Wed 9:00 am". */
export function slotWords(iso: string): string {
  const d = new Date(iso);
  const c = ottawaClock(d);
  const h = Number(c.slice(11, 13));
  const m = c.slice(14, 16);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
  }).format(d);
  return `${day} ${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`;
}

/** The times already queued for X, and those posted to X since yesterday. */
async function taken(env: Env): Promise<string[]> {
  return (
    await all<{ t: string }>(
      env.DB,
      `SELECT x_queue_at AS t FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_id IS NULL
       UNION ALL SELECT x_posted_at AS t FROM clip_moments WHERE x_posted_at > ?`,
      [new Date(Date.now() - 36 * 3600_000).toISOString()],
    ).catch(() => [])
  ).map((r) => r.t);
}

/** Queue clips for X in the order given, each in the next free slot. */
export async function queueForX(
  env: Env,
  ids: string[],
  now = new Date(),
): Promise<{ ok: boolean; line: string }> {
  const rows = (await Promise.all(ids.map((id) => clipById(env, id)))).filter(
    (r): r is NonNullable<typeof r> => Boolean(r),
  );
  const fit = rows.filter(
    (r) =>
      r.clip_key &&
      r.public &&
      !r.x_id &&
      (!r.x_queue_at || r.x_queue_at === HELD) &&
      r.clip_start !== null &&
      r.clip_end !== null &&
      r.clip_end - r.clip_start <= X_MAX_S,
  );
  if (!fit.length)
    return {
      ok: false,
      line: "Nothing to queue: each is posted, queued, off the site or too long for X.",
    };
  const slots = nextSlots(now, await taken(env), fit.length);
  if (!slots.length)
    return {
      ok: false,
      line: `No time left today (${X_PER_DAY} a day, ${POST_FROM} to ${POST_UNTIL}). Post it now by hand if it should go out.`,
    };
  const lines: string[] = [];
  for (let i = 0; i < fit.length; i++) {
    const r = fit[i];
    const at = slots[i];
    if (!r || !at) break;
    await run(env.DB, "UPDATE clip_moments SET x_queue_at = ? WHERE id = ?", [
      at.toISOString(),
      r.id,
    ]);
    lines.push(`${slotWords(at.toISOString())}: ${r.headline?.trim() || clipTitle(r)}`);
  }
  return { ok: true, line: `Queued for X. ${lines.join("; ")}.` };
}

/** Take a clip off the queue and keep it off. */
export async function holdX(env: Env, id: string): Promise<void> {
  await run(env.DB, "UPDATE clip_moments SET x_queue_at = ? WHERE id = ? AND x_id IS NULL", [
    HELD,
    id,
  ]);
}

export async function autopilotOn(env: Env): Promise<boolean> {
  return (await getSecret(env, "clips_autopilot").catch(() => ({ value: null }))).value === "on";
}

export async function setAutopilot(env: Env, on: boolean): Promise<void> {
  if (on) await putSecret(env, "clips_autopilot", "on", "on");
  else await dropSecret(env, "clips_autopilot");
}

/** Autopilot's pass (each check, and after each batch of cuts): yesterday's
 *  clips come off the queue; today's best not yet out get the next free
 *  times today on X; and one of today's best shorts goes to Buffer to post
 *  at once, when the last went out an hour ago or more. */
export async function autoQueue(env: Env, now = new Date()): Promise<string[]> {
  if (!(await autopilotOn(env))) return [];
  const lines: string[] = [];
  const today = ottawaDay(now);
  const stale = await run(
    env.DB,
    "UPDATE clip_moments SET x_queue_at = NULL WHERE x_queue_at LIKE '20%' AND x_id IS NULL AND day < ?",
    [today],
  ).catch(() => null);
  const dropped = (stale as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0;
  if (dropped)
    lines.push(`Autopilot: ${dropped} clip(s) from an earlier day taken off the X queue.`);
  const free = nextSlots(now, await taken(env), X_PER_DAY);
  if (free.length) {
    const ids = (
      await all<{ id: string }>(
        env.DB,
        `SELECT id FROM clip_moments WHERE day = ? AND status = 'cut' AND public = 1 AND x_id IS NULL AND x_queue_at IS NULL
         AND COALESCE(kind, 'clip') != 'supercut' AND clip_end - clip_start <= ? ORDER BY score DESC LIMIT ?`,
        [today, X_MAX_S, free.length],
      ).catch(() => [])
    ).map((r) => r.id);
    if (ids.length) lines.push(`Autopilot: ${(await queueForX(env, ids, now)).line}`);
  }
  if ((await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value) {
    const sent = await all<{ buffer_sent: string }>(
      env.DB,
      "SELECT buffer_sent FROM clip_moments WHERE day = ? AND buffer_sent IS NOT NULL",
      [today],
    ).catch(() => []);
    const times = sent.flatMap((r) => shortTimes(r.buffer_sent));
    const recent = times.some((t) => now.getTime() - t < SHORTS_GAP_MIN * 60_000);
    const count = sent.filter((r) => !r.buffer_sent.includes('"failed"')).length;
    if (count < SHORTS_PER_DAY && !recent) {
      const next = await one<{ id: string }>(
        env.DB,
        `SELECT id FROM clip_moments WHERE day = ? AND status = 'cut' AND public = 1 AND vertical_key IS NOT NULL AND buffer_sent IS NULL
         AND COALESCE(x_queue_at, '') != ? ORDER BY score DESC LIMIT 1`,
        [today, HELD],
      ).catch(() => null);
      if (next) {
        const r = await sendShorts(env, next.id, "now");
        // A failure is kept, so the same clip is not offered to Buffer
        // every half hour.
        if (!r.ok)
          await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
            JSON.stringify([{ service: "failed", name: r.line, id: "", at: now.toISOString() }]),
            next.id,
          ]);
        lines.push(`Autopilot, shorts: ${r.line}`);
      }
    }
  }
  return lines;
}

/** When a clip's shorts went out, from its buffer_sent record. */
export function shortTimes(raw: string): number[] {
  try {
    return (JSON.parse(raw) as Array<{ at?: string }>)
      .map((x) => (x.at ? Date.parse(x.at) : Number.NaN))
      .filter((t) => Number.isFinite(t));
  } catch {
    return [];
  }
}

/** The best of a day not yet posted or queued, best first. */
export async function topOfDay(env: Env, day: string, n: number): Promise<string[]> {
  return (
    await all<{ id: string }>(
      env.DB,
      `SELECT id FROM clip_moments WHERE day = ? AND status = 'cut' AND public = 1 AND x_id IS NULL AND x_queue_at IS NULL
       AND COALESCE(kind, 'clip') != 'supercut' AND clip_end - clip_start <= ? ORDER BY score DESC LIMIT ?`,
      [day, X_MAX_S, n],
    ).catch(() => [])
  ).map((r) => r.id);
}

/** One clip to X now: the wide video and its caption. */
export async function postToX(
  env: Env,
  id: string,
  text?: string,
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.clip_key) return { ok: false, line: "That clip has no video yet." };
  if (r.x_id) return { ok: false, line: "That clip is already on X." };
  if (r.clip_start !== null && r.clip_end !== null && r.clip_end - r.clip_start > X_MAX_S)
    return { ok: false, line: "Longer than 2:20, the most X takes from an ordinary account." };
  const keys = await xKeys(env);
  if (!keys) return { ok: false, line: "X is not connected." };
  const caption = (text ?? r.post ?? "").trim();
  if (text) await run(env.DB, "UPDATE clip_moments SET post = ? WHERE id = ?", [caption, id]);
  const mp4 = await env.FILES.get(r.clip_key);
  if (!mp4) return { ok: false, line: "The video file is missing." };
  const res = await postVideo(keys, await mp4.arrayBuffer(), caption || clipTitle(r));
  if (!res.ok) return { ok: false, line: `X: ${res.reason}` };
  await spend(env, "x-post", 1.5);
  await run(
    env.DB,
    "UPDATE clip_moments SET x_id = ?, x_url = ?, x_queue_at = NULL, x_posted_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [res.id, res.url, new Date().toISOString(), id],
  );
  return { ok: true, line: "Posted to X." };
}

/** The half-hourly check: the one queued clip whose slot has come, if any. A
 *  failure takes it off the queue with the reason, so it is not tried again
 *  and again. */
export async function postDue(env: Env, now = new Date()): Promise<string> {
  const due = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_queue_at <= ? AND x_id IS NULL AND public = 1 AND day >= ? ORDER BY x_queue_at LIMIT 1",
    [now.toISOString(), ottawaDay(now)],
  ).catch(() => null);
  if (!due) return "Nothing due.";
  if (!(await xKeys(env))) return "A clip is due but X is not connected; it waits.";
  const r = await postToX(env, due.id);
  if (!r.ok)
    await run(env.DB, "UPDATE clip_moments SET x_queue_at = NULL, error = ? WHERE id = ?", [
      `Not posted at its slot: ${r.line}`,
      due.id,
    ]);
  return r.line;
}

/** The vertical to every TikTok, YouTube and Instagram account in Buffer:
 *  into Buffer's own schedule ("queue") or out at once ("now"). */
export async function sendShorts(
  env: Env,
  id: string,
  when: "queue" | "now",
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r?.vertical_key) return { ok: false, line: "That clip has no vertical version." };
  if (!r.public) return { ok: false, line: "Put the clip on the site first." };
  const token = (await getSecret(env, "buffer_token")).value;
  if (!token) return { ok: false, line: "Buffer is not connected." };
  const list = await bufferChannels(token);
  if (!list.ok) return { ok: false, line: `Buffer: ${list.reason}` };
  const shorts = list.channels.filter(isShort);
  if (!shorts.length)
    return { ok: false, line: "No TikTok, YouTube or Instagram account in Buffer." };
  const url = `https://canopticon.com/clips/${id}-v.mp4`;
  const text = (r.post ?? r.quote ?? "").trim();
  const title = r.headline?.trim() || clipTitle(r);
  const sent: Array<{ service: string; name: string; id: string; queued?: boolean; at: string }> =
    [];
  const failed: string[] = [];
  for (const ch of shorts) {
    const input = {
      ...postInput(ch, text, url, title),
      mode: when === "queue" ? "addToQueue" : "shareNow",
    };
    const res = await postToChannel(token, input);
    if (res.ok)
      sent.push({
        service: ch.service,
        name: ch.name,
        id: res.id,
        at: new Date().toISOString(),
        ...(when === "queue" ? { queued: true } : {}),
      });
    else failed.push(`${ch.service}: ${res.reason}`);
  }
  if (sent.length)
    await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
      JSON.stringify(sent),
      id,
    ]);
  const verb = when === "queue" ? "Added to Buffer's schedule for" : "Sent to";
  return {
    ok: sent.length > 0,
    line: `${sent.length ? `${verb} ${sent.map((s) => s.service).join(", ")}.` : ""}${failed.length ? ` Failed: ${failed.join("; ")}` : ""}`.trim(),
  };
}
