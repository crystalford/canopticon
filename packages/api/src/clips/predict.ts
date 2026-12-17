// The forecast (2026-12-16, the author, with 31 clips waiting for X and 20 for
// Bluesky: "figuring out what (based on our previous uploads) are actually
// going to be bangers, vs, not … tiktok and youtube … are the best gauges
// for what pops … follow that formula").
//
// What a posted clip drew is read from TikTok (Buffer's numbers) and the
// second YouTube channel (the Data API; the main channel is left out, its
// Shorts having been held back from 12 December whatever they were). Each
// clip's result is its views against the network's typical post, in log
// terms, averaged where it went to both. An additive model is fitted to those
// results: who speaks, where it is from, its length, its kind and its score,
// each effect shrunk toward nothing by how few clips stand behind it, so one
// lucky clip moves little. A new cut's forecast is the sum of its effects:
// 0 is a typical post, +0.3 about twice the views, -0.3 about half.
//
// The forecast orders every network's line. It drops a cut from the lines
// only when it has been shown to rank past clips better than chance: each
// clip forecast from the others (leave one out) and compared with what it
// drew (Spearman's rank correlation at least TRUST_RHO).

import type { Env } from "../env";
import { all } from "../lib/d1";

/** Clips with numbers needed before the forecast is used at all. */
export const MIN_HISTORY = 30;
/** How strongly an effect is pulled toward nothing: as if this many typical
 *  clips stood beside the ones measured. */
export const SHRINK = 4;
/** The forecast leaves out cuts only once it ranks past clips this well. */
export const TRUST_RHO = 0.25;
/** Under this forecast a cut is dropped from the lines (about 0.6 times the
 *  typical post), when the forecast is trusted. */
export const DROP_BELOW = -0.22;
/** A clip's numbers count from this age. */
const SETTLE_H = 20;
/** From then the main channel's Shorts were held back (CLAUDE.md, 2026-12-13). */
const MAIN_HELD_FROM = Date.parse("2026-12-12T22:00:00Z");

export interface Feats {
  who: string;
  src: string;
  len: string;
  kind: string;
  score: string;
  /** What it is about: the content words of its headline and story (the
   *  author: "it really is just about interest"). */
  topic: string[];
}

export interface Measured extends Feats {
  id: string;
  y: number;
}

const NOT_NAMES = new Set(
  "The A An Canada Canadian Canada's Ottawa Ontario Alberta Quebec U.S. US Senate House Prime Minister Premier Finance Foreign Defence Federal Liberal Conservative NDP Bloc G20 Who This Every Question Then".split(
    " ",
  ),
);

/** Who a cut is about: the speaker's surname, else the name its headline
 *  opens with ("Danielle Smith on…" → Smith). */
