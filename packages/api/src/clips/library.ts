// The footage library (2026-12-09, the author: "it's also kind of like a
// database … if we're researching NASA … and we also have video from NASA,
// what could we create?"). Every recording the clipper reads leaves timed
// captions or a transcript; each sentence goes into one full-text table with
// its speaker and the turn it belongs to, so anything said in the House, the
// Senate, committees, the Fed, the UN, the Commission, the Pentagon or CPAC
// can be found by its words and cut again (Admin's /admin/clips/library).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type Member, stripMarks, turnsOf } from "./moments";
import type { Cue } from "./parlvu";

export interface FootageRow {
  source_id: string;
  text: string;
  speaker: string;
  party: string;
  t: number;
  t_end: number;
  turn_t0: number;
  turn_t1: number;
}

/** A speaker's label at the start of a turn: up to six capitalised words
 *  (titles and initials allowed) and a colon. */
const LABEL = /^\s*(?:[A-Z][\w.'’()-]*\s){0,5}[A-Z][\w.'’()-]*:\s+/;

/** A recording's sentences, each with its speaker and its turn; the chair's
 *  own short lines are left out. */
export function footageRows(
  sourceId: string,
  cues: Cue[],
  members: Map<string, Member> = new Map(),
): FootageRow[] {
  const out: FootageRow[] = [];
  for (const turn of turnsOf(cues, members)) {
    if (turn.chair) continue;
    turn.sentences.forEach((s, i) => {
      // The turn's first sentence still carries the on-screen label
      // ("Senator Burey: …"); the speaker has its own column.
      const text = stripMarks(i === 0 ? s.text.replace(LABEL, "") : s.text).trim();
      if (text.length < 12) return;
      out.push({
        source_id: sourceId,
        text,
        speaker: turn.speaker ?? "",
        party: turn.party ?? "",
        t: Math.round(s.t0 * 10) / 10,
        t_end: Math.round(s.t1 * 10) / 10,
        turn_t0: Math.round(turn.t0 * 10) / 10,
        turn_t1: Math.round(turn.t1 * 10) / 10,
      });
    });
  }
  return out;
}

/** Puts a recording's sentences in the library, replacing any kept before. */
export async function indexFootage(
  env: Env,
  sourceId: string,
  cues: Cue[],
  members: Map<string, Member> = new Map(),
): Promise<number> {
  const rows = footageRows(sourceId, cues, members);
  await run(env.DB, "DELETE FROM footage WHERE source_id = ?", [sourceId]);
  const sql =
    "INSERT INTO footage (text, speaker, source_id, t, t_end, turn_t0, turn_t1, party) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
  for (let i = 0; i < rows.length; i += 50) {
    await env.DB.batch(
      rows
        .slice(i, i + 50)
        .map((r) =>
          env.DB.prepare(sql).bind(
            r.text,
            r.speaker,
            r.source_id,
            r.t,
            r.t_end,
            r.turn_t0,
            r.turn_t1,
            r.party,
          ),
        ),
    );
  }
  return rows.length;
}

/** A search in the full-text table's own terms: each word or "quoted phrase"
 *  must appear; anything else is dropped, so a search can never be read as
 *  the table's operators. Null when nothing is left to look for. */
export function ftsQuery(q: string): string | null {
  const parts = (q.match(/"[^"]+"|\S+/g) ?? [])
    .map((p) =>
      p
        .replace(/^"|"$/g, "")
        .replace(/[^\p{L}\p{N}' -]/gu, " ")
        .trim(),
    )
    .filter((p) => p.length >= 2)
    .slice(0, 8)
    .map((p) => `"${p.replace(/"/g, "")}"`);
  return parts.length ? parts.join(" ") : null;
}

export interface FootageHit extends FootageRow {
  title: string;
  day: string;
  source: string;
  page_url: string | null;
}

/** Sentences matching a search, best first, with their recording. */
export async function searchFootage(env: Env, q: string, limit = 40): Promise<FootageHit[]> {
  const match = ftsQuery(q);
  if (!match) return [];
  const rows = await all<FootageHit>(
    env.DB,
    `SELECT f.text, f.speaker, f.party, f.source_id, f.t, f.t_end, f.turn_t0, f.turn_t1,
            s.title, s.day, s.source, s.page_url
       FROM footage f JOIN clip_sources s ON s.id = f.source_id
      WHERE footage MATCH ? ORDER BY rank LIMIT ?`,
    [match, limit * 2],
  );
  return onceEach(rows).slice(0, limit);
}

/** A sentence said once is shown once: the House's full sitting and its
 *  Question Period recording carry the same words, and the Question Period
 *  copy (the shorter recording, the one clips are cut from) is kept. */
export function onceEach(rows: FootageHit[]): FootageHit[] {
  const best = new Map<string, FootageHit>();
  const order: string[] = [];
  for (const r of rows) {
    const k = `${r.day}|${r.text.toLowerCase().replace(/\W+/g, " ").trim()}`;
    const had = best.get(k);
    if (!had) {
      best.set(k, r);
      order.push(k);
    } else if (/^Question Period/i.test(r.title) && !/^Question Period/i.test(had.title))
      best.set(k, r);
  }
  return order.map((k) => best.get(k) as FootageHit);
}

/** How much the library holds. */
export async function librarySize(env: Env): Promise<{ lines: number; recordings: number }> {
  const r = await one<{ lines: number; recordings: number }>(
    env.DB,
    "SELECT COUNT(*) AS lines, COUNT(DISTINCT source_id) AS recordings FROM footage",
  ).catch(() => null);
  return { lines: r?.lines ?? 0, recordings: r?.recordings ?? 0 };
}

/** The stretch to cut for a sentence: its whole turn when that is under two
 *  minutes, otherwise from just before the sentence to a minute after it,
 *  inside the turn. */
export function stretchFor(h: Pick<FootageRow, "t" | "t_end" | "turn_t0" | "turn_t1">): {
  from: number;
  to: number;
} {
  if (h.turn_t1 - h.turn_t0 <= 115 && h.turn_t1 > h.turn_t0)
    return { from: h.turn_t0, to: h.turn_t1 };
  const from = Math.max(h.turn_t0, h.t - 5);
  const to = Math.min(
    h.turn_t1 > h.t ? h.turn_t1 : h.t + 60,
    Math.max(h.t_end, h.t + 60),
    from + 115,
  );
  return { from, to: Math.max(to, Math.min(from + 15, from + 115)) };
}
