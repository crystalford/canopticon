// Everything that is out, with its numbers and where it has gone (2026-12-25,
// step 6 of docs/admin-plan.md): the pieces a reader can follow and the clips
// on the site, in one list. Reads only.

import { on } from "../addons/state";
import { type NetStats, netName, statsOf } from "../clips/buffer-stats";
import { type ClipRow, clipHeadline } from "../clips/data";
import type { Env } from "../env";
import { inTime } from "../find/all";
import { all } from "../lib/d1";
import { type DigestModel, digestModel, perReader } from "./digest-data";
import { type SharePiece, sharePieces } from "./share";
import { type Send, type ShareModel, shareModel } from "./share-data";
import { type TrafficReport, pageViews, traffic } from "./traffic";

export interface Out {
  kind: "piece" | "clip";
  /** A piece's address, or a clip's id. */
  id: string;
  title: string;
  /** What it is, in a word: Essay, Brief, Clip. */
  type: string;
  date: string;
  seconds?: number;
  /** Times it was opened on the site, or null when that is not known. */
  site: number | null;
  /** Times it was seen on each network that says. */
  seen: Array<{ net: string; name: string; views: number }>;
  /** Where it has gone, by network; "done" is one he marked as sent. */
  sent: string[];
}

/** What is known of how often it was seen, on the site and off it. */
export const viewsOf = (o: Out): number => (o.site ?? 0) + o.seen.reduce((t, s) => t + s.views, 0);

/** Buffer calls X "twitter". */
const net = (s: string) => (/^twitter$/i.test(s) ? "x" : s.toLowerCase().replace(/\d+$/, ""));

type ClipBits = Pick<
  ClipRow,
  | "id"
  | "day"
  | "headline"
  | "speaker"
  | "quote"
  | "text"
  | "kind"
  | "clip_start"
  | "clip_end"
  | "x_id"
  | "x_views"
  | "yt_views"
  | "net_stats"
  | "buffer_sent"
  | "substack_sent"
  | "youtube_manual_at"
>;

/** Each network's views, the larger where two counts of one network exist. */
export function seenOf(r: ClipBits): Out["seen"] {
  const n = new Map<string, number>();
  const add = (k: string, v: number | null | undefined) => {
    if (v) n.set(net(k), Math.max(n.get(net(k)) ?? 0, v));
  };
  add("x", r.x_views);
  add("youtube", r.yt_views);
  const stats: NetStats = statsOf(r.net_stats);
  for (const [k, s] of Object.entries(stats)) add(k, s.views);
  return [...n]
    .map(([k, views]) => ({ net: k, name: k === "x" ? "X" : netName(k), views }))
    .sort((a, b) => b.views - a.views);
}

/** Where a clip has gone. One still waiting in a schedule has not. */
export function sentOf(r: ClipBits): string[] {
  const out = new Set<string>();
  if (r.x_id) out.add("x");
  if (r.youtube_manual_at) out.add("youtube");
  try {
    for (const b of JSON.parse(r.buffer_sent || "[]") as Array<{
      service?: string;
      queued?: boolean;
    }>)
      if (b.service && b.service !== "failed" && !b.queued) out.add(net(b.service));
  } catch {}
  try {
    if ((JSON.parse(r.substack_sent || "{}") as { at?: string }).at) out.add("substack");
  } catch {}
  return [...out];
}

export const pieceOut = (
  p: SharePiece,
  sends: Send[],
  views: ReadonlyMap<string, number> | null,
): Out => ({
  kind: "piece",
  id: p.route,
  title: p.title,
  type: p.label,
  date: p.date,
  site: views ? (views.get(p.route) ?? 0) : null,
  seen: [],
  sent: [...new Set(sends.map((s) => s.channel))],
});

async function clipsOut(env: Env, views: ReadonlyMap<string, number> | null): Promise<Out[]> {
  const rows = await all<ClipBits & { source_title: string }>(
    env.DB,
    `SELECT m.id, m.day, m.headline, m.speaker, m.quote, m.text, m.kind, m.clip_start, m.clip_end, m.x_id,
            m.x_views, m.yt_views, m.net_stats, m.buffer_sent, m.substack_sent, m.youtube_manual_at,
            s.title AS source_title
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE m.public = 1 AND m.clip_key IS NOT NULL ORDER BY m.day DESC, m.created_at DESC LIMIT 1500`,
  );
  return rows.map((r) => ({
    kind: "clip" as const,
    id: r.id,
    title: clipHeadline(r as unknown as ClipRow),
    type: r.kind === "commentary" ? "Commentary" : "Clip",
    date: r.day,
    ...(r.clip_start != null && r.clip_end != null
      ? { seconds: Math.round(r.clip_end - r.clip_start) }
      : {}),
    site: views ? (views.get(`/clips/${r.id}`) ?? 0) : null,
    seen: seenOf(r),
    sent: sentOf(r),
  }));
}

export interface PublishedData {
  items: Out[];
  /** Null when the clips could not be read. */
  clips: boolean;
  traffic: TrafficReport | null;
  /** Whether Google Analytics answered for each page. */
  counted: boolean;
  email: {
    ready: number;
    readers: number;
    blocked: string | null;
    lastSentAt: string | null;
  } | null;
}

const weekly = (m: DigestModel): PublishedData["email"] => ({
  ready: m.items.length,
  readers: perReader(m).length,
  blocked: m.blocked,
  lastSentAt: m.lastSentAt,
});

export async function publishedData(env: Env, userId: string | null): Promise<PublishedData> {
  const [views, report, share, email] = await Promise.all([
    inTime(pageViews(env), 8000),
    inTime(traffic(env, 28), 8000),
    shareModel(env),
    userId && on("email") ? inTime(digestModel(env, userId), 8000) : null,
  ]);
  const clips = await clipsOut(env, views).catch(() => null);
  const pieces = sharePieces().map((p) => pieceOut(p, share.sends.get(p.route) ?? [], views));
  return {
    // A clip and a piece of one day: the piece first.
    items: [...pieces, ...(clips ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    clips: !!clips,
    traffic: report?.ok ? report : null,
    counted: !!views,
    email: email ? weekly(email) : null,
  };
}

/** One piece: its numbers, its posts and this week's email. */
export async function publishedPiece(
  env: Env,
  userId: string | null,
  route: string,
): Promise<{ piece: SharePiece; out: Out; share: ShareModel; inEmail: boolean } | null> {
  const piece = sharePieces().find((p) => p.route === route);
  if (!piece) return null;
  const [views, share, email] = await Promise.all([
    inTime(pageViews(env), 8000),
    shareModel(env),
    userId && on("email") ? inTime(digestModel(env, userId), 8000) : null,
  ]);
  return {
    piece,
    out: pieceOut(piece, share.sends.get(route) ?? [], views),
    share,
    inEmail: !!email?.items.some((i) => i.url === piece.url),
  };
}
