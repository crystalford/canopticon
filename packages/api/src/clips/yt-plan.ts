// What goes to which YouTube channel, and in what order (2026-12-29, the
// author: "I want to be posting constantly now … the high bar being the primary
// channel, the lower bar being the lower channel, and never posting duplicates
// to either of the channels. However, we can post the short versions and the
// long versions").
//
//  - Every video goes to one channel. The first takes what he or Claude put
//    together (a compilation, his own videos) and a clip of good quality that
//    has a listed name in it (main-channel.ts) or is on the day's big story. The
//    second takes the rest.
//  - Three minutes or less with a vertical is a Short; anything longer goes up
//    wide, as an ordinary video.
//  - Two videos of the same moment never both go up in the same form. The full
//    one and a Short of it may, and then on the same channel.
//  - The Short version of a longer video (short-version.ts) goes up after it,
//    on the channel it went to.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { MAIN_QUALITY_MIN, bigPlayer, speakersOf } from "./main-channel";
import { isFresh, laneOrder, schedule } from "./rhythm";
import { fitsShort } from "./short-fit";
import { type LaneCand, type LanePast, type Span, arrange, repeats, spansOf } from "./spread";

export type Ch = 1 | 2;
export type Form = "short" | "video";

/** YouTube posts by itself, whatever the other networks do. */
const KEY = "clips_youtube_auto";
export const youtubeAuto = async (env: Env): Promise<boolean> =>
  (await getSecret(env, KEY).catch(() => ({ value: null }))).value === "on";
export const setYoutubeAuto = async (env: Env, on: boolean): Promise<void> => {
  if (on) await putSecret(env, KEY, "on", "on");
  else await dropSecret(env, KEY);
};

/** Put together here, not cut from one recording: they have no score. */
export const MADE = ["montage", "essay", "commentary"];

/** Quality and timing together: the first channel takes one this strong whoever
 *  is in it. By the listed names alone it had one clip waiting and the second
 *  channel twelve (2026-12-29). */
export const BIG_MIN = 8;

/** What a video put together here counts as in the line: past any clip's
 *  quality and timing together. */
export const MADE_SCORE = 20;

export interface YtRow {
  id: string;
  day: string;
  kind: string | null;
  lead: number;
  headline: string | null;
  story: string | null;
  quality: number | null;
  /** Quality and timing together. */
  score: number | null;
  source_id: string;
  start_s: number;
  end_s: number;
  segments: string | null;
  vertical_key: string | null;
  vertical_s: number | null;
  clip_start: number | null;
  clip_end: number | null;
  cut_at: string | null;
  turns: string | null;
  buffer_sent: string | null;
  youtube_manual_at: string | null;
  /** The footage in one put together here, turn by turn. */
  used?: Span[];
}

export type YtCand = LaneCand & {
  day: string;
  headline: string | null;
  lead: number;
  post_score: number | null;
  fresh: boolean;
  form: Form;
  /** The longer video this is the Short of. */
  of?: string;
};

const formOf = (r: YtRow): Form => (r.vertical_key && fitsShort(r) ? "short" : "video");

/** Where a video is on YouTube already, as this site knows it. */
export function onYouTube(
  r: Pick<YtRow, "buffer_sent" | "youtube_manual_at">,
): Array<{ ch: Ch; at: number; form: Form | null }> {
  const out: Array<{ ch: Ch; at: number; form: Form | null }> = [];
  try {
    for (const e of JSON.parse(r.buffer_sent || "[]") as Array<{
      service?: string;
      at?: string;
      short?: boolean;
    }>)
      if (e.service === "youtube" || e.service === "youtube2")
        out.push({
          ch: e.service === "youtube" ? 1 : 2,
          at: e.at ? Date.parse(e.at) || 0 : 0,
          form: e.short === undefined ? null : e.short ? "short" : "video",
        });
  } catch {}
  if (r.youtube_manual_at && !out.length)
    out.push({ ch: 1, at: Date.parse(`${r.youtube_manual_at.replace(" ", "T")}Z`), form: null });
  return out;
}

/** The first channel's, by what it is and how good it is. Pure. */
export function strong(r: YtRow, names: string[], min: number): boolean {
  if (MADE.includes(r.kind ?? "")) return true;
  if ((r.quality ?? 0) < MAIN_QUALITY_MIN || (r.score ?? 0) < min) return false;
  return (
    // On the day's big story, whoever is speaking.
    (r.score ?? 0) >= BIG_MIN || bigPlayer(names, r.headline, ...speakersOf(r.turns)) !== null
  );
}

