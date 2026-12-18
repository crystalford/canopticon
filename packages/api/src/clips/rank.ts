// Ranking by what travelled (2026-12-18, the author: "a lot of these are like
// a rating of 7+2 for timing.. so i'm just not sure if that's the best way …
// create a better algorithm by learning from the best", then "go ahead" on
// learning from our own results).
//
// Measured that evening on the posts of the two weeks before: YouTube views
// did not follow the editor's score (a typical 427 for a 6, 251 for a 7, 281
// for an 8) or the timing points (311 with none, 312 with two); TikTok's 8s
// stood out but its 7s did worse than its 6s. What did separate: a known name
// in a clash, opening on the jab, and length.
//
// So each cut is described by a few things that can be checked, and each
// platform's results teach what each is worth:
//   tier   the main channel's big names (main-channel.ts), else someone whose
//          office is named, else anyone
//   clash  two sides going at each other in the cut (the editor marks it)
//   opens  the first sentence is the jab, charge, figure or question (same)
//   len    short, a minute, long, very long
//   src    Parliament, CPAC, the news channels, US government, other
// Each effect is fitted on a platform's own results (views against its
// typical clip, uploads never shown to anyone left out: predict.ts `measure`),
// shrunk toward nothing by how few clips stand behind it. The model orders a
// network's line only while it ranks past clips better than the editor's
// score does (leave one out, Spearman); otherwise the score orders it. The
// score still decides what may post at all (each network's bar).
//
// One post in EXPLORE_EVERY on a network is a clip from further down its
// line, so the model keeps seeing clips it would not have picked; those picks
// are kept in `explored` and their results shown beside the rest.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { type HistRow, lenOf, measure, spearman } from "./predict";

export type Platform = "tiktok" | "youtube";
export type RankFeats = Record<"tier" | "clash" | "opens" | "len" | "src", string>;
export const RANK_KEYS: Array<keyof RankFeats> = ["tier", "clash", "opens", "len", "src"];

/** Results needed on a platform before its model may order a line. */
export const MIN_RANK_HISTORY = 25;
/** How far the model must out-rank the score to take over. */
export const RANK_MARGIN = 0.05;
/** As if this many typical clips stood beside the measured ones. */
export const RANK_SHRINK = 4;
/** One post in this many is an exploration pick. */
export const EXPLORE_EVERY = 4;
/** An exploration pick comes from below this many at the top of the line. */
export const EXPLORE_BELOW = 3;

/** Which platform's results teach a network's order: YouTube for both
 *  channels, TikTok (the short-video feed with the most posts measured) for
 *  the rest. */
export const platformOf = (net: string): Platform =>
  net === "youtube" || net === "youtube2" ? "youtube" : "tiktok";

const OFFICE =
  /\b(prime minister|minister|premier|leader|senator|secretary|president|governor|mayor|chair(?:man|woman)?|ambassador|director|commissioner|speaker|house leader|mp)\b/i;

export function srcGroup(src: string | null | undefined): string {
  const s = (src ?? "").toLowerCase();
  if (s === "parlvu" || s === "senvu") return "parliament";
  if (s === "cpac") return "cpac";
  if (s === "cbc" || s === "ctv" || s === "global") return "news";
  if (["wh", "state", "ussen", "fed", "dvids", "nasa"].includes(s)) return "us";
  return "other";
}

export interface RankRow {
  id: string;
  headline: string | null;
  speaker?: string | null;
  turns?: string | null;
  src?: string | null;
  secs?: number | null;
  f_clash?: number | null;
  f_open?: number | null;
  post_score?: number | null;
}

const flag = (v: number | null | undefined) => (v === 1 ? "yes" : v === 0 ? "no" : "?");

/** What the ranking reads of a cut. Pure. */
export function rankFeats(
  r: RankRow,
  bigNames: string[],
  big: (names: string[], ...t: Array<string | null | undefined>) => string | null,
  speakers: string[],
): RankFeats {
  const who = [r.speaker, ...speakers].filter(Boolean).join("\n");
  const tier = big(bigNames, r.headline, ...speakers)
    ? "big name"
    : OFFICE.test(`${who}\n${r.headline ?? ""}`)
      ? "in office"
      : "anyone";
  return {
    tier,
    clash: flag(r.f_clash),
    opens: flag(r.f_open),
    len: lenOf(r.secs),
    src: srcGroup(r.src),
  };
}

type Effects = Partial<Record<keyof RankFeats, Map<string, { e: number; n: number }>>>;