export function whoOf(
  speaker: string | null | undefined,
  headline: string | null | undefined,
): string {
  const sp = (speaker ?? "").replace(/^(Hon\.|Rt\. Hon\.|Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, "").trim();
  if (sp && !/speaker|chair|president|interpreter|representative/i.test(sp))
    return (sp.split(/\s+/).pop() ?? "").replace(/[^\p{L}'-]/gu, "").toLowerCase() || "?";
  const words = (headline ?? "").split(/\s+/);
  const caps: string[] = [];
  for (const w of words) {
    const c = w.replace(/[^\p{L}.'-]/gu, "");
    if (!/^\p{Lu}/u.test(c) || NOT_NAMES.has(c)) break;
    caps.push(c);
    if (caps.length === 2) break;
  }
  return (caps.pop() ?? "?").replace(/'s$/, "").toLowerCase();
}

export function lenOf(seconds: number | null | undefined): string {
  const s = seconds ?? 60;
  return s < 40 ? "short" : s < 90 ? "minute" : s < 180 ? "long" : "very long";
}

export function scoreOf(q: number | null | undefined): string {
  const s = q ?? 0;
  return s >= 9 ? "9+" : s >= 8 ? "8" : s >= 7 ? "7" : "6-";
}

export type Key = keyof Feats;
const ALL: Key[] = ["who", "topic", "src", "len", "kind", "score"];
/** The models compared; the one that ranks past clips best is used (the
 *  author doubted the score and asked what really draws people). */
export const SETS: Record<string, Key[]> = {
  "who speaks": ["who"],
  "what it is about": ["topic"],
  "who and what": ["who", "topic"],
  everything: ALL,
};

type Effects = Partial<Record<Key, Map<string, { e: number; n: number }>>>;

export interface Model {
  n: number;
  /** The set chosen, and how each set ranked clips it was not fitted on. */
  set: string;
  keys: Key[];
  effects: Effects;
  /** Leave-one-out rank correlation of forecast with result, by set. */
  rhos: Record<string, number | null>;
  rho: number | null;
  trusted: boolean;
}

const vals = (f: Feats, k: Key): string[] => {
  const v = f[k];
  return Array.isArray(v) ? v : [v];
};

/** One key's part of a forecast: the mean of its values' effects. */
const part = (eff: Effects, k: Key, f: Feats) => {
  const vs = vals(f, k);
  if (!vs.length) return 0;
  return vs.reduce((a, v) => a + (eff[k]?.get(v)?.e ?? 0), 0) / vs.length;
};

/** Additive effects by backfitting, each shrunk by SHRINK. Pure. */
export function fit(rows: Measured[], keys: Key[] = ALL, shrink = SHRINK, rounds = 6): Effects {
  const eff: Effects = {};
  for (let r = 0; r < rounds; r++)
    for (const k of keys) {
      const sums = new Map<string, { s: number; n: number }>();
      for (const row of rows) {
        const rest = row.y - keys.filter((j) => j !== k).reduce((a, j) => a + part(eff, j, row), 0);
        for (const v of vals(row, k)) {
          const cur = sums.get(v) ?? { s: 0, n: 0 };
          cur.s += rest;
          cur.n += 1;
          sums.set(v, cur);
        }
      }
      eff[k] = new Map([...sums].map(([v, x]) => [v, { e: x.s / (x.n + shrink), n: x.n }]));
    }
  return eff;
}

export function forecast(effects: Effects, f: Feats, keys: Key[] = ALL): number {
  return keys.reduce((a, k) => a + part(effects, k, f), 0);
}

/** Spearman's rank correlation. */
export function spearman(a: number[], b: number[]): number | null {
  if (a.length < 5) return null;
  const rank = (xs: number[]) => {
    const order = xs.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]);
    const r = new Array<number>(xs.length);
    for (let i = 0; i < order.length; ) {
      let j = i;
      while (j + 1 < order.length && order[j + 1]?.[0] === order[i]?.[0]) j++;
      for (let k = i; k <= j; k++) r[(order[k] as readonly [number, number])[1]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  };
  const ra = rank(a);
  const rb = rank(b);
  const m = (ra.length - 1) / 2;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < ra.length; i++) {
    const x = (ra[i] as number) - m;
    const y = (rb[i] as number) - m;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return da && db ? num / Math.sqrt(da * db) : null;
}

/** How well one set of keys ranks clips it was not fitted on. Pure. */
export function looRho(rows: Measured[], keys: Key[]): number | null {
  if (rows.length < MIN_HISTORY) return null;
  const pred: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const e = fit(
      rows.filter((_, j) => j !== i),
      keys,
      SHRINK,
      4,
    );
    pred.push(forecast(e, rows[i] as Measured, keys));
  }
  return spearman(
    pred,
    rows.map((r) => r.y),
  );
}

/** Every set tried; the best ranking one kept. Pure. */
export function build(rows: Measured[]): Model {
  const rhos: Record<string, number | null> = {};
  let best = "everything";
  for (const [name, keys] of Object.entries(SETS)) {
    rhos[name] = looRho(rows, keys);
    if ((rhos[name] ?? -2) > (rhos[best] ?? -2)) best = name;
  }
  const keys = SETS[best] as Key[];
  const rho = rhos[best] ?? null;
  return {
    n: rows.length,
    set: best,
    keys,
    effects: fit(rows, keys),
    rhos,
    rho,
    trusted: rho !== null && rho >= TRUST_RHO,
  };
}

interface HistRow {
  id: string;
  headline: string | null;
  story?: string | null;
  speaker: string | null;
  src: string | null;
  kind: string | null;
  post_score: number | null;
  secs: number | null;
  net_stats: string | null;
  buffer_sent: string | null;
  yt_views: number | null;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[Math.floor(s.length / 2)] as number) : 0;
};
const lg = (v: number) => Math.log10(v + 10);

/** Each posted clip's result: views against the network's median, in log10,
 *  averaged over TikTok and the second YouTube channel. Pure. */
export function results(rows: HistRow[], now: number): Measured[] {
  const tik: Array<[string, number]> = [];
  const yt: Array<[string, number]> = [];
  for (const r of rows) {
    let sent: Array<{ service?: string; at?: string }> = [];
    try {
      sent = JSON.parse(r.buffer_sent || "[]");
    } catch {}
    const at = (svc: string) => {
      const e = sent.find((x) => x.service === svc && x.at);
      return e?.at ? Date.parse(e.at) : null;
    };
    const tAt = at("tiktok");
    if (tAt && now - tAt > SETTLE_H * 3600_000) {
      try {
        const v = (JSON.parse(r.net_stats || "{}") as { tiktok?: { views?: number } }).tiktok
          ?.views;
        if (typeof v === "number") tik.push([r.id, lg(v)]);
      } catch {}
    }
    // YouTube's numbers are both channels summed; counted only when the
    // clip went to the second channel alone, or to the main one before it
    // was held back.
    const y2 = at("youtube2");
    const y1 = at("youtube");
    const ok = (y2 && !y1) || (y1 && !y2 && y1 < MAIN_HELD_FROM);
    const yAt = y2 ?? y1;
    if (ok && yAt && now - yAt > SETTLE_H * 3600_000 && typeof r.yt_views === "number")
      yt.push([r.id, lg(r.yt_views)]);
  }
  const by = new Map<string, number[]>();
  for (const set of [tik, yt]) {
    const m = median(set.map((x) => x[1]));
    for (const [id, v] of set) by.set(id, [...(by.get(id) ?? []), v - m]);
  }
  const out: Measured[] = [];
  for (const r of rows) {
    const ys = by.get(r.id);
    if (!ys?.length) continue;
    out.push({
      id: r.id,
      y: ys.reduce((a, b) => a + b, 0) / ys.length,
      ...featsOf(r),
    });
  }
  return out;
}

const STOP = new Set(
  "the a an and or of on in at to for with from by as is are was were be been it its this that these those his her their our your about after before over under into than then who what when where why how says said say asked asks pressed responds response speaks directly not no yes new more most very just also still will would could should can may might".split(
    " ",
  ),
);

/** The content words of a headline and story, as the forecast's topic. */
export function topicOf(headline: string | null, story: string | null | undefined): string[] {
  const words = `${headline ?? ""} ${story ?? ""}`
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
  return [...new Set(words)].slice(0, 12);
}

export function featsOf(r: {
  headline: string | null;
  speaker: string | null;
  src: string | null;
  kind: string | null;
  post_score: number | null;
  secs: number | null;
  story?: string | null;
}): Feats {
  return {
    topic: topicOf(r.headline, r.story),
    who: whoOf(r.speaker, r.headline),
    src: r.src ?? "?",
    len: lenOf(r.secs),
    kind: r.kind ?? "clip",
    score: scoreOf(r.post_score),
  };
}

const COLS = `m.id, m.headline, m.story, m.speaker, s.source AS src, COALESCE(m.kind, 'clip') AS kind,
  m.post_score, (m.clip_end - m.clip_start) AS secs, m.net_stats, m.buffer_sent, m.yt_views`;

let cache: { at: number; model: Model } | null = null;

/** The model, fitted at most every half hour per isolate. */
export async function model(env: Env, now = Date.now(), fresh = false): Promise<Model> {
  if (!fresh && cache && now - cache.at < 30 * 60_000) return cache.model;
  const rows = await all<HistRow>(
    env.DB,
    `SELECT ${COLS} FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
      WHERE m.day >= date('now', '-30 day') AND m.buffer_sent IS NOT NULL
        AND COALESCE(m.kind, 'clip') NOT IN ('week', 'practice')`,
  ).catch(() => []);
  const m = build(results(rows, now));
  cache = { at: now, model: m };
  return m;
}

/** Forecasts for some cuts, by id. */
export async function forecasts(env: Env, ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!ids.length) return out;
  const m = await model(env);
  if (m.n < MIN_HISTORY) return out;
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    const rows = await all<HistRow>(
      env.DB,
      `SELECT ${COLS} FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
        WHERE m.id IN (${part.map(() => "?").join(", ")})`,
      part,
    ).catch(() => []);
    for (const r of rows) out.set(r.id, forecast(m.effects, featsOf(r), m.keys));
  }
  return out;
}

/** A lane's cuts in forecast order (leads first, as before), the weak ones
 *  dropped once the forecast is trusted. Unchanged without enough history. */
export async function byForecast<
  T extends {
    id: string;
    day: string;
    lead?: number | boolean | undefined;
    fresh?: boolean | undefined;
  },
>(env: Env, cands: T[], today: string): Promise<T[]> {
  if (!cands.length) return cands;
  const m = await model(env).catch(() => null);
  if (!m || m.n < MIN_HISTORY) return cands;
  const f = await forecasts(
    env,
    cands.map((c) => c.id),
  ).catch(() => new Map<string, number>());
  const lead = (c: T) => (c.day === today && (c.lead === 1 || c.lead === true) ? 1 : 0);
  const kept = m.trusted ? cands.filter((c) => lead(c) || (f.get(c.id) ?? 0) >= DROP_BELOW) : cands;
  // Today's news keeps a small head start (catchup.ts' FRESH_BONUS in score
  // terms is one point; here a tenth of a log, about a quarter more views).
  const val = (c: T) => (f.get(c.id) ?? 0) + (c.fresh ? 0.1 : 0);
  return [...kept].sort(
    (a, b) => lead(b) - lead(a) || val(b) - val(a) || b.day.localeCompare(a.day),
  );
}

/** The model in words, for the probe and the Clips page. */
export function explain(
  m: Model,
  top = 10,
): {
  n: number;
  set: string;
  rhos: Record<string, number | null>;
  trusted: boolean;
  effects: Record<string, Array<{ v: string; times: number; n: number }>>;
} {
  const effects: Record<string, Array<{ v: string; times: number; n: number }>> = {};
  for (const k of m.keys)
    effects[k] = [...(m.effects[k] ?? new Map())]
      .filter(([, x]) => x.n >= 2)
      .map(([v, x]) => ({ v, times: Math.round(10 ** x.e * 100) / 100, n: x.n }))
      .sort((a, b) => b.times - a.times)
      .filter((_, i, a) => i < top || i >= a.length - 5);
  const r = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);
  return {
    n: m.n,
    set: m.set,
    rhos: Object.fromEntries(Object.entries(m.rhos).map(([k, v]) => [k, r(v)])),
    trusted: m.trusted,
    effects,
  };
}
