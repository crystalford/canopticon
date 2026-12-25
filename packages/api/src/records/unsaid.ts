// Who was agreed the most, and whether Question Period ever said the name
// (2026-12-25, the author: "Go ahead", on running the list before any page is
// built for it). Two databases, so it is done in two steps: the largest
// recipients from the payments file, then each name looked for in Hansard.
// Reads only. A name not found is only that: the House uses short names and
// brands, so the top of any list is checked by hand before it is used.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import type { Loaded } from "./store";

const LEGAL =
  /\b(inc|incorporated|ltd|limited|ltee|limitee|corp|corporation|co|company|compagnie|lp|llp|ulc|plc|gmbh|sa|holdings?|the|la|le|les|of canada|du canada|canada)\b\.?/gi;

/** A recipient's name without its legal ending, for looking it up as it would
 *  be said. Pure. */
export function plainName(recipient: string): string {
  const flat = recipient
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{N}&'\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cut = flat.replace(LEGAL, " ").replace(/\s+/g, " ").trim();
  return cut.length >= 3 ? cut : flat;
}

/** The ways a name might be said: whole, and each side of a bilingual or
 *  "short - long" name. Pure. */
export function waysToSay(recipient: string): string[] {
  const parts = [recipient, ...recipient.split(/\s+[-–|]\s+|\s*\/\s*|\s*\|\s*|,\s/)];
  const out = new Set<string>();
  for (const p of parts) {
    const name = plainName(p);
    const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (words.join("").length < 4) continue;
    out.add(words.join(" ").toLowerCase());
  }
  // A name that is only a few letters is looked for whole.
  if (!out.size) out.add((recipient.match(/[\p{L}\p{N}]+/gu) ?? []).join(" ").toLowerCase());
  return [...out].filter(Boolean);
}

export interface Biggest {
  recipient: string;
  type: string;
  total: number;
  n: number;
  first: string;
  last: string;
  departments: string;
  /** The largest single agreement's title or program. */
  what: string;
}

/** The recipients agreed the most since a day, by the name on the file. */
export async function biggest(
  env: Env,
  at: Loaded,
  a: { from: string; types: string[]; limit: number },
): Promise<Biggest[]> {
  if (!env.RECORDS) return [];
  const { results } = await env.RECORDS.prepare(
    `SELECT recipient, recipient_type AS type, SUM(value) AS total, COUNT(*) AS n, MIN(start) AS first,
            MAX(start) AS last, GROUP_CONCAT(DISTINCT org_title) AS departments, MAX(value) AS top,
            COALESCE(NULLIF(title, ''), program) AS what
       FROM gc_${at.slot}
      WHERE start >= ? AND recipient <> '' AND recipient_type IN (${a.types.map(() => "?").join(",")})
      GROUP BY recipient ORDER BY total DESC LIMIT ?`,
  )
    .bind(a.from, ...a.types, a.limit)
    .all<Biggest>();
  return results;
}

/** One line for each name, however the file spells it. Pure. */
export function joined(rows: Biggest[]): Biggest[] {
  const by = new Map<string, Biggest>();
  for (const r of rows) {
    const key = plainName(r.recipient).toLowerCase();
    const had = by.get(key);
    if (!had) by.set(key, { ...r });
    else {
      had.total += r.total;
      had.n += r.n;
      if (r.first < had.first) had.first = r.first;
      if (r.last > had.last) had.last = r.last;
    }
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

/** How many answers in Question Period say any of the ways, in the words or
 *  the subject. A member's own name and riding are not looked in. */
export async function timesSaid(env: Env, ways: string[]): Promise<number> {
  if (!ways.length) return 0;
  const match = `{text subject} : (${ways.map((w) => `"${w.replace(/"/g, "")}"`).join(" OR ")})`;
  const r = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM hansard WHERE hansard MATCH ?",
    [match],
  );
  return r?.n ?? 0;
}

export async function hansardSpan(env: Env): Promise<{ first: string; last: string; n: number }> {
  const r = await all<{ first: string; last: string; n: number }>(
    env.DB,
    "SELECT MIN(day) AS first, MAX(day) AS last, SUM(items) AS n FROM hansard_sittings",
  );
  return r[0] ?? { first: "", last: "", n: 0 };
}
