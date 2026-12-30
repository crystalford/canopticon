// The home downloader (2026-12-11, the author: "my computer is always on …
// downloads the clips from mine and then we upload it to our servers").
// YouTube refuses downloads from cloud servers ("Sign in to confirm you're
// not a bot"), so the clipper files a fetch job here and a small program on
// the author's Windows computer (fetcher/agent.ps1, served by the site) asks
// for work every minute, downloads the video with yt-dlp on his home
// connection, and uploads it in equal parts (R2 multipart: every part but the
// last the same size) to `fetched/<job>.mp4`. The cutter then reads it at an
// unlisted address, `/clips/home/<token>.mp4`.
//
// The program authenticates with one token ("fetcher_token", stored
// encrypted, made on Settings); the /fetcher routes sit outside Cloudflare
// Access, so the token is the only key.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { getSecret, putSecret } from "../write/stored-key";
import {
  ASKED_TO_STOP,
  ON_YOUTUBE,
  type PaceRow,
  noteAsked,
  paceSays,
  restFromYouTube,
  resting,
} from "./home-pace";

/** The agent's version: a newer one is fetched and restarted by the agent. */
// 2 (2026-12-11): fetches Deno, which yt-dlp now needs for YouTube, and
// reports yt-dlp's own error line. 5 (2026-12-20, Kino Casino from Kick):
// a job has a mode: a channel's list of streams, a stream's sound only, or
// the video of one stretch. 6 (same day): a stream's sound as MP3.
export const AGENT_VERSION = "6";
/** The longest one download may run before the agent stops it (version 4). */
export const YT_MAX_MIN = 90;
/** Bytes in each uploaded part but the last (R2 wants equal parts). */
export const PART_BYTES = 20 * 1024 * 1024;
/** A claimed job not finished in this long goes back on the queue. */
export const CLAIM_TIMEOUT_MIN = 90;
/** A job failing this many times is given up. */
export const MAX_TRIES = 3;
/** How long before one that failed is tried again: others go first (2026-12-29:
 *  three tries a minute apart gave up eighteen videos in one bad hour). */
export const AGAIN_MS = [2 * 60_000, 20 * 60_000];

/** What a job asks of the downloader: a whole video (null), a Kick
 *  channel's list of past streams ('list', sent back as JSON), a stream's
 *  sound only ('audio') or the video of one stretch ('section'). */
export type FetchMode = "list" | "audio" | "section";

export interface FetchJob {
  id: string;
  source_id: string;
  url: string;
  mode?: FetchMode | null;
  /** For a section: {"from", "to"} in seconds. */
  args?: string | null;
  result?: string | null;
  status: "queued" | "claimed" | "done" | "failed";
  key: string | null;
  upload_id: string | null;
  parts: string | null;
  bytes: number | null;
  seconds: number | null;
  error: string | null;
  tries: number;
  token: string | null;
  created_at: string;
  claimed_at: string | null;
  done_at: string | null;
  /** 'one' while the program for both sites has it (one-downloader.ts). */
  taken_by?: string | null;
}

/** A job that may be fetched now; takes the time in milliseconds. */
export const DUE =
  "status = 'queued' AND (not_before IS NULL OR not_before <= datetime('now')) AND COALESCE(again_at, 0) <= ?";
/** Which goes first. */
export const IN_ORDER = "CASE mode WHEN 'list' THEN 0 WHEN 'section' THEN 1 ELSE 2 END, created_at";
/** The old program gets no work for this long after the new one asked, and
 *  carries on by itself if the new one stops. */
export const ONE_HOLDS_MS = 10 * 60_000;

/** A job as a program is given it. Pure. */
export function jobForProgram(j: Pick<FetchJob, "id" | "url" | "mode" | "args">) {
  let args: { from?: number; to?: number } = {};
  try {
    args = JSON.parse(j.args || "{}");
  } catch {}
  return {
    id: j.id,
    url: j.url,
    mode: j.mode ?? ("video" as const),
    ...(j.mode === "section" ? { from: Number(args.from), to: Number(args.to) } : {}),
  };
}

