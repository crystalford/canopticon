// The original first (2026-12-16, the author: a CBC clip of Carney speaking to
// Putin was CBC's vertical re-post, its captions under ours, "like ripping
// off … we should instead try to get the clip they are reporting on"). CPAC's
// own feed of that plenary was already in the footage library.
//
// When a news outlet's cut is footage of an event it relays (the editor marks
// it), each of its stretches is looked for in the footage library among the
// recordings of the institutions and broadcasters that carry events whole
// (CPAC, the Prime Minister, the House and Senate, the White House, the
// State Department, the US Senate, the Fed, the UN, NASA, the European
// Commission, the Bank of Canada): the stretch's first and last sentences,
// in order, in one recording from the last two days. Found for every
// stretch, the cut is moved to that recording before it is cut, and credited
// to it. Not found, a relayed cut waits up to ORIGINAL_WAIT_H for the
// original to be read, then is cut from the outlet as before.
//
// The fuller version (2026-12-18, the author: clips cut from a news report
// about an interview, with the anchor coming in at the end; "we should
// prioritize getting the source material and cutting from the source
// material"): any outlet cut, relayed or not, is also looked for in every
// other recording of the last two days, and moved to the longest one holding
// its words when that one is at least FULLER_RATIO times as long (CTV's full
// one-on-one, say, for a clip planned from CTV's report on it).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { PlannedSegment } from "./editor";
import { ftsQuery } from "./library";

export const RELAYED_MARK = "Relayed event: cut from the original when we have it";
/** How long a relayed cut waits for the original. */
export const ORIGINAL_WAIT_H = 6;
/** Sources whose cuts are looked for elsewhere. */
export const RELAYING = ["cbc", "ctv", "global"];
/** Sources that carry events whole. */
export const ORIGINALS = [
  "cpac",
  "pmo",
  "parlvu",
  "senvu",
  "wh",
  "state",
  "ussen",
  "fed",
  "un",
  "unifeed",
  "dvids",
  "eu",
  "nasa",
  "boc",
];

/** Up to six words from a sentence's middle, as a quoted phrase: the part two
 *  transcriptions of the same speech most often agree on. */
export function phraseOf(text: string): string | null {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}' ]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 4) return null;
  const n = Math.min(6, words.length);
  const at = Math.max(0, Math.floor((words.length - n) / 2));
  return `"${words.slice(at, at + n).join(" ")}"`;
}

interface Hit {
  source_id: string;
  t: number;
  t_end: number;
}

/** Where to look: the originals only, or any recording but the cut's own
 *  (the fuller version, 2026-12-18). */
interface Look {
  sources: readonly string[] | null;
  exclude?: string;
}

async function hits(env: Env, text: string, since: string, look: Look): Promise<Hit[]> {
  const p = phraseOf(text);
  const match = p ? ftsQuery(p) : null;
  if (!match) return [];
  const where = look.sources
    ? `AND s.source IN (${look.sources.map((k) => `'${k}'`).join(", ")})`
    : "";
  return all<Hit>(
    env.DB,
    `SELECT f.source_id, f.t, f.t_end FROM footage f JOIN clip_sources s ON s.id = f.source_id
      WHERE footage MATCH ? ${where} AND s.day >= ? AND f.source_id != ?
      LIMIT 40`,
    [match, since, look.exclude ?? ""],
  ).catch(() => []);
}

/** How many lines of a recording the library holds: its length, near enough. */
async function linesOf(env: Env, sourceId: string): Promise<number> {
  const r = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM footage WHERE source_id = ?",
    [sourceId],
  ).catch(() => null);
  return r?.n ?? 0;
}

/** A recording counts as the fuller version when it holds at least this many
 *  times the lines of the one the cut was planned from. */
export const FULLER_RATIO = 2;

