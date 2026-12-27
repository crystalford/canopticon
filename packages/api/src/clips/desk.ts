// The story desk (2026-12-10, the author: "we need to write more based on
// all this stuff … merge the video and the writing, it can inspire new
// investigations, research, essays, ideas"). The clipper finds what was said
// that mattered; most of it has no piece behind it. The desk lists the
// running stories of the last two weeks whose best clips no published piece
// covers, best first, and starts a conversation in the writing workspace
// seeded with everything the clipper holds on it: the exchanges word for
// word, the background, the story file, the pieces already written, and what
// was said in the House about it before (Hansard, 2016 on). No model runs
// here; the seed is assembled by code, and the workspace does the rest.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type StoryFile, fileOfStory } from "../site/content/store";
import { type BigStory, recentBig, storyFor } from "./bigtoday";
import { isHouse, setting, turnsOf } from "./data";
import { type HansardHit, hansardLink, searchHansard } from "./hansard";
import { OUTSIDE_MIN_SCORE, ottawaDay } from "./queue";
import { piecesOf } from "./substack";

/** How far back the desk looks, and the score a clip needs to count. */
export const DESK_DAYS = 14;
export const DESK_MIN_SCORE = 7;

export interface DeskClip {
  id: string;
  day: string;
  headline: string | null;
  dek: string | null;
  background: string | null;
  speaker: string | null;
  party: string | null;
  text: string;
  turns: string | null;
  related: string | null;
  post_score: number | null;
  story: string;
  kind: string | null;
  source: string;
  source_title: string;
  reasons: string;
  source_url: string | null;
}

export interface DeskStory {
  story: string;
  clips: DeskClip[];
  /** Clips with no published piece behind them. */
  unwritten: DeskClip[];
  /** Published pieces some of its clips bear on. */
  pieces: Array<{ slug: string; title: string }>;
  file: StoryFile | null;
  best: number;
  first: string;
  last: string;
  /** A conversation already started from it, or the story set aside. */
  draftId: string | null;
  status: string | null;
  /** One of the day's biggest news stories it is on (src/clips/bigtoday.ts),
   *  by its lead headline and how many outlets carry it. */
  big?: { title: string; outlets: number } | null;
}

/** Ranks stories: most clips with no piece, then the best score, then the
 *  newest. Pure, for the tests. */
export function rankStories(stories: DeskStory[]): DeskStory[] {
  return [...stories].sort(
    (a, b) =>
      Number(Boolean(b.big)) - Number(Boolean(a.big)) ||
      Number(b.unwritten.length > 0) - Number(a.unwritten.length > 0) ||
      b.best - a.best ||
      b.unwritten.length - a.unwritten.length ||
      b.last.localeCompare(a.last),
  );
}

/** Groups clips by story into the desk's rows. Pure, for the tests. */
export function groupStories(
  clips: DeskClip[],
  marks: Map<string, { draft_id: string | null; status: string }>,
  piecesFor: (related: string | null) => Array<{ slug: string; title: string }> = piecesOf,
  fileFor: (story: string) => StoryFile | null = fileOfStory,
): DeskStory[] {
  // One story however its name was capitalised; it keeps the newest spelling.
  const by = new Map<string, { story: string; list: DeskClip[] }>();
  for (const c of clips) {
    const story = c.story.trim();
    if (!story) continue;
    const k = story.toLowerCase();
    const had = by.get(k);
    if (had) had.list.push(c);
    else by.set(k, { story, list: [c] });
  }
  const out: DeskStory[] = [];
  for (const { story, list } of by.values()) {
    const sorted = [...list].sort(
      (a, b) => (b.post_score ?? 0) - (a.post_score ?? 0) || b.day.localeCompare(a.day),
    );
    const pieces = new Map<string, string>();
    const unwritten: DeskClip[] = [];
    for (const c of sorted) {
      const p = piecesFor(c.related);
      for (const x of p) pieces.set(x.slug, x.title);
      if (!p.length) unwritten.push(c);
    }
    const days = sorted.map((c) => c.day).sort();
    const mark = marks.get(story.toLowerCase());
    out.push({
      story,
      clips: sorted,
      unwritten,
      pieces: [...pieces].map(([slug, title]) => ({ slug, title })),
      file: fileFor(story),
      best: sorted[0]?.post_score ?? 0,
      first: days[0] ?? "",
      last: days.at(-1) ?? "",
      draftId: mark?.draft_id ?? null,
      status: mark?.status ?? null,
    });
  }
  return rankStories(out);
}

