// The YouTube brake (2026-12-16, the author: the second channel's Shorts went
// from hundreds of views to 0, 0 and 4 in an afternoon of eight uploads; "if
// we see that the youtube is pulling no views, it just waits", and then
// "we can't have them all in the hopper … stop the posting, wait, post 1 new
// video (not queued), see how it performs, and either resume posting new
// videos or again pause").
//
// Each channel is open, paused or testing:
//   open     the last two uploads at least BRAKE_AFTER_MIN (a day) old both under
//            BRAKE_MIN_VIEWS views → paused for BRAKE_PAUSE_H from the newest.
//   paused   nothing goes to the channel until the pause ends; then testing.
//   testing  one new cut goes up (cut since the pause began, never one that
//            waited through it); BRAKE_AFTER_MIN later its views decide:
//            enough and the channel opens again, taking only cuts made since
//            the test, or under and it pauses again.
// Uploads by hand are never stopped; they count like any other.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";

type Fetch = typeof fetch;
export type Channel = 1 | 2;

/** Under this many views an upload counts as not shown. */
export const BRAKE_MIN_VIEWS = 25;
/** How old an upload must be before its views count: a day (2026-12-17,
 *  the author's "go" after the main channel's Trump Short sat near zero for
 *  hours and then reached 972; at 90 minutes the brake judged noise). */
export const BRAKE_AFTER_MIN = 24 * 60;
/** How long a pause lasts, from the upload that tripped it. */
export const BRAKE_PAUSE_H = 24;

export interface Brake {
  state: "open" | "paused" | "testing";
  /** Open: only cuts made after this go up. Paused and testing: the pause's
   *  start, so the test is a cut made after it. ISO. */
  since?: string;
  /** Paused until (ISO). */
  until?: string;
  /** Testing: the clip sent as the test and when. */
  test?: { clip: string; at: string };
  /** Why, in a few words, for the Clips page. */
  why?: string;
}

export interface Upload {
  clip: string;
  video: string;
  at: number;
  views: number | null;
}

const keyOf = (ch: Channel) => (ch === 1 ? "yt_brake_1" : "yt_brake_2");

export async function brakeOf(env: Env, ch: Channel): Promise<Brake> {
  const s = await getSecret(env, keyOf(ch)).catch(() => ({ value: null }));
  try {
    return s.value ? (JSON.parse(s.value) as Brake) : { state: "open" };
  } catch {
    return { state: "open" };
  }
}

async function save(env: Env, ch: Channel, b: Brake): Promise<void> {
  await putSecret(env, keyOf(ch), JSON.stringify(b), "brake").catch(() => {});
}

/** Opens a channel's brake by hand, taking only cuts made from now. */
export async function openBrake(env: Env, ch: Channel, now = new Date()): Promise<Brake> {
  const b: Brake = { state: "open", since: now.toISOString(), why: "Opened by hand" };
  await save(env, ch, b);
  return b;
}

const viewsWords = (us: Upload[]) => us.map((u) => `${u.views ?? 0}`).join(" and ");

/** The next state, from the state and the channel's uploads (newest first,
 *  views read now). Pure. */
export function decide(
  b: Brake,
  uploads: Upload[],
  now: number,
): { brake: Brake; may: boolean; testing: boolean; since: number | null } {
  const ripe = uploads.filter((u) => now - u.at >= BRAKE_AFTER_MIN * 60_000 && u.views !== null);
  if (b.state === "paused") {
    if (b.until && now < Date.parse(b.until))
      return { brake: b, may: false, testing: false, since: null };
    const { until: _u, ...rest } = b;
    const next: Brake = { ...rest, state: "testing", why: "Testing with one new clip" };
    return { brake: next, may: true, testing: true, since: b.since ? Date.parse(b.since) : null };
  }
  if (b.state === "testing") {
    if (!b.test)
      return { brake: b, may: true, testing: true, since: b.since ? Date.parse(b.since) : null };
    const t = uploads.find((u) => u.clip === b.test?.clip);
    const at = Date.parse(b.test.at);
    // The test never went up (its upload failed): test with another.
    if (!t && now - at > 3 * 3600_000) {
      const { test: _t, ...again } = b;
      return {
        brake: again,
        may: true,
        testing: true,
        since: b.since ? Date.parse(b.since) : null,
      };
    }
    // Not up yet, or too young to judge: wait.
    if (!t || t.views === null || now - Math.max(at, t.at) < BRAKE_AFTER_MIN * 60_000)
      return { brake: b, may: false, testing: false, since: null };
    if (t.views >= BRAKE_MIN_VIEWS) {
      const open: Brake = {
        state: "open",
        since: new Date(t.at).toISOString(),
        why: `Open again: the test drew ${t.views} views`,
      };
      return { brake: open, may: true, testing: false, since: t.at };
    }
    const paused: Brake = {
      state: "paused",
      since: new Date(now).toISOString(),
      until: new Date(t.at + BRAKE_PAUSE_H * 3600_000).toISOString(),
      why: `Paused again: the test drew ${t.views} views`,
    };
    return { brake: paused, may: false, testing: false, since: null };
  }
  // Open.
  const last2 = ripe.slice(0, 2);
  if (last2.length === 2 && last2.every((u) => (u.views ?? 0) < BRAKE_MIN_VIEWS)) {
    const newest = Math.max(...uploads.map((u) => u.at));
    const paused: Brake = {
      state: "paused",
      since: new Date(now).toISOString(),
      until: new Date(newest + BRAKE_PAUSE_H * 3600_000).toISOString(),
      why: `Paused: the last two Shorts drew ${viewsWords(last2)} views`,
    };
    return { brake: paused, may: false, testing: false, since: null };
  }
  return { brake: b, may: true, testing: false, since: b.since ? Date.parse(b.since) : null };
}

