// What Canadians are searching on Google (2026-12-18, the author's "ok go
// ahead" on Google Trends after story demand; demand.ts measures what people
// watch on YouTube, this what they search for).
//
// Google publishes each day's top 25 and top 25 rising searches for every
// country and region as a public BigQuery dataset
// (`bigquery-public-data.google_trends`, the international tables, a new
// partition each day kept 30 days). This reads Canada's newest day through
// the BigQuery API on the Analytics key (`ga_oauth`, site/traffic.ts),
// approved once more for `bigquery.readonly`, with the queries run in the
// author's own Google project (the first one the key can see, kept on the
// key). Each read scans a few days' partitions of two tables, capped by
// `maximumBytesBilled`, inside BigQuery's free terabyte a month.
//
// A search term is matched to a clip when every telling word of the term is
// among the clip's headline and story words. A matched term adds points by
// its rank, the same scale as YouTube demand, and a clip takes the larger of
// the two (demand.ts `demandRanks`). The editor is shown the list too.
//
// Reads only. Nothing here writes to Google.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { wordsOf } from "./bigtoday";

type Fetch = typeof fetch;

export const BQ_SCOPE = "https://www.googleapis.com/auth/bigquery.readonly";
const BQ = "https://bigquery.googleapis.com/bigquery/v2";
const DATASET = "bigquery-public-data.google_trends";
/** Read again after this many hours (Google adds a day at a time). */
export const TRENDS_EVERY_H = 12;
/** A read is used for this long. */
export const TRENDS_KEEP_H = 36;
/** The most a query may scan, in bytes, before BigQuery refuses it. */
export const TRENDS_MAX_BYTES = 30_000_000_000;

/** Words that say nothing alone: a term made only of them matches nothing. */
const GENERIC = new Set(
  "canada canadian news today live weather video update ontario quebec alberta toronto vancouver montreal ottawa calgary edmonton election vote poll trade deal tax bill law court budget price job economy public world global national new time near game score death dead dies died school schools stock stocks shooting crash fire storm snow killed police hospital family people life money home house car war attack security safety vs".split(
    " ",
  ),
);

export interface Trend {
  kind: "top" | "rising";
  term: string;
  rank: number;
  /** Google's interest score for the newest week, 0 to 100, averaged over
   *  regions. */
  score: number | null;
  /** Rising terms: Google's percent gain. */
  gain: number | null;
  day: string;
}

/** Whether the kept Google key may run BigQuery queries. */
export function trendsGranted(k: { scope?: string } | null): boolean {
  return !!k?.scope?.includes("auth/bigquery");
}

/** Google's BigQuery error in plain words. */
export function bqWhy(status: number, body: string): string {
  if (/SERVICE_DISABLED|has not been used in project|it is disabled/i.test(body))
    return "The BigQuery API is switched off in your Google project. Switch it on in Google Cloud (APIs & Services → Library → BigQuery API), wait a minute and look again.";
  if (/bytesBilledLimitExceeded|bytes billed/i.test(body))
    return "The query would scan more than the cap set here, so BigQuery refused it. Nothing was charged.";
  if (/billing/i.test(body))
    return "BigQuery wants billing switched on in the Google project, or the free sandbox: open BigQuery once in Google Cloud Console for that project.";
  if (status === 401) return "Google refused the key: press Reconnect Google on Settings.";
  if (status === 403)
    return "Google refused: the connected account cannot run queries in that project. Press Reconnect Google and tick the BigQuery box.";
  return `BigQuery answered ${status}: ${body.replace(/\s+/g, " ").slice(0, 200)}`;
}

/** The SQL for one table: Canada's newest day, newest week, one row a term. */
export function trendsSql(kind: "top" | "rising", gain = true): string {
  const table = `\`${DATASET}.international_top_${kind === "top" ? "terms" : "rising_terms"}\``;
  const recent = "refresh_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY) AND country_code = 'CA'";
  return `WITH t AS (SELECT term, rank, score, week, refresh_date${kind === "rising" && gain ? ", percent_gain" : ""} FROM ${table} WHERE ${recent}),
d AS (SELECT MAX(refresh_date) AS day FROM t),
w AS (SELECT MAX(week) AS week FROM t, d WHERE t.refresh_date = d.day)
SELECT term, MIN(rank) AS rank, ROUND(AVG(score), 1) AS score, ${kind === "rising" && gain ? "MAX(percent_gain)" : "NULL"} AS gain, CAST(ANY_VALUE(t.refresh_date) AS STRING) AS day
FROM t, d, w WHERE t.refresh_date = d.day AND t.week = w.week
GROUP BY term ORDER BY rank LIMIT 25`;
}

