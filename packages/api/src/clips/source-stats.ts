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

// ---------------------------------------------------------------------------
// The story radar (2026-12-11): the stories several sources are on at once,
// from the cuts made or planned in the last two days, grouped by the story
// the editor named, so the big story of the day shows itself.

export interface RadarStory {
  story: string;
  sources: string[];
  cuts: number;
  planned: number;
  best: { id: string; headline: string; score: number | null } | null;
}

export async function storyRadar(env: Env, today: string): Promise<RadarStory[]> {
  const since = windowDays(today, 2)[0] ?? today;
  const rows = await all<{
    id: string;
    story: string;
    k: string;
    status: string;
    headline: string | null;
    score: number | null;
  }>(
    env.DB,
    `SELECT m.id AS id, m.story AS story, ${KEY_SQL} AS k, m.status AS status, m.headline AS headline,
       m.post_score AS score
     FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.story IS NOT NULL AND TRIM(m.story) != ''
       AND m.status IN ('cut', 'planned', 'cutting') AND COALESCE(m.kind, 'clip') NOT IN ('week', 'commentary')`,
    [since],
  ).catch(() => []);
  const by = new Map<string, RadarStory>();
  for (const r of rows) {
    const key = r.story.trim().toLowerCase();
    const s = by.get(key) ?? {
      story: r.story.trim(),
      sources: [],
      cuts: 0,
      planned: 0,
      best: null,
    };
    if (!s.sources.includes(r.k)) s.sources.push(r.k);
    if (r.status === "cut") {
      s.cuts++;
      if (!s.best || (r.score ?? 0) > (s.best.score ?? 0))
        s.best = { id: r.id, headline: r.headline ?? r.story, score: r.score };
    } else s.planned++;
    by.set(key, s);
  }
  return [...by.values()]
    .sort(
      (a, b) =>
        b.sources.length - a.sources.length ||
        b.cuts + b.planned - (a.cuts + a.planned) ||
        (b.best?.score ?? 0) - (a.best?.score ?? 0),
    )
    .slice(0, 8);
}

// ---------------------------------------------------------------------------
// The ranking (2026-12-11): which sources earn their place over the last 30
// days, by what got posted, with a plain suggestion where the numbers make
// one: raise the limit of a source that keeps hitting it and gets posted,
// lower or switch off one that is read and never posted.

export const RANK_DAYS = 30;

export interface RankRow {
  key: string;
  read: number;
  cuts: number;
  posted: number;
  avgScore: number | null;
  xViews: number;
  cents: number;
  /** Days its reads reached its daily limit. */
  capDays: number;
  advice: string;
}

export async function sourceRanking(
  env: Env,
  today: string,
  perDayOf: (key: string) => number | undefined,
): Promise<RankRow[]> {
  const since = windowDays(today, RANK_DAYS)[0] ?? today;
  const [reads, cuts, spend] = await Promise.all([
    all<{ k: string; day: string; n: number }>(
      env.DB,
      `SELECT ${KEY_SQL} AS k, day, SUM(status = 'read') AS n FROM clip_sources s WHERE day >= ? GROUP BY k, day`,
      [since],
    ).catch(() => []),
    all<{ k: string; cuts: number; posted: number; avg: number | null; views: number | null }>(
      env.DB,
      `SELECT ${KEY_SQL} AS k, COUNT(*) AS cuts, AVG(m.post_score) AS avg, SUM(COALESCE(m.x_views, 0)) AS views,
         SUM(CASE WHEN m.x_id IS NOT NULL OR (m.buffer_sent IS NOT NULL AND m.buffer_sent NOT IN ('', '[]')) THEN 1 ELSE 0 END) AS posted
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
       WHERE m.day >= ? AND m.status = 'cut' GROUP BY k`,
      [since],
    ).catch(() => []),
    all<{ k: string; c: number }>(
      env.DB,
      "SELECT source AS k, SUM(cents) AS c FROM clip_spend WHERE source IS NOT NULL AND day >= ? GROUP BY source",
      [since],
    ).catch(() => []),
  ]);
  const keys = new Set([...reads.map((r) => r.k), ...cuts.map((r) => r.k)]);
  const rows: RankRow[] = [...keys].map((key) => {
    const rd = reads.filter((r) => r.k === key);
    const c = cuts.find((r) => r.k === key);
    const read = rd.reduce((t, r) => t + (r.n ?? 0), 0);
    const cap = perDayOf(key);
    const capDays = cap ? rd.filter((r) => (r.n ?? 0) >= cap).length : 0;
    const posted = c?.posted ?? 0;
    const avg = c?.avg === null || c?.avg === undefined ? null : Math.round(c.avg * 10) / 10;
    let advice = "";
    if (cap && capDays >= 3 && read && posted / read >= 0.3)
      advice = `It reached its limit of ${cap} a day on ${capDays} days and its cuts get posted: raise its limit.`;
    else if (read >= 4 && posted === 0)
      advice = `${read} read and nothing posted: lower its limit or switch it off.`;
    else if (posted >= 3 && (avg ?? 0) >= 7) advice = "Strong: its cuts score well and get posted.";
    return {
      key,
      read,
      cuts: c?.cuts ?? 0,
      posted,
      avgScore: avg,
      xViews: c?.views ?? 0,
      cents: spend.find((s) => s.k === key)?.c ?? 0,
      capDays,
      advice,
    };
  });
  return rows.sort(
    (a, b) => b.posted - a.posted || (b.avgScore ?? 0) - (a.avgScore ?? 0) || b.cuts - a.cuts,
  );
}