/** A channel's uploads of the last three days, newest first, views read now. */
export async function uploadsOf(env: Env, ch: Channel, f: Fetch = fetch): Promise<Upload[]> {
  const service = ch === 1 ? "youtube" : "youtube2";
  const rows = await all<{ id: string; buffer_sent: string }>(
    env.DB,
    `SELECT id, buffer_sent FROM clip_moments WHERE buffer_sent LIKE ? AND day >= date('now', '-6 day')`,
    [`%"${service}"%`],
  ).catch(() => []);
  const ups: Upload[] = [];
  for (const r of rows) {
    try {
      for (const x of JSON.parse(r.buffer_sent) as Array<{
        service?: string;
        id?: string;
        at?: string;
      }>)
        if (x.service === service && x.id && x.at)
          ups.push({ clip: r.id, video: x.id, at: Date.parse(x.at), views: null });
    } catch {}
  }
  ups.sort((a, b) => b.at - a.at);
  const recent = ups.slice(0, 20);
  if (!recent.length) return [];
  const { youtubeAccess } = await import("./youtube");
  const access = await youtubeAccess(env, f, ch).catch(() => null);
  if (!access?.ok) return recent;
  const res = await f(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${recent.map((u) => encodeURIComponent(u.video)).join(",")}`,
    { headers: { authorization: `Bearer ${access.access}` } },
  ).catch(() => null);
  if (!res?.ok) return recent;
  const j = (await res.json().catch(() => ({}))) as {
    items?: Array<{ id: string; statistics?: { viewCount?: string } }>;
  };
  const views = new Map((j.items ?? []).map((i) => [i.id, Number(i.statistics?.viewCount ?? 0)]));
  for (const u of recent) u.views = views.has(u.video) ? (views.get(u.video) as number) : null;
  return recent;
}

/** Whether autopilot may upload to a channel now; testing means one new cut
 *  only, and `since` keeps out the cuts that waited through a pause. Saves a
 *  changed state. */
export async function gate(
  env: Env,
  ch: Channel,
  now = new Date(),
  f: Fetch = fetch,
): Promise<{ may: boolean; testing: boolean; since: number | null; brake: Brake }> {
  const b = await brakeOf(env, ch);
  const ups = await uploadsOf(env, ch, f);
  const d = decide(b, ups, now.getTime());
  if (JSON.stringify(d.brake) !== JSON.stringify(b)) await save(env, ch, d.brake);
  return { ...d };
}

/** Notes the clip sent as a channel's test. */
export async function markTest(env: Env, ch: Channel, clip: string, now = new Date()) {
  const b = await brakeOf(env, ch);
  if (b.state !== "testing") return;
  await save(env, ch, { ...b, test: { clip, at: now.toISOString() } });
}

/** Keeps a lane's candidates to cuts made after `since` (ms); a test takes
 *  one cut made since the pause began. */
export function afterSince<T extends { cut_at?: string | null; day: string }>(
  cands: T[],
  since: number | null,
): T[] {
  if (since === null) return cands;
  return cands.filter((c) => {
    const at = c.cut_at
      ? Date.parse(`${c.cut_at.replace(" ", "T")}${/Z|[+-]\d\d:?\d\d$/.test(c.cut_at) ? "" : "Z"}`)
      : Number.NaN;
    return Number.isFinite(at) && at >= since;
  });
}

/** One line for the Clips page: why a channel is held, or null when open. */
export function brakeWords(b: Brake, now = Date.now()): string | null {
  if (b.state === "paused" && b.until) {
    const h = Math.max(1, Math.round((Date.parse(b.until) - now) / 3600_000));
    return `${b.why ?? "Paused"}. Testing again in about ${h} hour${h === 1 ? "" : "s"}.`;
  }
  if (b.state === "testing")
    return b.test
      ? "Testing with one new clip; its views decide whether posting resumes."
      : "Waiting for a new clip to test with.";
  return null;
}
