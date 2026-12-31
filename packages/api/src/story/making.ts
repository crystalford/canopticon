// What he has begun and not finished, of every kind, newest first
// (2026-12-25): pieces and research, videos laid out shot by shot, and the
// commentary, news packages and video essays he records. Each part is read
// only while its add-on is on; one that cannot be read is left out.

import { on } from "../addons/state";
import { draftTitle } from "../chat/piece";
import { openedAs } from "../clips/older";
import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { productions, shotsOf } from "../productions/productions";
import { d1Drafts } from "../write/drafts";

export type MakingKind = "Piece" | "Research" | "Video" | "Commentary" | "News package" | "Essay";

export interface Making {
  href: string;
  title: string;
  kind: MakingKind;
  /** Where it stands, in words. */
  state: string;
  /** It waits on him, where the rest is under way or only begun. */
  yours: boolean;
  /** Set up for him and never worked on: lines nobody has recorded, a piece
   *  with nothing in it. In the list, and kept off Home. */
  untouched?: boolean;
  at: string;
}

/** Not touched for this long, it folds away and leaves Home. */
export const RESTING_DAYS = 21;
export const isResting = (m: Making, now = new Date()): boolean =>
  now.getTime() - Date.parse(m.at) > RESTING_DAYS * 86_400_000;

const iso = (t: string) => (/T/.test(t) ? t : `${t.replace(" ", "T")}Z`);

const RECORDED: Record<string, [string, boolean]> = {
  draft: ["ready for you to record", true],
  recording: ["recording not finished", true],
  recorded: ["recorded, being made", false],
  rendering: ["being made", false],
  done: ["ready to watch, not on the site", true],
  failed: ["could not be made", true],
};

async function writing(env: Env, userId: string): Promise<Making[]> {
  const list = (await d1Drafts(env, userId).list()).filter(
    (d) =>
      !d.meta.closed &&
      (d.usage.cents > 0 || d.meta.title) &&
      ((d.kind === "article" && d.status !== "published" && on("pieces")) ||
        (d.kind === "research" && !d.meta.savedAs && on("research"))),
  );
  if (!list.length) return [];
  // The list carries no text, so ask which have any.
  const rows = await all<{ id: string; n: number }>(
    env.DB,
    "SELECT id, length(body_md) AS n FROM drafts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200",
    [userId],
  ).catch(() => []);
  const long = new Map(rows.map((r) => [r.id, r.n ?? 0]));
  return list.map((d) => {
    const written = (long.get(d.id) ?? 0) >= 400;
    return {
      href: `/admin/write/${d.id}`,
      title: draftTitle(d),
      kind: d.kind === "article" ? ("Piece" as const) : ("Research" as const),
      state: written
        ? d.kind === "article"
          ? "draft ready to read"
          : "report ready to read"
        : "nothing written yet",
      yours: written,
      untouched: !written,
      at: d.updatedAt,
    };
  });
}

/** Opened in the editor: the one there stands for it. */
async function laidOut(env: Env, opened: Map<string, string>): Promise<Making[]> {
  const list = (await productions(env)).filter((p) => !opened.has(`production:${p.slug}`));
  return Promise.all(
    list.map(async (p) => {
      const shots = await shotsOf(env, p.id);
      const voiced = shots.filter((s) => s.voice_s).length;
      return {
        href: `/admin/studio/open/production:${p.slug}`,
        title: p.title,
        kind: "Video" as const,
        state: shots.length
          ? `${voiced} of ${shots.length} ${shots.length === 1 ? "shot" : "shots"} recorded`
          : "no shots yet",
        yours: voiced < shots.length || !shots.length,
        untouched: !shots.length,
        at: iso(p.updated_at),
      };
    }),
  );
}

type Rec = {
  id: string;
  clip_id: string;
  kind: string | null;
  status: string;
  plan: string | null;
  takes: string | null;
  out_id: string | null;
  live: number;
  at: string;
  headline: string | null;
};

/** What has been recorded, or is to be: everything not finished, or, over some
 *  clips, all of it. */