/** A clip on one of the day's biggest stories reaches the desk from this
 *  score, wherever it was recorded (2026-12-13: seven clips on the
 *  Canada-India deal scored 6 and 7 outside the House and none showed). */
export const BIG_DESK_MIN = 6;

/** The desk: every story of the last DESK_DAYS with a clip scored
 *  DESK_MIN_SCORE or more (OUTSIDE_MIN_SCORE outside the House), and the
 *  stories on today's biggest news from BIG_DESK_MIN, first. */
export async function deskStories(env: Env, now = new Date()): Promise<DeskStory[]> {
  const since = ottawaDay(new Date(now.getTime() - DESK_DAYS * 86400_000));
  const clips = await all<DeskClip>(
    env.DB,
    `SELECT m.id, m.day, m.headline, m.dek, m.background, m.speaker, m.party, m.text, m.turns,
            m.related, m.post_score, m.story, m.kind, m.reasons,
            s.source, COALESCE(s.title, '') AS source_title, s.page_url AS source_url
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE m.day >= ? AND m.status = 'cut' AND m.public = 1 AND m.story IS NOT NULL AND m.story != ''
        AND COALESCE(m.kind, 'clip') NOT IN ('supercut', 'commentary', 'package', 'essay', 'week', 'montage')
        AND COALESCE(m.post_score, 0) >= ${BIG_DESK_MIN} AND m.source_id NOT LIKE 'kick%'
      ORDER BY m.day DESC LIMIT 400`,
    [since],
  ).catch(() => []);
  const marks = await all<{ story: string; draft_id: string | null; status: string }>(
    env.DB,
    "SELECT story, draft_id, status FROM story_desk",
  ).catch(() => []);
  const big = await recentBig(env, 36, now).catch(() => []);
  return deskFrom(clips, new Map(marks.map((m) => [m.story.toLowerCase(), m])), big);
}

/** The desk's rows from clips scored BIG_DESK_MIN or more: a story on one of
 *  the biggest stories keeps them all; any other keeps those over its usual
 *  bar. Pure but for the pieces and files it looks up. */
export function deskFrom(
  clips: DeskClip[],
  marks: Map<string, { draft_id: string | null; status: string }>,
  big: Array<Pick<BigStory, "title" | "outlets" | "keys" | "terms">>,
  piecesFor?: (related: string | null) => Array<{ slug: string; title: string }>,
  fileFor?: (story: string) => StoryFile | null,
): DeskStory[] {
  const text = new Map<string, string>();
  for (const c of clips) {
    const k = c.story.trim().toLowerCase();
    text.set(k, `${text.get(k) ?? c.story} ${c.headline ?? ""}`);
  }
  const onBig = new Map([...text].map(([k, t]) => [k, storyFor(t, big)]));
  const kept = clips.filter(
    (c) =>
      onBig.get(c.story.trim().toLowerCase()) ||
      ((c.post_score ?? 0) >= DESK_MIN_SCORE &&
        (isHouse(c.source, c.source_title) || (c.post_score ?? 0) >= OUTSIDE_MIN_SCORE)),
  );
  const rows = groupStories(kept, marks, piecesFor, fileFor).map((s) => {
    const b = onBig.get(s.story.trim().toLowerCase());
    return { ...s, big: b ? { title: b.title, outlets: b.outlets.length } : null };
  });
  return rankStories(rows);
}

