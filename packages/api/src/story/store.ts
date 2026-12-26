// What he keeps for a story, the names it looks for, and the chats begun from
// it (migration 0125). The story itself is in content/stories.json.

import { PUBLICATION } from "../chat/store";
import { setting } from "../clips/data";
import { type HansardHit, hansardLink } from "../clips/hansard";
import type { FootageHit } from "../clips/library";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { loaded, record } from "../records/store";
import type { Story } from "../site/content/store";
import { money, recordHref } from "../site/pages/records";
import type { FollowName } from "./find";

export const KEEPS = ["money", "house", "video"] as const;
export type KeepKind = (typeof KEEPS)[number];
export interface Kept {
  kind: KeepKind;
  ref: string;
  /** The amount and who received it, or the words, exactly as found. */
  title: string;
  about: string;
  href: string;
}
type Row = { kind: string; ref: string; title: string; about: string; href: string };

export const moneyRef = (r: { org: string; ref: string }) => `${r.org}|${r.ref}`;
export const videoRef = (h: { source_id: string; t: number }) => `${h.source_id}|${h.t}`;

/** The words and the source of one thing found, read again from where it is
 *  kept, so what is stored is the record's and never the page's. */
export async function read(
  env: Env,
  kind: KeepKind,
  ref: string,
): Promise<Omit<Kept, "kind" | "ref"> | null> {
  if (kind === "money") {
    const [org = "", ...rest] = ref.split("|");
    const at = await loaded(env);
    const r = at ? await record(env, at, org, rest.join("|")) : null;
    if (!r) return null;
    return {
      title: `${money(r.value)} to ${r.recipient || "a recipient not named"}`,
      about: [
        r.orgTitle,
        r.title || r.program || r.description.slice(0, 200),
        r.start ? `started ${r.start}` : "",
        r.end ? `ends ${r.end}` : "",
      ]
        .filter(Boolean)
        .join(", "),
      href: recordHref(r.org, r.ref),
    };
  }
  if (kind === "house") {
    if (!/^\d+$/.test(ref)) return null;
    const h = await one<HansardHit>(
      env.DB,
      "SELECT sitting, day, name, detail, party, subject, lang, item_id, text FROM hansard WHERE item_id = ? LIMIT 1",
      [ref],
    );
    if (!h) return null;
    return {
      title: h.text,
      about: `${[h.name, h.detail, h.party].filter(Boolean).join(", ")}, Question Period, ${h.day}${h.lang === "FR" ? ", said in French, Hansard's translation" : ""}`,
      href: hansardLink(h),
    };
  }
  const i = ref.lastIndexOf("|");
  const h = await one<FootageHit>(
    env.DB,
    `SELECT f.text, f.speaker, f.party, f.source_id, f.t, s.title, s.day, s.source, s.page_url
       FROM footage f JOIN clip_sources s ON s.id = f.source_id WHERE f.source_id = ? AND f.t = ? LIMIT 1`,
    [ref.slice(0, i), Number(ref.slice(i + 1))],
  );
  if (!h) return null;
  return {
    title: h.text,
    about: `${h.speaker || "Speaker not named"}${h.party ? `, ${h.party}` : ""}, ${setting({ source: h.source, source_title: h.title, reasons: "" })}, ${h.day}, live captions`,
    href: h.page_url ?? "",
  };
}

/** What is kept for a story, as "kind-ref". */
export async function keptFor(env: Env, userId: string, slug: string): Promise<Set<string>> {
  const rows = await all<{ kind: string; ref: string }>(
    env.DB,
    "SELECT kind, ref FROM story_items WHERE user_id = ? AND publication = ? AND story = ? AND kind IN ('money', 'house', 'video')",
    [userId, PUBLICATION, slug],
  );
  return new Set(rows.map((r) => `${r.kind}-${r.ref}`));
}

export function storyStore(env: Env, userId: string, story: Story) {
  const key = [userId, PUBLICATION, story.slug];
  const put = (kind: string, ref: string, x: Partial<Row> = {}) =>
    run(
      env.DB,
      "INSERT INTO story_items (user_id, publication, story, kind, ref, title, about, href, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      [...key, kind, ref, x.title ?? "", x.about ?? "", x.href ?? "", new Date().toISOString()],
    );
  const drop = (kind: string, ref: string) =>
    run(
      env.DB,
      "DELETE FROM story_items WHERE user_id = ? AND publication = ? AND story = ? AND kind = ? AND ref = ?",
      [...key, kind, ref],
    );
  const own = story.follow ?? [];
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return {
    /** What he kept, newest first, and the names looked for now. */
    async items(): Promise<{
      kept: Kept[];
      names: FollowName[];
      clips: string[];
      cards: string[];
    }> {
      const rows = await all<Row>(
        env.DB,
        "SELECT kind, ref, title, about, href FROM story_items WHERE user_id = ? AND publication = ? AND story = ? ORDER BY created_at DESC",
        key,
      );
      const off = rows.filter((r) => r.kind === "noname").map((r) => r.ref);
      const added = rows.filter((r) => r.kind === "name").map((r) => ({ name: r.ref }));
      return {
        kept: rows.filter((r): r is Row & Kept => KEEPS.some((k) => k === r.kind)),
        clips: rows.filter((r) => r.kind === "clip").map((r) => r.ref),
        cards: rows.filter((r) => r.kind === "card").map((r) => r.ref),
        names: [...own.filter((n) => !off.some((o) => same(o, n.name))), ...added.reverse()],
      };
    },
    /** Keep one thing found. False when it is not there to keep. */
    async keep(kind: KeepKind, ref: string): Promise<boolean> {
      const found = await read(env, kind, ref);
      if (found) await put(kind, ref, found);
      return !!found;
    },
    async letGo(kind: KeepKind, ref: string): Promise<void> {
      await drop(kind, ref);
    },
    async addName(name: string): Promise<void> {
      const mine = own.find((n) => same(n.name, name));
      if (mine) await drop("noname", mine.name);
      else await put("name", name);
    },
    async dropName(name: string): Promise<void> {
      const mine = own.find((n) => same(n.name, name));
      if (mine) await put("noname", mine.name);
      else await drop("name", name);
    },
  };
}

