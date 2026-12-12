/**
 * Where clips go, network by network (2026-12-12, the author: the Clips
 * page grouped everything as "TikTok, Shorts and Instagram" beside X,
 * though Bluesky and others had been connected since; "make it look cooler
 * with the logos… organized better"). One row per network: how it is
 * reached (Buffer, connected directly, X's own API), whether autopilot
 * posts there, what it has had today and its own ceiling. Read once per
 * page load; Buffer's channel list is kept ten minutes per isolate.
 */

import type { Env } from "../env";
import { all } from "../lib/d1";
import { getSecret } from "../write/stored-key";
import { bufferChannels, isShort } from "./buffer";
import { TIKTOK_PER_DAY, YOUTUBE_MIN_SCORE, networkDay, ottawaAt, ottawaDay } from "./queue";
import { NETWORKS, type Network, autoOn, connectedNetworks } from "./social";
import { SUBSTACK_PER_DAY } from "./substack";
import {
  YOUTUBE2_PER_DAY,
  YOUTUBE_DIRECT_PER_DAY,
  YT2_AUTO_PER_DAY,
  YT2_MIN_SCORE,
} from "./youtube";

export interface Outlet {
  id: string;
  name: string;
  /** "Buffer", "Direct" or "" when not connected. */
  via: "Buffer" | "Direct" | "";
  /** Autopilot sends each of the day's clips here. */
  auto: boolean;
  today: number;
  /** The network's own ceiling a day, or null. */
  limit: number | null;
  /** What autopilot sends there, in a few words. */
  rule: string;
  /** The account or channel it posts as, when known. */
  account?: string;
  /** Autopilot can be switched on or off for it here (a network connected
   *  directly; Buffer's and YouTube's follow autopilot itself). */
  toggle?: boolean;
}

let bufferCache: { at: number; services: string[] } | null = null;

async function bufferServices(env: Env): Promise<string[]> {
  if (bufferCache && Date.now() - bufferCache.at < 10 * 60_000) return bufferCache.services;
  const token = (await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value;
  if (!token) return [];
  const list = await bufferChannels(token).catch(() => null);
  const services = list?.ok ? [...new Set(list.channels.map((c) => c.service))] : [];
  bufferCache = { at: Date.now(), services };
  return services;
}

async function substackToday(env: Env, now: Date): Promise<number> {
  const since = ottawaAt(ottawaDay(now), "00:00").toISOString();
  const rows = await all<{ s: string }>(
    env.DB,
    "SELECT substack_sent AS s FROM clip_moments WHERE substack_sent IS NOT NULL AND day >= ?",
    [ottawaDay(new Date(now.getTime() - 7 * 86400_000))],
  ).catch(() => []);
  let n = 0;
  for (const r of rows)
    try {
      const at = (JSON.parse(r.s) as { at?: string }).at;
      if (at && at >= since) n++;
    } catch {}
  return n;
}

/** Every video network in the order the page shows them. */
export async function outlets(env: Env, now = new Date()): Promise<Outlet[]> {
  const [buf, direct, day, yt, sub] = await Promise.all([
    bufferServices(env),
    connectedNetworks(env),
    networkDay(env, now),
    getSecret(env, "youtube_oauth").catch(() => ({ hint: null })),
    substackToday(env, now),
  ]);
  const on = async (n: Network) => !!direct[n] && (await autoOn(env, n));
  const out: Outlet[] = [];
  out.push({
    id: "tiktok",
    name: "TikTok",
    via: buf.includes("tiktok") ? "Buffer" : "",
    auto: buf.includes("tiktok"),
    today: day.tiktok ?? 0,
    limit: TIKTOK_PER_DAY,
    rule: "Each of the day's three",
  });
  const ytDirect = !!yt.hint;
  out.push({
    id: "youtube",
    name: "YouTube",
    via: ytDirect ? "Direct" : buf.includes("youtube") ? "Buffer" : "",
    auto: ytDirect || buf.includes("youtube"),
    today: day.youtube ?? 0,
    limit: ytDirect ? YOUTUBE_DIRECT_PER_DAY : buf.includes("youtube") ? 3 : null,
    rule: `Scored ${YOUTUBE_MIN_SCORE} or more`,
    ...(yt.hint ? { account: yt.hint } : {}),
  });
  const yt2 = await getSecret(env, "youtube2_oauth").catch(() => ({ hint: null }));
  if (yt2.hint)
    out.push({
      id: "youtube2",
      name: "YouTube, second",
      via: "Direct",
      auto: true,
      today: day.youtube2 ?? 0,
      limit: YOUTUBE2_PER_DAY,
      rule: `Scored ${YT2_MIN_SCORE} or 7, up to ${YT2_AUTO_PER_DAY} a day`,
      account: yt2.hint,
    });
  const igDirect = !!direct.instagram;
  out.push({
    id: "instagram",
    name: "Instagram",
    via: igDirect ? "Direct" : buf.includes("instagram") ? "Buffer" : "",
    auto: igDirect ? await on("instagram") : buf.includes("instagram"),
    toggle: igDirect,
    today: day.instagram ?? 0,
    limit: null,
    rule: "Each of the day's three",
  });
  for (const n of NETWORKS) {
    if (n.id === "instagram") continue;
    const viaBuffer = n.id === "threads" && buf.includes("threads");
    out.push({
      id: n.id,
      name: n.name,
      via: direct[n.id] ? "Direct" : viaBuffer ? "Buffer" : "",
      auto: direct[n.id] ? await on(n.id) : viaBuffer,
      toggle: !!direct[n.id],
      today: day[n.id] ?? 0,
      limit: null,
      rule: `Each of the day's three up to ${Math.floor(n.maxS / 60)} minutes`,
    });
  }
  out.push({
    id: "substack",
    name: "Substack",
    via: buf.includes("substack") ? "Buffer" : "",
    auto: buf.includes("substack"),
    today: sub,
    limit: SUBSTACK_PER_DAY,
    rule: "A Note with the piece behind the clip",
  });
  return out;
}

/** Buffer's short-video services, for tests and the page. */
export const shortServices = (services: string[]) =>
  services.filter((s) => isShort({ service: s } as Parameters<typeof isShort>[0]));
