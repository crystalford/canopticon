// The stories a person starts themselves (2026-12-25, the author: "yes", on
// finding something and starting a story from it without anybody editing a
// file; migration 0127). A story is theirs alone until they put it on the
// site. The stories in content/stories.json can be renamed and closed the
// same way; those stay on the site either way.

import { PUBLICATION } from "../chat/store";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type Story, article, fileStories, storyDef } from "../site/content/store";
import { publicReports } from "./research";
import { clipsCut, piecesOfStories } from "./store";

/** A story as Admin shows it. */
export interface MyStory extends Story {
  /** On the site for anyone to read. */
  live: boolean;
  closed: boolean;
  /** Started by them, and not a line of content/stories.json. */
  own: boolean;
}

interface Row {
  slug: string;
  title: string;
  dek: string;
  clips: string;
  status: "private" | "live" | "file";
  closed_at: string | null;
  updated_at: string;
}

const listOf = (s: string): string[] => {
  try {
    const l = JSON.parse(s);
    return Array.isArray(l) ? l.map(String) : [];
  } catch {
    return [];
  }
};

/** A story they started, with the pieces written from it and out. Its picture
 *  and its field are its newest piece's. Pure. */
export function storyOfRow(r: Row, pieces: string[]): MyStory {
  const first = pieces[0] ? article(pieces[0]) : null;
  return {
    slug: r.slug,
    title: r.title,
    dek: r.dek,
    field: first?.topic ?? "",
    photo: pieces[0] ?? "",
    clips: listOf(r.clips),
    follow: [],
    pieces,
    own: true,
    live: r.status === "live",
    closed: !!r.closed_at,
  };
}

const ofFile = (s: Story, r?: Row): MyStory => ({
  ...s,
  // With what was written from its page since.
  pieces: storyDef(s.slug)?.pieces ?? s.pieces,
  title: r?.title || s.title,
  dek: r?.dek || s.dek,
  own: false,
  live: true,
  closed: !!r?.closed_at,
});

const COLS = "slug, title, dek, clips, status, closed_at, updated_at";

const rowsOf = (env: Env, userId: string) =>
  all<Row>(
    env.DB,
    `SELECT ${COLS} FROM own_stories WHERE user_id = ? AND publication = ? ORDER BY updated_at DESC`,
    [userId, PUBLICATION],
  );

const piecesFor = (written: Map<string, string>, slug: string) =>
  [...written]
    .filter(([p, to]) => to === slug && article(p))
    .map(([p]) => p)
    .sort((a, b) => (article(b)?.date ?? "").localeCompare(article(a)?.date ?? ""));

/** Every story with a page in Admin: theirs first, the newest touched first,
 *  then the site's. */
export async function myStories(env: Env, userId: string | null): Promise<MyStory[]> {
  const filed = fileStories().filter((s) => s.follow?.length);
  if (!userId) return filed.map((s) => ofFile(s));
  const [rows, written] = await Promise.all([rowsOf(env, userId), piecesOfStories(env, userId)]);
  const by = new Map(rows.map((r) => [r.slug, r]));
  return [
    ...rows
      .filter((r) => r.status !== "file")
      .map((r) => storyOfRow(r, piecesFor(written, r.slug))),
    ...filed.map((s) => ofFile(s, by.get(s.slug))),
  ];
}

/** One story with a page in Admin, or null. */
export async function followed(
  env: Env,
  userId: string | null,
  slug: string,
): Promise<MyStory | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const s = fileStories().find((x) => x.slug === slug && x.follow?.length);
  const r = userId
    ? await one<Row>(
        env.DB,
        `SELECT ${COLS} FROM own_stories WHERE user_id = ? AND publication = ? AND slug = ?`,
        [userId, PUBLICATION, slug],
      )
    : null;
  if (s) return ofFile(s, r ?? undefined);
  if (!r || !userId || r.status === "file") return null;
  return storyOfRow(r, piecesFor(await piecesOfStories(env, userId), slug));
}

const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max).trim();

export const slugOf = (title: string): string =>
  title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");

/** The names to look for, as typed with commas or on lines of their own. A
 *  name needs two letters in a row, or it would match nearly everything. */
