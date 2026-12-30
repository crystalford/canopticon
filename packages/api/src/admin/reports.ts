// The report inbox: a research report made in one of Chris's Claude chats
// arrives here by itself and waits in Admin like any dropped file (his ask,
// 30 December 2026: "every time I make a research report … it gets basically
// automatically uploaded to Canopticon"). Nothing here publishes. It is the
// same door as the upload desk (operator/routes/upload.ts, hold: true), with
// two things a file cannot carry: which chat artifact it is, so it is never
// sent twice, and the day it was made, which becomes its date when published.
//
// Reached by the workflow .github/workflows/report-inbox.yml through
// Cloudflare Access; docs/areas/admin.md says how the reports get there.

import { Hono } from "hono";
import { type AuthContext, requireAuth } from "../auth/middleware";
import { all } from "../lib/d1";
import { createAndExtract } from "../operator/routes/upload";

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
  return c.json({
    ok: true,
    id: p.pieceId,
    title: p.title,
    duplicate: p.duplicate === true,
    chars: text.length,
  });
});

export default app;
