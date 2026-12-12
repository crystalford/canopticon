// What each source has done lately, for Admin's Sources page (2026-12-11):
// recordings found, read and set aside, cuts made with their scores, posted,
// views on X, what it cost, when it was last looked at, its last failure,
// and for the YouTube channels the home downloader's queue. Counted over the
// last DAYS Ottawa days; costs only since spending was booked by source.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { KEY_SQL } from "./source-registry";

export const DAYS = 7;

export interface SourceStat {
  found: number;
  read: number;
  aside: number;
  cuts: number;
  avgScore: number | null;
  best: number | null;
  posted: number;
  onSite: number;
  xViews: number;
  /** Cuts a day, oldest first, DAYS long. */
  daily: number[];
  /** Cents booked to this source over the window. */
  cents: number;
  lastSeen: string | null;
  lastRead: string | null;
  lastFailure: { title: string; note: string; at: string } | null;
  downloads: { queued: number; done: number; failed: number };
  recentDownloads: Array<{ title: string; status: string; at: string; error: string | null }>;
}

export interface SourcesReport {
  since: string;
  days: string[];
  /** The first day spending was booked by source, if any. */
  costsSince: string | null;
  /** Days of booked spending inside the window, for the per-day average. */
  costDays: number;
  /** All clip spending in the window, booked to a source or not. */
  totalCents: number;
  stats: Record<string, SourceStat>;
  hansard: { sittings: number; items: number; last: string | null };
}

const empty = (): SourceStat => ({
  found: 0,
  read: 0,
  aside: 0,
  cuts: 0,
  avgScore: null,
  best: null,
  posted: 0,
  onSite: 0,
  xViews: 0,
  daily: Array(DAYS).fill(0),
  cents: 0,
  lastSeen: null,
  lastRead: null,
  lastFailure: null,
  downloads: { queued: 0, done: 0, failed: 0 },
  recentDownloads: [],
});

export function windowDays(today: string, n = DAYS): string[] {
  const t = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) =>
    new Date(t - (n - 1 - i) * 86400_000).toISOString().slice(0, 10),
  );
}

