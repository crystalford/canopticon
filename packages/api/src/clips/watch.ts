// The clipper's day (2026-12-08). Called by the schedule a few times a day and
// by Admin's "Check now":
//   1. read any new ParlVU recording that has finished, and the day's new
//      English CPAC uploads, and keep the best moments in each (plain rules);
//   2. once a day, ask Claude to choose the one clip (judge.ts);
//   3. cut it: measure the caption lag with Whisper, cut with the official
//      captions burned in, keep the MP4 in R2 and show it on /clips;
//   4. read back how posted clips did on X, for the next day's pick.
// Every paid call is recorded in clip_spend; Apify stops for the day at a cap.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { catalog } from "../site/catalog";
import { getSecret, loadStoredKey } from "../write/stored-key";
import { type Word, captionLag, spokenAt } from "./align";
import { COST, download, groupCues, isEnglish, listUploads, transcripts } from "./cpac";
import { type Candidate, type PastClip, judge } from "./judge";
import {
  type Member,
  type Moment,
  findMoments,
  headlineTerms,
  membersFromXml,
  recordTerms,
  stripMarks,
} from "./moments";
import { type Cue, PARLVU, eventUrl, fetchRecording, listToday, peekTitle } from "./parlvu";
import { type XKeys, metrics } from "./x";

export const APIFY_DAILY_CENTS = 100;
export const CPAC_DAILY_TRANSCRIPTS = 12;
export const KEEP_PER_SOURCE = 12;
/** The daily pick runs on the first check at or after this hour, Ottawa time. */
export const JUDGE_HOUR = 18;

type Fetch = typeof fetch;

export const ottawaDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
export const ottawaHour = (d = new Date()) =>
  Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Toronto",
      hour: "2-digit",
      hour12: false,
    }).format(d),
  ) % 24;

