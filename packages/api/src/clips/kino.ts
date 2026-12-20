// Kino Casino from Kick (2026-12-20, the author: Kino Casino "explicitly
// gave permission to clip their livestreams"; their streams run eight to
// twelve hours on Kick, and he wants only some of it: PPP's rants (Ashton
// Parks, the host), DarkSydePhil (DSP) and Jeremy Hambly (The Quartering),
// as Shorts and as long form, posted to a channel of their own).
//
// Kick answers a cloud server "Request blocked by security policy" and its
// official API lists no past streams, so the Kick side runs on the author's
// computer through the home downloader (homefetch.ts), with yt-dlp, which
// reads Kick's pages the way a browser does (the author's go-ahead, 20
// December):
//
//   1. list:    the channel's past streams, as yt-dlp's JSON;
//   2. audio:   a stream's sound only (about 15 MB an hour), transcribed
//               here with Whisper a part at a time, as Admin jobs;
//   3. plan:    a cheap scan of the whole transcript (Workers AI) marks
//               where the three subjects are, then Claude plans the cuts
//               from those stretches only, by rules of their own;
//   4. section: the video of each planned cut's stretch only, at 720p;
//               once it arrives it becomes a recording of its own
//               ("kicks:<cut>"), so cutting, verticals and the clip page
//               work as for any recording.
//
// Kick keeps a replay seven days (30 for a verified channel), so a stream
// is read within the week. Nothing from Kino goes to the Parliament and
// news accounts: every posting line leaves out source ids that start with
// "kick" (NOT_KINO in data.ts); the Kino channel has its own line.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { loadStoredKey } from "../write/stored-key";
import type { Word } from "./align";
import { forSource } from "./attribution";
import {
  PLAN_MIN,
  PLAN_TOOL,
  type PlannedCut,
  type PlannedSegment,
  type ScriptLine,
  parsePlan,
  scriptText,
  sessionScript,
} from "./editor";
import { fetchedUrl, requestFetch } from "./homefetch";
import { callClaude } from "./judge";
import { turnsOf } from "./moments";
import type { Cue } from "./parlvu";
import { wordsToCues } from "./unifeed";

type Fetch = typeof fetch;

export const KINO = {
  slug: "kinocasinogaming",
  name: "Kino Casino",
  page: "https://kick.com/kinocasinogaming",
} as const;

/** The channel's list is read again every this many hours. */
export const LIST_EVERY_H = 2;
/** Kick keeps a replay seven days on a channel that is not verified. */
export const KICK_KEEP_DAYS = 7;
/** One stream at a time (2026-12-20, the author: "it would have been better
 *  to just do one at a time"): the next stream's sound is asked for only
 *  once the one before is heard. */
export const AUDIO_PER_CHECK = 1;
/** Seconds of a stream heard in one Admin job (a few minutes of work; a
 *  90-minute part ran past twenty minutes on the first stream). */
export const HEAR_PART_S = 1800;
/** The longest stream read, in seconds. */
export const KINO_MAX_S = 14 * 3600;
/** Sentences the scan reads in one call. */
export const SCAN_WINDOW = 600;
/** The most sentences Claude reads in one planning call, and calls a stream. */
export const PLAN_BATCH = 900;
export const PLAN_BATCHES = 4;
/** A stretch is downloaded with this much either side, in seconds. */
export const SECTION_PAD_S = 8;
/** A planned cut spread over more than this is not downloaded. */
export const SECTION_MAX_S = 15 * 60;
/** The cutter takes one stretch of five minutes at most. */
export const STRETCH_MAX_S = 280;
/** The scan model on Workers AI, and its price per million tokens. */
export const SCAN_MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";
const SCAN_IN_USD = 0.3;
const SCAN_OUT_USD = 1.2;

/** A recording is Kino's (a stream, or a stretch of one). */
export const isKino = (sourceId: string | null | undefined) => !!sourceId?.startsWith("kick");

export interface KickVod {
  id: string;
  url: string;
  title: string;
  /** Unix seconds the stream started. */
  ts: number | null;
  seconds: number | null;
  live: boolean;
  open: boolean;
}

/** The streams in yt-dlp's JSON for `kick.com/<channel>/videos`. */
export function parseVodList(text: string, slug: string = KINO.slug): KickVod[] {
  let j: { entries?: unknown };
  try {
    j = JSON.parse(text);
  } catch {
    return [];
  }
  const out: KickVod[] = [];
  for (const e0 of Array.isArray(j.entries) ? j.entries : []) {
    const e = e0 as Record<string, unknown>;
    const id = String(e.id ?? "");
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)) continue;
    const ts = Number(e.timestamp);
    const secs = Number(e.duration);
    out.push({
      id,
      url: `https://kick.com/${slug}/videos/${id}`,
      title: String(e.title ?? "").trim() || "Kino Casino stream",
      ts: Number.isFinite(ts) && ts > 0 ? ts : null,
      seconds: Number.isFinite(secs) && secs > 0 ? secs : null,
      live: e.is_live === true || e.live_status === "is_live",
      open: !e.availability || e.availability === "public",
    });
  }
  return out;
}