/** Every waiting video on its one channel, in order. Pure. */
export function split(
  waiting: YtRow[],
  sent: YtRow[],
  o: {
    names: string[];
    mins: Record<Ch, number>;
    /** A Short version's id, and the longer video it is of. */
    shortOf: Map<string, string>;
    /** Channels that take nothing: the other has everything. */
    off: Ch[];
    now: number;
    today: string;
    yesterday: string;
    /** Filled with each one held as a repeat, and the video it repeats. */
    held?: Map<string, string>;
  },
): Record<Ch, YtCand[]> {
  const out: Record<Ch, YtCand[]> = { 1: [], 2: [] };
  const taken: Array<{
    id: string;
    spans: Span[];
    used: Span[] | undefined;
    form: Form | null;
    ch: Ch;
    up: boolean;
  }> = [];
  const chOf = new Map<string, Ch>();
  for (const r of sent)
    for (const p of onYouTube(r)) {
      taken.push({
        id: r.id,
        spans: spansOf(r),
        used: r.used,
        form: p.form ?? formOf(r),
        ch: p.ch,
        up: true,
      });
      chOf.set(r.id, p.ch);
    }
  const cand = (r: YtRow): YtCand => ({
    id: r.id,
    day: r.day,
    headline: r.headline,
    story: r.story,
    lead: r.lead,
    // One put together here goes ahead of a clip, whatever it was graded.
    post_score: MADE.includes(r.kind ?? "") ? Math.max(r.score ?? 0, MADE_SCORE) : r.score,
    fresh: isFresh(r, o.today, o.yesterday, o.now),
    form: formOf(r),
    ...(o.shortOf.has(r.id) ? { of: o.shortOf.get(r.id) as string } : {}),
    // Repeats are settled here, across both channels.
    spans: [],
  });
  const rows = new Map(waiting.map((r) => [r.id, r]));
  for (const c of laneOrder(waiting.map(cand), (x) => x.post_score, o.today)) {
    const r = rows.get(c.id) as YtRow;
    if (c.of) continue;
    let ch: Ch = strong(r, o.names, o.mins[1]) ? 1 : 2;
    if (ch === 2 && (r.score ?? 0) < o.mins[2]) continue;
    const spans = spansOf(r);
    // Two put together here are compared by the footage in them. One and a clip
    // it uses are not: the clip is worth seeing whole.
    const same = taken.filter((t) =>
      r.used && t.used ? repeats(r.used, t.used) : repeats(spans, t.spans),
    );
    const again = same.find((t) => t.form === c.form);
    if (again) {
      // A second edit of a film that is up stays off, and its Short may go
      // where that film is (2026-12-29, two edits of one Havana film).
      if (again.up) chOf.set(r.id, again.ch);
      o.held?.set(r.id, again.id);
      continue;
    }
    if (same[0]) ch = same[0].ch;
    else if (o.off.includes(ch)) ch = ch === 1 ? 2 : 1;
    taken.push({ id: r.id, spans, used: r.used, form: c.form, ch, up: false });
    out[ch].push(c);
  }
  // Each Short version, after the longer one is up and where it is.
  const shorts = [...rows.values()].filter((r) => o.shortOf.has(r.id)).map(cand);
  for (const c of shorts) {
    const ch = chOf.get(c.of as string);
    if (ch) out[ch].push(c);
  }
  if (shorts.length)
    for (const ch of [1, 2] as const) out[ch] = laneOrder(out[ch], (x) => x.post_score, o.today);
  return out;
}

/** The footage in each film put together here, by the finished film's id. */
async function footageUsed(env: Env): Promise<Map<string, Span[]>> {
  const { planOf } = await import("./stack");
  const { laidOut } = await import("./turns");
  const rows = await all<{ out_id: string; plan: string }>(
    env.DB,
    `SELECT * FROM clip_commentaries WHERE kind = 'stack' AND out_id IS NOT NULL
       AND created_at >= datetime('now', '-60 days')`,
  ).catch(() => []);
  const out = new Map<string, Span[]>();
  for (const r of rows) {
    try {
      const spans = laidOut(planOf(r as never)).plan.shots.flatMap((s) => {
        const x = s as { src?: string; from?: number; to?: number };
        return x.src && typeof x.from === "number" && typeof x.to === "number"
          ? [{ source: x.src, from: x.from, to: x.to }]
          : [];
      });
      if (spans.length) out.set(r.out_id, spans);
    } catch {
      // One that cannot be read is compared as it was before.
    }
  }
  return out;
}