/** Something cut or drawn for a story: a clip by its id, a record's card by
 *  its payment. Kept beside what he kept, and never given to the writer. */
export async function madeFor(
  env: Env,
  userId: string,
  slug: string,
  kind: "clip" | "card",
  ref: string,
): Promise<void> {
  await run(
    env.DB,
    "INSERT INTO story_items (user_id, publication, story, kind, ref, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
    [userId, PUBLICATION, slug, kind, ref, new Date().toISOString()],
  );
}

/** Every clip cut for a story, by the story. */
export async function clipsCut(env: Env, userId: string): Promise<Map<string, string[]>> {
  const rows = await all<{ story: string; ref: string }>(
    env.DB,
    "SELECT story, ref FROM story_items WHERE user_id = ? AND publication = ? AND kind = 'clip' ORDER BY created_at DESC LIMIT 1000",
    [userId, PUBLICATION],
  );
  const out = new Map<string, string[]>();
  for (const r of rows) out.set(r.story, [...(out.get(r.story) ?? []), r.ref]);
  return out;
}

/** The stories a clip or a card was made for, for the way back to them. */
export async function storiesOf(
  env: Env,
  userId: string,
  kind: "clip" | "card",
  ref: string,
): Promise<string[]> {
  const rows = await all<{ story: string }>(
    env.DB,
    "SELECT story FROM story_items WHERE user_id = ? AND publication = ? AND kind = ? AND ref = ? ORDER BY created_at DESC",
    [userId, PUBLICATION, kind, ref],
  );
  return rows.map((r) => r.story);
}

export interface StoryWork {
  id: string;
  title: string;
  updatedAt: string;
  working: boolean;
  /** What it became: a piece or report's kind, and whether it is out. */
  kind: "article" | "research" | "read" | null;
  written: boolean;
  slug: string | null;
  savedAs: string | null;
}

/** The chats begun from a story, newest first. */
export async function storyWork(env: Env, userId: string, story: string): Promise<StoryWork[]> {
  const rows = await all<{
    id: string;
    title: string;
    updated_at: string;
    work_beat: string | null;
    kind: StoryWork["kind"];
    status: string | null;
    slug: string | null;
    meta: string | null;
    chars: number | null;
  }>(
    env.DB,
    `SELECT a.id, a.title, a.updated_at, a.work_beat, d.kind, d.status, d.slug, d.meta, length(d.body_md) AS chars
       FROM admin_chats a LEFT JOIN drafts d ON d.id = a.draft_id AND d.user_id = a.user_id
      WHERE a.user_id = ? AND a.story = ? ORDER BY a.updated_at DESC LIMIT 60`,
    [userId, story],
  );
  return rows.map((r) => {
    let meta: { title?: string; savedAs?: string } = {};
    try {
      meta = JSON.parse(r.meta ?? "{}");
    } catch {
      // An unreadable draft goes by its chat's name.
    }
    return {
      id: r.id,
      title: meta.title || r.title,
      updatedAt: r.updated_at,
      working: !!r.work_beat,
      kind: r.kind,
      written: (r.chars ?? 0) > 0,
      slug: r.kind === "article" && r.status === "published" ? r.slug : null,
      savedAs: meta.savedAs ?? null,
    };
  });
}

/** Published pieces written in a story's chats, by address: they belong to
 *  that story on the site too. */
export async function piecesOfStories(env: Env, userId: string): Promise<Map<string, string>> {
  const rows = await all<{ slug: string; story: string }>(
    env.DB,
    `SELECT d.slug, a.story FROM admin_chats a JOIN drafts d ON d.id = a.draft_id AND d.user_id = a.user_id
      WHERE a.user_id = ? AND a.story IS NOT NULL AND d.status = 'published' AND d.slug IS NOT NULL`,
    [userId],
  );
  return new Map(rows.map((r) => [r.slug, r.story]));
}