/** The two-hour slot a list is filed under, so it is read once a slot. */
export function listKey(now: Date, slug: string = KINO.slug): string {
  const h = Math.floor(now.getUTCHours() / LIST_EVERY_H) * LIST_EVERY_H;
  return `kick-list:${slug}:${now.toISOString().slice(0, 10)}T${String(h).padStart(2, "0")}`;
}

const dayOf = (ts: number | null, ottawaDay: (d?: Date) => string) =>
  ottawaDay(ts ? new Date(ts * 1000) : new Date());

/** Kino's step in a check: read the list, ask for new streams' sound, start
 *  transcribing what arrived, attach stretches that arrived, and cut. */
export async function kinoStep(
  env: Env,
  o: { now: Date; f: Fetch; ottawaDay: (d?: Date) => string },
): Promise<string[]> {
  const lines: string[] = [];
  // Held (2026-12-20, Chris: stop after the first batch so he can watch it
  // and give feedback): no new list and no new stream asked for; streams
  // already asked for are still heard, planned and cut.
  const held = await kinoHeld(env);
  if (held)
    lines.push("Kino Casino: held, finishing the streams already started and taking no new ones.");
  // One list a two-hour slot, and none while one waits for the computer.
  const waiting = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM fetch_jobs WHERE mode = 'list' AND status IN ('queued', 'claimed') AND source_id LIKE ?",
    [`kick-list:${KINO.slug}:%`],
  ).catch(() => null);
  if (!waiting?.n && !held) await requestFetch(env, listKey(o.now), `${KINO.page}/videos`, "list");
  const listed = await one<{ result: string | null; done_at: string | null }>(
    env.DB,
    "SELECT result, done_at FROM fetch_jobs WHERE mode = 'list' AND status = 'done' AND source_id LIKE ? ORDER BY done_at DESC LIMIT 1",
    [`kick-list:${KINO.slug}:%`],
  ).catch(() => null);
  const failed = await one<{ error: string | null }>(
    env.DB,
    "SELECT error FROM fetch_jobs WHERE mode = 'list' AND status = 'failed' AND source_id LIKE ? ORDER BY created_at DESC LIMIT 1",
    [`kick-list:${KINO.slug}:%`],
  ).catch(() => null);
  const vods = parseVodList(listed?.result ?? "");
  const since = o.now.getTime() / 1000 - KICK_KEEP_DAYS * 86400;
  let added = 0;
  for (const v of vods) {
    if (v.live || !v.open || (v.ts !== null && v.ts < since)) continue;
    const r = await run(
      env.DB,
      "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, 'kino', ?, ?, ?, ?)",
      [
        `kick:${v.id}`,
        v.title.slice(0, 300),
        dayOf(v.ts, o.ottawaDay),
        v.url,
        v.seconds ? `${Math.round(v.seconds / 3600)} hours` : null,
      ],
    );
    if ((r as { meta?: { changes?: number } }).meta?.changes) added++;
  }
  lines.push(
    listed
      ? `Kino Casino: ${vods.length} streams listed (read ${listed.done_at}), ${added} new.`
      : `Kino Casino: no list read yet${failed?.error ? ` (the last try: ${failed.error})` : "; asked the home downloader"}.`,
  );
  // New streams: ask for the newest one's sound, once none is between being
  // asked for and being heard.
  const inPipe = await one<{ n: number }>(
    env.DB,
    `SELECT COUNT(*) AS n FROM clip_sources s WHERE source = 'kino' AND id LIKE 'kick:%' AND status = 'seen'
       AND EXISTS (SELECT 1 FROM fetch_jobs j WHERE j.source_id = s.id AND j.status != 'failed')`,
  ).catch(() => null);
  const want = await all<{ id: string; page_url: string; title: string }>(
    env.DB,
    `SELECT id, page_url, title FROM clip_sources s WHERE source = 'kino' AND id LIKE 'kick:%' AND status = 'seen'
       AND NOT EXISTS (SELECT 1 FROM fetch_jobs j WHERE j.source_id = s.id)
     ORDER BY day DESC LIMIT ?`,
    [inPipe?.n || held ? 0 : AUDIO_PER_CHECK],
  ).catch(() => []);
  for (const w of want) {
    await requestFetch(env, w.id, w.page_url, "audio");
    lines.push(`Kino Casino: asked the home downloader for the sound of ${w.title}.`);
  }
  // A sound the downloader could not fetch: set aside with the reason.
  await run(
    env.DB,
    `UPDATE clip_sources SET status = 'skipped', note = 'The home downloader could not fetch its sound: ' || COALESCE((SELECT error FROM fetch_jobs j WHERE j.source_id = clip_sources.id), '')
     WHERE source = 'kino' AND status = 'seen' AND id IN (SELECT source_id FROM fetch_jobs WHERE mode = 'audio' AND status = 'failed')`,
  ).catch(() => null);
  // Sound that arrived: transcribe it, as Admin jobs a part each, one
  // stream at a time (the first to arrive; each part files the next).
  const ready = await all<{ id: string; title: string }>(
    env.DB,
    `SELECT s.id, s.title FROM clip_sources s JOIN fetch_jobs j ON j.source_id = s.id
     WHERE s.source = 'kino' AND s.status = 'seen' AND j.mode = 'audio' AND j.status = 'done'
     ORDER BY j.done_at LIMIT 1`,
  ).catch(() => []);
  const { enqueue } = await import("./jobs");
  for (const r of ready) {
    const at = await hearProgress(env, r.id);
    const e = await enqueue(
      env,
      "kino",
      `${r.id}#${at.part}`,
      `Transcribing Kino Casino: ${r.title.slice(0, 80)}`,
      { page: "/admin/clips/sources" },
    );
    if (!e.already) lines.push(`Kino Casino: transcribing ${r.title} (part ${at.part + 1}).`);
  }
  lines.push(...(await attachSections(env)));
  lines.push(...(await cutKino(env, o.f)));
  return lines;
}