/** The stretches found in one original recording, or null. */
export async function findOriginal(
  env: Env,
  segs: PlannedSegment[],
  since: string,
  look: Look = { sources: ORIGINALS },
): Promise<{ source: string; segs: PlannedSegment[] } | null> {
  if (!segs.length) return null;
  const found: Array<Map<string, { from: number; to: number }>> = [];
  for (const g of segs) {
    const [a, b] = await Promise.all([
      hits(env, g.firstText, since, look),
      hits(env, g.lastText, since, look),
    ]);
    const per = new Map<string, { from: number; to: number }>();
    for (const x of a) {
      const end = b
        .filter((y) => y.source_id === x.source_id && y.t >= x.t && y.t - x.t <= 400)
        .sort((p, q) => p.t - q.t)[0];
      if (end && !per.has(x.source_id)) per.set(x.source_id, { from: x.t, to: end.t_end });
    }
    found.push(per);
  }
  const shared = [...(found[0]?.keys() ?? [])].filter((k) => found.every((m) => m.has(k)));
  let source = shared[0];
  // Looking anywhere, take the longest recording, and only one that is
  // really fuller than the cut's own (a full interview, not another report).
  if (!look.sources && shared.length) {
    const own = look.exclude ? await linesOf(env, look.exclude) : 0;
    const sized = await Promise.all(shared.map(async (k) => ({ k, n: await linesOf(env, k) })));
    const best = sized.sort((x, y) => y.n - x.n)[0];
    source = best && best.n >= Math.max(1, own) * FULLER_RATIO ? best.k : undefined;
  }
  if (!source) return null;
  return {
    source,
    segs: segs.map((g, i) => {
      const at = found[i]?.get(source) as { from: number; to: number };
      return { ...g, from: at.from, to: at.to, source } as PlannedSegment;
    }),
  };
}

/** Before a planned cut is cut: moved to the original, left to wait for it,
 *  or cut as planned. */
export async function originalFirst(
  env: Env,
  id: string,
  now = new Date(),
): Promise<"moved" | "wait" | "as-planned"> {
  const m = await one<{
    source_id: string;
    segments: string | null;
    reasons: string | null;
    created_at: string | null;
    day: string;
    src: string | null;
  }>(
    env.DB,
    `SELECT m.source_id, m.segments, m.reasons, m.created_at, m.day, s.source AS src
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id WHERE m.id = ?`,
    [id],
  ).catch(() => null);
  if (!m || !RELAYING.includes(m.src ?? "") || !m.segments) return "as-planned";
  const relayed = (m.reasons ?? "").includes(RELAYED_MARK);
  let segs: PlannedSegment[] = [];
  try {
    segs = JSON.parse(m.segments) as PlannedSegment[];
  } catch {
    return "as-planned";
  }
  const since = new Date(Date.parse(`${m.day}T12:00:00Z`) - 2 * 86400_000)
    .toISOString()
    .slice(0, 10);
  // A relayed event: the institution's own recording first. Then, for any
  // outlet cut, the fuller recording of the same words anywhere (2026-12-18:
  // two Carney clips came from CTV's two-minute reports on its interview,
  // anchor and all, while CTV's full interview was in the library).
  let kind = "the original recording";
  let o = relayed
    ? await findOriginal(env, segs, since, { sources: ORIGINALS, exclude: m.source_id })
    : null;
  if (!o) {
    o = await findOriginal(env, segs, since, { sources: null, exclude: m.source_id });
    kind = "a fuller recording";
  }
  if (o) {
    await run(
      env.DB,
      `UPDATE clip_moments SET source_id = ?, segments = ?, start_s = ?, end_s = ?,
         reasons = json_insert(COALESCE(reasons, '[]'), '$[#]', ?) WHERE id = ?`,
      [
        o.source,
        JSON.stringify(o.segs),
        Math.min(...o.segs.map((g) => g.from)),
        Math.max(...o.segs.map((g) => g.to)),
        `Moved from ${m.source_id} to ${kind}`,
        id,
      ],
    );
    return "moved";
  }
  if (!relayed) return "as-planned";
  const made = m.created_at
    ? Date.parse(`${m.created_at.replace(" ", "T")}${/Z$/.test(m.created_at) ? "" : "Z"}`)
    : 0;
  return now.getTime() - made < ORIGINAL_WAIT_H * 3600_000 ? "wait" : "as-planned";
}