export async function sourcesReport(env: Env, today: string): Promise<SourcesReport> {
  const days = windowDays(today);
  const since = days[0] ?? today;
  const stats: Record<string, SourceStat> = {};
  const at = (k: string) => {
    stats[k] ??= empty();
    return stats[k] as SourceStat;
  };
  const safe = <T>(p: Promise<T[]>) => p.catch(() => [] as T[]);

  const [recs, cuts, perDay, spend, fails, dls, recent, total, firstCost, hs] = await Promise.all([
    safe(
      all<{ k: string; found: number; read: number; aside: number; seen: string; rd: string }>(
        env.DB,
        `SELECT ${KEY_SQL} AS k, COUNT(*) AS found, SUM(status = 'read') AS read,
           SUM(status IN ('skipped', 'failed')) AS aside, MAX(seen_at) AS seen, MAX(read_at) AS rd
         FROM clip_sources s WHERE day >= ? GROUP BY k`,
        [since],
      ),
    ),
    safe(
      all<{
        k: string;
        cuts: number;
        avg: number | null;
        best: number | null;
        posted: number;
        site: number;
        views: number | null;
      }>(
        env.DB,
        `SELECT ${KEY_SQL} AS k, COUNT(*) AS cuts, AVG(m.post_score) AS avg, MAX(m.post_score) AS best,
           SUM(CASE WHEN m.x_id IS NOT NULL OR (m.buffer_sent IS NOT NULL AND m.buffer_sent NOT IN ('', '[]')) THEN 1 ELSE 0 END) AS posted,
           SUM(m.public) AS site, SUM(COALESCE(m.x_views, 0)) AS views
         FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
         WHERE m.day >= ? AND m.status = 'cut' GROUP BY k`,
        [since],
      ),
    ),
    safe(
      all<{ k: string; day: string; n: number }>(
        env.DB,
        `SELECT ${KEY_SQL} AS k, m.day AS day, COUNT(*) AS n
         FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
         WHERE m.day >= ? AND m.status = 'cut' GROUP BY k, m.day`,
        [since],
      ),
    ),
    safe(
      all<{ k: string; c: number }>(
        env.DB,
        "SELECT source AS k, SUM(cents) AS c FROM clip_spend WHERE source IS NOT NULL AND day >= ? GROUP BY source",
        [since],
      ),
    ),
    safe(
      all<{ k: string; title: string; note: string | null; at: string }>(
        env.DB,
        `SELECT ${KEY_SQL} AS k, title, note, seen_at AS at FROM clip_sources s
         WHERE status = 'failed' AND day >= ? ORDER BY seen_at DESC LIMIT 60`,
        [since],
      ),
    ),
    safe(
      all<{ k: string; status: string; n: number }>(
        env.DB,
        `SELECT s.source AS k, j.status AS status, COUNT(*) AS n
         FROM fetch_jobs j JOIN clip_sources s ON s.id = j.source_id
         WHERE j.created_at >= ? GROUP BY k, j.status`,
        [since],
      ),
    ),
    safe(
      all<{ k: string; title: string; status: string; at: string; error: string | null }>(
        env.DB,
        `SELECT s.source AS k, s.title AS title, j.status AS status,
           COALESCE(j.done_at, j.claimed_at, j.created_at) AS at, substr(j.error, 1, 160) AS error
         FROM fetch_jobs j JOIN clip_sources s ON s.id = j.source_id
         ORDER BY j.created_at DESC LIMIT 60`,
      ),
    ),
    one<{ c: number | null }>(env.DB, "SELECT SUM(cents) AS c FROM clip_spend WHERE day >= ?", [
      since,
    ]).catch(() => null),
    one<{ d: string | null }>(
      env.DB,
      "SELECT MIN(day) AS d FROM clip_spend WHERE source IS NOT NULL",
    ).catch(() => null),
    one<{ n: number; items: number | null; last: string | null }>(
      env.DB,
      "SELECT COUNT(*) AS n, SUM(items) AS items, MAX(read_at) AS last FROM hansard_sittings WHERE read_at >= ?",
      [since],
    ).catch(() => null),
  ]);

  for (const r of recs) {
    const s = at(r.k);
    s.found = r.found ?? 0;
    s.read = r.read ?? 0;
    s.aside = r.aside ?? 0;
    s.lastSeen = r.seen ?? null;
    s.lastRead = r.rd ?? null;
  }
  for (const r of cuts) {
    const s = at(r.k);
    s.cuts = r.cuts ?? 0;
    s.avgScore = r.avg === null || r.avg === undefined ? null : Math.round(r.avg * 10) / 10;
    s.best = r.best ?? null;
    s.posted = r.posted ?? 0;
    s.onSite = r.site ?? 0;
    s.xViews = r.views ?? 0;
  }
  for (const r of perDay) {
    const i = days.indexOf(r.day);
    if (i >= 0) at(r.k).daily[i] = r.n;
  }
  for (const r of spend) at(r.k).cents = r.c ?? 0;
  for (const r of fails) {
    const s = at(r.k);
    if (!s.lastFailure) s.lastFailure = { title: r.title, note: r.note ?? "", at: r.at };
  }
  for (const r of dls) {
    const s = at(r.k);
    if (r.status === "done") s.downloads.done += r.n;
    else if (r.status === "failed") s.downloads.failed += r.n;
    else s.downloads.queued += r.n;
  }
  for (const r of recent) {
    const s = at(r.k);
    if (s.recentDownloads.length < 4) s.recentDownloads.push(r);
  }

  const costsSince = firstCost?.d ?? null;
  const from = costsSince && costsSince > since ? costsSince : since;
  const costDays = costsSince ? days.filter((d) => d >= from).length : 0;
  return {
    since,
    days,
    costsSince,
    costDays,
    totalCents: total?.c ?? 0,
    stats,
    hansard: { sittings: hs?.n ?? 0, items: hs?.items ?? 0, last: hs?.last ?? null },
  };
}
