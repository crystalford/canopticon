// The research filed in a project (2026-12-30, the author: "Canopticon should
// have a project file. So like factory reset is a project. So I could open that
// project and that's where all the research that I've done goes to"). A project
// is a story in Admin; a report filed in it is a row of story_items:
//   kind "report"  ref = the document's id, title = what the project calls it
//                  ("" for its own title), about = its subject in the project
//   kind "chat"    ref = a Claude chat whose new reports are filed here as they
//                  arrive (admin/reports.ts), about = "off" while he has it off
// Filing never publishes: a report still waiting shows to him alone.

import { OWN_UPLOADS_SQL } from "../admin/runtime";
import { PUBLICATION } from "../chat/store";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";

/** A report as a project lists it. */
export interface ProjectReport {
  slug: string;
  title: string;
  date: string;
  subject: string;
}
/** The same in Admin, where one still waiting is listed too. */
export interface FiledReport extends ProjectReport {
  id: string;
  /** Anyone can read it. */
  live: boolean;
  /** Held as his own private matter: never given to a chat. */
  personal: boolean;
}

const LIVE = "p.publication_status IN ('published', 'canonical')";
/** The day it was made: its date once out, what it came with before. */
const DAY =
  "substr(COALESCE(p.published_at, json_extract(p.metadata, '$.report_date'), p.created_at), 1, 10)";
const STATUS =
  "COALESCE(json_extract(p.metadata, '$.admin_status'), json_extract(p.metadata, '$.desk'), '')";

type Row = Omit<FiledReport, "live" | "personal"> & { live: number; personal: number };
const COLS = `p.id, p.slug, ${DAY} AS date, ${LIVE} AS live,
  COALESCE(json_extract(p.metadata, '$.sorted_as'), '') = 'personal' AS personal`;
const reportOf = (r: Row): FiledReport => ({ ...r, live: !!r.live, personal: !!r.personal });

/** What is filed in one project, newest first. */
export async function filedIn(env: Env, userId: string, story: string): Promise<FiledReport[]> {
  const rows = await all<Row>(
    env.DB,
    `SELECT ${COLS}, COALESCE(NULLIF(i.title, ''), p.title) AS title, i.about AS subject
       FROM story_items i JOIN pieces p ON p.id = i.ref AND p.user_id = i.user_id
      WHERE i.user_id = ? AND i.publication = ? AND i.story = ? AND i.kind = 'report'
        AND (${LIVE} OR ${STATUS} <> 'removed')
      ORDER BY date DESC, i.created_at DESC, i.rowid LIMIT 500`,
    [userId, PUBLICATION, story],
  );
  return rows.map(reportOf);
}

/** The published reports of every project, for the public pages. One that is
 *  waiting, kept private or taken down never leaves this query. */
export async function publicReports(
  env: Env,
  userId: string,
): Promise<Map<string, ProjectReport[]>> {
  const rows = await all<ProjectReport & { story: string }>(
    env.DB,
    `SELECT i.story, p.slug, ${DAY} AS date, COALESCE(NULLIF(i.title, ''), p.title) AS title, i.about AS subject
       FROM story_items i JOIN pieces p ON p.id = i.ref AND p.user_id = i.user_id
      WHERE i.user_id = ? AND i.publication = ? AND i.kind = 'report' AND ${LIVE}
      ORDER BY date DESC, i.created_at DESC, i.rowid LIMIT 2000`,
    [userId, PUBLICATION],
  );
  const out = new Map<string, ProjectReport[]>();
  for (const { story, ...r } of rows) out.set(story, [...(out.get(story) ?? []), r]);
  return out;
}

/** Reports from his chats that are in no project, newest first. */
export async function unfiled(env: Env, userId: string): Promise<FiledReport[]> {
  const rows = await all<Row>(
    env.DB,
    `SELECT ${COLS}, p.title, '' AS subject FROM pieces p
      WHERE p.user_id = ? AND json_extract(p.metadata, '$.ingested_from') = 'claude-report'
        AND (${LIVE} OR ${STATUS} <> 'removed')
        AND NOT EXISTS (SELECT 1 FROM story_items i WHERE i.user_id = p.user_id
              AND i.publication = ? AND i.kind = 'report' AND i.ref = p.id)
      ORDER BY date DESC, p.created_at DESC LIMIT 200`,
    [userId, PUBLICATION],
  );
  return rows.map(reportOf);
}

/** How many reports each project holds, waiting ones counted. */
export async function reportCounts(env: Env, userId: string): Promise<Map<string, number>> {
  const rows = await all<{ story: string; n: number }>(
    env.DB,
    `SELECT i.story, COUNT(*) AS n FROM story_items i JOIN pieces p ON p.id = i.ref AND p.user_id = i.user_id
      WHERE i.user_id = ? AND i.publication = ? AND i.kind = 'report'
        AND (${LIVE} OR ${STATUS} <> 'removed') GROUP BY i.story`,
    [userId, PUBLICATION],
  );
  return new Map(rows.map((r) => [r.story, r.n]));
}

const words = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

/** One of his own uploads, by its id or the chat artifact it came from. */
async function reportId(env: Env, userId: string, ref: string): Promise<string | null> {
  const r = ref
    ? await one<{ id: string }>(
        env.DB,
        `SELECT id FROM pieces WHERE user_id = ? AND ${OWN_UPLOADS_SQL}
            AND (id = ? OR json_extract(metadata, '$.artifact_id') = ?) ORDER BY created_at DESC LIMIT 1`,
        [userId, ref, ref],
      )
    : null;
  return r?.id ?? null;
}