/** The longer video each Short version is of, by the finished videos' ids. */
export async function shortVersions(env: Env): Promise<Map<string, string>> {
  const rows = await all<{ id: string; of: string }>(
    env.DB,
    `SELECT s.out_id AS id, p.out_id AS of FROM clip_commentaries s
     JOIN clip_commentaries p ON p.id = json_extract(s.plan, '$.short_of')
     WHERE s.kind = 'stack' AND s.plan LIKE '%"short_of"%' AND s.out_id IS NOT NULL AND p.out_id IS NOT NULL`,
  ).catch(() => []);
  return new Map(rows.map((r) => [r.id, r.of]));
}

/** What there is of each longer video for YouTube Shorts, by the longer one's
 *  id: the Short's own id and seconds, or null while it is being made. */
export async function shortFiles(
  env: Env,
): Promise<Map<string, { id: string; seconds: number; at: string } | null>> {
  const rows = await all<{
    of: string;
    id: string | null;
    status: string;
    key: string | null;
    s: number | null;
    at: string | null;
  }>(
    env.DB,
    `SELECT p.out_id AS of, m.id AS id, s.status AS status, m.vertical_key AS key,
       COALESCE(m.vertical_s, m.clip_end - m.clip_start) AS s, m.updated_at AS at
     FROM clip_commentaries s
     JOIN clip_commentaries p ON p.id = json_extract(s.plan, '$.short_of')
     LEFT JOIN clip_moments m ON m.id = s.out_id
     WHERE s.kind = 'stack' AND s.plan LIKE '%"short_of"%' AND p.out_id IS NOT NULL
     ORDER BY s.created_at`,
  ).catch(() => []);
  const out = new Map<string, { id: string; seconds: number; at: string } | null>();
  for (const r of rows)
    if (r.status === "done" && r.id && r.key)
      out.set(r.of, { id: r.id, seconds: r.s ?? 0, at: r.at ?? "" });
    else if (r.status === "rendering") out.set(r.of, null);
  return out;
}

/** Both channels' lines, and what has gone to each. */
export async function ytLines(
  env: Env,
  now = new Date(),
): Promise<{
  lines: Record<Ch, YtCand[]>;
  past: Record<Ch, LanePast[]>;
  held: Array<{ id: string; headline: string | null; like: string | null }>;
}> {
  const { HELD, keptSql, ottawaDay } = await import("./queue");
  const { paces } = await import("./drip");
  const { mainNames } = await import("./main-channel");
  const cols = `m.id, m.day, m.kind, COALESCE(m.lead, 0) AS lead, m.headline, m.story, m.post_score AS quality,
    m.post_score + COALESCE(m.post_timing, 0) AS score, m.source_id, m.start_s, m.end_s, m.segments, m.vertical_key,
    m.vertical_s, m.clip_start, m.clip_end, m.cut_at, m.turns, m.buffer_sent, m.youtube_manual_at`;
  const shortOf = await shortVersions(env);
  const ids = [...shortOf.keys()].filter((x) => /^[a-f0-9]{16}$/.test(x));
  const isShort = ids.length ? `m.id IN (${ids.map((x) => `'${x}'`).join(", ")})` : "0";
  const kept = keptSql(now).replace(
    "COALESCE(cut_at, created_at)",
    "COALESCE(m.cut_at, m.created_at)",
  );
  const [waiting, sent, bad, names, p, used] = await Promise.all([
    all<YtRow>(
      env.DB,
      `SELECT ${cols} FROM clip_moments m
       WHERE m.status = 'cut' AND m.clip_key IS NOT NULL AND (m.public = 1 OR ${isShort})
         AND m.source_id NOT LIKE 'kick%' AND COALESCE(m.x_queue_at, '') != ? AND ${kept}
         AND COALESCE(m.kind, 'clip') NOT IN ('supercut', 'week', 'practice', 'package', 'whole')
         AND (m.post_score IS NOT NULL OR m.kind IN (${MADE.map((k) => `'${k}'`).join(", ")}))
         AND COALESCE(m.buffer_sent, '') NOT LIKE '%"youtube%' AND m.youtube_manual_at IS NULL
       ORDER BY m.day DESC LIMIT 200`,
      [HELD],
    ).catch(() => []),
    all<YtRow>(
      env.DB,
      `SELECT ${cols} FROM clip_moments m
       WHERE (m.buffer_sent LIKE '%"youtube%' OR m.youtube_manual_at IS NOT NULL)
         AND COALESCE(m.cut_at, m.created_at) >= datetime('now', '-60 days')
       ORDER BY m.day DESC LIMIT 600`,
    ).catch(() => []),
    // One YouTube would not take is left for half a day.
    all<{ target: string }>(
      env.DB,
      "SELECT target FROM admin_jobs WHERE kind = 'youtube' AND status = 'failed' AND created_at > datetime('now', '-12 hours')",
    ).catch(() => []),
    mainNames(env),
    paces(env),
    footageUsed(env),
  ]);
  for (const r of [...waiting, ...sent]) {
    const u = used.get(r.id);
    if (u) r.used = u;
  }
  const failed = new Set(bad.map((b) => b.target));
  // The parent must be public for its Short version to follow it, and it is: it
  // is on a channel already.
  const repeated = new Map<string, string>();
  const lines = split(
    waiting.filter((r) => !failed.has(r.id)),
    sent,
    {
      names,
      mins: { 1: p.youtube.min, 2: p.youtube2.min },
      shortOf,
      off: [...(p.youtube.perDay ? [] : [1 as Ch]), ...(p.youtube2.perDay ? [] : [2 as Ch])],
      now: now.getTime(),
      today: ottawaDay(now),
      yesterday: ottawaDay(new Date(now.getTime() - 86400_000)),
      held: repeated,
    },
  );
  const past: Record<Ch, LanePast[]> = { 1: [], 2: [] };
  for (const r of sent)
    for (const x of onYouTube(r)) past[x.ch].push({ story: r.story, spans: [], at: x.at });
  const named = new Map([...waiting, ...sent].map((r) => [r.id, r.headline]));
  const held = [...repeated].map(([id, of]) => ({
    id,
    headline: named.get(id) ?? null,
    like: named.get(of) ?? null,
  }));
  return { lines, past, held };
}