// ---------------------------------------------------------------------------
// Alerts (2026-12-11), for Overview's Needs you: a source switched on whose
// last two tries failed, the home downloader offline with videos waiting,
// and no check finished for two hours while the clipper should be looking.

export interface SourceAlert {
  key: string;
  text: string;
  detail: string;
}

export async function sourceAlerts(
  env: Env,
  now: Date,
  opts: { off: Set<string>; watching: boolean; names: (key: string) => string },
): Promise<SourceAlert[]> {
  const out: SourceAlert[] = [];
  const [tries, fetches, agent, waiting, lastCheck] = await Promise.all([
    all<{ k: string; status: string; note: string | null; title: string }>(
      env.DB,
      `SELECT ${KEY_SQL} AS k, status, note, title FROM clip_sources s
       WHERE status IN ('read', 'failed') AND COALESCE(read_at, seen_at) >= datetime('now', '-3 days')
       ORDER BY COALESCE(read_at, seen_at) DESC LIMIT 200`,
    ).catch(() => []),
    all<{ k: string; status: string; error: string | null }>(
      env.DB,
      `SELECT s.source AS k, j.status AS status, j.error AS error FROM fetch_jobs j
       JOIN clip_sources s ON s.id = j.source_id WHERE j.status IN ('done', 'failed')
       ORDER BY COALESCE(j.done_at, j.created_at) DESC LIMIT 100`,
    ).catch(() => []),
    one<{ seen_at: string | null }>(
      env.DB,
      "SELECT seen_at FROM fetch_agents WHERE id = 'home'",
    ).catch(() => null),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM fetch_jobs WHERE status IN ('queued', 'claimed')",
    ).catch(() => null),
    one<{ at: string | null }>(
      env.DB,
      "SELECT MAX(finished_at) AS at FROM clip_checks WHERE only IS NULL",
    ).catch(() => null),
  ]);
  const twice = (list: Array<{ k: string; status: string }>, key: string) => {
    const mine = list.filter((r) => r.k === key).slice(0, 2);
    return mine.length === 2 && mine.every((r) => r.status === "failed") ? mine : null;
  };
  const keys = new Set([...tries.map((t) => t.k), ...fetches.map((f) => f.k)]);
  for (const key of keys) {
    if (opts.off.has(key)) continue;
    const t = twice(tries, key) as Array<{ note: string | null; title: string }> | null;
    const f = twice(fetches, key) as Array<{ error: string | null }> | null;
    if (t)
      out.push({
        key,
        text: `${opts.names(key)} failed twice in a row`,
        detail: `${t[0]?.title ?? ""}${t[0]?.note ? `: ${t[0].note.slice(0, 160)}` : ""}`,
      });
    else if (f)
      out.push({
        key,
        text: `${opts.names(key)}: the last two downloads failed`,
        detail: (f[0]?.error ?? "").slice(0, 200),
      });
  }
  const ago = (at: string | null | undefined) =>
    at ? now.getTime() - Date.parse(`${at.replace(" ", "T")}Z`) : Number.POSITIVE_INFINITY;
  if ((waiting?.n ?? 0) > 0 && ago(agent?.seen_at) > 60 * 60_000)
    out.push({
      key: "downloader",
      text: "The home downloader is offline with videos waiting",
      detail: `${waiting?.n} waiting. Check that your computer is on and the downloader is running.`,
    });
  if (opts.watching && lastCheck?.at && ago(lastCheck.at) > 2 * 3600_000)
    out.push({
      key: "checks",
      text: "No check has finished in over two hours",
      detail:
        "The clipper should be looking every half hour now. Look for new videos from the Clips page.",
    });
  return out;
}
