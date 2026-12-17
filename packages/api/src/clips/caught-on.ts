// What caught on, for the editor (2026-12-16, the author: "we can learn from
// what caught on from previous uploads. but like.. each platform is
// different … we have to learn what clips perform well in general, which is
// more of a selection thing, the actual clipping … ideally we are clipping
// bangers that are going to pop regardless").
//
// Every posted clip of the last two weeks with settled numbers is measured
// against what is normal on each platform it went to: TikTok against TikTok,
// YouTube against YouTube (both channels), uploads under FAIR_START left out
// as never having had a start (predict.ts `measure`). The editor is shown the
// clips that drew most and the ones that had a fair start and drew least, as
// the clips themselves: who spoke, where, how long, and the first words
// spoken. It replaced lists of headlines by raw views per platform, whose
// least-watched end was the uploads nobody had been shown.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { turnsOf } from "./data";
import { type HistRow, type PlatformResult, measure, resultOf } from "./predict";

/** How many of each end the editor is shown. */
export const CAUGHT_ON = 10;
export const FELL_FLAT = 8;
/** Words of each clip's opening shown. */
const OPENING_WORDS = 28;

export interface CaughtRow extends HistRow {
  title: string | null;
  turns: string | null;
}

const NET_NAME: Record<PlatformResult["net"], string> = { tiktok: "TikTok", youtube: "YouTube" };

const times = (x: number) =>
  x >= 10 ? `${Math.round(x)}×` : x >= 1 ? `${x.toFixed(1)}×` : `${x.toFixed(2)}×`;

/** A clip's opening: the first words spoken, with who said them. */
export function openingOf(turns: string | null): string {
  const ts = turnsOf({ turns });
  const first = ts[0];
  if (!first) return "";
  const words = ts
    .map((t) => t.text)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
  const said = words.slice(0, OPENING_WORDS).join(" ");
  const who = first.name || first.speaker || "";
  return `${who ? `${who}: ` : ""}"${said}${words.length > OPENING_WORDS ? " …" : ""}"`;
}

function line(r: CaughtRow, ps: PlatformResult[]): string {
  const nums = ps
    .map(
      (p) =>
        `${times(p.times)} a typical ${NET_NAME[p.net]} clip (${p.views.toLocaleString("en-CA")} views)`,
    )
    .join("; ");
  const len =
    r.secs != null
      ? `${Math.floor(r.secs / 60)}:${String(Math.round(r.secs % 60)).padStart(2, "0")}`
      : "?";
  const open = openingOf(r.turns);
  return `- ${nums}. ${len}, ${r.kind ?? "clip"}, ${r.title ?? "?"}. Headline: ${r.headline ?? ""}${open ? `. Opens: ${open}` : ""}`;
}

/** The lines the editor reads. Pure. Empty with too little to learn from. */
export function caughtOnLines(rows: CaughtRow[], now: number): string[] {
  const by = measure(rows, now);
  const scored = rows
    .map((r) => ({ r, ps: by.get(r.id) ?? [] }))
    .filter((x) => x.ps.length)
    .map((x) => ({ ...x, y: resultOf(x.ps) }))
    .sort((a, b) => b.y - a.y);
  if (scored.length < 8) return [];
  const top = scored.slice(0, Math.min(CAUGHT_ON, Math.floor(scored.length / 2)));
  const rest = scored.slice(top.length);
  const bottom = rest.slice(Math.max(0, rest.length - FELL_FLAT));
  return [
    `Caught on (of ${scored.length} clips with a fair start):`,
    ...top.map((x) => line(x.r, x.ps)),
    "Had a fair start and fell flat:",
    ...bottom.map((x) => line(x.r, x.ps)),
  ];
}

/** The last two weeks' posted clips, read for the editor. */
export async function caughtOn(env: Env, now = Date.now()): Promise<string[]> {
  const rows = await all<CaughtRow>(
    env.DB,
    `SELECT m.id, m.headline, m.story, m.speaker, s.source AS src, s.title, COALESCE(m.kind, 'clip') AS kind,
       m.post_score, (m.clip_end - m.clip_start) AS secs, m.net_stats, m.buffer_sent, m.yt_views, m.turns
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= date('now', '-14 day') AND m.buffer_sent IS NOT NULL
       AND (m.yt_views IS NOT NULL OR m.net_stats IS NOT NULL)
       AND COALESCE(m.kind, 'clip') NOT IN ('week', 'practice')`,
  ).catch(() => [] as CaughtRow[]);
  return caughtOnLines(rows, now);
}