async function recorded(
  env: Env,
  over?: string[],
  opened: Map<string, string> = new Map(),
): Promise<Making[]> {
  const ids = over?.slice(0, 80) ?? [];
  if (over && !ids.length) return [];
  const rows = await all<Rec>(
    env.DB,
    `SELECT r.id, r.clip_id, r.kind, r.status, r.plan, r.takes, r.out_id, COALESCE(o.public, 0) AS live,
            COALESCE(r.updated_at, r.created_at) AS at, c.headline
       FROM clip_commentaries r
       LEFT JOIN clip_moments c ON c.id = r.clip_id
       LEFT JOIN clip_moments o ON o.id = r.out_id
      WHERE COALESCE(r.kind, 'commentary') != 'practice' AND r.clip_id NOT LIKE 'practice:%'
        AND ${over ? `r.clip_id IN (${ids.map(() => "?").join(",")})` : "(r.status != 'done' OR (o.id IS NOT NULL AND COALESCE(o.public, 0) = 0))"}
      ORDER BY at DESC LIMIT 60`,
    ids,
  );
  return rows.flatMap((r) => {
    if (opened.has(r.id)) return [];
    if (r.kind === "stack" || r.kind === "montage") return on("videos") ? [madeHere(r)] : [];
    const kind =
      r.kind === "essay" ? "Essay" : r.kind === "package" ? "News package" : "Commentary";
    if (!on(kind === "Essay" ? "videos" : "commentary")) return [];
    let title = "";
    try {
      title = JSON.parse(r.plan ?? "{}").title ?? "";
    } catch {}
    const [state, yours] = r.live
      ? (["on the site", false] as const)
      : (RECORDED[r.status] ?? ([r.status, false] as const));
    return [
      {
        // Made, it is a video of its own, with its own page to send it from.
        href:
          r.status === "done" && r.out_id
            ? `/admin/clips/${r.out_id}`
            : `/admin/studio/open/${r.id}`,
        title: title || r.headline || (kind === "Essay" ? "A video essay" : "A clip"),
        kind: kind as MakingKind,
        state,
        yours,
        untouched: r.status === "draft",
        at: iso(r.at),
      },
    ];
  });
}

/** A video of the editor. One from before turns were parts (kind 'montage')
 *  opens there too. */
function madeHere(r: Rec): Making {
  const montage = r.kind === "montage";
  let title = "";
  let parts: Array<{ id?: string; kind?: string }> = [];
  let said = new Set<string>();
  let spoken = false;
  try {
    const p = JSON.parse(r.plan ?? "{}");
    spoken = p.spoken === true;
    title = p.title ?? "";
    parts = (montage ? p.shots : p.parts) ?? [];
    said = new Set((JSON.parse(r.takes || "[]") as Array<{ part: string }>).map((t) => t.part));
  } catch {}
  const lines = parts.filter((p) => p.kind === "you");
  const turns = montage ? parts.length : parts.filter((p) => p.kind === "turn").length;
  const mine = lines.length;
  const left = lines.filter((p) => !said.has(p.id ?? "")).length;
  const some = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const [state, yours] = r.live
    ? (["on the site", false] as const)
    : r.status === "draft"
      ? turns && !mine
        ? ([`${some(turns, "short turn")} so far`, true] as const)
        : ([
            !mine
              ? "nothing to record yet"
              : !left
                ? "recorded, ready to make"
                : left < mine
                  ? `${mine - left} of ${mine} lines recorded`
                  : `${some(mine, "line")} for you to record`,
            true,
          ] as const)
      : (RECORDED[r.status] ?? ([r.status, false] as const));
  return {
    href: montage
      ? `/admin/studio/open/${r.id}`
      : spoken
        ? `/admin/say/${r.id}`
        : `/admin/videos/${r.id}${r.status === "draft" && left === mine && mine ? "/record" : ""}`,
    title: title || "A video",
    kind: "Video",
    state,
    yours,
    untouched: !parts.length,
    at: iso(r.at),
  };
}

/** Everything recorded over these clips, finished or not. */
export const recordedOn = async (env: Env, clips: string[]) =>
  recorded(env, clips, await openedAs(env));

export async function making(env: Env, userId: string | null): Promise<Making[]> {
  const opened = await openedAs(env);
  const parts = await Promise.all([
    userId ? writing(env, userId).catch(() => []) : [],
    on("videos") ? laidOut(env, opened).catch(() => []) : [],
    recorded(env, undefined, opened).catch(() => []),
  ]);
  return parts.flat().sort((a, b) => b.at.localeCompare(a.at));
}

/** What is behind the page's other two rows: ideas not yet used, and when he
 *  last practised. */
export async function makingMore(env: Env): Promise<{ ideas: number; practised: string | null }> {
  const [ideas, take] = await Promise.all([
    on("videos")
      ? one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM essay_ideas WHERE status IN ('new', 'kept')",
        ).catch(() => null)
      : null,
    on("practice")
      ? one<{ at: string | null }>(
          env.DB,
          "SELECT MAX(created_at) AS at FROM clip_commentaries WHERE clip_id LIKE 'practice:%'",
        ).catch(() => null)
      : null,
  ]);
  return { ideas: ideas?.n ?? 0, practised: take?.at ?? null };
}

/** Videos with him in them, and montages, that are on the site: the last few. */
export async function finishedVideos(
  env: Env,
): Promise<Array<{ href: string; title: string; at: string }>> {
  if (!on("videos")) return [];
  const rows = await all<{ id: string; headline: string | null; at: string }>(
    env.DB,
    `SELECT id, headline, COALESCE(cut_at, updated_at, created_at) AS at FROM clip_moments
      WHERE kind IN ('commentary', 'package', 'essay', 'montage') AND status = 'cut' AND public = 1
      ORDER BY at DESC LIMIT 6`,
  ).catch(() => []);
  return rows.map((r) => ({
    href: `/admin/clips/${r.id}`,
    title: r.headline || "A video",
    at: iso(r.at),
  }));
}