export async function deskStory(env: Env, story: string): Promise<DeskStory | null> {
  const all_ = await deskStories(env);
  return all_.find((s) => s.story.toLowerCase() === story.toLowerCase()) ?? null;
}

/** Notes a conversation started from a story, or a story set aside. */
export async function markStory(
  env: Env,
  story: string,
  status: "drafting" | "aside" | "open",
  draftId?: string,
): Promise<void> {
  if (status === "open") {
    await run(env.DB, "DELETE FROM story_desk WHERE lower(story) = lower(?)", [story]);
    return;
  }
  const had = await one<{ draft_id: string | null }>(
    env.DB,
    "SELECT draft_id FROM story_desk WHERE lower(story) = lower(?)",
    [story],
  );
  await run(
    env.DB,
    `INSERT INTO story_desk (story, draft_id, status, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(story) DO UPDATE SET draft_id = excluded.draft_id, status = excluded.status`,
    [story, draftId ?? had?.draft_id ?? null, status, new Date().toISOString()],
  );
}

const STOP = new Set(
  "a an and the of in on for to with by at from or vs is are was be its it as about over into new".split(
    " ",
  ),
);

/** The searches to try in Hansard for a story, most exact first: its name as
 *  a phrase, then all its words, then its first two. The editor names stories
 *  in a few words of its own ("Bail and repeat offenders"), which members
 *  seldom say as a phrase. Pure, for the tests. */
export function hansardSearches(story: string): string[] {
  const words = (story.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).filter(
    (w) => !STOP.has(w.toLowerCase()),
  );
  const out = [`"${story.replace(/["]/g, "").trim()}"`];
  if (words.length > 1) out.push(words.join(" "));
  if (words.length > 2) out.push(words.slice(0, 2).join(" "));
  return [...new Set(out)];
}

/** What was said in the House about it before its first clip. */
export async function saidBefore(env: Env, s: DeskStory, limit = 8): Promise<HansardHit[]> {
  let hits: HansardHit[] = [];
  for (const q of hansardSearches(s.story)) {
    hits = await searchHansard(env, q, { before: s.first, limit: 30 }).catch(() => []);
    if (hits.length >= 3) break;
  }
  // Spread over the years: newest of each year first, then the rest.
  const seen = new Set<string>();
  const spread: HansardHit[] = [];
  for (const h of [...hits].sort((a, b) => b.day.localeCompare(a.day))) {
    const y = h.day.slice(0, 4);
    if (!seen.has(y)) {
      seen.add(y);
      spread.push(h);
    }
  }
  for (const h of hits) if (!spread.includes(h)) spread.push(h);
  return spread.slice(0, limit);
}

const clipLine = (c: DeskClip) => {
  const where = setting({ source: c.source, source_title: c.source_title, reasons: c.reasons });
  return `${c.headline ?? c.speaker ?? "A clip"} (${where}, ${c.day})`;
};

/** The exchange, turn by turn, as it was captioned. */
function exchange(c: DeskClip): string[] {
  const turns = turnsOf({ turns: c.turns });
  if (!turns.length) return [`> ${c.text.trim()}`];
  return turns.map((t) => {
    const who = [t.name ?? t.speaker, t.party].filter(Boolean).join(", ");
    return `> ${who ? `${who}: ` : ""}${t.text.trim()}`;
  });
}

/** The first message of a conversation started from a story: everything the
 *  clipper holds on it. `mode` is an article or a research report. */