const ymd = (yyyymmdd: string) =>
  `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

export async function spend(env: Env, what: string, cents: number): Promise<void> {
  await run(env.DB, "INSERT INTO clip_spend (id, day, what, cents) VALUES (?, ?, ?, ?)", [
    newId(),
    ottawaDay(),
    what,
    cents,
  ]);
}

export async function spentToday(env: Env, like: string): Promise<number> {
  const r = await one<{ c: number }>(
    env.DB,
    "SELECT COALESCE(SUM(cents), 0) AS c FROM clip_spend WHERE day = ? AND what LIKE ?",
    [ottawaDay(), like],
  );
  return r?.c ?? 0;
}

export async function apifyToken(env: Env): Promise<string | null> {
  return (await getSecret(env, "apify_token")).value;
}

export async function xKeys(env: Env): Promise<XKeys | null> {
  const v = (await getSecret(env, "x_keys")).value;
  if (!v) return null;
  try {
    const k = JSON.parse(v) as XKeys;
    return k.apiKey && k.apiSecret && k.token && k.tokenSecret ? k : null;
  } catch {
    return null;
  }
}

async function members(f: Fetch): Promise<Map<string, Member>> {
  try {
    const res = await f("https://www.ourcommons.ca/members/en/search/xml");
    return res.ok ? membersFromXml(await res.text()) : new Map();
  } catch {
    return new Map();
  }
}

/** Today's headlines: Google News for Canadian politics and CBC Politics. */
export async function headlines(f: Fetch = fetch): Promise<string[]> {
  const feeds = [
    "https://news.google.com/rss/search?q=Canada+politics+when:1d&hl=en-CA&gl=CA&ceid=CA:en",
    "https://www.cbc.ca/webfeed/rss/rss-politics",
  ];
  const out: string[] = [];
  for (const u of feeds) {
    try {
      const res = await f(u, { headers: { "user-agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const xml = await res.text();
      for (const m of xml.matchAll(
        /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g,
      ))
        out.push(
          (m[1] ?? "")
            .replace(/&amp;/g, "&")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/ - [^-]+$/, "")
            .trim(),
        );
    } catch {}
  }
  return [...new Set(out)].slice(0, 60);
}

function recordContext() {
  const pieces = catalog()
    .filter((i) => ["essay", "brief", "theory", "report", "proposal"].includes(i.type))
    .map((i) => ({ route: i.route, title: i.title, tags: i.tags }));
  return recordTerms(pieces);
}

async function keepMoments(env: Env, sourceId: string, day: string, ms: Moment[]): Promise<number> {
  const top = ms.slice(0, KEEP_PER_SOURCE);
  for (const m of top) {
    await run(
      env.DB,
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        sourceId,
        day,
        m.start,
        m.end,
        m.speaker,
        m.party,
        m.text,
        m.quote,
        m.score,
        JSON.stringify(m.reasons),
        JSON.stringify(m.related),
        JSON.stringify(m.around ?? []),
      ],
    );
  }
  return top.length;
}

interface SourceRow {
  id: string;
  source: string;
  title: string;
  day: string;
  media_url: string | null;
  cues_key: string | null;
  status: string;
}

export interface WatchReport {
  lines: string[];
  picked?: string;
}

/** Steps 1 to 4. `judgeNow` runs the daily pick whatever the hour. */
export async function runClipWatch(
  env: Env,
  opts: { judgeNow?: boolean; f?: Fetch; now?: Date; ids?: string[] } = {},
): Promise<WatchReport> {
  const f = opts.f ?? fetch;
  const now = opts.now ?? new Date();
  const today = ottawaDay(now);
  const lines: string[] = [];
  const ctx = { record: recordContext(), news: headlineTerms(await headlines(f)) };
  lines.push(
    `${ctx.news.length} words from today's headlines; ${ctx.record.length} from this site's pieces.`,
  );

  // 1a. ParlVU
  try {
    const events = await listToday(f);
    for (const e of events) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'parlvu', ?, ?, ?)",
        [`parlvu:${e.id}`, e.title, ymd(e.date), eventUrl(e.id, e.date)],
      );
      // The front page's status ("Not Started", "In Progress", "Adjourned"),
      // so a meeting that has not begun is not opened.
      await run(env.DB, "UPDATE clip_sources SET note = ? WHERE id = ? AND status = 'seen'", [
        e.status,
        `parlvu:${e.id}`,
      ]);
    }
    lines.push(`ParlVU lists ${events.length} events today.`);
  } catch (err) {
    lines.push(`ParlVU list failed: ${(err as Error).message}`);
  }
  // Question Period gets its own recording ("Question Period for HoC Sitting
  // No. 180"), archived soon after it ends, while the full sitting is archived
  // only when the House rises. It is not always on the front page, so look at
  // the next few event numbers too.
  const max = await one<{ n: number }>(
    env.DB,
    "SELECT MAX(CAST(substr(id, 8) AS INTEGER)) AS n FROM clip_sources WHERE source = 'parlvu'",
  );
  if (max?.n) {
    for (let n = max.n + 1; n <= max.n + 10; n++) {
      const title = await peekTitle(String(n), f).catch(() => null);
      if (title)
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'parlvu', ?, ?, ?)",
          [`parlvu:${n}`, title, today, eventUrl(String(n))],
        );
    }
  }
  for (const id of opts.ids ?? [])
    if (/^\d+$/.test(id))
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'parlvu', ?, ?, ?)",
        [
          `parlvu:${id}`,
          (await peekTitle(id, f).catch(() => null)) ?? `ParlVU ${id}`,
          today,
          eventUrl(id),
        ],
      );
  const mps = await members(f);
  const waiting = await all<SourceRow>(
    env.DB,
    `SELECT * FROM clip_sources WHERE source = 'parlvu' AND status = 'seen'
     AND COALESCE(note, '') NOT IN ('Not Started', 'Cancelled', 'Postponed')
     ORDER BY CAST(substr(id, 8) AS INTEGER) DESC LIMIT 10`,
  );
  for (const s of waiting) {
    const id = s.id.slice("parlvu:".length);
    const rec = await fetchRecording(id, f).catch((e: Error) => ({ wait: e.message }));
    if ("wait" in rec) {
      if (s.day < ottawaDay(new Date(now.getTime() - 3 * 86400_000)))
        await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
          rec.wait,
          s.id,
        ]);
      continue;
    }
    const key = `clips/cues/${s.id.replace(":", "-")}.json`;
    await env.FILES.put(key, JSON.stringify(rec.cues), {
      httpMetadata: { contentType: "application/json" },
    });
    const kept = await keepMoments(env, s.id, rec.day, findMoments(rec.cues, ctx, mps));
    await run(
      env.DB,
      "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
      [rec.media, key, rec.title, `${rec.cues.length} caption lines, ${kept} moments kept`, s.id],
    );
    lines.push(`Read ${rec.title}: ${kept} moments kept.`);
  }

  // 1b. CPAC, through Apify
  const token = await apifyToken(env);
  if (!token) lines.push("CPAC skipped: no Apify token yet.");
  else {
    try {
      const ups = await listUploads(f);
      const recent = ups.filter(
        (u) => now.getTime() - Date.parse(u.published) < 36 * 3600_000 && isEnglish(u.title),
      );
      for (const u of recent)
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'cpac', ?, ?, ?)",
          [
            `cpac:${u.id}`,
            u.title,
            ottawaDay(new Date(u.published)),
            `https://www.youtube.com/watch?v=${u.id}`,
          ],
        );
      const doneToday = (await spentToday(env, "apify-transcript")) / COST.transcript;
      const room = Math.max(0, Math.min(CPAC_DAILY_TRANSCRIPTS - doneToday, 6));
      const budget = APIFY_DAILY_CENTS - (await spentToday(env, "apify-%"));
      const todo =
        room > 0 && budget > COST.transcript * 2
          ? await all<SourceRow>(
              env.DB,
              "SELECT * FROM clip_sources WHERE source = 'cpac' AND status = 'seen' ORDER BY seen_at DESC LIMIT ?",
              [room],
            )
          : [];
      if (todo.length) {
        const got = await transcripts(
          token,
          todo.map((s) => s.id.slice(5)),
          f,
        );
        await spend(env, "apify-transcript", COST.transcript * todo.length);
        for (const s of todo) {
          const cues = got.get(s.id.slice(5));
          if (!cues?.length) {
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'skipped', note = 'no English captions' WHERE id = ?",
              [s.id],
            );
            continue;
          }
          const grouped = groupCues(cues);
          const key = `clips/cues/${s.id.replace(":", "-")}.json`;
          await env.FILES.put(key, JSON.stringify(grouped), {
            httpMetadata: { contentType: "application/json" },
          });
          const kept = await keepMoments(env, s.id, s.day, findMoments(grouped, ctx, mps, 4));
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'read', cues_key = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
            [key, `${grouped.length} caption lines, ${kept} moments kept`, s.id],
          );
          lines.push(`Read CPAC: ${s.title}: ${kept} moments kept.`);
        }
      }
    } catch (err) {
      lines.push(`CPAC failed: ${(err as Error).message}`);
    }
  }

  // 2 and 3. The daily pick and its cut.
  const done = await one<{ day: string }>(
    env.DB,
    "SELECT day FROM clip_days WHERE day = ? AND moment_id IS NOT NULL",
    [today],
  );
  let picked: string | undefined;
  if (!done && (opts.judgeNow || ottawaHour(now) >= JUDGE_HOUR)) {
    const r = await pickToday(env, today, f);
    lines.push(r.line);
    picked = r.id;
    if (r.id) lines.push((await cutMoment(env, r.id, f)).line);
  }

  // 4. How posted clips did.
  const keys = await xKeys(env);
  if (keys) lines.push(await readBack(env, keys, f));
  return picked ? { lines, picked } : { lines };
}

