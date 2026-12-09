// Posting on a schedule (2026-12-08, the author's ask: the editor cuts a dozen
// clips a day, too many to post at once; "a newsroom system that kind of
// figures that out for me", without logging in to press post, and never
// twenty clips at once).
//
// With autopilot on (Admin's Clips, a switch), each check fills the free X
// slots of the next thirty hours with the best clips of the last two days
// not yet posted, and adds the best two of each day to Buffer's schedule for
// the shorts. The half-hourly check posts at most one clip to X a run, once
// its slot has come. Anything queued can be held (it is then never queued
// again) or posted at once by hand. Autopilot off, nothing is queued but by
// a button.
//
// The slots follow what posting data shows: weekday mornings draw the most
// engagement on X and evenings the least (Buffer, 8.7 million posts, 2026),
// so three of the four weekday slots are before 1 pm and the fourth comes
// after Question Period's cuts are made.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { bufferChannels, isShort, postInput, postToChannel } from "./buffer";
import { clipById, clipTitle } from "./data";
import { spend, xKeys } from "./watch";
import { postVideo } from "./x";

/** Ottawa clock times a clip may go out on X. */
export const X_SLOTS = {
  weekday: ["09:00", "11:30", "13:00", "17:30"],
  weekend: ["10:00", "13:00"],
} as const;

/** Shorts added to Buffer's schedule a day, at most; Buffer's own posting
 *  times (set in Buffer) space them out. */
export const SHORTS_PER_DAY = 2;

/** How far ahead autopilot fills X slots, and how old a clip it will post. */
export const AHEAD_MS = 30 * 3600_000;
export const FRESH_DAYS = 2;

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

/** The next `n` free slots after `now` (and ten minutes' grace). */
export function nextSlots(now: Date, taken: Iterable<string>, n: number): Date[] {
  const busy = new Set([...taken].map((t) => new Date(t).toISOString()));
  const out: Date[] = [];
  const start = ottawaClock(now).slice(0, 10);
  for (let day = 0; day < 21 && out.length < n; day++) {
    const ymd = new Date(Date.parse(`${start}T12:00:00Z`) + day * 86400_000)
      .toISOString()
      .slice(0, 10);
    const dow = new Date(`${ymd}T12:00:00Z`).getUTCDay();
    const slots = dow === 0 || dow === 6 ? X_SLOTS.weekend : X_SLOTS.weekday;
    for (const s of slots) {
      const at = ottawaAt(ymd, s);
      if (at.getTime() < now.getTime() + 10 * 60_000) continue;
      if (busy.has(at.toISOString())) continue;
      out.push(at);
      if (out.length >= n) break;
    }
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

async function taken(env: Env): Promise<string[]> {
  return (
    await all<{ x_queue_at: string }>(
      env.DB,
      "SELECT x_queue_at FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_id IS NULL",
    ).catch(() => [])
  ).map((r) => r.x_queue_at);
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

/** Autopilot's pass (each check, and after each batch of cuts): free X slots
 *  in the next thirty hours get the best fresh clips; the best two of each
 *  day not yet sent go to Buffer's schedule. */
export async function autoQueue(env: Env, now = new Date()): Promise<string[]> {
  if (!(await autopilotOn(env))) return [];
  const lines: string[] = [];
  const since = ottawaClock(new Date(now.getTime() - (FRESH_DAYS - 1) * 86400_000)).slice(0, 10);
  const free = nextSlots(now, await taken(env), 8).filter(
    (d) => d.getTime() <= now.getTime() + AHEAD_MS,
  );
  if (free.length) {
    const ids = (
      await all<{ id: string }>(
        env.DB,
        `SELECT id FROM clip_moments WHERE day >= ? AND status = 'cut' AND public = 1 AND x_id IS NULL AND x_queue_at IS NULL
         AND COALESCE(kind, 'clip') != 'supercut' AND clip_end - clip_start <= ? ORDER BY day DESC, score DESC LIMIT ?`,
        [since, X_MAX_S, free.length],
      ).catch(() => [])
    ).map((r) => r.id);
    if (ids.length) lines.push(`Autopilot: ${(await queueForX(env, ids, now)).line}`);
  }
  if ((await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value) {
    const days = await all<{ day: string; sent: number }>(
      env.DB,
      `SELECT day, SUM(CASE WHEN buffer_sent IS NOT NULL THEN 1 ELSE 0 END) AS sent FROM clip_moments
       WHERE day >= ? AND status = 'cut' AND public = 1 AND vertical_key IS NOT NULL GROUP BY day`,
      [since],
    ).catch(() => []);
    for (const d of days) {
      const room = SHORTS_PER_DAY - d.sent;
      if (room <= 0) continue;
      const ids = (
        await all<{ id: string }>(
          env.DB,
          `SELECT id FROM clip_moments WHERE day = ? AND status = 'cut' AND public = 1 AND vertical_key IS NOT NULL AND buffer_sent IS NULL
           AND COALESCE(x_queue_at, '') != ? ORDER BY score DESC LIMIT ?`,
          [d.day, HELD, room],
        ).catch(() => [])
      ).map((r) => r.id);
      for (const id of ids) {
        const r = await sendShorts(env, id, "queue");
        // A failure is kept, so the same clip is not offered to Buffer
        // every half hour.
        if (!r.ok)
          await run(env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
            JSON.stringify([{ service: "failed", name: r.line, id: "" }]),
            id,
          ]);
        lines.push(`Autopilot, shorts: ${r.line}`);
      }
    }
  }
  return lines;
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
    "UPDATE clip_moments SET x_id = ?, x_url = ?, x_queue_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [res.id, res.url, id],
  );
  return { ok: true, line: "Posted to X." };
}

/** The half-hourly check: the one queued clip whose slot has come, if any. A
 *  failure takes it off the queue with the reason, so it is not tried again
 *  and again. */
export async function postDue(env: Env, now = new Date()): Promise<string> {
  const due = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_moments WHERE x_queue_at LIKE '20%' AND x_queue_at <= ? AND x_id IS NULL AND public = 1 ORDER BY x_queue_at LIMIT 1",
    [now.toISOString()],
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
  const sent: Array<{ service: string; name: string; id: string; queued?: boolean }> = [];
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