interface Progress {
  next: number;
  total: number;
  part: number;
  words: Word[];
}

const progressKey = (id: string) => `kick/${id.replace(":", "-")}.json`;

async function hearProgress(env: Env, id: string): Promise<{ part: number }> {
  const p = await (await env.FILES.get(progressKey(id)))?.json<Progress>().catch(() => null);
  return { part: p?.part ?? 0 };
}

/** One part of a stream heard (an Admin job): Whisper over the next
 *  HEAR_PART_S seconds of its sound. The last part turns the words into
 *  lines, keeps them, and plans the cuts. Each part files the next. */
export async function hearKinoPart(
  env: Env,
  target: string,
  f: Fetch = fetch,
  stage: (s: string, pct: number) => Promise<void> = async () => undefined,
): Promise<{ ok: boolean; line: string }> {
  const id = target.split("#")[0] ?? "";
  // The plan runs as its own job after the last part (it calls the scan
  // and Claude for a few minutes).
  if (target.endsWith("#plan"))
    return forSource("kino", async () => {
      const had = await one<{ n: number }>(
        env.DB,
        "SELECT COUNT(*) AS n FROM clip_moments WHERE source_id LIKE ? AND segments IS NOT NULL",
        [`${id}%`],
      );
      if (had?.n) return { ok: true, line: `Already planned: ${had.n} cuts.` };
      await stage("Scanning the transcript, then Claude plans the cuts", 20);
      const plan = await planKino(env, id, f);
      const asked = await askSections(env);
      return { ok: plan.ok, line: [...plan.lines, ...asked].join(" ") };
    });
  return forSource("kino", async () => {
    const row = await one<{ id: string; title: string; status: string }>(
      env.DB,
      "SELECT id, title, status FROM clip_sources WHERE id = ?",
      [id],
    );
    if (!row || row.status !== "seen") return { ok: true, line: "Already read." };
    const job = await one<{ id: string; token: string | null; seconds: number | null }>(
      env.DB,
      "SELECT id, token, seconds FROM fetch_jobs WHERE source_id = ? AND mode = 'audio' AND status = 'done'",
      [id],
    );
    if (!job?.token) return { ok: false, line: "Its sound has not arrived." };
    const head = await env.FILES.head(`fetched/${job.id}.mp4`).catch(() => null);
    const mime = head?.httpMetadata?.contentType ?? "";
    // Sound fetched by version 6 is MP3; the first stream's was MP4.
    const media = fetchedUrl(job.token, mime.includes("mpeg") ? "mp3" : "mp4");
    const saved = await (await env.FILES.get(progressKey(id)))?.json<Progress>().catch(() => null);
    const total = Math.min(saved?.total ?? job.seconds ?? 0, KINO_MAX_S);
    if (!total) return { ok: false, line: "The length of its sound is not known." };
    const next = saved?.next ?? 0;
    const upto = Math.min(total, next + HEAR_PART_S);
    await stage(
      `Hearing ${Math.round(next / 60)} to ${Math.round(upto / 60)} of ${Math.round(total / 60)} minutes`,
      10,
    );
    const ws = await hearParallel(env, media, next, upto, f);
    const words = [...(saved?.words ?? []), ...ws];
    const part = (saved?.part ?? 0) + 1;
    if (upto < total) {
      await env.FILES.put(progressKey(id), JSON.stringify({ next: upto, total, part, words }));
      await run(env.DB, "UPDATE clip_sources SET note = ? WHERE id = ?", [
        `Transcribing: ${Math.round(upto / 60)} of ${Math.round(total / 60)} minutes heard`,
        id,
      ]);
      const { enqueue } = await import("./jobs");
      await enqueue(
        env,
        "kino",
        `${id}#${part}`,
        `Transcribing Kino Casino: ${row.title.slice(0, 80)}`,
        {
          page: "/admin/clips/sources",
        },
      );
      return {
        ok: true,
        line: `Heard ${Math.round(upto / 60)} of ${Math.round(total / 60)} minutes; the next part is filed.`,
      };
    }
    await stage("Keeping the lines", 80);
    const cues = wordsToCues(words);
    if (cues.length < 20) {
      await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
        "Too little was heard in it",
        id,
      ]);
      return { ok: false, line: "Too little was heard." };
    }
    // Kept in R2 only: Kino's lines stay out of the footage library, which
    // the research and the Parliament passes search.
    const key = `clips/cues/${id.replace(":", "-")}.json`;
    await env.FILES.put(key, JSON.stringify(cues), {
      httpMetadata: { contentType: "application/json" },
    });
    await run(
      env.DB,
      "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
      [media, key, `${cues.length} lines heard (${Math.round(total / 60)} minutes)`, id],
    );
    await env.FILES.delete(progressKey(id)).catch(() => undefined);
    const { enqueue } = await import("./jobs");
    await enqueue(env, "kino", `${id}#plan`, `Planning Kino Casino: ${row.title.slice(0, 80)}`, {
      page: "/admin/clips/sources",
    });
    return {
      ok: true,
      line: `Heard all ${Math.round(total / 60)} minutes (${cues.length} lines); the plan is filed.`,
    };
  });
}

