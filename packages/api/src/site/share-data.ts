// Send it out's state in D1 (2026-12-03): which accounts are connected and
// what was already posted or marked as sent. Read by /admin/share and by
// Admin's card. Nothing here posts.

import type { Env } from "../env";
import { type SharePiece, recentPieces, sharePieces } from "./share";
import { type Channel, connected } from "./share-accounts";

export interface Send {
  /** 'bluesky' | 'mastodon' for a post that was made; 'done' for marked as sent. */
  channel: string;
  url: string | null;
  at: string;
}

export interface ShareModel {
  accounts: Partial<Record<Channel, string>>;
  /** By the piece's path. */
  sends: Map<string, Send[]>;
}

export async function shareModel(env: Env): Promise<ShareModel> {
  // Before migration 0075 has run the table is missing: nothing was sent.
  const rows = await env.DB.prepare(
    "SELECT route, channel, url, sent_at FROM share_sends ORDER BY sent_at DESC LIMIT 600",
  )
    .all<{ route: string; channel: string; url: string | null; sent_at: string }>()
    .then((r) => r.results ?? [])
    .catch(() => []);
  const sends = new Map<string, Send[]>();
  for (const r of rows) {
    const list = sends.get(r.route) ?? [];
    list.push({ channel: r.channel, url: r.url, at: r.sent_at });
    sends.set(r.route, list);
  }
  return { accounts: await connected(env), sends };
}

export const isDone = (m: ShareModel, route: string): boolean =>
  (m.sends.get(route) ?? []).some((s) => s.channel === "done");

/** New pieces not yet marked as sent, newest first. */
export function openPieces(m: ShareModel, now: Date = new Date(), days = 14): SharePiece[] {
  return recentPieces(now, days).filter((p) => !isDone(m, p.route));
}

/** Pieces marked as sent, most recently marked first. */
export function sentPieces(m: ShareModel): SharePiece[] {
  const byRoute = new Map(sharePieces().map((p) => [p.route, p]));
  return [...m.sends.entries()]
    .filter(([, list]) => list.some((s) => s.channel === "done"))
    .map(([route]) => byRoute.get(route))
    .filter((p): p is SharePiece => !!p);
}
