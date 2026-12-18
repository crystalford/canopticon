// Quote titles against summary titles (2026-12-17, the author: "some people
// just pull the quotes and let the quotes speak for themselves … do some
// videos with quote titles mix those in so we can compare and contrast").
//
// The editor writes, beside each cut's headline, a quote title: the
// speaker's surname and their sharpest line, word for word from the
// transcript (`Poilievre: "Kick them out."`). Half the clips that have one
// go to YouTube under it, half under the headline, chosen by the clip's id
// so nobody picks which; each upload records which it got, and
// `titleReport` sets the two halves' views side by side.

import type { Env } from "../env";
import { all } from "../lib/d1";

export const QUOTE_TITLE_MAX = 100;

export type TitleStyle = "quote" | "summary";

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The editor's quote title if it is well formed and its quoted words are in
 *  the cut's own words; else null. */
export function quoteTitleOf(raw: unknown, text: string): string | null {
  const t = String(raw ?? "")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  const m = /^([^:"]{2,40}):\s*"([^"]{8,})"$/.exec(t);
  if (!m || t.length > QUOTE_TITLE_MAX) return null;
  const words = norm(m[2] as string);
  if (words.split(" ").length < 3 || !norm(text).includes(words)) return null;
  return t;
}

/** Which title a clip gets on YouTube: the quote half by its id's last hex
 *  digit, and only when it has a quote title. */
export function titleStyle(r: { id: string; title_quote?: string | null }): TitleStyle {
  if (!r.title_quote?.trim()) return "summary";
  return Number.parseInt(r.id.slice(-1), 16) % 2 === 1 ? "quote" : "summary";
}

export interface TitleHalf {
  style: TitleStyle;
  n: number;
  median: number | null;
  /** Uploads under 25 views: not shown to anyone. */
  flat: number;
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.floor(s.length / 2);
  return s.length % 2
    ? (s[i] as number)
    : Math.round(((s[i - 1] as number) + (s[i] as number)) / 2);
};

/** Pure: the two halves from uploads (style, views). Only clips that had a
 *  quote title count, so the halves differ in the title alone. */
export function halves(rows: Array<{ style: TitleStyle; views: number }>): TitleHalf[] {
  return (["quote", "summary"] as const).map((style) => {
    const v = rows.filter((r) => r.style === style).map((r) => r.views);
    return { style, n: v.length, median: median(v), flat: v.filter((x) => x < 25).length };
  });
}

/** YouTube uploads of the last `days` of clips that had a quote title, a
 *  day old or more, with their views. */
export async function titleReport(env: Env, days = 30): Promise<TitleHalf[]> {
  const rows = await all<{ buffer_sent: string; yt_views: number | null }>(
    env.DB,
    `SELECT buffer_sent, yt_views FROM clip_moments
     WHERE title_quote IS NOT NULL AND yt_views IS NOT NULL AND day >= date('now', ?)
       AND buffer_sent LIKE '%"title":%'`,
    [`-${days} day`],
  ).catch(() => []);
  const out: Array<{ style: TitleStyle; views: number }> = [];
  for (const r of rows) {
    try {
      const e = (
        JSON.parse(r.buffer_sent) as Array<{ service?: string; title?: string; at?: string }>
      ).find((x) => x.service?.startsWith("youtube") && x.title);
      if (!e?.at || Date.now() - Date.parse(e.at) < 86400_000) continue;
      if (e.title === "quote" || e.title === "summary")
        out.push({ style: e.title, views: r.yt_views ?? 0 });
    } catch {}
  }
  return halves(out);
}

/** One line for the YouTube page. */
export function titleWords(h: TitleHalf[]): string {
  const [q, s] = h as [TitleHalf, TitleHalf];
  if (!q.n && !s.n)
    return "No uploads yet with a quote title a day old. Half the new cuts with one go up under it.";
  const part = (x: TitleHalf, name: string) =>
    `${name}: ${x.n} upload${x.n === 1 ? "" : "s"}${x.median === null ? "" : `, typically ${x.median.toLocaleString("en-CA")} views`}${x.flat ? `, ${x.flat} not shown to anyone` : ""}`;
  return `${part(q, "Quote titles")}. ${part(s, "Summary titles")}.${q.n + s.n < 20 ? " Too few to tell yet." : ""}`;
}
