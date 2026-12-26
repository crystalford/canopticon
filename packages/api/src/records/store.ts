// The records desk's reads (2026-12-22; src/records/shape.ts says what the
// database is and how it is loaded). Everything here is a plain SQL read of
// the RECORDS database: no model, nothing written.

import type { GrantRecord, Slot } from "./shape";

export interface RecordsEnv {
  RECORDS?: D1Database;
}

/** What is loaded, or null when the database is missing or empty. */
export interface Loaded {
  slot: Slot;
  /** Records on the desk (agreements, amendments folded in). */
  rows: number;
  /** Rows in the government's file. */
  sourceRows: number;
  /** The day the file was loaded, YYYY-MM-DD. */
  loaded: string;
}

export async function loaded(env: RecordsEnv): Promise<Loaded | null> {
  if (!env.RECORDS) return null;
  try {
    const { results } = await env.RECORDS.prepare("SELECT k, v FROM meta").all<{
      k: string;
      v: string;
    }>();
    const m = new Map(results.map((r) => [r.k, r.v]));
    const slot = m.get("slot");
    if (slot !== "a" && slot !== "b") return null;
    return {
      slot,
      rows: Number(m.get("rows") ?? 0),
      sourceRows: Number(m.get("source_rows") ?? 0),
      loaded: m.get("loaded") ?? "",
    };
  } catch {
    // No meta table yet: nothing has been loaded.
    return null;
  }
}

export interface Org {
  org: string;
  title: string;
  n: number;
  total: number;
}

export async function orgs(env: RecordsEnv, slot: Slot): Promise<Org[]> {
  if (!env.RECORDS) return [];
  const { results } = await env.RECORDS.prepare(
    `SELECT org, title, n, total FROM gc_orgs_${slot} ORDER BY title`,
  ).all<Org>();
  return results;
}

/** What the desk can be asked. Every field is optional. */
export interface Ask {
  /** Words to find in the recipient, title, program or description. */
  q?: string;
  /** Any of these names, each as a phrase, as the recipient. */
  payees?: string[];
  org?: string;
  /** Dollars, at least and at most. */
  min?: number;
  max?: number;
  /** Start date, from and to, YYYY-MM-DD. */
  from?: string;
  to?: string;
  /** G grant, C contribution. */
  kind?: string;
  sort?: Sort;
  page?: number;
}

export const SORTS = ["largest", "newest", "smallest", "oldest"] as const;
export type Sort = (typeof SORTS)[number];

const ORDER: Record<Sort, string> = {
  // In SQLite a missing value sorts lowest, so largest-first already puts
  // records with no amount last; smallest-first leaves them out (whereOf).
  largest: "value DESC, id",
  smallest: "value ASC, id",
  newest: "start DESC, id",
  oldest: "start ASC, id",
};

export const PAGE = 50;

/** The words of a search as a full-text query: every word must be present,
 *  words in quotation marks must stand together, and a last word outside them
 *  may be the start of a word. Anything that is not a letter or a digit
 *  separates words, so nothing typed can be read as search syntax. */
export function ftsQuery(text: string): string {
  const wordsOf = (s: string) =>
    s.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 || /\p{N}/u.test(w));
  const out: string[] = [];
  let open = false;
  let left = 8;
  // An unclosed quotation mark is only punctuation.
  for (const m of text
    .normalize("NFKC")
    .replace(/[“”]/g, '"')
    .matchAll(/"([^"]+)"|[^"]+/g)) {
    const words = wordsOf(m[1] ?? m[0]).slice(0, left);
    if (!words.length) continue;
    left -= words.length;
    open = m[1] === undefined;
    if (open) out.push(...words.map((w) => `"${w}"`));
    else out.push(`"${words.join(" ")}"`);
  }
  return out.length ? `${out.join(" ")}${open ? "*" : ""}` : "";
}