/** Additive effects by backfitting, each shrunk. Pure. */
export function fitRank(
  rows: Array<{ f: RankFeats; y: number }>,
  keys = RANK_KEYS,
  shrink = RANK_SHRINK,
  rounds = 6,
): Effects {
  const eff: Effects = {};
  const part = (k: keyof RankFeats, f: RankFeats) => eff[k]?.get(f[k])?.e ?? 0;
  for (let i = 0; i < rounds; i++)
    for (const k of keys) {
      const sums = new Map<string, { s: number; n: number }>();
      for (const r of rows) {
        const rest = r.y - keys.filter((j) => j !== k).reduce((a, j) => a + part(j, r.f), 0);
        const cur = sums.get(r.f[k]) ?? { s: 0, n: 0 };
        cur.s += rest;
        cur.n += 1;
        sums.set(r.f[k], cur);
      }
      eff[k] = new Map([...sums].map(([v, x]) => [v, { e: x.s / (x.n + shrink), n: x.n }]));
    }
  return eff;
}

export const forecastRank = (eff: Effects, f: RankFeats, keys = RANK_KEYS) =>
  keys.reduce((a, k) => a + (eff[k]?.get(f[k])?.e ?? 0), 0);

export interface PlatformModel {
  platform: Platform;
  n: number;
  /** How well the model ranks clips it was not fitted on. */
  rho: number | null;
  /** How well the editor's score ranks the same clips. */
  scoreRho: number | null;
  inCharge: boolean;
  effects: Effects;
}

/** One platform's model from its measured clips. Pure. */
export function buildPlatform(
  platform: Platform,
  rows: Array<{ f: RankFeats; y: number; score: number | null }>,
): PlatformModel {
  const n = rows.length;
  const effects = fitRank(rows);
  if (n < MIN_RANK_HISTORY)
    return { platform, n, rho: null, scoreRho: null, inCharge: false, effects };
  const pred = rows.map((_, i) =>
    forecastRank(
      fitRank(
        rows.filter((__, j) => j !== i),
        RANK_KEYS,
        RANK_SHRINK,
        4,
      ),
      (rows[i] as { f: RankFeats }).f,
    ),
  );
  const ys = rows.map((r) => r.y);
  const rho = spearman(pred, ys);
  const scoreRho = spearman(
    rows.map((r) => r.score ?? 0),
    ys,
  );
  return {
    platform,
    n,
    rho,
    scoreRho,
    inCharge: rho !== null && rho > 0 && rho >= (scoreRho ?? 0) + RANK_MARGIN,
    effects,
  };
}

export interface RankModel {
  at: number;
  bigNames: string[];
  tiktok: PlatformModel;
  youtube: PlatformModel;
}

interface HistRankRow extends HistRow, RankRow {
  turns: string | null;
}

const COLS = `m.id, m.headline, m.story, m.speaker, m.turns, s.source AS src, COALESCE(m.kind, 'clip') AS kind,
  m.post_score, (m.clip_end - m.clip_start) AS secs, m.net_stats, m.buffer_sent, m.yt_views, m.f_clash, m.f_open`;

/** The model from rows already read. Pure. */
export async function modelFrom(
  rows: HistRankRow[],
  bigNames: string[],
  now: number,
): Promise<RankModel> {
  const { bigPlayer, speakersOf } = await import("./main-channel");
  const by = measure(rows, now);
  const sets: Record<Platform, Array<{ f: RankFeats; y: number; score: number | null }>> = {
    tiktok: [],
    youtube: [],
  };
  for (const r of rows) {
    const ps = by.get(r.id);
    if (!ps?.length) continue;
    const f = rankFeats(r, bigNames, bigPlayer, speakersOf(r.turns));
    for (const p of ps)
      sets[p.net].push({ f, y: Math.log10(p.times), score: r.post_score ?? null });
  }
  return {
    at: now,
    bigNames,
    tiktok: buildPlatform("tiktok", sets.tiktok),
    youtube: buildPlatform("youtube", sets.youtube),
  };
}

let cache: RankModel | null = null;

/** The model, fitted from the last 30 days at most every half hour per
 *  isolate. */
export async function rankModel(env: Env, now = Date.now(), fresh = false): Promise<RankModel> {
  if (!fresh && cache && now - cache.at < 30 * 60_000) return cache;
  const rows = await all<HistRankRow>(
    env.DB,
    `SELECT ${COLS} FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
      WHERE m.day >= date('now', '-30 day') AND m.buffer_sent IS NOT NULL
        AND COALESCE(m.kind, 'clip') NOT IN ('week', 'practice')`,
  ).catch(() => [] as HistRankRow[]);
  const { mainNames } = await import("./main-channel");
  cache = await modelFrom(rows, await mainNames(env).catch(() => []), now);
  return cache;
}

/** The value a network's line is ordered by: the forecast on the score's
 *  scale (7 for a typical clip, a point for each 26% more views, so today's
 *  news's one extra point still counts), or the score while the model has
 *  not earned the line. */
