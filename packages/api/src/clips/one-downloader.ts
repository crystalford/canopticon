// One program on the author's computer fetches videos for Canopticon and
// Aldershot (2026-12-29). It asks each site what is waiting, picks one video,
// claims everything due for that video from both, and opens it once. It decides
// when YouTube may be asked, and tells this site its pace; here nothing is
// counted. The program is made in Aldershot. What it claimed is marked
// taken_by = 'one', so the old program's jobs are never touched, and the old
// one gets no work while this one is asking (homefetch.ts, `claimNext`).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { ON_YOUTUBE, type PaceRow, type Told } from "./home-pace";
import { DUE, type FetchJob, IN_ORDER, jobForProgram, putStaleBack } from "./homefetch";

const MINE = "status = 'claimed' AND taken_by = 'one'";
const JOBS_MAX = 20;
const ASKED_MAX = 50;
const TOLD_MAX = 20;
/** D1 takes 100 values in one statement. */
const IDS_MAX = 90;

export interface Pace {
  pause_until: number;
  asked: number[];
  told: Told[];
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The program's own record, or null when it does not hold up. Pure. */
export function cleanPace(raw: unknown): Pace | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const pause = p.pause_until ?? 0;
  if (!isNum(pause) || !Array.isArray(p.asked) || !Array.isArray(p.told)) return null;
  return {
    pause_until: pause,
    asked: p.asked
      .filter(isNum)
      .sort((a, b) => a - b)
      .slice(-ASKED_MAX),
    told: (p.told as Array<Partial<Told> | null>)
      .flatMap((t) => (isNum(t?.at) && isNum(t?.hour) ? [{ at: t.at, hour: t.hour }] : []))
      .sort((a, b) => a.at - b.at)
      .slice(-TOLD_MAX),
  };
}

const kept = (s: string | null | undefined): unknown => {
  try {
    return JSON.parse(s || "[]");
  } catch {
    return [];
  }
};
const paceOf = (row: PaceRow | null): Pace | null =>
  row && (row.pause_until || row.asked || row.told)
    ? cleanPace({ pause_until: row.pause_until, asked: kept(row.asked), told: kept(row.told) })
    : null;

/** Which video a link is to: its YouTube id however the link is written, else
 *  the address without what follows ? or #. Pure. */