export function storyBrief(
  s: DeskStory,
  history: HansardHit[],
  mode: "article" | "research",
  site = "https://canopticon.com",
  viewers: string[] = [],
): string {
  const clips = (s.unwritten.length ? s.unwritten : s.clips).slice(0, 6);
  const out: string[] = [];
  out.push(
    mode === "article"
      ? `Help me write a piece about "${s.story}", from what was said in Parliament and elsewhere on video over the last two weeks.`
      : `Research "${s.story}": what the record and the public sources show behind what was said on video over the last two weeks.`,
  );
  out.push(
    "",
    "Below is what the clipper holds: the exchanges as captioned (live captions, so names and numbers may be misheard; check them against Hansard or the source before quoting), the background it wrote from the material it was given, and what was said in the House about this before. None of it is in the research record, so quote it with plain quotation marks and cite the clip's page or the Hansard link in Sources, never with <q>.",
  );
  out.push("", `## The clips (${clips.length} of ${s.clips.length})`);
  for (const c of clips) {
    out.push("", `### ${clipLine(c)}`, `${site}/clips/${c.id}`);
    if (c.dek) out.push(c.dek);
    out.push("", ...exchange(c));
    if (c.background) out.push("", `Background: ${c.background}`);
    if (c.source_url) out.push(`Full recording: ${c.source_url}`);
  }
  if (s.pieces.length) {
    out.push("", "## Pieces already published on it");
    for (const p of s.pieces) out.push(`- ${p.title}: ${site}/articles/${p.slug}`);
    out.push(
      "Read them first. Build on them and cite them rather than repeating them; say what is new.",
    );
  }
  const f = s.file;
  if (f) {
    out.push("", `## The story file: ${f.title}`, `${site}/files/${f.slug}`, f.dek);
    const st = f.statements.slice(-8);
    if (st.length) {
      out.push("", "Statements on file (word for word from their pieces):");
      for (const x of st)
        out.push(`- ${x.who}${x.role ? `, ${x.role}` : ""}, ${x.when}: "${x.said}"`);
    }
    const shown = f.contradictions.filter((x) => x.status === "shown");
    if (shown.length) {
      out.push("", "Where the statements don't fit (approved):");
      for (const x of shown) out.push(`- ${x.title}: ${x.note}`);
    }
    if (f.open.length) {
      out.push("", "Not known yet:");
      for (const q of f.open) out.push(`- ${q}`);
    }
    if (f.next_date) out.push("", `Next: ${f.next_date}, ${f.next_what ?? ""}`.trim());
  }
  if (history.length) {
    out.push("", "## Said in the House before (Hansard, Oral Questions)");
    for (const h of history) {
      const who = [h.name, h.detail, h.party].filter(Boolean).join(", ");
      const text = h.text.length > 420 ? `${h.text.slice(0, 420).trimEnd()} …` : h.text;
      out.push(
        "",
        `- ${h.day}, ${who}${h.subject ? ` (on ${h.subject})` : ""}${h.lang === "FR" ? " [Hansard's English translation of French]" : ""}:`,
        `  "${text}"`,
        `  ${hansardLink(h)}`,
      );
    }
    out.push(
      "",
      "Look for what changed: a position then and now, a promise and what happened, a figure that moved.",
    );
  }
  if (viewers.length) {
    // What viewers ask under the videos (2026-12-15, clips/yt-insights.ts).
    out.push(
      "",
      "## What viewers ask and say (YouTube comments)",
      ...viewers,
      "",
      "These are comments, not facts: they show what people want answered or have wrong. Answer a question here if the piece can, and never quote a commenter.",
    );
  }
  out.push(
    "",
    mode === "article"
      ? "Before drafting, tell me the opening and the two or three points this could make, each starting with its specific case, as the writing process asks, and what each point still needs checked. If there is no point yet, say so and say what research would find one. Don't draft until I say go."
      : "Lay out the questions this raises that the public record can answer, then research them. Say plainly what you could not find.",
  );
  return out.join("\n");
}

/** Makes up the brief for a story by name, with its Hansard history. */
export async function briefFor(
  env: Env,
  story: string,
  mode: "article" | "research",
): Promise<{ story: DeskStory; brief: string } | null> {
  const s = await deskStory(env, story);
  if (!s) return null;
  const history = await saidBefore(env, s);
  const yi = await import("./yt-insights");
  const viewers = yi.commentLines(await yi.storyComments(env, s.story).catch(() => []));
  return { story: s, brief: storyBrief(s, history, mode, undefined, viewers) };
}