/** Pieces heard at once: each is a call to the cutter for the sound and one
 *  to Whisper; one at a time took about 27 seconds a piece. */
export const HEAR_AT_ONCE = 3;

/** [from, upto) of a recording through Whisper, in pieces of under three
 *  minutes, HEAR_AT_ONCE at a time, as words in the recording's seconds. */
export async function hearParallel(
  env: Env,
  media: string,
  from: number,
  upto: number,
  f: Fetch = fetch,
): Promise<Word[]> {
  const STEP = 170;
  const pieces: Array<[number, number]> = [];
  for (let a = from; a < upto; a += STEP) {
    const dur = Math.min(STEP, upto - a);
    if (dur >= 1) pieces.push([a, dur]);
  }
  const { video, whisperWords } = await import("./watch");
  const heard: Word[][] = new Array(pieces.length);
  let i = 0;
  const worker = async () => {
    while (i < pieces.length) {
      const k = i++;
      const [a, dur] = pieces[k] as [number, number];
      const aud = await video(
        env,
        "/clip/audio",
        { url: media, start_s: a, duration_s: dur },
        f,
      ).catch(() => null);
      if (!aud?.ok) continue;
      const ws = await whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[]);
      heard[k] = ws
        .filter((w) => w.start < dur)
        .map((w) => ({ ...w, start: w.start + a, end: w.end + a }));
    }
  };
  await Promise.all(Array.from({ length: Math.min(HEAR_AT_ONCE, pieces.length) }, worker));
  return heard.flatMap((x) => x ?? []);
}

/** What the scan looks for, and how it answers. */
export const SCAN_SYSTEM = `You read part of the transcript of a Kino Casino livestream (a long talk show on Kick, hosted by Ashton Parks, known as PPP, with co-hosts and guests). The transcript was made by machine from the sound, with no speaker names, so names are often misheard ("Dark Side Phil", "DSB", "Jeremy Hamley", "the Quarter ring").

Find the stretches worth clipping, of three kinds only:
- "rant": the host or a co-host on an extended, heated or very funny rant, one voice going at length.
- "dsp": the hosts talking about DarkSydePhil (DSP, Phil).
- "quartering": the hosts talking about Jeremy Hambly (The Quartering).
Leave out gambling and slots, sponsor reads, reading donations or chat aloud, small talk, and stretches where another creator's video is simply playing.

Answer with JSON only, no other words: {"segments": [{"first": <first sentence number>, "last": <last sentence number>, "what": "rant" | "dsp" | "quartering", "why": "<a few words>"}]}. At most 6 segments, each at least about a minute long, best first. {"segments": []} when there is none.`;

export interface ScanHit {
  first: number;
  last: number;
  what: "rant" | "dsp" | "quartering";
  why: string;
}