export interface YtNext {
  id: string;
  headline: string | null;
  form: Form;
  /** The Short of a longer video. */
  part: boolean;
  at: string | null;
}
export interface YtBoard {
  on: boolean;
  channels: Array<{
    ch: Ch;
    perDay: number;
    from: string;
    until: string;
    today: number;
    waiting: number;
    next: YtNext[];
  }>;
  /** Kept off as mostly the same footage as another, named. */
  held: Array<{ id: string; headline: string | null; like: string | null }>;
}

/** What goes up on each channel over the next days, and when: an estimate, as
 *  a new cut can come ahead. */
export async function ytBoard(env: Env, now = new Date()): Promise<YtBoard> {
  const { GAP_SLACK_MIN, ottawaAt, ottawaDay, withWaves } = await import("./queue");
  const { paces } = await import("./drip");
  const [on, y, p] = await Promise.all([youtubeAuto(env), ytLines(env, now), paces(env)]);
  const channels = await Promise.all(
    ([1, 2] as const).map(async (ch) => {
      const pace = ch === 1 ? p.youtube : p.youtube2;
      const midnight = ottawaAt(ottawaDay(now), "00:00").getTime();
      const past = [...y.past[ch]];
      const today = past.filter((x) => x.at >= midnight).length;
      let left = await withWaves(env, y.lines[ch], now);
      const next: YtNext[] = [];
      for (let d = 0; d < 4 && left.length && pace.perDay; d++) {
        const day = ottawaDay(new Date(now.getTime() + d * 86400_000));
        const n = d ? 0 : today;
        const start = ottawaAt(day, "00:00").getTime();
        const { order, later } = arrange(left, past, start, Math.max(0, pace.perDay - n));
        const times = schedule(
          order,
          later,
          {
            cap: pace.perDay,
            gapMin: pace.gapMin,
            postedToday: n,
            last: past.length ? Math.max(...past.map((x) => x.at)) : null,
            now: now.getTime(),
            from: ottawaAt(day, pace.from).getTime(),
            until: ottawaAt(day, pace.until).getTime(),
          },
          GAP_SLACK_MIN,
        );
        const go = order.filter((c) => times.get(c.id));
        for (const c of go) {
          const at = times.get(c.id) as number;
          next.push({
            id: c.id,
            headline: c.headline,
            form: c.form,
            part: !!c.of,
            at: new Date(at).toISOString(),
          });
          past.push({ story: c.story, spans: [], at });
        }
        left = left.filter((c) => !go.includes(c));
      }
      return {
        ch,
        perDay: pace.perDay,
        from: pace.from,
        until: pace.until,
        today,
        waiting: y.lines[ch].length,
        next,
      };
    }),
  );
  return { on, channels, held: y.held };
}
