// Search what was said (2026-12-17, the author's "let's do all of them" on
// making the clip library something the public can use): words in, who said
// them out, from two records the clipper already keeps.
//   - Hansard (clips/hansard.ts): the House's published record of Question
//     Period, back to 2016, each answer linked to its place in Hansard.
//   - The footage library (clips/library.ts): every sentence of the
//     recordings read, from the sources whose terms allow it (the House and
//     Senate, the US government, the UN, the European Commission, the Bank
//     of Canada and the Prime Minister's channel), each linked to our clip
//     when one covers it, else to the recording at its source.
// CPAC's recordings and the news outlets' stay out: their terms are
// stricter, and the clips cut from them are on the site already. Nothing
// here cuts anything; cutting stays in Admin.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { type HansardHit, hansardLink, searchHansard } from "./hansard";
import { type FootageHit, ftsQuery, onceEach } from "./library";

/** The sources whose recordings' words are searchable by the public. */
export const SAID_SOURCES = [
  "parlvu",
  "senvu",
  "ussen",
  "fed",
  "un",
  "unifeed",
  "dvids",
  "eu",
  "nasa",
  "wh",
  "state",
  "pmo",
  "boc",
] as const;

const SOURCE_NAMES: Record<string, string> = {
  parlvu: "House of Commons",
  senvu: "Senate of Canada",
  ussen: "US Senate",
  fed: "Federal Reserve",
  un: "UN Security Council",
  unifeed: "United Nations",
  dvids: "US Department of War",
  eu: "European Commission",
  nasa: "NASA",
  wh: "The White House",
  state: "US Department of State",
  pmo: "Prime Minister of Canada",
  boc: "Bank of Canada",
};
export const saidSourceName = (s: string) => SOURCE_NAMES[s] ?? s;

export interface SaidLine {
  text: string;
  speaker: string;
  source: string;
  title: string;
  day: string;
  t: number;
  /** Our clip covering it, if one is on the site. */
  clip: { id: string; headline: string } | null;
  /** The recording at its source, at about this moment where it can be. */
  href: string | null;
}

export interface SaidAnswer {
  q: string;
  who: string;
  hansard: Array<HansardHit & { href: string }>;
  lines: SaidLine[];
}

/** The recording's own page, at the moment where the site takes a time. */
export function momentHref(_source: string, pageUrl: string | null, t: number): string | null {
  if (!pageUrl) return null;
  if (/youtube\.com\/watch/.test(pageUrl))
    return `${pageUrl}${pageUrl.includes("?") ? "&" : "?"}t=${Math.max(0, Math.floor(t))}s`;
  return pageUrl;
}

/** The public clip that covers a moment of a recording, if any. Pure. */
export function coveringClip(
  clips: Array<{ id: string; headline: string | null; source_id: string; a: number; b: number }>,
  sourceId: string,
  t: number,
): { id: string; headline: string } | null {
  const c = clips.find((x) => x.source_id === sourceId && x.a - 1 <= t && t <= x.b + 1);
  return c ? { id: c.id, headline: c.headline ?? "" } : null;
}

/** The words searched, and a name to narrow by. */
export async function searchSaid(
  env: Env,
  q: string,
  opts: { who?: string; where?: "all" | "hansard" | "video" } = {},
): Promise<SaidAnswer> {
  const who = (opts.who ?? "").trim().slice(0, 60);
  const where = opts.where ?? "all";
  const answer: SaidAnswer = { q, who, hansard: [], lines: [] };
  const match = ftsQuery(q);
  if (!match) return answer;
  const [hansard, rows] = await Promise.all([
    where === "video"
      ? Promise.resolve([] as HansardHit[])
      : searchHansard(env, q, { name: who || undefined, limit: 20 }).catch(() => []),
    where === "hansard"
      ? Promise.resolve([] as FootageHit[])
      : (() => {
          const nameWords = who.match(/[\p{L}\p{N}]+/gu) ?? [];
          const m = nameWords.length ? `${match} speaker:"${nameWords.join(" ")}"` : match;
          const marks = SAID_SOURCES.map(() => "?").join(",");
          return all<FootageHit>(
            env.DB,
            `SELECT f.text, f.speaker, f.party, f.source_id, f.t, f.t_end, f.turn_t0, f.turn_t1,
                    s.title, s.day, s.source, s.page_url
               FROM footage f JOIN clip_sources s ON s.id = f.source_id
              WHERE footage MATCH ? AND s.source IN (${marks})
              ORDER BY rank LIMIT 60`,
            [m, ...SAID_SOURCES],
          ).catch(() => [] as FootageHit[]);
        })(),
  ]);
  answer.hansard = hansard.map((h) => ({ ...h, href: hansardLink(h) }));
  const hits = onceEach(rows).slice(0, 30);
  const ids = [...new Set(hits.map((h) => h.source_id))];
  const clips = ids.length
    ? await all<{ id: string; headline: string | null; source_id: string; a: number; b: number }>(
        env.DB,
        `SELECT id, headline, source_id, COALESCE(clip_start, start_s) AS a, COALESCE(clip_end, end_s) AS b
           FROM clip_moments WHERE public = 1 AND clip_key IS NOT NULL
            AND source_id IN (${ids.map(() => "?").join(",")})`,
        ids,
      ).catch(() => [])
    : [];
  answer.lines = hits.map((h) => ({
    text: h.text,
    speaker: h.speaker,
    source: h.source,
    title: h.title,
    day: h.day,
    t: h.t,
    clip: coveringClip(clips, h.source_id, h.t),
    href: momentHref(h.source, h.page_url, h.t),
  }));
  return answer;
}

/** The words searched for, to mark in a line. */
export function searchedWords(q: string): string[] {
  return [
    ...new Set(
      (q.match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => w.toLowerCase()).filter((w) => w.length >= 3),
    ),
  ].slice(0, 8);
}

/** A stretch of a long text around the first searched word, at most `max`
 *  characters, starting and ending on whole words. Pure. */
export function excerpt(text: string, words: string[], max = 320): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const lower = t.toLowerCase();
  const at = Math.min(...words.map((w) => lower.indexOf(w)).filter((i) => i >= 0), t.length);
  const start = at >= t.length ? 0 : Math.max(0, at - Math.floor(max / 3));
  let s = t.slice(start, start + max);
  if (start > 0) s = `… ${s.replace(/^\S*\s/, "")}`;
  if (start + max < t.length) s = `${s.replace(/\s\S*$/, "")} …`;
  return s;
}
