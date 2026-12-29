// How fast the home downloader asks YouTube for videos, learnt (2026-12-29,
// carried over from Aldershot's src/home-pace.ts, which the author had made that
// morning: "if it ever encounters some YouTube restriction, then we also dial it
// back a little bit again"). YouTube gives no number, so the only thing that
// knows is what happened. Each time it asks the computer to slow down is written
// down with how many videos it had been asked for in the hour before, and the
// pace is worked out from that list: a step slower each time, a step faster after
// three days without being asked.
//
// For the old program it is all decided here: it is handed nothing from YouTube
// until it is time, and what is not on YouTube goes on meanwhile. The program for
// both sites (one-downloader.ts) decides for itself and sends the same three
// fields, so Settings reads them the same way.

import type { Env } from "../env";
import { one, run } from "../lib/d1";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The most in any hour, a step slower each time. */
export const PACES = [20, 12, 8, 4];
/** This long without YouTube asking for a rest, and it goes a step faster. */
export const QUIET_MS = 3 * DAY;
/** None go one straight after the other: the program for both sites spreads them
 *  all over the hour, and this says the wait the way it does. */
export const BURST = 0;
/** How long YouTube is left alone when it asks: longer for each time in a day. */
export const PAUSE_MS = [1, 2, 4].map((h) => h * HOUR);
const KEPT = 20;

/** YouTube asking the computer to slow down, or to prove a person is there: about
 *  the computer, not the video. */
export const ASKED_TO_STOP =
  /\b429\b|too many requests|not a (?:ro)?bot\b|rate-limited by youtube|content isn['’]t available, try again later/i;
export const ON_YOUTUBE = "(url LIKE '%youtube.com/%' OR url LIKE '%youtu.be/%')";

export interface Told {
  at: number;
  hour: number;
}
export interface PaceRow {
  pause_until?: number | null;
  asked?: string | null;
  told?: string | null;
}
export interface Rest {
  until: number;
  /** YouTube asked; the hour's most is used; or only the time between two. */
  why: "asked" | "enough" | "pace";
  most: number;
}

const list = <T>(s: string | null | undefined): T[] => {
  try {
    const v = JSON.parse(s || "[]") as unknown;
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
};
const askedLately = (row: PaceRow | null | undefined, now: number): number[] =>
  list<number>(row?.asked).filter((t) => typeof t === "number" && t > now - HOUR && t <= now);
const toldOf = (row: PaceRow | null | undefined, now: number): Told[] =>
  list<Told>(row?.told)
    .filter((t) => typeof t?.at === "number" && t.at <= now)
    .sort((a, b) => a.at - b.at);

/** How many steps slower than it starts. Pure. */
export function stepOf(told: readonly Told[], now: number): number {
  let step = 0;
  let last = 0;
  for (const t of told) {
    step = Math.min(PACES.length - 1, Math.max(0, step - Math.floor((t.at - last) / QUIET_MS)) + 1);
    last = t.at;
  }
  return Math.max(0, step - Math.floor((now - last) / QUIET_MS));
}

/** Why nothing is asked of YouTube now, and until when; null when it may be. Pure. */
export function restOf(row: PaceRow | null | undefined, now = Date.now()): Rest | null {
  const most = PACES[stepOf(toldOf(row, now), now)] as number;
  if (row?.pause_until && row.pause_until > now)
    return { until: row.pause_until, why: "asked", most };
  const lately = askedLately(row, now);
  const used = lately.length;
  if (!used) return null;
  if (used >= most) return { until: (lately[used - most] as number) + HOUR, why: "enough", most };
  const until = used < BURST ? 0 : (lately[used - 1] as number) + HOUR / most;
  return until > now ? { until, why: "pace", most } : null;
}

const rowOf = (env: Env) =>
  one<PaceRow>(env.DB, "SELECT pause_until, asked, told FROM fetch_agents WHERE id = 'home'").catch(
    () => null,
  );
export const resting = async (env: Env, now = Date.now()): Promise<Rest | null> =>
  restOf(await rowOf(env), now);

/** One more video asked of YouTube. */
export async function noteAsked(env: Env, now = Date.now()): Promise<void> {
  const asked = [...askedLately(await rowOf(env), now), now];
  await run(env.DB, "UPDATE fetch_agents SET asked = ? WHERE id = 'home'", [JSON.stringify(asked)]);
}

/** YouTube asked for a rest: nothing more is asked of it until this is up. Said
 *  again while it is resting, it is the same once. */
export async function restFromYouTube(env: Env, now = Date.now()): Promise<number> {
  const row = await rowOf(env);
  if (row?.pause_until && row.pause_until > now) return row.pause_until;
  const told = toldOf(row, now);
  const today = told.filter((t) => t.at > now - DAY).length;
  const until = now + (PAUSE_MS[Math.min(PAUSE_MS.length - 1, today)] as number);
  await run(env.DB, "UPDATE fetch_agents SET pause_until = ?, told = ? WHERE id = 'home'", [
    until,
    JSON.stringify([...told, { at: now, hour: askedLately(row, now).length }].slice(-KEPT)),
  ]);
  return until;
}

const about = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m === 1 ? "a minute" : m > 90 ? `${Math.round(m / 60)} hours` : `${m} minutes`;
};
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** For Settings: how fast it goes, what YouTube has said about that, and whether
 *  it is waiting now. */
export function paceSays(
  row: PaceRow | null | undefined,
  now = Date.now(),
): { pace: string; waiting: string | null } {
  const rest = restOf(row, now);
  const most = PACES[stepOf(toldOf(row, now), now)] as number;
  const told = toldOf(row, now).filter((t) => t.at > now - 7 * DAY);
  const last = told.at(-1);
  return {
    pace: `It asks YouTube for up to ${most} videos an hour. ${
      last
        ? `YouTube asked it to slow down ${times(told.length)} this week${last.hour ? `, last after ${last.hour} ${last.hour === 1 ? "video" : "videos"} in an hour` : ""}. It goes slower each time, and faster again after three days without being asked.`
        : "YouTube has not asked it to slow down this week."
    }`,
    waiting:
      rest && rest.why !== "pace"
        ? rest.why === "asked"
          ? `YouTube asked your computer to slow down. It carries on by itself in about ${about(rest.until - now)}.`
          : `It has had this hour's ${most} videos. It carries on by itself in about ${about(rest.until - now)}.`
        : null,
  };
}