/** The scan's answer, checked: real sentence numbers, a known kind. */
export function parseScan(text: string, lo: number, hi: number): ScanHit[] {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return [];
  let j: { segments?: unknown };
  try {
    j = JSON.parse(m[0]);
  } catch {
    return [];
  }
  const out: ScanHit[] = [];
  for (const s0 of Array.isArray(j.segments) ? j.segments.slice(0, 8) : []) {
    const s = s0 as Record<string, unknown>;
    const first = Math.round(Number(s.first));
    const last = Math.round(Number(s.last));
    const what = (["rant", "dsp", "quartering"] as const).find((k) => k === s.what);
    if (!what || !(first >= lo) || !(last <= hi) || last < first) continue;
    out.push({ first, last, what, why: String(s.why ?? "").slice(0, 120) });
  }
  return out;
}

/** Stretches found by the scan, widened by `pad` sentences and joined where
 *  they touch, then grouped into batches Claude reads in one call each. */
export function batchesOf(
  hits: ScanHit[],
  count: number,
  pad = 12,
  max = PLAN_BATCH,
  batches = PLAN_BATCHES,
): Array<Array<{ first: number; last: number; what: string[] }>> {
  const spans = hits
    .map((h) => ({
      first: Math.max(1, h.first - pad),
      last: Math.min(count, h.last + pad),
      what: [h.what],
    }))
    .sort((a, b) => a.first - b.first);
  const joined: typeof spans = [];
  for (const s of spans) {
    const p = joined[joined.length - 1];
    if (p && s.first <= p.last + 1) {
      p.last = Math.max(p.last, s.last);
      p.what = [...new Set([...p.what, ...s.what])];
    } else joined.push({ ...s });
  }
  const out: Array<typeof joined> = [];
  let cur: typeof joined = [];
  let n = 0;
  for (const s0 of joined) {
    // A stretch longer than a batch is cut down to one.
    const s = s0.last - s0.first + 1 > max ? { ...s0, last: s0.first + max - 1 } : s0;
    const len = s.last - s.first + 1;
    if (n + len > max && cur.length) {
      out.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(s);
    n += len;
  }
  if (cur.length) out.push(cur);
  return out.slice(0, batches);
}

/** Claude's instructions for Kino. */
export const KINO_SYSTEM = `You are the video editor for a clip channel of Kino Casino, a long livestream talk show on Kick hosted by Ashton Parks (PPP), with co-hosts and guests. The show has given permission for its streams to be clipped. You have stretches of one stream's transcript, numbered sentence by sentence. It was made by machine from the sound, with no speaker names, so names and words are often misheard ("Dark Side Phil" is DarkSydePhil, "Jeremy Hamley" is Jeremy Hambly), and a jump in time is a part of the stream not given to you.

Plan every cut worth posting from these stretches, of three subjects:
- PPP's rants: the host on an extended, heated or very funny rant. Let it run whole, from where it starts to where it lands.
- DarkSydePhil (DSP): the hosts' segment on him.
- Jeremy Hambly (The Quartering): the hosts' segment on him.

Three kinds of cut:
- "clip": one stretch for YouTube Shorts and TikTok, 30 seconds to about two minutes. It must make sense with no context and hold attention from its first seconds: start on the line that grabs, never on a greeting, "anyway", or a sentence carrying on from before; end where the joke or the point lands.
- "exchange": a longer bit, the setup and the payoff, up to about five minutes.
- "thread": the long form: a whole segment on DSP or The Quartering, or a whole rant, as one stretch or a few in the order said, up to about twelve minutes, for an ordinary YouTube video.
A clip may sit inside a thread; cut both when both are worth it.

Leave out: gambling and slots, sponsor reads and ads, reading donations or chat aloud, long stretches where another creator's video is simply playing (the hosts' own talk is what we post; a few seconds of a video they are reacting to is fine), and anything that would break YouTube's rules on harassment: no moment whose point is someone's looks, health, body, family or private life, no doxxing, nothing urging viewers to go after anyone. Commentary on what DSP or Jeremy Hambly said and did, mockery of their public conduct, and the hosts' own outrage are the show and are fine.

Score each cut 1 to 10 for how worth posting it is to people who follow this corner of the internet: 9 or 10 a rant or moment fans will repost for weeks; 8 very funny or heated and stands alone from its first seconds; 7 good and worth posting; 5 or 6 fine but unlikely to travel; under ${PLAN_MIN} is not cut, so do not plan one. Most stretches give one or two cuts, some none.

For every cut write:
- "headline": under 70 characters, naming who and what, the way a person would say it ("PPP on DSP's furniture fail", "PPP's rant about streaming rules"). No colon, no quotation, no verdict.
- "quote_title": the sharpest line as a title: the speaker's name (PPP when it is plainly the host), a colon, then their exact words in double quotation marks, under 90 characters; empty when none stands alone.
- "story": one of "DSP", "The Quartering", "PPP rants", or another two- or three-word subject when the stretch is about someone else.
- "dek": one or two plain sentences on what is said.
- "post": the caption posted with it on YouTube and TikTok, plain, under 200 characters, no hashtags, no emoji, no question asked to draw replies.
- "background": a sentence or two a viewer needs, from the transcript only; empty when it gives nothing solid.
- "why", "risk" (what could make it unfair or misleading as cut, or break the rules above, or "none"), "score", "score_why".
- "shorts": true for a clip that works as a vertical short, 90 seconds or less. "lead": false.
List the cuts best first. Use the plan_cuts tool.`;

/** One stream's cuts planned: the scan over the whole transcript, then
 *  Claude over what it marked. */
export async function planKino(
  env: Env,
  sourceId: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; lines: string[] }> {
  const s = await one<{ id: string; title: string; day: string; cues_key: string | null }>(
    env.DB,
    "SELECT id, title, day, cues_key FROM clip_sources WHERE id = ?",
    [sourceId],
  );
  if (!s?.cues_key) return { ok: false, lines: ["That stream has not been heard."] };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const script = sessionScript(turnsOf(cues), []);
  if (script.length < 30) return { ok: false, lines: ["Too little was said in it."] };
  // 1. The scan, a window at a time.
  const { workersStep } = await import("../write/engines");
  const hits: ScanHit[] = [];
  let scanCents = 0;
  const windows: ScriptLine[][] = [];
  for (let i = 0; i < script.length; i += SCAN_WINDOW)
    windows.push(script.slice(i, i + SCAN_WINDOW));
  const scanOne = async (win: ScriptLine[]) => {
    const lo = win[0]?.n ?? 1;
    const hi = win[win.length - 1]?.n ?? lo;
    const reply = await workersStep(env, SCAN_MODEL, SCAN_SYSTEM, [], [
      { role: "user", content: scriptText(win) },
    ] as never).catch(() => null);
    if (!reply) return;
    const text = reply.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    hits.push(...parseScan(text, lo, hi));
    scanCents +=
      ((reply.usage?.input_tokens ?? 0) * SCAN_IN_USD +
        (reply.usage?.output_tokens ?? 0) * SCAN_OUT_USD) /
      10_000;
  };
  // Four windows at a time (Workers AI's own gate keeps to its limits).
  for (let i = 0; i < windows.length; i += 4)
    await Promise.all(windows.slice(i, i + 4).map(scanOne));
  if (scanCents) await (await import("./watch")).spend(env, "kino-scan", scanCents);
  if (!hits.length)
    return { ok: true, lines: [`Kino Casino ${s.title}: the scan found nothing to clip.`] };
  // 2. Claude over what the scan marked, a batch at a time.
  await loadStoredKey(env, true);
  const { spend, keepPlanned } = await import("./watch");
  const items: PlannedCut[] = [];
  const dropped: string[] = [];
  let cents = 0;
  const byN = new Map(script.map((l) => [l.n, l]));
  for (const batch of batchesOf(hits, script.length)) {
    const lines: ScriptLine[] = [];
    for (const span of batch)
      for (let n = span.first; n <= span.last; n++) {
        const l = byN.get(n);
        if (l) lines.push({ ...l, n: lines.length + 1 });
      }
    const marked = batch.map((b) => b.what.join(", ")).join("; ");
    const res = await callClaude(
      env,
      {
        system: KINO_SYSTEM,
        tool: PLAN_TOOL,
        user: `Stream: ${s.title} (${s.day})\nThe scan marked these stretches as: ${marked}.\n\nTRANSCRIPT\n${scriptText(lines)}`,
        maxTokens: 12000,
      },
      f,
    );
    if ("error" in res) {
      dropped.push(`a batch failed: ${res.error}`);
      continue;
    }
    cents += res.cents;
    const plan = parsePlan(res.input, lines, [], [], false, PLAN_MIN);
    for (const it of plan.items) items.push(splitLong(it, lines));
    dropped.push(...plan.dropped);
  }
  if (cents) await spend(env, "claude", cents);
  const row = {
    id: s.id,
    source: "kino",
    title: s.title,
    day: s.day,
    media_url: null,
    cues_key: s.cues_key,
    status: "read",
  };
  let rank = items.length;
  for (const it of items) await keepPlanned(env, row, it, rank--, null);
  return {
    ok: true,
    lines: [
      `Kino Casino ${s.title}: the scan marked ${hits.length} stretches (${scanCents.toFixed(1)} cents); Claude planned ${items.length} cuts (${cents.toFixed(1)} cents).${dropped.length ? ` Set aside: ${dropped.slice(0, 6).join("; ")}.` : ""}`,
    ],
  };
}

/** A stretch past what the cutter takes in one piece (five minutes) is
 *  split at sentences into pieces back to back. */
export function splitLong(it: PlannedCut, lines: ScriptLine[]): PlannedCut {
  const out: PlannedSegment[] = [];
  for (const g of it.segments) {
    if (g.to - g.from <= STRETCH_MAX_S) {
      out.push(g);
      continue;
    }
    let a = g.first;
    for (let n = g.first; n <= g.last; n++) {
      const start = lines[a - 1] as ScriptLine;
      const cur = lines[n - 1] as ScriptLine;
      const last = n === g.last;
      const nx = lines[n] as ScriptLine | undefined;
      if (last || (nx && nx.t1 - start.t0 > STRETCH_MAX_S)) {
        out.push({
          ...g,
          from: start.t0,
          to: cur.t1,
          first: a,
          last: n,
          firstText: start.text,
          lastText: cur.text,
        });
        a = n + 1;
      }
    }
  }
  if (out.length === it.segments.length) return it;
  return { ...it, segments: out, kind: it.kind === "clip" ? "exchange" : it.kind };
}

/** For each planned Kino cut not asked for yet, ask the downloader for the
 *  video of its stretch (all its stretches, with a little either side). */
export async function askSections(env: Env): Promise<string[]> {
  const rows = await all<{
    id: string;
    source_id: string;
    segments: string;
    page_url: string;
    headline: string | null;
  }>(
    env.DB,
    `SELECT m.id, m.source_id, m.segments, s.page_url, m.headline FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.status = 'planned' AND m.source_id LIKE 'kick:%' AND m.segments IS NOT NULL`,
  ).catch(() => []);
  const lines: string[] = [];
  for (const r of rows) {
    let segs: PlannedSegment[] = [];
    try {
      segs = JSON.parse(r.segments);
    } catch {}
    if (!segs.length) continue;
    const from = Math.max(0, Math.min(...segs.map((g) => g.from)) - SECTION_PAD_S);
    const to = Math.max(...segs.map((g) => g.to)) + SECTION_PAD_S;
    if (to - from > SECTION_MAX_S) {
      await run(
        env.DB,
        "UPDATE clip_moments SET status = 'dismissed', why = COALESCE(why, '') || ' (Set aside: its stretches are spread over more than 15 minutes of the stream.)' WHERE id = ?",
        [r.id],
      );
      continue;
    }
    await requestFetch(env, `${r.source_id}#${r.id}`, r.page_url, "section", {
      from: Math.floor(from),
      to: Math.ceil(to),
    });
    lines.push(`Asked for the video of ${r.headline ?? r.id}.`);
  }
  return lines.length
    ? [`Kino Casino: ${lines.length} stretches asked of the home downloader.`]
    : [];
}

/** Shift lines back by `from` seconds, keeping those inside [from, to]. */
export function shiftCues(cues: Cue[], from: number, to: number): Cue[] {
  return cues
    .filter((c) => c.end > from && c.t < to)
    .map((c) => ({ ...c, t: Math.max(0, c.t - from), end: c.end - from }));
}

/** A stretch's video arrived: it becomes a recording of its own, with the
 *  stream's lines in its own seconds, and the cut moves onto it. */
export async function attachSections(env: Env): Promise<string[]> {
  const rows = await all<{
    source_id: string;
    token: string;
    args: string | null;
    status: string;
    error: string | null;
  }>(
    env.DB,
    `SELECT source_id, token, args, status, error FROM fetch_jobs
     WHERE mode = 'section' AND status IN ('done', 'failed') AND source_id LIKE 'kick:%#%'
       AND substr(source_id, instr(source_id, '#') + 1) IN
         (SELECT id FROM clip_moments WHERE status = 'planned' AND source_id LIKE 'kick:%')`,
  ).catch(() => []);
  const lines: string[] = [];
  for (const r of rows) {
    const [vod, cut] = r.source_id.split("#");
    if (!vod || !cut) continue;
    if (r.status === "failed") {
      await run(env.DB, "UPDATE clip_moments SET status = 'failed', error = ? WHERE id = ?", [
        `The home downloader could not fetch its stretch: ${r.error ?? ""}`.slice(0, 400),
        cut,
      ]);
      continue;
    }
    const a = JSON.parse(r.args || "{}") as { from?: number; to?: number };
    const from = Number(a.from);
    const to = Number(a.to);
    const s = await one<{ title: string; day: string; page_url: string; cues_key: string | null }>(
      env.DB,
      "SELECT title, day, page_url, cues_key FROM clip_sources WHERE id = ?",
      [vod],
    );
    const m = await one<{ segments: string }>(
      env.DB,
      "SELECT segments FROM clip_moments WHERE id = ?",
      [cut],
    );
    if (!s?.cues_key || !m || !Number.isFinite(from)) continue;
    const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
    const id = `kicks:${cut}`;
    const key = `clips/cues/kicks-${cut}.json`;
    await env.FILES.put(key, JSON.stringify(shiftCues(cues, from, to)), {
      httpMetadata: { contentType: "application/json" },
    });
    await run(
      env.DB,
      `INSERT OR REPLACE INTO clip_sources (id, source, title, day, page_url, media_url, cues_key, status, read_at, note)
       VALUES (?, 'kino', ?, ?, ?, ?, ?, 'read', CURRENT_TIMESTAMP, ?)`,
      [
        id,
        s.title,
        s.day,
        s.page_url,
        fetchedUrl(r.token),
        key,
        `A stretch of the stream, from ${clock(from)} to ${clock(to)}`,
      ],
    );
    const segs = (JSON.parse(m.segments) as PlannedSegment[]).map((g) => ({
      ...g,
      from: g.from - from,
      to: g.to - from,
    }));
    await run(
      env.DB,
      "UPDATE clip_moments SET source_id = ?, segments = ?, start_s = start_s - ?, end_s = end_s - ? WHERE id = ?",
      [id, JSON.stringify(segs), from, from, cut],
    );
    lines.push(`Kino Casino: a stretch arrived (${clock(from)} to ${clock(to)}).`);
  }
  return lines;
}

const clock = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

/** Kino's planned cuts whose stretch has arrived, cut, three a check. */
export async function cutKino(env: Env, f: Fetch = fetch, n = 3): Promise<string[]> {
  const rows = await all<{ id: string; headline: string | null }>(
    env.DB,
    "SELECT id, headline FROM clip_moments WHERE status = 'planned' AND source_id LIKE 'kicks:%' ORDER BY post_score DESC LIMIT ?",
    [n],
  ).catch(() => []);
  const { cutPlanned } = await import("./watch");
  const lines: string[] = [];
  for (const r of rows) {
    const got = await run(
      env.DB,
      "UPDATE clip_moments SET status = 'cutting', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'planned'",
      [r.id],
    ).catch(() => null);
    if (!((got as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0)) continue;
    const c = await cutPlanned(env, r.id, f).catch((e: Error) => ({ ok: false, line: e.message }));
    await run(
      env.DB,
      "UPDATE clip_moments SET status = 'planned' WHERE id = ? AND status = 'cutting'",
      [r.id],
    ).catch(() => null);
    lines.push(`Kino Casino, ${r.headline ?? r.id}: ${c.line}`);
  }
  return lines;
}

/** How often the Kino Casino channel posts: a gap between uploads, its
 *  hours (Ottawa) and the lowest score it takes. Three Shorts or videos a
 *  day to start, like the other YouTube channels. Kept as `kino_pace`. */
export interface KinoPace {
  gapMin: number;
  from: string;
  until: string;
  min: number;
}
export const KINO_PACE_DEFAULT: KinoPace = { gapMin: 320, from: "07:00", until: "23:00", min: 7 };

export async function kinoPace(env: Env): Promise<KinoPace> {
  const { getSecret } = await import("../write/stored-key");
  const s = await getSecret(env, "kino_pace").catch(() => ({ value: null }));
  try {
    return { ...KINO_PACE_DEFAULT, ...(s.value ? (JSON.parse(s.value) as Partial<KinoPace>) : {}) };
  } catch {
    return KINO_PACE_DEFAULT;
  }
}

export async function setKinoPace(env: Env, p: Partial<KinoPace>): Promise<KinoPace> {
  const cur = await kinoPace(env);
  const hhmm = (x: unknown, d: string) =>
    typeof x === "string" && /^\d{2}:\d{2}$/.test(x) ? x : d;
  const num = (x: unknown, lo: number, hi: number, d: number) =>
    typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : d;
  const next: KinoPace = {
    gapMin: num(p.gapMin, 0, 1440, cur.gapMin),
    from: hhmm(p.from, cur.from),
    until: hhmm(p.until, cur.until),
    min: num(p.min, 1, 10, cur.min),
  };
  const { putSecret } = await import("../write/stored-key");
  await putSecret(env, "kino_pace", JSON.stringify(next), "set");
  return next;
}

/** Kino held: no new streams listed or asked for (kept as `kino_hold`). */
export async function kinoHeld(env: Env): Promise<boolean> {
  const { getSecret } = await import("../write/stored-key");
  const s = await getSecret(env, "kino_hold").catch(() => ({ value: null }));
  return s?.value === "1";
}

export async function setKinoHeld(env: Env, on: boolean): Promise<boolean> {
  const { putSecret } = await import("../write/stored-key");
  await putSecret(env, "kino_hold", on ? "1" : "0", "set");
  return on;
}