interface MomentRow {
  id: string;
  source_id: string;
  day: string;
  start_s: number;
  end_s: number;
  speaker: string | null;
  party: string | null;
  text: string;
  quote: string | null;
  score: number;
  reasons: string;
  related: string;
  around: string;
  status: string;
  post: string | null;
  clip_key: string | null;
  clip_start: number | null;
  clip_end: number | null;
  public: number;
  x_id: string | null;
}

type Around = Array<{ t0: number; t1: number; text: string; speaker: string | null }>;

export async function pickToday(
  env: Env,
  today: string,
  f: Fetch = fetch,
): Promise<{ line: string; id?: string }> {
  const since = ottawaDay(new Date(Date.parse(`${today}T12:00:00Z`) - 86400_000));
  const rows = await all<MomentRow & { title: string; source: string }>(
    env.DB,
    `SELECT m.*, s.title, s.source FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.status = 'found' ORDER BY m.score DESC LIMIT 80`,
    [since],
  );
  const chosen: typeof rows = [];
  for (const r of rows) {
    if (chosen.length >= 25) break;
    if (chosen.filter((c) => c.source_id === r.source_id).length >= 10) continue;
    if (
      chosen.some((c) => c.source_id === r.source_id && r.start_s < c.end_s && c.start_s < r.end_s)
    )
      continue;
    // The same words from the full sitting and from its Question Period recording.
    if (r.quote && chosen.some((c) => c.quote === r.quote)) continue;
    chosen.push(r);
  }
  if (!chosen.length) {
    await run(env.DB, "INSERT OR REPLACE INTO clip_days (day, note) VALUES (?, ?)", [
      today,
      "No moments found today.",
    ]);
    return { line: "No moments to choose from today." };
  }
  const cands: Candidate[] = chosen.map((r) => {
    const around = JSON.parse(r.around || "[]") as Around;
    const base = around[0]?.t0 ?? r.start_s;
    return {
      id: r.id,
      source: r.source === "parlvu" ? "ParlVU" : "CPAC",
      sourceTitle: r.title,
      day: r.day,
      speaker: r.speaker,
      party: r.party,
      reasons: JSON.parse(r.reasons || "[]") as string[],
      sentences: around.map((s, i) => ({
        n: i + 1,
        at: s.t0 - base,
        text: `${s.speaker ? `(${s.speaker}) ` : ""}${s.text}`,
      })),
      before: "",
      after: "",
      related: JSON.parse(r.related || "[]") as Array<{ route: string; title: string }>,
    };
  });
  const past = (
    await all<
      MomentRow & {
        x_views: number | null;
        x_reposts: number | null;
        x_replies: number | null;
        x_likes: number | null;
      }
    >(env.DB, "SELECT * FROM clip_moments WHERE x_id IS NOT NULL ORDER BY day DESC LIMIT 30")
  ).map(
    (p): PastClip => ({
      day: p.day,
      speaker: p.speaker,
      quote: p.quote ?? "",
      views: p.x_views,
      reposts: p.x_reposts,
      replies: p.x_replies,
      likes: p.x_likes,
    }),
  );
  await loadStoredKey(env, true);
  const res = await judge(env, cands, await headlines(f), past, f);
  if ("error" in res) return { line: `The daily pick failed: ${res.error}` };
  await spend(env, "claude", res.cents);
  const { pick } = res;
  const row = chosen.find((c) => c.id === pick.id);
  const around = JSON.parse(row?.around || "[]") as Around;
  const a = around[pick.first - 1];
  const b = around[pick.last - 1];
  if (!row || !a || !b) return { line: "The daily pick named sentences that are not there." };
  await run(
    env.DB,
    `UPDATE clip_moments SET status = 'chosen', start_s = ?, end_s = ?, speaker = COALESCE(NULLIF(?, ''), speaker), post = ?, why = ?, risk = ?, context = ?,
     text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [
      a.t0,
      b.t1,
      pick.speaker,
      pick.post,
      pick.why,
      pick.risk,
      pick.context,
      around
        .slice(pick.first - 1, pick.last)
        .map((s) => s.text)
        .join(" "),
      pick.id,
    ],
  );
  await run(
    env.DB,
    "INSERT OR REPLACE INTO clip_days (day, moment_id, ranking, note) VALUES (?, ?, ?, ?)",
    [
      today,
      pick.id,
      JSON.stringify(pick.ranking),
      `Chosen from ${cands.length} candidates; Claude cost ${res.cents.toFixed(1)} cents.`,
    ],
  );
  return { line: `Chosen from ${cands.length}: ${pick.post}`, id: pick.id };
}

async function video(env: Env, path: string, body: unknown, f: Fetch): Promise<Response> {
  if (!env.VIDEO_INTERNAL_TOKEN) throw new Error("the video Worker's token is not set");
  const init = {
    method: "POST",
    headers: { "content-type": "application/json", "x-internal-token": env.VIDEO_INTERNAL_TOKEN },
    body: JSON.stringify(body),
  };
  if (env.VIDEO) return env.VIDEO.fetch(new Request(`https://video${path}`, init));
  if (!env.VIDEO_BASE) throw new Error("the video Worker is not configured");
  return f(`${env.VIDEO_BASE}${path}`, init);
}

/** Whisper's word timings for an MP3 (Workers AI). */
async function whisperWords(env: Env, mp3: ArrayBuffer): Promise<Word[]> {
  const out = (await env.AI.run(
    "@cf/openai/whisper" as never,
    { audio: [...new Uint8Array(mp3)] } as never,
  )) as {
    words?: Word[];
  };
  return out.words ?? [];
}

/** Caption lines for the burn-in: the official words, moved by the lag,
 *  without bracketed marks or the Speaker's labels. */
export function burnCues(cues: Cue[], from: number, to: number, lag: number, start: number) {
  const inside = cues.filter((c) => c.t >= from - 0.5 && c.t <= to + 0.5);
  return inside
    .map((c, i) => {
      const next = inside[i + 1];
      const text = stripMarks(
        c.text
          .replace(/>>/g, " ")
          .trim()
          .replace(/^(The Speaker|The Chair):\s*/i, ""),
      );
      const t0 = c.t - lag - start;
      const t1 = Math.min((next?.t ?? c.end + 1.5) - lag - start, t0 + 6);
      return { t0: Math.max(0, t0), t1: Math.max(t0 + 0.6, t1), text };
    })
    .filter((c) => c.text);
}

export async function cutMoment(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ line: string; ok: boolean }> {
  const m = await one<MomentRow>(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [id]);
  if (!m) return { line: "No such moment.", ok: false };
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [m.source_id]);
  if (!s?.cues_key) return { line: "Its recording has no captions stored.", ok: false };
  const fail = async (why: string) => {
    await run(
      env.DB,
      "UPDATE clip_moments SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [why, id],
    );
    return { line: `Cutting failed: ${why}`, ok: false };
  };
  try {
    let media = s.media_url;
    if (!media && s.source === "cpac") {
      const token = await apifyToken(env);
      if (!token) return fail("no Apify token to download the CPAC video");
      if ((await spentToday(env, "apify-%")) >= APIFY_DAILY_CENTS)
        return fail("today's Apify cap is spent");
      const d = await download(token, s.id.slice(5), f);
      await spend(env, "apify-video", d.minutes * COST.minute720);
      media = d.url;
      await run(env.DB, "UPDATE clip_sources SET media_url = ? WHERE id = ?", [media, s.id]);
    }
    if (!media) return fail("no recording address");
    const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
    // ParlVU's live captions trail the speech; YouTube's are already timed.
    let lag = 0;
    let first: number | null = null;
    let last: number | null = null;
    if (s.source === "parlvu") {
      const from = Math.max(0, m.start_s - 14);
      const aud = await video(
        env,
        "/clip/audio",
        { url: media, start_s: from, duration_s: m.end_s - from + 3 },
        f,
      );
      if (aud.ok) {
        const words = await whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[]);
        lag = captionLag(
          cues.filter((c) => c.t >= m.start_s - 2 && c.t <= m.end_s),
          words,
          from,
        ).lag;
        const sentences = m.text.split(/(?<=[.?!])\s+/);
        // The captions' first and last lines of the moment, found among the spoken words.
        const firstCue = cues.find((c) => c.t >= m.start_s - 0.5);
        const lastCue = [...cues].reverse().find((c) => c.t <= m.end_s + 0.5);
        first = spokenAt(sentences[0] ?? "", words, from, firstCue?.t ?? m.start_s);
        // The lag where the clip starts, for the burned captions.
        if (first !== null && firstCue) lag = Math.max(0, Math.min(10, firstCue.t - first));
        last = spokenAt(
          sentences[sentences.length - 1] ?? "",
          words,
          from,
          lastCue?.t ?? m.end_s,
          true,
        );
      } else lag = 4.5;
    }
    // A second of air before the first word and after the last.
    const start = Math.max(0, (first ?? m.start_s - lag) - 1.1);
    const end = (last ?? m.end_s - lag) + 1.2;
    const dur = Math.min(140, end - start);
    const res = await video(
      env,
      "/clip",
      {
        url: media,
        start_s: start,
        duration_s: dur,
        cues: burnCues(cues, m.start_s, m.end_s, lag, start),
      },
      f,
    );
    if (!res.ok)
      return fail(`the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const mp4 = await res.arrayBuffer();
    const key = `clips/${id}.mp4`;
    await env.FILES.put(key, mp4, { httpMetadata: { contentType: "video/mp4" } });
    // The poster: a frame two seconds in, for the page and its share card.
    const frame = await video(env, "/clip/frame", { url: media, at_s: start + 2 }, f).catch(
      () => null,
    );
    if (frame?.ok)
      await env.FILES.put(`clips/${id}.jpg`, await frame.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    await run(
      env.DB,
      `UPDATE clip_moments SET status = 'cut', public = 1, clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?, lag_s = ?,
       error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [key, mp4.byteLength, start, start + dur, lag, id],
    );
    return {
      line: `Cut ${dur.toFixed(0)} seconds (captions moved ${lag.toFixed(1)} s).`,
      ok: true,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

async function readBack(env: Env, keys: XKeys, f: Fetch): Promise<string> {
  const rows = await all<{ id: string; x_id: string }>(
    env.DB,
    `SELECT id, x_id FROM clip_moments WHERE x_id IS NOT NULL AND day >= date('now', '-7 day')
     AND (x_checked_at IS NULL OR x_checked_at < datetime('now', '-20 hour'))`,
  );
  if (!rows.length) return "No posted clips to read back.";
  const got = await metrics(
    keys,
    rows.map((r) => r.x_id),
    f,
  );
  await spend(env, "x-read", 0.5);
  for (const r of rows) {
    const m = got.get(r.x_id);
    if (!m) continue;
    await run(
      env.DB,
      "UPDATE clip_moments SET x_views = ?, x_reposts = ?, x_replies = ?, x_likes = ?, x_checked_at = CURRENT_TIMESTAMP WHERE id = ?",
      [m.views, m.reposts, m.replies, m.likes, r.id],
    );
  }
  return `Read back ${got.size} posted clips from X.`;
}

export { PARLVU };