export function rankValue(
  m: RankModel,
  platform: Platform,
  r: RankRow,
  speakers: string[],
  big: (names: string[], ...t: Array<string | null | undefined>) => string | null,
): number {
  const pm = m[platform];
  if (!pm.inCharge) return r.post_score ?? 0;
  const fc = forecastRank(pm.effects, rankFeats(r, m.bigNames, big, speakers));
  return 7 + Math.max(-3, Math.min(3, fc * 10));
}

/** A line's values by id, for the lanes. */
export async function rankValues<T extends RankRow>(
  env: Env,
  net: string,
  rows: T[],
): Promise<Map<string, number>> {
  const m = await rankModel(env);
  const { bigPlayer, speakersOf } = await import("./main-channel");
  const p = platformOf(net);
  return new Map(
    rows.map((r) => [r.id, rankValue(m, p, r, speakersOf(r.turns ?? null), bigPlayer)]),
  );
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** On every EXPLORE_EVERY-th post of a network's day, a clip from below the
 *  top of its line, picked by the day, the network and the count; else null.
 *  Never while a lead or a first-on clip waits at the top. Pure. */
export function explorePick<
  T extends { id: string; lead?: number | boolean | undefined; first?: boolean | undefined },
>(order: T[], postedToday: number, seed: string): T | null {
  if ((postedToday + 1) % EXPLORE_EVERY !== 0) return null;
  const top = order[0];
  if (!top || top.lead === 1 || top.lead === true || top.first) return null;
  const pool = order.slice(EXPLORE_BELOW);
  if (!pool.length) return null;
  return pool[hash(`${seed}:${postedToday}`) % pool.length] ?? null;
}

/** Notes a network on a cut as an exploration pick. */
export async function markExplored(env: Env, id: string, net: string): Promise<void> {
  await run(
    env.DB,
    "UPDATE clip_moments SET explored = TRIM(COALESCE(explored, '') || ',' || ?, ',') WHERE id = ?",
    [net, id],
  ).catch(() => {});
}

/** Marks a cut for ranking where the editor gave none (cuts made before 18
 *  December, and those planned another way): one small call, up to `limit`
 *  cuts of the last `days`, read from their opening words. */
export async function tagFeatures(
  env: Env,
  f: typeof fetch = fetch,
  days = 30,
  limit = 80,
): Promise<{ ok: boolean; line: string }> {
  const rows = await all<{
    id: string;
    kind: string | null;
    headline: string | null;
    dek: string | null;
    turns: string | null;
  }>(
    env.DB,
    `SELECT id, kind, headline, dek, turns FROM clip_moments
      WHERE status = 'cut' AND turns IS NOT NULL AND (f_clash IS NULL OR f_open IS NULL)
        AND day >= date('now', ?) AND COALESCE(kind, 'clip') NOT IN ('week', 'practice', 'supercut')
      ORDER BY (buffer_sent IS NOT NULL) DESC, day DESC LIMIT ?`,
    [`-${days} day`, limit],
  ).catch(() => []);
  if (!rows.length) return { ok: true, line: "Every recent cut is marked for ranking." };
  const { openingOf } = await import("./caught-on");
  const { callClaude } = await import("./judge");
  const { loadStoredKey } = await import("../write/stored-key");
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system:
        "You mark news video clips for a ranking. For each clip: clash is true when two sides go at each other in the clip itself (a pointed question and its answer, an attack and a reply, someone challenged to their face), false for a statement, explanation or speech with no one pushing back; opens_strong is true when the clip's first sentence is itself the jab, charge, figure or pointed question, false when it opens on context, a run-up, a greeting or a polite opening. Judge only from what is given. Use the mark_clips tool.",
      tool: {
        name: "mark_clips",
        description: "The two marks for each clip, by number.",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  n: { type: "integer" },
                  clash: { type: "boolean" },
                  opens_strong: { type: "boolean" },
                },
                required: ["n", "clash", "opens_strong"],
              },
            },
          },
          required: ["items"],
        },
      },
      user: `The clips (number, kind, headline, what it shows, its opening words):\n${rows
        .map(
          (r, i) =>
            `[${i + 1}] ${r.kind ?? "clip"}: ${r.headline ?? ""}. ${r.dek ?? ""} Opens: ${openingOf(r.turns)}`,
        )
        .join("\n")}`,
      maxTokens: 4000,
    },
    f,
  );
  if ("error" in res) return { ok: false, line: `Marking failed: ${res.error}` };
  const { spend } = await import("./watch");
  await spend(env, "claude-marks", Math.max(0.01, res.cents));
  const items =
    (res.input as { items?: Array<{ n: number; clash: boolean; opens_strong: boolean }> })?.items ??
    [];
  let n = 0;
  for (const it of items) {
    const row = rows[Number(it.n) - 1];
    if (!row || typeof it.clash !== "boolean" || typeof it.opens_strong !== "boolean") continue;
    await run(
      env.DB,
      "UPDATE clip_moments SET f_clash = COALESCE(f_clash, ?), f_open = COALESCE(f_open, ?) WHERE id = ?",
      [it.clash ? 1 : 0, it.opens_strong ? 1 : 0, row.id],
    );
    n++;
  }
  cache = null;
  return { ok: true, line: `Marked ${n} of ${rows.length} cuts (${res.cents.toFixed(1)} cents).` };
}