/** Files a report in a project, or changes what it is called there. False
 *  when there is no such report. */
export async function fileReport(
  env: Env,
  userId: string,
  story: string,
  r: { ref: string; title?: string; subject?: string },
): Promise<boolean> {
  const id = await reportId(env, userId, r.ref);
  if (!id) return false;
  await run(
    env.DB,
    `INSERT INTO story_items (user_id, publication, story, kind, ref, title, about, created_at) VALUES (?, ?, ?, 'report', ?, ?, ?, ?)
     ON CONFLICT (user_id, publication, story, kind, ref) DO UPDATE SET title = excluded.title, about = excluded.about`,
    [
      userId,
      PUBLICATION,
      story,
      id,
      words(r.title ?? "", 200),
      words(r.subject ?? "", 40),
      new Date().toISOString(),
    ],
  );
  return true;
}

export const unfileReport = (env: Env, userId: string, story: string, id: string) =>
  run(
    env.DB,
    "DELETE FROM story_items WHERE user_id = ? AND publication = ? AND story = ? AND kind = 'report' AND ref = ?",
    [userId, PUBLICATION, story, id],
  );

/** From one project to another, keeping what it is called and its subject. */
export async function moveReport(
  env: Env,
  userId: string,
  from: string,
  to: string,
  id: string,
): Promise<boolean> {
  const was = await one<{ title: string; about: string }>(
    env.DB,
    "SELECT title, about FROM story_items WHERE user_id = ? AND publication = ? AND story = ? AND kind = 'report' AND ref = ?",
    [userId, PUBLICATION, from, id],
  );
  if (!was) return false;
  const ok = await fileReport(env, userId, to, { ref: id, title: was.title, subject: was.about });
  if (ok && from !== to) await unfileReport(env, userId, from, id);
  return ok;
}

// ---- new reports, filed as they arrive --------------------------------------

/** Whether a project takes new reports from its chats: null when it has none. */
export async function takesNew(env: Env, userId: string, story: string): Promise<boolean | null> {
  const rows = await all<{ about: string }>(
    env.DB,
    "SELECT about FROM story_items WHERE user_id = ? AND publication = ? AND story = ? AND kind = 'chat'",
    [userId, PUBLICATION, story],
  );
  return rows.length ? rows.some((r) => r.about !== "off") : null;
}

export const setTakesNew = (env: Env, userId: string, story: string, yes: boolean) =>
  run(
    env.DB,
    "UPDATE story_items SET about = ? WHERE user_id = ? AND publication = ? AND story = ? AND kind = 'chat'",
    [yes ? "" : "off", userId, PUBLICATION, story],
  );

/** Follows the chats this project's reports came from, where every report from
 *  the chat is in it. A chat that mixes subjects is left out: what comes from
 *  it waits under "Not in a project". Gives how many chats it follows. */
export async function followChats(env: Env, userId: string, story: string): Promise<number> {
  const rows = await all<{ chat: string; made: number; here: number }>(
    env.DB,
    `SELECT json_extract(p.metadata, '$.chat') AS chat, COUNT(*) AS made, COUNT(i.ref) AS here
       FROM pieces p LEFT JOIN story_items i ON i.ref = p.id AND i.user_id = p.user_id
             AND i.publication = ? AND i.story = ? AND i.kind = 'report'
      WHERE p.user_id = ? AND json_extract(p.metadata, '$.ingested_from') = 'claude-report'
        AND COALESCE(json_extract(p.metadata, '$.chat'), '') <> ''
      GROUP BY chat`,
    [PUBLICATION, story, userId],
  );
  const whole = rows.filter((r) => r.here && r.here === r.made);
  for (const r of whole)
    await run(
      env.DB,
      "INSERT INTO story_items (user_id, publication, story, kind, ref, created_at) VALUES (?, ?, ?, 'chat', ?, ?) ON CONFLICT DO NOTHING",
      [userId, PUBLICATION, story, r.chat, new Date().toISOString()],
    );
  return whole.length;
}

/** Says which chat a report came from, where it arrived without one. */
export const keepChat = (env: Env, userId: string, id: string, artifact: string, chat: string) =>
  run(
    env.DB,
    `UPDATE pieces SET metadata = json_set(metadata, '$.chat', ?)
      WHERE id = ? AND user_id = ? AND json_extract(metadata, '$.artifact_id') = ?
        AND COALESCE(json_extract(metadata, '$.chat'), '') = ''`,
    [chat, id, userId, artifact],
  );

/** A report that just arrived goes to the project that follows its chat. It
 *  stays as private as it came. A corrected copy keeps the old one's place. */
export async function fileArrived(
  env: Env,
  userId: string,
  id: string,
  chat: string,
  replaced: string[] = [],
): Promise<void> {
  for (const old of replaced)
    if (old !== id)
      await run(
        env.DB,
        "UPDATE OR IGNORE story_items SET ref = ? WHERE user_id = ? AND kind = 'report' AND ref = ?",
        [id, userId, old],
      );
  if (!chat || replaced.length) return;
  const to = await all<{ story: string }>(
    env.DB,
    "SELECT story FROM story_items WHERE user_id = ? AND publication = ? AND kind = 'chat' AND ref = ? AND about <> 'off'",
    [userId, PUBLICATION, chat],
  );
  for (const s of to) await fileReport(env, userId, s.story, { ref: id });
}
