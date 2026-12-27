// What the clipper is doing now (2026-12-11, the author: "you go to the clips
// page and there is no indication of what's happening… any that are being
// processed, or read, or in the hopper, or editing… for hours now nothing
// happening"). One read of the tables the work already writes: the check
// running now or the last one and what it said (clip_checks), when the next
// one runs, and each stage of the hopper: videos waiting on the home
// downloader, downloading, downloaded and waiting to be read, cuts planned
// and waiting, cuts being made, and the Admin jobs under way.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { type WatchHours, inWatchWindow, ottawaClock } from "./queue";

export interface PipelineItem {
  title: string;
  source: string;
  at?: string | null;
}

export interface Pipeline {
  running: { startedAt: string; only: string | null } | null;
  last: { at: string; only: string | null; lines: string[]; error: string | null } | null;
  next: Date | null;
  waitingDownload: PipelineItem[];
  downloading: PipelineItem[];
  toRead: PipelineItem[];
  planned: PipelineItem[];
  plannedCount: number;
  cutting: PipelineItem[];
  jobs: Array<{ label: string; stage: string | null; status: string }>;
}

/** The next half-hourly check inside the watch hours, after `now`. */
export function nextCheck(now: Date, hours: WatchHours): Date | null {
  const t = new Date(now);
  t.setUTCSeconds(0, 0);
  t.setUTCMinutes(t.getUTCMinutes() < 30 ? 30 : 60);
  for (let i = 0; i < 7 * 48; i++) {
    if (inWatchWindow(t, hours)) return t;
    t.setUTCMinutes(t.getUTCMinutes() + 30);
  }
  return null;
}

const parse = (s: string | null) => {
  try {
    const v = JSON.parse(s ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

export async function pipelineNow(env: Env, now: Date, hours: WatchHours): Promise<Pipeline> {
  const safe = <T>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  const [checks, dl, ready, planned, nPlanned, cutting, jobs] = await Promise.all([
    safe(
      all<{
        started_at: string;
        finished_at: string | null;
        only: string | null;
        lines: string | null;
        error: string | null;
      }>(
        env.DB,
        "SELECT started_at, finished_at, only, lines, error FROM clip_checks ORDER BY started_at DESC LIMIT 6",
      ),
    ),
    safe(
      all<{ title: string; source: string; status: string; at: string }>(
        env.DB,
        `SELECT s.title AS title, s.source AS source, j.status AS status, COALESCE(j.claimed_at, j.created_at) AS at
         FROM fetch_jobs j JOIN clip_sources s ON s.id = j.source_id
         WHERE j.status IN ('queued', 'claimed') ORDER BY j.created_at LIMIT 20`,
      ),
    ),
    safe(
      all<PipelineItem>(
        env.DB,
        `SELECT s.title AS title, s.source AS source, j.done_at AS at
         FROM clip_sources s JOIN fetch_jobs j ON j.source_id = s.id
         WHERE (s.id LIKE 'yt:%' OR s.id LIKE 'tt:%') AND s.status = 'seen' AND j.status = 'done' ORDER BY j.done_at LIMIT 20`,
      ),
    ),
    safe(
      all<PipelineItem>(
        env.DB,
        `SELECT COALESCE(m.headline, m.quote, substr(m.text, 1, 80)) AS title, COALESCE(s.source, '') AS source, m.created_at AS at
         FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
         WHERE m.status = 'planned' AND m.day >= date('now', '-3 days')
         ORDER BY m.lead DESC, COALESCE(m.post_score, 0) DESC LIMIT 5`,
      ),
    ),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM clip_moments WHERE status = 'planned' AND day >= date('now', '-3 days')",
    ).catch(() => null),
    safe(
      all<PipelineItem>(
        env.DB,
        `SELECT COALESCE(m.headline, m.quote, substr(m.text, 1, 80)) AS title, COALESCE(s.source, '') AS source, m.updated_at AS at
         FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
         WHERE m.status = 'cutting' ORDER BY m.updated_at LIMIT 5`,
      ),
    ),
    safe(
      all<{ label: string; stage: string | null; status: string }>(
        env.DB,
        "SELECT label, stage, status FROM admin_jobs WHERE status IN ('queued', 'running') ORDER BY created_at LIMIT 8",
      ),
    ),
  ]);
  // A check that has not finished in 30 minutes was stopped by the runtime.
  const fresh = (at: string) =>
    now.getTime() - Date.parse(`${at.replace(" ", "T")}Z`) < 30 * 60_000;
  const open = checks.find((c) => !c.finished_at && fresh(c.started_at));
  const done = checks.find((c) => c.finished_at);
  return {
    running: open ? { startedAt: open.started_at, only: open.only } : null,
    last: done
      ? {
          at: done.finished_at ?? done.started_at,
          only: done.only,
          lines: parse(done.lines),
          error: done.error,
        }
      : null,
    next: nextCheck(now, hours),
    waitingDownload: dl.filter((d) => d.status === "queued"),
    downloading: dl.filter((d) => d.status === "claimed"),
    toRead: ready,
    planned,
    plannedCount: nPlanned?.n ?? 0,
    cutting,
    jobs,
  };
}

/** "10:30 pm", Ottawa time. */
export function clockWords(d: Date): string {
  const hm = ottawaClock(d).slice(11, 16);
  const [h = 0, m = 0] = hm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