/** The WHERE clause for an ask, and its bound values. Pure. */
export function whereOf(ask: Ask, slot: Slot): { sql: string; binds: Array<string | number> } {
  const conds: string[] = [];
  const binds: Array<string | number> = [];
  const fts = ask.q ? ftsQuery(ask.q) : "";
  if (fts) {
    conds.push(`id IN (SELECT rowid FROM gc_fts_${slot} WHERE gc_fts_${slot} MATCH ?)`);
    binds.push(fts);
  }
  const payees = (ask.payees ?? [])
    .map((n) => (n.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []).join(" "))
    .filter(Boolean);
  if (payees.length) {
    conds.push(`id IN (SELECT rowid FROM gc_fts_${slot} WHERE gc_fts_${slot} MATCH ?)`);
    binds.push(`{recipient} : (${payees.map((p) => `"${p}"`).join(" OR ")})`);
  }
  if (ask.org) {
    conds.push("org = ?");
    binds.push(ask.org);
  }
  if (ask.min !== undefined && Number.isFinite(ask.min)) {
    conds.push("value >= ?");
    binds.push(ask.min);
  }
  if (ask.max !== undefined && Number.isFinite(ask.max)) {
    conds.push("value <= ?");
    binds.push(ask.max);
  }
  if (ask.from && /^\d{4}-\d{2}-\d{2}$/.test(ask.from)) {
    conds.push("start >= ?");
    binds.push(ask.from);
  }
  if (ask.to && /^\d{4}-\d{2}-\d{2}$/.test(ask.to)) {
    conds.push("start <= ?");
    binds.push(ask.to);
  }
  if (ask.kind === "G" || ask.kind === "C") {
    conds.push("kind = ?");
    binds.push(ask.kind);
  }
  if (ask.sort === "smallest") conds.push("value IS NOT NULL");
  return { sql: conds.length ? `WHERE ${conds.join(" AND ")}` : "", binds };
}

/** A record as a list shows it. */
export interface Row {
  id: number;
  org: string;
  org_title: string;
  ref: string;
  kind: string;
  recipient: string;
  city: string;
  province: string;
  country: string;
  program: string;
  title: string;
  description: string;
  value: number | null;
  start: string;
  end: string;
  amendments: number;
}

export interface Found {
  rows: Row[];
  /** How many records match, and what they add up to. */
  count: number;
  total: number;
  page: number;
  more: boolean;
}