const rand = (n: number) =>
  [...crypto.getRandomValues(new Uint8Array(n))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** Make (or replace) the downloader's token. */
export async function newFetcherToken(env: Env): Promise<string> {
  const token = rand(24);
  const saved = await putSecret(env, "fetcher_token", token, `…${token.slice(-4)}`);
  if (!saved.ok) throw new Error(saved.reason);
  return token;
}

/** Whether a request carries the downloader's token (Bearer, or ?t= for the
 *  installer). Constant time over equal lengths. */
export async function fetcherAuthed(env: Env, given: string | null | undefined): Promise<boolean> {
  const want = (await getSecret(env, "fetcher_token")).value;
  const got = (given ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

/** Ask for a video to be fetched (once per source, or per key: a list or a
 *  section is filed under its own key). */
export async function requestFetch(
  env: Env,
  sourceId: string,
  url: string,
  mode: FetchMode | null = null,
  args: Record<string, unknown> | null = null,
): Promise<void> {
  await run(
    env.DB,
    "INSERT OR IGNORE INTO fetch_jobs (id, source_id, url, mode, args) VALUES (?, ?, ?, ?, ?)",
    [rand(8), sourceId, url, mode, args ? JSON.stringify(args) : null],
  );
}

/** What a 'list' job sent back (yt-dlp's JSON), kept on the job. At most
 *  2 MB; anything that is not JSON is refused. */
export async function keepResult(
  env: Env,
  id: string,
  text: string,
): Promise<{ ok: boolean; line: string }> {
  const j = await one<FetchJob>(env.DB, "SELECT * FROM fetch_jobs WHERE id = ?", [id]);
  if (!j || j.status !== "claimed" || j.mode !== "list")
    return { ok: false, line: "No such list waiting." };
  if (text.length > 2_000_000) return { ok: false, line: "Too long." };
  try {
    JSON.parse(text);
  } catch {
    return { ok: false, line: "That is not JSON." };
  }
  await run(
    env.DB,
    "UPDATE fetch_jobs SET status = 'done', result = ?, done_at = CURRENT_TIMESTAMP, error = NULL WHERE id = ?",
    [text, id],
  );
  return { ok: true, line: "Kept." };
}

export const fetchOf = (env: Env, sourceId: string) =>
  one<FetchJob>(env.DB, "SELECT * FROM fetch_jobs WHERE source_id = ?", [sourceId]);

/** Claims nobody finished go back on the queue, or are given up. */
export const putStaleBack = (env: Env) =>
  run(
    env.DB,
    `UPDATE fetch_jobs SET status = CASE WHEN tries + 1 >= ? THEN 'failed' ELSE 'queued' END,
       tries = tries + 1, error = 'The download stopped partway', claimed_at = NULL, taken_by = NULL
     WHERE status = 'claimed' AND claimed_at < datetime('now', ?)`,
    [MAX_TRIES, `-${CLAIM_TIMEOUT_MIN} minutes`],
  );

/** The next job for the old program, claimed; null when there is none, or
 *  while the program for both sites is running. Records that it asked, and puts
 *  stale claims back on the queue first. */
export async function claimNext(env: Env, version: string): Promise<FetchJob | null> {
  const now = Date.now();
  const other = await one<{ one_seen_at: number | null }>(
    env.DB,
    "SELECT one_seen_at FROM fetch_agents WHERE id = 'home'",
  );
  if (other?.one_seen_at && now - other.one_seen_at < ONE_HOLDS_MS) {
    await run(env.DB, "UPDATE fetch_agents SET seen_at = CURRENT_TIMESTAMP WHERE id = 'home'");
    return null;
  }
  await run(
    env.DB,
    "INSERT INTO fetch_agents (id, seen_at, version) VALUES ('home', CURRENT_TIMESTAMP, ?) ON CONFLICT(id) DO UPDATE SET seen_at = CURRENT_TIMESTAMP, version = excluded.version",
    [version.slice(0, 20)],
  );
  await putStaleBack(env);
  const rest = await resting(env, now);
  const next = await one<FetchJob>(
    env.DB,
    `SELECT * FROM fetch_jobs WHERE ${DUE} AND (? = 0 OR NOT ${ON_YOUTUBE}) ORDER BY ${IN_ORDER} LIMIT 1`,
    [now, rest ? 1 : 0],
  );
  if (!next) return null;
  const got = await run(
    env.DB,
    "UPDATE fetch_jobs SET status = 'claimed', claimed_at = CURRENT_TIMESTAMP, upload_id = NULL, parts = NULL, taken_by = NULL WHERE id = ? AND status = 'queued'",
    [next.id],
  );
  // The other program had it first.
  if (!got.meta?.changes) return null;
  if (/youtube\.com\/|youtu\.be\//.test(next.url)) await noteAsked(env, now);
  return next;
}

const keyOf = (id: string) => `fetched/${id}.mp4`;

/** Start the upload of a fetched video. */
export async function beginUpload(env: Env, id: string): Promise<{ ok: boolean; line: string }> {
  const j = await one<FetchJob>(env.DB, "SELECT * FROM fetch_jobs WHERE id = ?", [id]);
  if (!j || j.status !== "claimed") return { ok: false, line: "No such job waiting." };
  const up = await env.FILES.createMultipartUpload(keyOf(id), {
    httpMetadata: { contentType: j.mode === "audio" ? "audio/mpeg" : "video/mp4" },
  });
  await run(env.DB, "UPDATE fetch_jobs SET upload_id = ?, parts = '[]', key = ? WHERE id = ?", [
    up.uploadId,
    keyOf(id),
    id,
  ]);
  return { ok: true, line: "Started." };
}

/** One part of the upload (numbered from 1). */
export async function putPart(
  env: Env,
  id: string,
  n: number,
  body: ReadableStream | ArrayBuffer,
): Promise<{ ok: boolean; line: string }> {
  const j = await one<FetchJob>(env.DB, "SELECT * FROM fetch_jobs WHERE id = ?", [id]);
  if (!j?.upload_id) return { ok: false, line: "Begin the upload first." };
  if (!Number.isInteger(n) || n < 1 || n > 10_000) return { ok: false, line: "Bad part number." };
  const up = env.FILES.resumeMultipartUpload(keyOf(id), j.upload_id);
  const part = await up.uploadPart(n, body);
  const parts = (JSON.parse(j.parts || "[]") as Array<{ partNumber: number; etag: string }>).filter(
    (p) => p.partNumber !== n,
  );
  parts.push({ partNumber: part.partNumber, etag: part.etag });
  await run(env.DB, "UPDATE fetch_jobs SET parts = ? WHERE id = ?", [JSON.stringify(parts), id]);
  return { ok: true, line: `Part ${n} kept.` };
}

/** The upload is whole: finish it and give the file its unlisted address. */
export async function finishUpload(
  env: Env,
  id: string,
  info: { seconds?: number; parts?: number },
): Promise<{ ok: boolean; line: string }> {
  const j = await one<FetchJob>(env.DB, "SELECT * FROM fetch_jobs WHERE id = ?", [id]);
  if (!j?.upload_id) return { ok: false, line: "Begin the upload first." };
  const parts = (JSON.parse(j.parts || "[]") as Array<{ partNumber: number; etag: string }>).sort(
    (a, b) => a.partNumber - b.partNumber,
  );
  if (!parts.length || (info.parts && parts.length !== info.parts))
    return { ok: false, line: `Only ${parts.length} of ${info.parts ?? "?"} parts arrived.` };
  const obj = await env.FILES.resumeMultipartUpload(keyOf(id), j.upload_id).complete(parts);
  await run(
    env.DB,
    "UPDATE fetch_jobs SET status = 'done', bytes = ?, seconds = ?, token = ?, done_at = CURRENT_TIMESTAMP, error = NULL WHERE id = ?",
    [obj.size, Number.isFinite(info.seconds) ? info.seconds : null, rand(20), id],
  );
  return { ok: true, line: `Kept ${(obj.size / 1048576).toFixed(1)} MB.` };
}

/** A download just finished: file a check of its source alone, which reads
 *  it (and any other downloaded video of that source) and cuts what it plans. */
export async function readSoon(env: Env, jobId: string): Promise<void> {
  const r = await one<{ source: string | null; source_id: string }>(
    env.DB,
    "SELECT s.source AS source, j.source_id AS source_id FROM fetch_jobs j LEFT JOIN clip_sources s ON s.id = j.source_id WHERE j.id = ?",
    [jobId],
  );
  if (!r) return;
  // Kick's lists and stretches are filed under their own keys (kino.ts).
  if (!r.source && r.source_id.startsWith("kick")) r.source = "kino";
  if (!r.source) return;
  const { sourceSpec } = await import("./source-registry");
  const { enqueue } = await import("./jobs");
  // A video asked for by its link, from a channel that is not watched
  // (outside.ts): its own source is the check's target.
  const spec = r.source.startsWith("web:")
    ? { key: r.source, name: r.source.slice(4) }
    : sourceSpec(r.source);
  if (!spec) return;
  // Paused on the Videos page: it is read when that is on again. One he asked
  // for by its link is still read.
  const { clippingPaused } = await import("./queue");
  if (!spec.key.startsWith("web:") && (await clippingPaused(env)) !== null) return;
  await enqueue(env, "check", spec.key, `Reading what ${spec.name} just downloaded`, {
    page: "/admin/clips",
  });
}

/** How long to wait when YouTube says the video is a livestream or
 *  premiere that has not happened yet ("This live event will begin in 3
 *  days", "Premieres in 27 hours"), in seconds, else null. The wait adds an
 *  hour and a half for the recording to be archived. */
export function upcomingWait(error: string): number | null {
  // A stream still live (version 4 sets these aside with --match-filter):
  // wait two hours for it to end and be archived.
  if (/!is_live|is live now|currently live/i.test(error)) return 2 * 3600;
  if (!/live event will begin|premieres in|premiere will begin/i.test(error)) return null;
  const m = /in (\d+) (minute|hour|day)s?/i.exec(error);
  const unit = { minute: 60, hour: 3600, day: 86400 } as const;
  const until = m ? Number(m[1]) * unit[(m[2] ?? "hour").toLowerCase() as keyof typeof unit] : 3600;
  return until + 90 * 60;
}

/** The agent could not fetch it: try again later, or give up. A video not
 *  out yet (a scheduled livestream or premiere) waits until it is, and the
 *  wait is no failure. */
export async function failFetch(env: Env, id: string, error: string): Promise<void> {
  const wait = upcomingWait(error);
  if (wait !== null) {
    await run(
      env.DB,
      `UPDATE fetch_jobs SET status = 'queued', claimed_at = NULL, taken_by = NULL, error = ?,
         not_before = datetime('now', ?) WHERE id = ?`,
      [`Waiting: ${error.slice(0, 380)}`, `+${wait} seconds`, id],
    );
    return;
  }
  // YouTube asking the computer to slow down is no fault of the video: it waits
  // its turn and loses none of its tries.
  const j = await one<{ tries: number; taken_by: string | null }>(
    env.DB,
    "SELECT tries, taken_by FROM fetch_jobs WHERE id = ?",
    [id],
  );
  if (ASKED_TO_STOP.test(error)) {
    // The program for both sites has begun the rest itself, and tells this one
    // the next time it asks. Counted here too, one refusal would be two.
    if (j?.taken_by === "one") {
      await run(
        env.DB,
        "UPDATE fetch_jobs SET status = 'queued', claimed_at = NULL, taken_by = NULL, error = ? WHERE id = ?",
        [error.slice(0, 400), id],
      );
      return;
    }
    await run(
      env.DB,
      "UPDATE fetch_jobs SET status = 'queued', claimed_at = NULL, error = ?, again_at = ? WHERE id = ?",
      [error.slice(0, 400), await restFromYouTube(env), id],
    );
    return;
  }
  await run(
    env.DB,
    `UPDATE fetch_jobs SET tries = tries + 1, error = ?, claimed_at = NULL, taken_by = NULL, again_at = ?,
       status = CASE WHEN tries + 1 >= ? THEN 'failed' ELSE 'queued' END WHERE id = ?`,
    [
      error.slice(0, 400),
      Date.now() + (AGAIN_MS[Math.min(AGAIN_MS.length - 1, j?.tries ?? 0)] as number),
      MAX_TRIES,
      id,
    ],
  );
}

/** Where the cutter reads a fetched file (a Kino stream's sound as .mp3). */
export const fetchedUrl = (token: string, ext: "mp4" | "mp3" = "mp4") =>
  `https://canopticon.com/clips/home/${token}.${ext}`;

export interface AgentStatus {
  seenAt: string | null;
  version: string | null;
  queued: number;
  done: number;
  failed: number;
  recent: Array<Pick<FetchJob, "source_id" | "url" | "status" | "error" | "created_at">>;
  /** How fast it asks YouTube, and why it is waiting (home-pace.ts). */
  pace?: { pace: string; waiting: string | null };
}

/** What the Settings page says about the downloader. */
export async function agentStatus(env: Env): Promise<AgentStatus> {
  const a = await one<{ seen_at: string | null; version: string | null } & PaceRow>(
    env.DB,
    "SELECT seen_at, version, pause_until, asked, told FROM fetch_agents WHERE id = 'home'",
  ).catch(() => null);
  const counts = await all<{ status: string; n: number }>(
    env.DB,
    "SELECT status, COUNT(*) AS n FROM fetch_jobs WHERE created_at >= datetime('now', '-7 days') GROUP BY status",
  ).catch(() => []);
  const n = (s: string) => counts.filter((c) => c.status === s).reduce((t, c) => t + c.n, 0);
  const recent = await all<AgentStatus["recent"][number]>(
    env.DB,
    "SELECT source_id, url, status, error, created_at FROM fetch_jobs ORDER BY created_at DESC LIMIT 8",
  ).catch(() => []);
  return {
    seenAt: a?.seen_at ?? null,
    version: a?.version ?? null,
    queued: n("queued") + n("claimed"),
    done: n("done"),
    failed: n("failed"),
    recent,
    pace: paceSays(a),
  };
}

/** "2 minutes ago", from a D1 timestamp (UTC). */
export function agoWords(at: string | null, now = Date.now()): string {
  if (!at) return "never";
  const ms = now - Date.parse(`${at.replace(" ", "T")}Z`);
  const m = Math.round(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** The program for both sites is the one running (one-downloader.ts). */
export const isOne = (s: Pick<AgentStatus, "version">) => !!s.version?.startsWith("one-");

/** The agent is running: it asked for work in the last five minutes. */
export const agentOnline = (s: Pick<AgentStatus, "seenAt">, now = Date.now()) =>
  !!s.seenAt && now - Date.parse(`${s.seenAt.replace(" ", "T")}Z`) < 5 * 60_000;