export function videoOf(url: string): { key: string; find: string } {
  const yt =
    /^(?:https?:)?\/\/(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com\/(?:watch\/?\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]+)/i.exec(
      url.trim(),
    )?.[1];
  if (yt) return { key: `yt:${yt}`, find: yt };
  const plain = url.trim().replace(/[?#].*$/, "");
  return { key: plain, find: plain };
}

const ids = (raw: unknown): string[] =>
  Array.isArray(raw)
    ? [...new Set(raw.filter((x): x is string => /^[a-f0-9]{16}$/.test(String(x))))].slice(
        0,
        IDS_MAX,
      )
    : [];
const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");

/** What is waiting. Claims nothing. */
export async function work(
  env: Env,
  b: { program?: unknown; started?: unknown; youtube?: unknown; pace?: unknown },
  now = Date.now(),
) {
  const before = await one<PaceRow>(
    env.DB,
    "SELECT pause_until, asked, told FROM fetch_agents WHERE id = 'home'",
  );
  const version = `one-${String(b.program ?? "").replace(/[^\w.-]/g, "")}`.slice(0, 20);
  await run(
    env.DB,
    `INSERT INTO fetch_agents (id, seen_at, version, one_seen_at) VALUES ('home', CURRENT_TIMESTAMP, ?, ?)
     ON CONFLICT(id) DO UPDATE SET seen_at = CURRENT_TIMESTAMP, version = excluded.version, one_seen_at = excluded.one_seen_at`,
    [version, now],
  );
  const pace = cleanPace(b.pace);
  if (pace)
    await run(
      env.DB,
      "UPDATE fetch_agents SET pause_until = ?, asked = ?, told = ? WHERE id = 'home'",
      [pace.pause_until, JSON.stringify(pace.asked), JSON.stringify(pace.told)],
    );
  // It has only just started, so what it had is not being fetched. No try used.
  if (b.started === true)
    await run(
      env.DB,
      `UPDATE fetch_jobs SET status = 'queued', claimed_at = NULL, upload_id = NULL, parts = NULL, taken_by = NULL WHERE ${MINE}`,
    );
  await putStaleBack(env);
  const jobs = await all<FetchJob>(
    env.DB,
    `SELECT * FROM fetch_jobs WHERE ${DUE} AND (? = 1 OR NOT ${ON_YOUTUBE}) ORDER BY ${IN_ORDER} LIMIT ${JOBS_MAX}`,
    [now, b.youtube === false ? 0 : 1],
  );
  return { ok: true, jobs: jobs.map(jobForProgram), pace: paceOf(before) };
}

/** Everything due for one video, claimed: by one of our own jobs, or by the
 *  link of a video the other site wants. */
export async function claimVideo(
  env: Env,
  b: { id?: unknown; url?: unknown },
  now = Date.now(),
): Promise<{ ok: true; jobs: Array<ReturnType<typeof jobForProgram>> }> {
  const none = { ok: true as const, jobs: [] };
  let first: FetchJob | null = null;
  if (typeof b.id === "string") {
    first = await one<FetchJob>(env.DB, `SELECT * FROM fetch_jobs WHERE ${DUE} AND id = ?`, [
      now,
      b.id,
    ]);
    if (!first) return none;
  }
  const url = first?.url ?? (typeof b.url === "string" ? b.url : "");
  const video = videoOf(url);
  if (!video.find) return none;
  // A list is claimed alone. Otherwise instr finds the likely ones (LIKE would
  // take the _ in an id for any letter) and the link itself decides.
  const wanted =
    first?.mode === "list"
      ? [first]
      : (
          await all<FetchJob>(
            env.DB,
            `SELECT * FROM fetch_jobs WHERE ${DUE} AND COALESCE(mode, '') != 'list' AND instr(url, ?) > 0 ORDER BY ${IN_ORDER}`,
            [now, video.find],
          )
        ).filter((j) => videoOf(j.url).key === video.key);
  const got: FetchJob[] = [];
  for (const j of wanted) {
    const r = await run(
      env.DB,
      "UPDATE fetch_jobs SET status = 'claimed', claimed_at = CURRENT_TIMESTAMP, taken_by = 'one', upload_id = NULL, parts = NULL WHERE id = ? AND status = 'queued'",
      [j.id],
    );
    if (r.meta?.changes) got.push(j);
  }
  return { ok: true, jobs: got.map(jobForProgram) };
}

/** Not now: back in the line, with its tries, its error and its wait as they
 *  were. Waiting for a turn is no failure. */
export async function giveBack(env: Env, raw: unknown): Promise<{ ok: true }> {
  const list = ids(raw);
  if (list.length)
    await run(
      env.DB,
      `UPDATE fetch_jobs SET status = 'queued', claimed_at = NULL, upload_id = NULL, parts = NULL, taken_by = NULL
       WHERE ${MINE} AND id IN (${marks(list.length)})`,
      list,
    );
  return { ok: true };
}

/** Still working on these, so a long download is not taken for a dead one. */
export async function stillAlive(env: Env, raw: unknown, now = Date.now()): Promise<{ ok: true }> {
  const list = ids(raw);
  if (list.length)
    await run(
      env.DB,
      `UPDATE fetch_jobs SET claimed_at = CURRENT_TIMESTAMP WHERE ${MINE} AND id IN (${marks(list.length)})`,
      list,
    );
  await run(
    env.DB,
    `INSERT INTO fetch_agents (id, seen_at, one_seen_at) VALUES ('home', CURRENT_TIMESTAMP, ?)
     ON CONFLICT(id) DO UPDATE SET seen_at = CURRENT_TIMESTAMP, one_seen_at = excluded.one_seen_at`,
    [now],
  );
  return { ok: true };
}