export function namesTyped(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[,;\n]/)
    .map((x) => clean(x.replace(/["“”]/g, " "), 60))
    .filter((x) => {
      const k = x.toLowerCase();
      if (!/[\p{L}\p{N}]{2}/u.test(x) || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 12);
}

/** Pages under /admin/stories that are not a story. */
const TAKEN = new Set(["new", "keep", "unfiled"]);

export interface NewStory {
  title: string;
  dek?: string;
  clips?: string[];
}

/** Starts a story and gives its address. Null without a title. */
export async function startStory(env: Env, userId: string, s: NewStory): Promise<string | null> {
  const title = clean(s.title, 90);
  const base = slugOf(title) || (title ? "story" : "");
  if (!base) return null;
  const used = new Set([
    ...TAKEN,
    ...fileStories().map((x) => x.slug),
    ...(await rowsOf(env, userId)).map((r) => r.slug),
  ]);
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  const now = new Date().toISOString();
  await run(
    env.DB,
    "INSERT INTO own_stories (user_id, publication, slug, title, dek, clips, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'private', ?, ?)",
    [
      userId,
      PUBLICATION,
      slug,
      title,
      clean(s.dek ?? "", 240),
      JSON.stringify((s.clips ?? []).map((x) => clean(x, 120)).filter(Boolean)),
      now,
      now,
    ],
  );
  return slug;
}

/** Writes part of a story's row, making one for a story of the site's. */
async function put(
  env: Env,
  userId: string,
  s: MyStory,
  to: { title?: string; dek?: string; closed?: boolean; live?: boolean },
): Promise<void> {
  const now = new Date().toISOString();
  const title = to.title ?? s.title;
  const dek = to.dek ?? s.dek;
  const closed = (to.closed ?? s.closed) ? now : null;
  const status = s.own ? ((to.live ?? s.live) ? "live" : "private") : "file";
  await run(
    env.DB,
    `INSERT INTO own_stories (user_id, publication, slug, title, dek, status, closed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, publication, slug) DO UPDATE SET title = excluded.title, dek = excluded.dek, status = excluded.status, closed_at = excluded.closed_at, updated_at = excluded.updated_at`,
    [userId, PUBLICATION, s.slug, title, dek, status, closed, now, now],
  );
}

/** A new title and line. False without a title. */
export async function renameStory(
  env: Env,
  userId: string,
  s: MyStory,
  to: { title: string; dek: string },
): Promise<boolean> {
  const title = clean(to.title, 90);
  if (!title) return false;
  await put(env, userId, s, { title, dek: clean(to.dek, 240) });
  return true;
}

/** Something was kept for it: it goes to the top of the list. */
export const touchStory = (env: Env, userId: string, slug: string) =>
  run(
    env.DB,
    "UPDATE own_stories SET updated_at = ? WHERE user_id = ? AND publication = ? AND slug = ?",
    [new Date().toISOString(), userId, PUBLICATION, slug],
  );

export const closeStory = (env: Env, userId: string, s: MyStory, closed: boolean) =>
  put(env, userId, s, { closed });

/** On the site, or off it. A story goes up once a piece from it is out or a
 *  report filed in it is published, since that is what its page there holds. */
export async function showStory(
  env: Env,
  userId: string,
  s: MyStory,
  live: boolean,
): Promise<boolean> {
  if (!s.own) return false;
  if (live && !s.pieces.length && !(await publicReports(env, userId)).get(s.slug)?.length)
    return false;
  await put(env, userId, s, { live });
  return true;
}

/** What the public pages show of them: the ones put on the site, and new
 *  titles for the site's own (site/uploads.ts). Closing changes neither. */
export async function publicStories(
  env: Env,
  userId: string,
): Promise<{
  own: Story[];
  named: Map<string, { title: string; dek: string }>;
  /** Clips cut for each. Only those on the site are ever shown. */
  cut: Map<string, string[]>;
}> {
  const [rows, made] = await Promise.all([rowsOf(env, userId), clipsCut(env, userId)]);
  const written = rows.some((r) => r.status === "live") ? await piecesOfStories(env, userId) : null;
  return {
    cut: made,
    own: rows
      .filter((r) => r.status === "live")
      .map((r) => {
        const {
          own: _o,
          live: _l,
          closed: _c,
          ...s
        } = storyOfRow(r, piecesFor(written ?? new Map(), r.slug));
        return s;
      }),
    named: new Map(
      rows.filter((r) => r.status === "file").map((r) => [r.slug, { title: r.title, dek: r.dek }]),
    ),
  };
}
