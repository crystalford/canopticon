// What a video essay draws on (2026-12-10): from a published piece, its chart,
// the clips related to it and its story file; from an idea (essay-ideas.ts),
// the same of everything the idea names. The essay itself is made in the one
// editor (older.ts, stack.ts).

import type { Env } from "../env";
import { all } from "../lib/d1";
import { type StoryFile, allFiles, article, fileOfStory, storyFile } from "../site/content/store";
import type { GraphOffer } from "./package";

/** The piece a video essay starts from, by its row's clip_id. */
function pieceOfEssay(clipId: string | null | undefined): string | null {
  const m = /^piece:([a-z0-9-]+)$/.exec(clipId ?? "");
  return m?.[1] ?? null;
}

/** The story file that lists the piece among its pieces. */
export function fileOfPiece(slug: string): StoryFile | null {
  return allFiles().find((f) => f.pieces.includes(slug)) ?? null;
}

/** The piece's chart as a graph the essay can show: its bars as written, the
 *  largest lit. A bar whose value is not a plain number is left out. */
export function graphsOfPiece(slug: string): GraphOffer[] {
  const a = article(slug);
  if (!a?.chart?.length) return [];
  const items = a.chart
    .map((bar) => {
      const [label = "", value = ""] = bar.split("|").map((x) => x.trim());
      const n = Number(value.replace(/,/g, ""));
      if (!label || !Number.isFinite(n)) return null;
      const text = `${a.chart_prefix ?? ""}${value}${a.chart_unit ?? ""}`.trim();
      return { label: label.slice(0, 34), value: n, text: text.slice(0, 16) };
    })
    .filter((x): x is { label: string; value: number; text: string } => !!x)
    .slice(0, 6);
  if (!items.length) return [];
  const top = Math.max(...items.map((i) => i.value));
  return [
    {
      n: 1,
      kind: items.length === 1 ? "number" : "bars",
      title: (a.chart_title || a.headline || a.title).slice(0, 90),
      items: items.map((i) => (i.value === top ? { ...i, hot: true } : i)),
      source: `Source: canopticon.com/articles/${slug}`,
    },
  ];
}

/** The cut clips an essay can show: those related to the piece, then those
 *  of the story its story file covers, best first, six at most. */
export async function essayFootageIds(env: Env, slug: string): Promise<string[]> {
  const route = `/articles/${slug}`;
  const story = fileOfPiece(slug)?.story ?? null;
  const rows = await all<{ id: string }>(
    env.DB,
    `SELECT id FROM clip_moments
     WHERE status = 'cut' AND clip_key IS NOT NULL
       AND COALESCE(kind, 'clip') NOT IN ('commentary', 'package', 'essay', 'week', 'supercut', 'montage')
       AND (related LIKE ? OR (? IS NOT NULL AND story = ?))
     ORDER BY (related LIKE ?) DESC, COALESCE(post_score, 0) DESC, day DESC
     LIMIT 6`,
    [`%"${route}"%`, story, story, `%"${route}"%`],
  );
  return rows.map((r) => r.id);
}

/** What a video essay's footage, graphs and cards come from: for one made
 *  from a piece, that piece; for one made from an idea (essay-ideas.ts,
 *  2026-12-13), every piece, story file and clip story it draws on. */
export async function essaySources(
  env: Env,
  clipId: string,
): Promise<{
  pieces: string[];
  footage: string[];
  graphs: GraphOffer[];
  files: StoryFile[];
} | null> {
  const slug = pieceOfEssay(clipId);
  if (slug) {
    if (!article(slug)) return null;
    const file = fileOfPiece(slug);
    return {
      pieces: [slug],
      footage: await essayFootageIds(env, slug),
      graphs: graphsOfPiece(slug),
      files: file ? [file] : [],
    };
  }
  const m = /^idea:([a-f0-9]{16})$/.exec(clipId);
  if (!m?.[1]) return null;
  const { ideaById } = await import("./essay-ideas");
  const idea = await ideaById(env, m[1]);
  if (!idea) return null;
  const pieces = idea.draws.filter((d) => d.kind === "piece" && article(d.key)).map((d) => d.key);
  const footage: string[] = [];
  for (const d of idea.draws.filter((x) => x.kind === "story"))
    for (const id of d.clips ?? []) if (!footage.includes(id)) footage.push(id);
  for (const p of pieces)
    for (const id of await essayFootageIds(env, p)) if (!footage.includes(id)) footage.push(id);
  const graphs = pieces
    .flatMap((p) => graphsOfPiece(p))
    .slice(0, 3)
    .map((g, i) => ({ ...g, n: i + 1 }));
  const files: StoryFile[] = [];
  const addFile = (f: StoryFile | null) => {
    if (f && !files.some((x) => x.slug === f.slug)) files.push(f);
  };
  for (const d of idea.draws) {
    if (d.kind === "file") addFile(storyFile(d.key));
    if (d.kind === "story") addFile(fileOfStory(d.key));
  }
  for (const p of pieces) addFile(fileOfPiece(p));
  return { pieces, footage: footage.slice(0, 8), graphs, files };
}