/** Rows out of BigQuery's f/v shape. Pure. */
export function rowsOf(
  kind: "top" | "rising",
  j: { rows?: Array<{ f?: Array<{ v?: unknown }> }> },
): Trend[] {
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  return (j.rows ?? []).flatMap((r) => {
    const [term, rank, score, gain, day] = (r.f ?? []).map((c) => c.v);
    if (typeof term !== "string" || !term.trim()) return [];
    return [
      {
        kind,
        term: term.trim(),
        rank: Number(rank ?? 99),
        score: num(score),
        gain: num(gain),
        day: typeof day === "string" ? day : "",
      },
    ];
  });
}

const fail = (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response;

/** The project the queries run in: kept on the key, else the first one the
 *  account can see. */
async function projectOf(
  access: string,
  f: Fetch,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const res = await f(`${BQ}/projects?maxResults=50`, {
    headers: { authorization: `Bearer ${access}` },
  }).catch(fail);
  if (!res.ok) return { ok: false, reason: bqWhy(res.status, await res.text()) };
  const j = (await res.json()) as {
    projects?: Array<{ projectReference?: { projectId?: string } }>;
  };
  const id = j.projects?.[0]?.projectReference?.projectId;
  return id
    ? { ok: true, id }
    : { ok: false, reason: "That Google account has no Google Cloud project BigQuery can use." };
}

async function query(
  access: string,
  project: string,
  sql: string,
  f: Fetch,
): Promise<
  | { ok: true; json: { rows?: Array<{ f?: Array<{ v?: unknown }> }> }; bytes: number }
  | { ok: false; status: number; body: string }
> {
  const auth = { authorization: `Bearer ${access}`, "content-type": "application/json" };
  const res = await f(`${BQ}/projects/${encodeURIComponent(project)}/queries`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      query: sql,
      useLegacySql: false,
      location: "US",
      timeoutMs: 40_000,
      maximumBytesBilled: String(TRENDS_MAX_BYTES),
    }),
  }).catch(fail);
  if (!res.ok) return { ok: false, status: res.status, body: await res.text() };
  let j = (await res.json()) as {
    jobComplete?: boolean;
    jobReference?: { jobId?: string };
    totalBytesProcessed?: string;
    rows?: Array<{ f?: Array<{ v?: unknown }> }>;
  };
  for (let i = 0; i < 4 && !j.jobComplete && j.jobReference?.jobId; i++) {
    const r = await f(
      `${BQ}/projects/${encodeURIComponent(project)}/queries/${j.jobReference.jobId}?location=US&timeoutMs=30000`,
      { headers: auth },
    ).catch(fail);
    if (!r.ok) return { ok: false, status: r.status, body: await r.text() };
    j = (await r.json()) as typeof j;
  }
  if (!j.jobComplete) return { ok: false, status: 0, body: "BigQuery did not finish in time." };
  return { ok: true, json: j, bytes: Number(j.totalBytesProcessed ?? 0) };
}

/** Reads Canada's newest day of top and rising searches. */
export async function fetchTrends(
  env: Env,
  f: Fetch = fetch,
): Promise<{ ok: true; trends: Trend[]; bytes: number } | { ok: false; reason: string }> {
  const tr = await import("../site/traffic");
  const a = await tr.gaAccess(env, f);
  if (!a.ok) return { ok: false, reason: a.reason };
  if (!trendsGranted(a.key))
    return { ok: false, reason: "Google Trends is not approved yet: press Reconnect Google." };
  let project = (a.key as { bqProject?: string }).bqProject;
  if (!project) {
    const p = await projectOf(a.access, f);
    if (!p.ok) return { ok: false, reason: p.reason };
    project = p.id;
    const fresh = (await tr.gaKey(env)) ?? a.key;
    await tr.saveGaKey(env, { ...fresh, bqProject: project } as typeof fresh);
  }
  const out: Trend[] = [];
  let bytes = 0;
  for (const kind of ["top", "rising"] as const) {
    let r = await query(a.access, project, trendsSql(kind), f);
    // The rising table's gain column is named in Google's documentation; if
    // it is ever not there, read the rest without it.
    if (!r.ok && kind === "rising" && /percent_gain/i.test(r.body))
      r = await query(a.access, project, trendsSql(kind, false), f);
    if (!r.ok) return { ok: false, reason: bqWhy(r.status, r.body) };
    bytes += r.bytes;
    out.push(...rowsOf(kind, r.json));
  }
  return { ok: true, trends: out, bytes };
}

interface TrendRow {
  kind: string;
  term: string;
  rank: number;
  score: number | null;
  gain: number | null;
  day: string;
  at: string;
}

