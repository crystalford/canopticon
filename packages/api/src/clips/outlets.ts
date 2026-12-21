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
import { getSecret, putSecret } from "../write/stored-key";
import { bufferChannels, isShort } from "./buffer";
import { type DripNet, type Pace, paceWords, paces } from "./drip";
import { networkDay, ottawaAt, ottawaDay } from "./queue";
import { NETWORKS, type Network, autoOn, connectedNetworks } from "./social";
import { SUBSTACK_PER_DAY } from "./substack";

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
  /** Its pace in the drip (clips/drip.ts), when it has one. */
  pace?: Pace;
}

let bufferCache: { at: number; services: string[] } | null = null;

/** How long Buffer's channel list is kept for the whole site, and how long
 *  after a refusal before Buffer is asked again. */
export const BUFFER_LIST_FRESH_MIN = 360;
export const BUFFER_LIST_RETRY_MIN = 60;

type KeptList = { at: number; tried?: number; services: string[] };

/** The list kept in D1 (as `buffer_services_last`; a bare comma list from
 *  before 2026-12-21 reads as old). Pure. */
export function keptList(v: string | null): KeptList | null {
  if (!v) return null;
  try {
    if (v.startsWith("{")) {
      const o = JSON.parse(v) as KeptList;
      return Array.isArray(o.services) ? o : null;
    }
  } catch {
    return null;
  }
  return { at: 0, services: v.split(",").filter(Boolean) };
}

/** Whether the kept list is to be used without asking Buffer. Pure. */
export function listFresh(k: KeptList | null, now: number): boolean {
  if (!k) return false;
  if (now - k.at < BUFFER_LIST_FRESH_MIN * 60_000) return true;
  return k.tried != null && now - k.tried < BUFFER_LIST_RETRY_MIN * 60_000;
}

/** The networks Buffer has (2026-12-21: Buffer answered 429, and each copy
 *  of the Worker had been asking for its own list every ten minutes). One
 *  list is kept for the whole site in D1 and Buffer is asked at most every
 *  six hours, or an hour after a refusal; a refusal keeps the last list, so the
 *  buttons do not vanish. Each copy holds it a minute between reads. */
export async function bufferServices(env: Env): Promise<string[]> {
  const now = Date.now();
  if (bufferCache && now < bufferCache.at) return bufferCache.services;
  const token = (await getSecret(env, "buffer_token").catch(() => ({ value: null }))).value;
  if (!token) return [];
  const kept = keptList(
    (await getSecret(env, "buffer_services_last").catch(() => ({ value: null }))).value,
  );
  if (kept && listFresh(kept, now)) {
    bufferCache = { at: now + 60_000, services: kept.services };
    return kept.services;
  }
  const list = await bufferChannels(token).catch(() => null);
  const services = list?.ok
    ? [...new Set(list.channels.map((c) => c.service))]
    : (kept?.services ?? []);
  const next: KeptList = list?.ok
    ? { at: now, services }
    : { at: kept?.at ?? 0, tried: now, services };
  await putSecret(
    env,
    "buffer_services_last",
    JSON.stringify(next),
    services.join(",") || "none",
  ).catch(() => {});
  bufferCache = { at: now + 60_000, services };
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
  const [buf, direct, day, yt, sub, p] = await Promise.all([
    bufferServices(env),
    connectedNetworks(env),
    networkDay(env, now),
    getSecret(env, "youtube_oauth").catch(() => ({ hint: null })),
    substackToday(env, now),
    paces(env),
  ]);
  // Each network's pace: its posts a day are its limit, and its rule says
  // the pace in words (2026-12-13, the drip).
  const paced = (n: DripNet) => ({ pace: p[n], limit: p[n].perDay, rule: paceWords(p[n]) });
  const on = async (n: Network) => !!direct[n] && (await autoOn(env, n));
  const out: Outlet[] = [];
  out.push({
    id: "tiktok",
    name: "TikTok",
    via: buf.includes("tiktok") ? "Buffer" : "",
    auto: buf.includes("tiktok"),
    today: day.tiktok ?? 0,
    ...paced("tiktok"),
  });
  const ytDirect = !!yt.hint;
  out.push({
    id: "youtube",
    name: "YouTube",
    via: ytDirect ? "Direct" : buf.includes("youtube") ? "Buffer" : "",
    auto: ytDirect || buf.includes("youtube"),
    today: day.youtube ?? 0,
    ...paced("youtube"),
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
      ...paced("youtube2"),
      rule: `${paceWords(p.youtube2)}, what the main channel does not take`,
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
    ...paced("instagram"),
  });
  for (const n of NETWORKS) {
    if (n.id === "instagram") continue;
    const viaBuffer = buf.includes(n.id);
    out.push({
      id: n.id,
      name: n.name,
      via: direct[n.id] ? "Direct" : viaBuffer ? "Buffer" : "",
      auto: direct[n.id] ? await on(n.id) : viaBuffer,
      toggle: !!direct[n.id],
      today: day[n.id] ?? 0,
      ...paced(n.id),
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