export async function search(env: RecordsEnv, at: Loaded, ask: Ask): Promise<Found> {
  const db = env.RECORDS;
  if (!db) return { rows: [], count: 0, total: 0, page: 1, more: false };
  const { sql, binds } = whereOf(ask, at.slot);
  const page = Math.max(1, Math.min(200, Math.floor(ask.page ?? 1)));
  const order = ORDER[ask.sort ?? "largest"] ?? ORDER.largest;
  const list = db
    .prepare(
      `SELECT id, org, org_title, ref, kind, recipient, city, province, country, program, title, substr(description, 1, 240) AS description, value, start, "end", amendments FROM gc_${at.slot} ${sql} ORDER BY ${order} LIMIT ${PAGE + 1} OFFSET ${(page - 1) * PAGE}`,
    )
    .bind(...binds);
  const sum = db
    .prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(value), 0) AS total FROM gc_${at.slot} ${sql}`)
    .bind(...binds);
  const [l, s] = await db.batch<Row | { n: number; total: number }>([list, sum]);
  const rows = (l?.results ?? []) as Row[];
  const totals = (s?.results?.[0] ?? { n: 0, total: 0 }) as { n: number; total: number };
  return {
    rows: rows.slice(0, PAGE),
    count: totals.n,
    total: totals.total,
    page,
    more: rows.length > PAGE,
  };
}

export interface Sum {
  /** The year, name or program; "" where the file gives none. */
  k: string;
  n: number;
  total: number;
}
export interface Sums {
  /** Every year, oldest first: these add up to the whole. */
  year: Sum[];
  /** The largest, at most `most` of each. */
  recipient: Sum[];
  department: Sum[];
  program: Sum[];
  most: number;
  /** Records that give no amount. */
  blank: number;
}

/** What a search adds up to, by year, recipient, department and program. */
export async function sums(env: RecordsEnv, at: Loaded, ask: Ask, most = 15): Promise<Sums> {
  const none: Sums = { year: [], recipient: [], department: [], program: [], most, blank: 0 };
  const db = env.RECORDS;
  if (!db) return none;
  const { sql, binds } = whereOf(ask, at.slot);
  const by = (key: string, tail: string) =>
    db
      .prepare(
        `SELECT ${key} AS k, COUNT(*) AS n, COALESCE(SUM(value), 0) AS total FROM gc_${at.slot} ${sql} GROUP BY 1 ORDER BY ${tail}`,
      )
      .bind(...binds);
  const largest = `total DESC, k LIMIT ${Math.max(1, Math.floor(most))}`;
  const [year, recipient, department, program, blank] = await db.batch<Sum>([
    by("substr(start, 1, 4)", "k"),
    by("recipient", largest),
    by("org_title", largest),
    by("program", largest),
    db
      .prepare(
        `SELECT 'blank' AS k, COUNT(*) AS n, 0 AS total FROM gc_${at.slot} ${sql ? `${sql} AND` : "WHERE"} value IS NULL`,
      )
      .bind(...binds),
  ]);
  return {
    year: year?.results ?? [],
    recipient: recipient?.results ?? [],
    department: department?.results ?? [],
    program: program?.results ?? [],
    most,
    blank: blank?.results?.[0]?.n ?? 0,
  };
}

interface FullRow {
  org: string;
  org_title: string;
  ref: string;
  kind: string;
  recipient: string;
  recipient_op: string;
  recipient_type: string;
  country: string;
  province: string;
  city: string;
  program: string;
  title: string;
  agreement_number: string;
  value: number | null;
  start: string;
  end: string;
  description: string;
  results: string;
  more: string;
  amendments: number;
  first_value: number | null;
  amended: string;
  history: string;
}

export function recordOf(r: FullRow): GrantRecord {
  let history: GrantRecord["history"] = [];
  try {
    history = r.history ? (JSON.parse(r.history) as GrantRecord["history"]) : [];
  } catch {
    history = [];
  }
  return {
    org: r.org,
    orgTitle: r.org_title,
    ref: r.ref,
    kind: r.kind,
    recipient: r.recipient,
    recipientOp: r.recipient_op,
    recipientType: r.recipient_type,
    country: r.country,
    province: r.province,
    city: r.city,
    program: r.program,
    title: r.title,
    agreementNumber: r.agreement_number,
    value: r.value,
    start: r.start,
    end: r.end,
    description: r.description,
    results: r.results,
    more: r.more,
    amendments: r.amendments,
    firstValue: r.first_value,
    amended: r.amended,
    history,
  };
}

/** One record by its department and reference number: the two together are
 *  what stays the same from one load to the next (a row's id does not). */
export async function record(
  env: RecordsEnv,
  at: Loaded,
  org: string,
  ref: string,
): Promise<GrantRecord | null> {
  const db = env.RECORDS;
  if (!db) return null;
  const find = (r: string) =>
    db
      .prepare(`SELECT * FROM gc_${at.slot} WHERE org = ? AND ref = ? LIMIT 1`)
      .bind(org, r)
      .first<FullRow>();
  const row = await find(ref);
  if (row) return recordOf(row);
  // An agreement updated under a new reference answers to its old ones. A
  // file loaded before 25 December 2026 has no such table.
  const now = await db
    .prepare(`SELECT now FROM gc_refs_${at.slot} WHERE org = ? AND ref = ?`)
    .bind(org, ref)
    .first<{ now: string }>()
    .catch(() => null);
  const moved = now ? await find(now.now) : null;
  return moved ? recordOf(moved) : null;
}

/** Other records for the same recipient, largest first. */
export async function sameRecipient(
  env: RecordsEnv,
  at: Loaded,
  r: GrantRecord,
  limit = 6,
): Promise<Row[]> {
  if (!env.RECORDS || !r.recipient) return [];
  const fts = ftsQuery(r.recipient).replace(/\*$/, "");
  if (!fts) return [];
  const { results } = await env.RECORDS.prepare(
    `SELECT id, org, org_title, ref, kind, recipient, city, province, country, program, title, '' AS description, value, start, "end", amendments FROM gc_${at.slot} WHERE id IN (SELECT rowid FROM gc_fts_${at.slot} WHERE gc_fts_${at.slot} MATCH ?) AND recipient = ? AND NOT (org = ? AND ref = ?) ORDER BY value DESC LIMIT ${limit}`,
  )
    .bind(`recipient : (${fts})`, r.recipient, r.org, r.ref)
    .all<Row>();
  return results;
}

/** The government's own page for a record. */
export function sourceUrl(org: string, ref: string): string {
  return `https://search.open.canada.ca/grants/record/${encodeURIComponent(`${org},${ref},current`)}`;
}