/** The newest read within TRENDS_KEEP_H. */
export async function currentTrends(env: Env): Promise<Trend[]> {
  const rows = await all<TrendRow>(
    env.DB,
    `SELECT kind, term, rank, score, gain, day, at FROM search_trends
     WHERE at = (SELECT MAX(at) FROM search_trends) AND at > datetime('now', ?)
     ORDER BY kind DESC, rank`,
    [`-${TRENDS_KEEP_H} hours`],
  ).catch(() => [] as TrendRow[]);
  return rows.map((r) => ({
    kind: r.kind === "rising" ? "rising" : "top",
    term: r.term,
    rank: r.rank,
    score: r.score,
    gain: r.gain,
    day: r.day,
  }));
}

/** When the last read was, and what it said. */
export async function lastTrendsRead(
  env: Env,
): Promise<{ at: string | null; error: string | null }> {
  const r = await all<{ at: string; error: string | null }>(
    env.DB,
    "SELECT at, error FROM search_trend_reads ORDER BY at DESC LIMIT 1",
  ).catch(() => []);
  return { at: r[0]?.at ?? null, error: r[0]?.error ?? null };
}

/** Reads again when the last read is TRENDS_EVERY_H old (or `force`). */
export async function readTrends(
  env: Env,
  f: Fetch = fetch,
  opts: { force?: boolean } = {},
): Promise<string[]> {
  const tr = await import("../site/traffic");
  const k = await tr.gaKey(env).catch(() => null);
  if (!trendsGranted(k)) return [];
  if (!opts.force) {
    const last = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM search_trend_reads WHERE at > datetime('now', ?)",
      [`-${TRENDS_EVERY_H} hours`],
    ).catch(() => [{ n: 0 }]);
    if ((last[0]?.n ?? 0) > 0) return [];
  }
  const r = await fetchTrends(env, f);
  if (!r.ok) {
    await run(env.DB, "INSERT INTO search_trend_reads (at, error) VALUES (datetime('now'), ?)", [
      r.reason,
    ]).catch(() => {});
    return [`Google Trends: ${r.reason}`];
  }
  const at = new Date().toISOString().replace("T", " ").slice(0, 19);
  for (const t of r.trends)
    await run(
      env.DB,
      "INSERT INTO search_trends (kind, term, rank, score, gain, day, at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [t.kind, t.term, t.rank, t.score, t.gain, t.day, at],
    );
  await run(
    env.DB,
    "INSERT INTO search_trend_reads (at, error, terms, bytes) VALUES (?, NULL, ?, ?)",
    [at, r.trends.length, r.bytes],
  ).catch(() => {});
  await run(env.DB, "DELETE FROM search_trends WHERE at < datetime('now', '-4 days')").catch(
    () => {},
  );
  const top = r.trends.filter((t) => t.kind === "top").slice(0, 5);
  return [
    `Google Trends: ${r.trends.length} Canadian searches for ${r.trends[0]?.day ?? "the newest day"} (${(r.bytes / 1e9).toFixed(1)} GB scanned).${top.length ? ` Top: ${top.map((t) => t.term).join(", ")}.` : ""}`,
  ];
}

/** The telling words of a search term: none when every word is generic. */
export function termWords(term: string): string[] {
  const w = wordsOf(term);
  return w.some((x) => !GENERIC.has(x)) ? w : [];
}

/** Points a term adds by its rank: the top five 3, to twelfth 2, else 1. */
export function trendPoints(rank: number): number {
  return rank <= 5 ? 3 : rank <= 12 ? 2 : 1;
}

/** The highest-ranked search a clip's words carry whole, and its points.
 *  Pure. */
export function clipSearch(text: string, trends: Trend[]): { trend: Trend | null; points: number } {
  const words = wordsOf(text);
  let best: Trend | null = null;
  for (const t of trends) {
    const tw = termWords(t.term);
    if (!tw.length || !tw.every((w) => words.includes(w))) continue;
    if (!best || trendPoints(t.rank) > trendPoints(best.rank)) best = t;
  }
  return { trend: best, points: best ? trendPoints(best.rank) : 0 };
}

/** What the editor is told. Pure. */
export function trendLines(trends: Trend[]): string[] {
  const top = trends.filter((t) => t.kind === "top").slice(0, 15);
  const rising = trends.filter((t) => t.kind === "rising").slice(0, 15);
  return [
    ...(top.length ? [`- Top searches: ${top.map((t) => t.term).join("; ")}`] : []),
    ...(rising.length
      ? [
          `- Rising searches: ${rising.map((t) => `${t.term}${t.gain ? ` (+${t.gain}%)` : ""}`).join("; ")}`,
        ]
      : []),
  ];
}
