// Where the money goes (2026-12-29, the author: "my Cloudflare bill was $158
// last month, so we're gonna have to try to rein that in"). Every paid call is
// written down as it is made (clip_spend); what is not is the time the renderer
// stays awake after a call, waiting for another. That is worked out here from
// when the calls were made.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { CONTAINER_CENTS_PER_S } from "./watch";

/** A renderer awake with nothing to do: its memory and disk, not its processor. */
export const IDLE_CENTS_PER_S = (12 * 0.0000025 + 20 * 0.00000007) * 100;

/** Seconds the renderer was awake but idle, from when each call ended and how
 *  long it took, if it sleeps `after` seconds past the last one. Pure. */
export function idleSeconds(calls: Array<{ end: number; s: number }>, after: number): number {
  const sorted = calls
    .map((c) => ({ from: c.end - c.s, to: c.end }))
    .sort((a, b) => a.from - b.from);
  let idle = 0;
  let busyTo = Number.NEGATIVE_INFINITY;
  for (const c of sorted) {
    if (busyTo > Number.NEGATIVE_INFINITY) idle += Math.min(after, Math.max(0, c.from - busyTo));
    busyTo = Math.max(busyTo, c.to);
  }
  return sorted.length ? idle + after : 0;
}

/** What is kept in R2, by its first folder: gigabytes and files. */
export async function kept(env: Env) {
  const by = new Map<string, { gb: number; files: number; old: number }>();
  const old = Date.now() - 30 * 86_400_000;
  let cursor: string | undefined;
  for (let k = 0; k < 400; k++) {
    const page = await env.FILES.list(cursor ? { cursor } : {});
    for (const o of page.objects) {
      const top = o.key.split("/")[0] ?? "";
      const t = by.get(top) ?? { gb: 0, files: 0, old: 0 };
      t.gb += o.size / 1e9;
      t.files += 1;
      if (o.uploaded.getTime() < old) t.old += o.size / 1e9;
      by.set(top, t);
    }
    if (!page.truncated) break;
    cursor = page.cursor;
  }
  const r = (n: number) => Math.round(n * 10) / 10;
  return Object.fromEntries(
    [...by]
      .sort((a, b) => b[1].gb - a[1].gb)
      .map(([k, v]) => [k, { gb: r(v.gb), files: v.files, over_a_month_old_gb: r(v.old) }]),
  );
}

export async function costs(env: Env, days: number) {
  const since = `-${Math.min(62, Math.max(1, days))} days`;
  const [rows, calls] = await Promise.all([
    all<{ day: string; what: string; cents: number; n: number }>(
      env.DB,
      `SELECT day, CASE WHEN instr(what, ':') THEN substr(what, 1, instr(what, ':') - 1) ELSE what END AS what,
         SUM(cents) AS cents, COUNT(*) AS n FROM clip_spend WHERE at >= datetime('now', ?) GROUP BY 1, 2 ORDER BY 1`,
      [since],
    ),
    all<{ at: string; cents: number }>(
      env.DB,
      "SELECT at, cents FROM clip_spend WHERE what = 'container' AND at >= datetime('now', ?)",
      [since],
    ),
  ]);
  const byDay = new Map<string, Array<{ end: number; s: number }>>();
  for (const c of calls) {
    const list = byDay.get(c.at.slice(0, 10)) ?? [];
    list.push({
      end: Date.parse(`${c.at.replace(" ", "T")}Z`) / 1000,
      s: c.cents / CONTAINER_CENTS_PER_S,
    });
    byDay.set(c.at.slice(0, 10), list);
  }
  const idle = (after: number) =>
    [...byDay.values()].reduce((n, l) => n + idleSeconds(l, after) * IDLE_CENTS_PER_S, 0);
  const what = new Map<string, number>();
  const day = new Map<string, number>();
  for (const r of rows) {
    what.set(r.what, (what.get(r.what) ?? 0) + r.cents);
    day.set(r.day, (day.get(r.day) ?? 0) + r.cents);
  }
  const dollars = (c: number) => Math.round(c) / 100;
  return {
    counted: dollars([...what.values()].reduce((a, b) => a + b, 0)),
    what: Object.fromEntries(
      [...what].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, dollars(v)]),
    ),
    days: Object.fromEntries([...day].map(([k, v]) => [k, dollars(v)])),
    // The renderer awake and idle, by how long it waits before it sleeps.
    idle: { five_minutes: dollars(idle(300)), one_minute: dollars(idle(60)) },
    calls: calls.length,
  };
}
