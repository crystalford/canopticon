// The report inbox: a research report made in one of Chris's Claude chats
// arrives here by itself and waits in Admin like any dropped file (his ask,
// 30 December 2026: "every time I make a research report … it gets basically
// automatically uploaded to Canopticon"). Arriving never publishes. It is the
// same door as the upload desk (operator/routes/upload.ts, hold: true), with
// two things a file cannot carry: which chat artifact it is, so it is never
// sent twice, and the day it was made, which becomes its date when published.
//
// Reached by the workflow .github/workflows/report-inbox.yml through
// Cloudflare Access; docs/areas/admin.md says how the reports get there.

import { Hono } from "hono";
import { type AuthContext, requireAuth } from "../auth/middleware";
import { purgeTypedGraphForPiece } from "../graph/lib/digestion-typed";
import { all, run } from "../lib/d1";
import { pingIndexNow } from "../lib/indexnow";
import { publishPiece } from "../operator/routes/admin";
import { createAndExtract } from "../operator/routes/upload";
import { fieldOf } from "../site/content/store";
import { hubTopics } from "../site/data";
import { invalidateUploads } from "../site/uploads";
import { fileArrived, keepChat } from "../story/research";

const app = new Hono<AuthContext>();

/** The extractor stops reading here (graph/lib/extract.ts), so anything longer
 *  would be kept cut short without a word. */
const MOST_CHARS = 200_000;

const clean = (s: unknown, most: number): string =>
  typeof s === "string" ? s.trim().slice(0, most) : "";

const fileName = (title: string): string =>
  `${
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "report"
  }.md`;

async function sha256Of(bytes: Uint8Array): Promise<string> {
  const out = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(out)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface Sent {
  id: string;
  publication_status: string;
  artifact_id: string | null;
  sha256: string | null;
  status: string | null;
}

const sentReports = (db: D1Database, userId: string): Promise<Sent[]> =>
  all<Sent>(
    db,
    `SELECT id, publication_status,
            json_extract(metadata, '$.artifact_id') AS artifact_id,
            json_extract(metadata, '$.content_sha256') AS sha256,
            json_extract(metadata, '$.admin_status') AS status
       FROM pieces
      WHERE user_id = ? AND json_extract(metadata, '$.ingested_from') = 'claude-report'
      ORDER BY created_at DESC LIMIT 1000`,
    [userId],
  );

// What has arrived, so whoever sends knows what is left to send. No titles: the
// admin probe commits this answer, and a waiting report is not public.
app.get("/reports", requireAuth(), async (c) => {
  const reports = await sentReports(c.env.DB, c.get("user_id"));
  return c.json({ count: reports.length, reports });
});

app.post("/reports", requireAuth(), async (c) => {
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const text = typeof b?.text === "string" ? b.text : "";
  if (!text.trim()) return c.json({ ok: false, error: "The report has no text." }, 400);
  if (text.length > MOST_CHARS)
    return c.json({ ok: false, error: `Longer than ${MOST_CHARS} characters.` }, 413);

  const bytes = new TextEncoder().encode(text);
  // The sender says what it read; a report that lost anything on the way is refused.
  const want = clean(b?.sha256, 64).toLowerCase();
  if (want && want !== (await sha256Of(bytes)))
    return c.json({ ok: false, error: "The text is not the one that was sent." }, 422);

  const artifact = clean(b?.artifact_id, 80);
  const day = clean(b?.date, 10);
  const title = clean(b?.title, 200);
  const userId = c.get("user_id");
  // A corrected copy of a report still waiting takes its place. One already
  // decided (published, kept private) is left as it is.
  const older = artifact
    ? await all<{ id: string }>(
        c.env.DB,
        `SELECT id FROM pieces
          WHERE user_id = ? AND publication_status = 'working-material'
            AND json_extract(metadata, '$.ingested_from') = 'claude-report'
            AND json_extract(metadata, '$.admin_status') = 'waiting'
            AND json_extract(metadata, '$.artifact_id') = ?
            AND json_extract(metadata, '$.content_sha256') <> ?`,
        [userId, artifact, await sha256Of(bytes)],
      )
    : [];
  for (const o of older) {
    await purgeTypedGraphForPiece(c.env, userId, o.id);
    await run(c.env.DB, "DELETE FROM pieces WHERE id = ? AND user_id = ?", [o.id, userId]);
  }
  const p = await createAndExtract(
    c.env,
    userId,
    bytes,
    fileName(title),
    "text/markdown",
    bytes.length,
    {
      hold: true,
      ingestedFrom: "claude-report",
      extraMetadata: {
        ...(artifact ? { artifact_id: artifact } : {}),
        ...(/^\d{4}-\d{2}-\d{2}$/.test(day) ? { report_date: day } : {}),
        ...(clean(b?.chat, 120) ? { chat: clean(b?.chat, 120) } : {}),
      },
    },
  );
  const chat = clean(b?.chat, 120);
  // Into the project that follows its chat, as private as it arrived.
  if (p.duplicate !== true)
    await fileArrived(
      c.env,
      userId,
      p.pieceId,
      chat,
      older.map((o) => o.id),
    );
  // Sent again, word for word, by one that now says which chat it came from:
  // the chat is kept, and nothing else about it changes.
  else if (chat && artifact) await keepChat(c.env, userId, p.pieceId, artifact, chat);
  return c.json({
    ok: true,
    id: p.pieceId,
    title: p.title,
    duplicate: p.duplicate === true,
    replaced: older.length,
    chars: text.length,
  });
});

// Publish for several reports at once, when he has said which: the Publish
// button in Admin, pressed once for each one named. Only reports from this
// inbox that are waiting, and only those named here; there is no "all".
app.post("/reports/publish", requireAuth(), async (c) => {
  const b = (await c.req.json().catch(() => null)) as { reports?: unknown } | null;
  const named = (Array.isArray(b?.reports) ? b.reports : []) as Array<Record<string, unknown>>;
  if (!named.length || named.length > 100)
    return c.json({ ok: false, error: "Name 1 to 100 reports." }, 400);
  const userId = c.get("user_id");
  const published: Array<{ artifact_id: string; slug: string; title: string }> = [];
  const refused: string[] = [];
  for (const n of named) {
    const artifact = clean(n.artifact_id, 80);
    const rows = artifact
      ? await all<{ id: string; slug: string; title: string }>(
          c.env.DB,
          `SELECT id, slug, title FROM pieces
            WHERE user_id = ? AND publication_status = 'working-material'
              AND json_extract(metadata, '$.ingested_from') = 'claude-report'
              AND json_extract(metadata, '$.admin_status') = 'waiting'
              AND json_extract(metadata, '$.artifact_id') = ?`,
          [userId, artifact],
        )
      : [];
    const row = rows[0];
    if (!row || rows.length > 1) {
      refused.push(artifact);
      continue;
    }
    const field = fieldOf(clean(n.topic, 80));
    const topic = hubTopics().some((h) => h.name === field) ? field : null;
    await publishPiece(c.env.DB, row.id, { sortedAs: "research", topic });
    published.push({ artifact_id: artifact, slug: row.slug, title: row.title });
  }
  if (published.length) {
    invalidateUploads();
    const pages = [...published.map((p) => `/p/${p.slug}`), "/library", "/sitemap.xml"];
    const ping = pingIndexNow(c.env, pages).catch(() => {});
    try {
      c.executionCtx.waitUntil(ping);
    } catch {
      // No execution context (tests): the ping is already running.
    }
  }
  return c.json({ ok: refused.length === 0, published, refused });
});

export default app;
