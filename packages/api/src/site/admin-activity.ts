// Admin's Overview (2026-12-08): what ran on its own and what it made, newest
// first, from the tables the work already writes — the clipper's recordings,
// picks, cuts and posts, pieces published (files by their date, uploads and
// workspace articles by when Publish was pressed), the weekly email and the
// posts sent out. Nothing is stored for this; it is a read over what exists.

import { type ClipRow, clipHeadline } from "../clips/data";
import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { allArticles } from "./content/store";

export type ActivityKind = "clip" | "post" | "publish" | "email" | "share" | "check";

export interface ActivityItem {
  /** ISO time, or a date (YYYY-MM-DD) where only the day is known. */
  at: string;
  kind: ActivityKind;
  text: string;
  href?: string;
}

const CHANNEL: Record<string, string> = {
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  x: "X",
  linkedin: "LinkedIn",
  threads: "Threads",
  reddit: "Reddit",
  hn: "Hacker News",
  email: "email",
};

/** D1's CURRENT_TIMESTAMP is "YYYY-MM-DD HH:MM:SS" in UTC; make it ISO. */
const iso = (t: string | null | undefined) =>
  !t ? "" : /^\d{4}-\d{2}-\d{2} \d/.test(t) ? `${t.replace(" ", "T")}Z` : t;

export async function activity(env: Env, days = 14, now = new Date()): Promise<ActivityItem[]> {
  const since = new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
  const safe = <T>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  const [checks, picks, cuts, uploads, emails, shares] = await Promise.all([
    safe(
      all<{ day: string; n: number; read: number; last: string }>(
        env.DB,
        `SELECT day, COUNT(*) AS n, SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) AS read, MAX(seen_at) AS last
           FROM clip_sources WHERE day >= ? GROUP BY day`,
        [since],
      ),
    ),
    safe(
      all<{ day: string; note: string | null; at: string }>(
        env.DB,
        "SELECT day, note, at FROM clip_days WHERE day >= ?",
        [since],
      ),
    ),
    safe(
      all<ClipRow & { cut_at: string }>(
        env.DB,
        `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url, m.updated_at AS cut_at
           FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
          WHERE m.day >= ? AND (m.clip_key IS NOT NULL OR m.x_id IS NOT NULL OR m.status IN ('failed','interpreted'))`,
        [since],
      ),
    ),
    safe(
      all<{ title: string; slug: string; published_at: string }>(
        env.DB,
        `SELECT title, slug, published_at FROM pieces
          WHERE publication_status = 'published' AND published_at >= ? AND ingested_from = 'feed-upload'`,
        [since],
      ),
    ),
    safe(
      all<{ sent_at: string; sent: number; failed: number }>(
        env.DB,
        "SELECT sent_at, sent, failed FROM digest_sends WHERE sent_at >= ?",
        [since],
      ),
    ),
    safe(
      all<{ sent_at: string; channel: string; route: string; url: string | null }>(
        env.DB,
        "SELECT sent_at, channel, route, url FROM share_sends WHERE sent_at >= ?",
        [since],
      ),
    ),
  ]);
  const items: ActivityItem[] = [];
  for (const c of checks)
    items.push({
      at: iso(c.last),
      kind: "check",
      text: `Read ${c.read} of ${c.n} Parliament recording${c.n === 1 ? "" : "s"} for ${c.day}`,
      href: "/admin/clips",
    });
  for (const p of picks)
    if (p.note) items.push({ at: iso(p.at), kind: "clip", text: p.note, href: "/admin/clips" });
  for (const m of cuts) {
    const head = clipHeadline(m);
    if (m.status === "interpreted")
      items.push({
        at: iso(m.cut_at),
        kind: "clip",
        text: `Set aside, spoken in French: ${head}`,
        href: "/admin/clips",
      });
    else if (m.status === "failed")
      items.push({
        at: iso(m.cut_at),
        kind: "clip",
        text: `Cutting failed: ${head}`,
        href: "/admin/clips",
      });
    else if (m.clip_key)
      items.push({
        at: iso(m.cut_at),
        kind: "clip",
        text: `Cut and put on the site: ${head}`,
        href: `/clips/${m.id}`,
      });
    if (m.x_url)
      items.push({
        at: iso(m.cut_at),
        kind: "post",
        text: `To X: ${head}`,
        href: m.x_url,
      });
  }
  for (const a of allArticles())
    if (a.date && a.date >= since && !a.withdrawn)
      items.push({
        at: a.date,
        kind: "publish",
        text: a.title,
        href: `/articles/${a.slug}`,
      });
  for (const u of uploads)
    items.push({
      at: iso(u.published_at),
      kind: "publish",
      text: u.title,
      href: `/p/${u.slug}`,
    });
  for (const e of emails)
    items.push({
      at: iso(e.sent_at),
      kind: "email",
      text: `Weekly email sent to ${e.sent} reader${e.sent === 1 ? "" : "s"}${e.failed ? `, ${e.failed} failed` : ""}`,
    });
  for (const s of shares)
    items.push({
      at: iso(s.sent_at),
      kind: "share",
      text: `${s.url ? "" : "Marked as sent, "}${CHANNEL[s.channel] ?? s.channel}: ${s.route}`,
      ...(s.url ? { href: s.url } : {}),
    });
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60);
}

/** The newest clip that is chosen, cut or posted: Overview's first panel. */
export async function latestClip(env: Env): Promise<ClipRow | null> {
  return one<ClipRow>(
    env.DB,
    `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url, s.media_url AS media_url
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE (m.status IN ('chosen','cut') OR m.x_id IS NOT NULL) AND COALESCE(m.kind, 'clip') = 'clip'
      ORDER BY m.day DESC, m.updated_at DESC LIMIT 1`,
  ).catch(() => null);
}