export interface RankReport {
  platforms: Array<{
    platform: Platform;
    n: number;
    rho: number | null;
    scoreRho: number | null;
    inCharge: boolean;
    effects: Array<{ key: string; value: string; times: number; n: number }>;
  }>;
  explored: { n: number; typical: number | null; rest: number | null };
}

const r2 = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);

/** The model in words, for the probe and the YouTube page. Pure. */
export function explainRank(
  m: RankModel,
  exploredTimes: number[] = [],
  restTimes: number[] = [],
): RankReport {
  const med = (xs: number[]) => {
    if (!xs.length) return null;
    const s = [...xs].sort((a, b) => a - b);
    return r2(s[Math.floor(s.length / 2)] as number);
  };
  return {
    platforms: (["tiktok", "youtube"] as const).map((p) => {
      const pm = m[p];
      const effects = RANK_KEYS.flatMap((k) =>
        [...(pm.effects[k] ?? new Map())].map(([value, x]) => ({
          key: k,
          value,
          times: r2(10 ** x.e) as number,
          n: x.n,
        })),
      ).filter((e) => e.n >= 2 && e.value !== "?");
      return {
        platform: p,
        n: pm.n,
        rho: r2(pm.rho),
        scoreRho: r2(pm.scoreRho),
        inCharge: pm.inCharge,
        effects,
      };
    }),
    explored: { n: exploredTimes.length, typical: med(exploredTimes), rest: med(restTimes) },
  };
}

/** The report, with how exploration picks did against the rest. */
export async function rankReport(env: Env, fresh = false): Promise<RankReport> {
  const now = Date.now();
  const m = await rankModel(env, now, fresh);
  const rows = await all<HistRow & { explored: string | null }>(
    env.DB,
    `SELECT m.id, m.headline, m.story, m.speaker, s.source AS src, COALESCE(m.kind, 'clip') AS kind,
       m.post_score, (m.clip_end - m.clip_start) AS secs, m.net_stats, m.buffer_sent, m.yt_views, m.explored
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= date('now', '-30 day') AND m.buffer_sent IS NOT NULL`,
  ).catch(() => []);
  const by = measure(rows, now);
  const ex: number[] = [];
  const rest: number[] = [];
  for (const r of rows) {
    for (const p of by.get(r.id) ?? []) {
      const nets = (r.explored ?? "").split(",").filter(Boolean).map(platformOf);
      (nets.includes(p.net) ? ex : rest).push(p.times);
    }
  }
  return explainRank(m, ex, rest);
}

/** One plain line per platform, for the YouTube page. Pure. */
export function rankWords(rep: RankReport): string[] {
  const name = { tiktok: "TikTok", youtube: "YouTube" } as const;
  const out = rep.platforms.map((p) => {
    if (p.n < MIN_RANK_HISTORY)
      return `${name[p.platform]}: ${p.n} clips with numbers, ${MIN_RANK_HISTORY} needed before it learns. The editor's score orders the line.`;
    const best = [...p.effects].sort((a, b) => b.times - a.times)[0];
    const worst = [...p.effects].sort((a, b) => a.times - b.times)[0];
    return `${name[p.platform]}: learned from ${p.n} clips. It ranks clips it did not learn from at ${p.rho ?? "?"}, the editor's score at ${p.scoreRho ?? "?"}, so ${p.inCharge ? "the learned ranking orders the line" : "the score still orders the line"}. Most: ${best ? `${best.key} ${best.value}, ${best.times}× typical` : "?"}. Least: ${worst ? `${worst.key} ${worst.value}, ${worst.times}× typical` : "?"}.`;
  });
  const e = rep.explored;
  out.push(
    e.n
      ? `Exploration picks: ${e.n} with numbers, typically ${e.typical}× a typical clip, against ${e.rest}× for the rest.`
      : `Exploration picks: one post in ${EXPLORE_EVERY} on each network comes from further down its line; none has numbers yet.`,
  );
  return out;
}
