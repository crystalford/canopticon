// Runtime diagnostics — read-only observability endpoint.
//
// GET /v1/admin/runtime
//   Returns the recent state of the system: orchestrator events (errors,
//   leads, near-duplicates), pending entity proposals, recent pieces.
//
// Auth: gated by the regular requireAuth() middleware. The endpoint sits
// behind Cloudflare Access at the edge (anyone calling /v1/admin/* has
// already passed Access), so this returns operator-only data.
//
// Designed to be cheap, idempotent, and safe to fetch every time the
// operator needs to share state — no copy-pasting logs.

import { Hono } from "hono";
import { type AuthContext, requireAuth } from "../auth/middleware.ts";
import { enqueueDigest, ensureJobsTable, runDigestJob } from "../graph/lib/digest-jobs.ts";
import { SETTLE_STEP_RUNNERS } from "../graph/lib/settle-pipeline.ts";
import { all, insertOne, one, run } from "../lib/d1.ts";
import { looksLikeMachineSlug, pieceSlug } from "../lib/slug.ts";
import { UNTITLED, displayTitle } from "../lib/title.ts";
import { type Role, callRole, modelForRole } from "../llm/router.ts";

const app = new Hono<AuthContext>();
app.use("*", requireAuth());

// ---------------------------------------------------------------------------
// The corpus split — two populations that must never be treated as one.
//
// `pieces` holds two things that look identical in the schema and are not:
//
//   feed-upload    the operator's OWN documents, uploaded by them.
//   record-expand  third-party pages the retired crawler banked as SOURCE
//                  material (graph/lib/record-builder.ts:710), which sets
//                  working-material deliberately — it was never meant to be
//                  published. Wikipedia articles, news pieces, transcripts.
//
// Publishing the second group would put copyrighted text on canopticon.com
// under the CC BY 4.0 the About page asserts over everything, and bulk
// duplicated third-party text is what search engines penalise a whole domain
// for. So every query using these is guarded twice: on `ingested_from`, which
// is the real filter, and on the `web-fetched` tag, which is a second one.
// Getting this wrong publishes somebody else's work under the operator's name.
// ---------------------------------------------------------------------------

/** SQL fragment: the operator's own uploads, never anything web-fetched. */
/**
 * The third population: output of the dormant autonomous research pipeline.
 *
 * Neither the operator's own uploads nor banked third-party pages, so neither
 * of the guards below matches it — which is why the purge and the reslug both
 * correctly stepped around it, and why anything acting on it needs its own
 * filter rather than borrowing one aimed at something else.
 *
 * Guarded twice like its siblings: on `ingested_from`, and on the
 * `auto-research` tag that deep-research.ts writes at persist time.
 */
export const DEEP_RESEARCH_SQL = `json_extract(metadata, '$.ingested_from') = 'deep-research'
   AND (tags IS NULL OR tags LIKE '%auto-research%')`;

export const OWN_UPLOADS_SQL = `json_extract(metadata, '$.ingested_from') = 'feed-upload'
   AND (tags IS NULL OR tags NOT LIKE '%web-fetched%')`;

/** SQL fragment: the crawler's banked third-party material. */
export const WEB_FETCHED_SQL = `(json_extract(metadata, '$.ingested_from') = 'record-expand'
    OR tags LIKE '%web-fetched%')`;

app.get("/runtime", async (c) => {
  const userId = c.get("user_id");

  const [counts, events, proposals, recentPieces, uploads, jobs, typedGraph] = await Promise.all([
    loadCounts(c.env.DB, userId),
    all<{
      id: string;
      event_type: string;
      payload: string;
      subject_kind: string | null;
      subject_id: string | null;
      created_at: string;
    }>(
      c.env.DB,
      `SELECT id, event_type, payload, subject_kind, subject_id, created_at
         FROM orchestrator_events
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 50`,
      [userId],
    ),
    all<{
      id: string;
      entity_id: string;
      kind: string;
      rationale: string | null;
      created_at: string;
    }>(
      c.env.DB,
      `SELECT id, entity_id, kind, rationale, created_at
         FROM character_update_proposals
        WHERE status = 'pending'
        ORDER BY created_at DESC
        LIMIT 20`,
    ),
    all<{
      id: string;
      slug: string;
      title: string | null;
      kind: string;
      publication_status: string;
      body_len: number;
      created_at: string;
      updated_at: string;
    }>(
      c.env.DB,
      `SELECT id, slug, title, kind, publication_status,
              COALESCE(length(body_md), 0) AS body_len,
              created_at, updated_at
         FROM pieces
        WHERE user_id = ?
        ORDER BY COALESCE(updated_at, created_at) DESC
        LIMIT 20`,
      [userId],
    ),
    // Recent uploads — the failure path stores the real error here
    // (extraction_status='failed', metadata.error) so we can read WHY an
    // ingest threw instead of only seeing the UI banner.
    all<{
      id: string;
      original_filename: string | null;
      classification: string | null;
      extraction_status: string | null;
      size_bytes: number | null;
      metadata: string | null;
      created_at: string;
    }>(
      c.env.DB,
      `SELECT id, original_filename, classification, extraction_status,
              size_bytes, metadata, created_at
         FROM uploaded_files
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 15`,
      [userId],
    ).catch(() => []),
    // Recent digest jobs — last_error/step tell us where typed extraction died.
    all<{
      id: string;
      piece_id: string;
      status: string;
      step: string;
      claims_count: number;
      attempts: number;
      last_error: string | null;
      updated_at: string;
    }>(
      c.env.DB,
      `SELECT id, piece_id, status, step, claims_count, attempts, last_error, updated_at
         FROM digest_jobs
        WHERE user_id = ?
        ORDER BY updated_at DESC
        LIMIT 15`,
      [userId],
    ).catch(() => []),
    loadTypedGraphCounts(c.env.DB, userId),
  ]);

  // Bucket events by type for a quick overview.
  const eventsByType: Record<string, number> = {};
  for (const e of events) {
    eventsByType[e.event_type] = (eventsByType[e.event_type] ?? 0) + 1;
  }

  return c.json({
    ok: true,
    generated_at: new Date().toISOString(),
    user_id: userId,
    counts,
    typed_graph: typedGraph,
    uploads: uploads.map((u) => ({ ...u, metadata: parsePayload(u.metadata ?? "") })),
    digest_jobs: jobs,
    events: {
      by_type: eventsByType,
      recent: events.map((e) => ({
        ...e,
        payload: parsePayload(e.payload),
      })),
    },
    pending_proposals: proposals,
    recent_pieces: recentPieces,
  });
});

interface Counts {
  pieces: number;
  entities: number;
  topics: number;
  claims: number;
  sources: number;
  conversations: number;
}

async function loadCounts(db: D1Database, userId: string): Promise<Counts> {
  const row = await one<Counts>(
    db,
    `SELECT
       (SELECT COUNT(*) FROM pieces WHERE user_id = ?) AS pieces,
       (SELECT COUNT(*) FROM entities WHERE user_id = ?) AS entities,
       (SELECT COUNT(*) FROM topics WHERE user_id = ?) AS topics,
       (SELECT COUNT(*) FROM claims WHERE user_id = ?) AS claims,
       (SELECT COUNT(*) FROM sources WHERE user_id = ?) AS sources,
       (SELECT COUNT(*) FROM chat_conversations WHERE user_id = ?) AS conversations`,
    [userId, userId, userId, userId, userId, userId],
  );
  return (
    row ?? {
      pieces: 0,
      entities: 0,
      topics: 0,
      claims: 0,
      sources: 0,
      conversations: 0,
    }
  );
}

// Typed-graph row counts (migration 0026/0027). Each guarded so a missing
// table (un-applied migration) reports 0 rather than failing the whole probe.
async function loadTypedGraphCounts(
  db: D1Database,
  userId: string,
): Promise<Record<string, number | string>> {
  // nodes / edges / quotes / inquiry_threads carry user_id directly.
  // assertions + node_props are scoped to the user via their node_id → nodes.
  const direct = ["nodes", "edges", "quotes", "inquiry_threads"];
  const viaNode = ["assertions", "node_props"];
  const out: Record<string, number | string> = {};
  for (const t of direct) {
    try {
      const row = await one<{ n: number }>(db, `SELECT COUNT(*) AS n FROM ${t} WHERE user_id = ?`, [
        userId,
      ]);
      out[t] = row?.n ?? 0;
    } catch (err) {
      out[t] = `error: ${(err as Error).message}`;
    }
  }
  for (const t of viaNode) {
    try {
      const row = await one<{ n: number }>(
        db,
        `SELECT COUNT(*) AS n FROM ${t} WHERE node_id IN (SELECT id FROM nodes WHERE user_id = ?)`,
        [userId],
      );
      out[t] = row?.n ?? 0;
    } catch (err) {
      out[t] = `error: ${(err as Error).message}`;
    }
  }
  return out;
}

function parsePayload(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

// Full graph wipe for the calling operator. Requires ?confirm=1 so a curious
// GET can't accidentally nuke the corpus. Mirrors the Library mode=all delete
// (operator/routes.ts) PLUS digest_jobs so the processing panel clears too.
// Probe-reachable for fast resets without UI clicks.
const RESET_TABLES = [
  "claim_entities",
  "claim_sources",
  "claim_versions",
  "claims",
  "entity_mentions",
  "entity_relations",
  "entity_resolution_log",
  "entity_resolution_queue",
  "entities",
  "chain_passes",
  "topic_pieces",
  "topic_entities",
  "patterns",
  "sources",
  "uploaded_files",
  "pieces",
  "orchestrator_events",
  "digest_jobs",
  // Typed graph (migration 0026/0027). Deleting nodes cascades to edges /
  // quotes / assertions / node_props, so only the user_id-bearing roots are
  // listed here.
  "nodes",
  "inquiry_threads",
];

app.get("/reset-graph", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const wiped: Record<string, number | string> = {};
  for (const t of RESET_TABLES) {
    try {
      const r = await run(c.env.DB, `DELETE FROM ${t} WHERE user_id = ?`, [userId]);
      wiped[t] = r.meta.changes ?? 0;
    } catch (err) {
      wiped[t] = `error: ${(err as Error).message}`;
    }
  }
  return c.json({ ok: true, wiped });
});

// GET /v1/admin/reextract?confirm=1
//
// Re-run typed extraction for every piece the operator has. Clears any
// existing digest jobs for each piece (so a fresh resumable run starts at
// chunk 0) and kicks the job inline. Probe-reachable so extraction can be
// triggered + verified without UI clicks. Returns the jobs it started.
app.get("/reextract", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  await ensureJobsTable(c.env);
  const pieces = await all<{ id: string; slug: string; title: string; source_id: string | null }>(
    c.env.DB,
    `SELECT id, slug, title, json_extract(metadata, '$.source_id') AS source_id
       FROM pieces WHERE user_id = ? ORDER BY created_at`,
    [userId],
  );
  const started: Array<{ piece: string; job_id: string }> = [];
  for (const p of pieces) {
    if (!p.source_id) continue;
    // Clear prior jobs for this piece so enqueue starts a fresh chunk-0 run.
    await run(c.env.DB, "DELETE FROM digest_jobs WHERE user_id = ? AND piece_id = ?", [
      userId,
      p.id,
    ]);
    const jobId = await enqueueDigest(c.env, {
      userId,
      pieceId: p.id,
      slug: p.slug,
      title: p.title,
      sourceId: p.source_id,
    });
    c.executionCtx.waitUntil(runDigestJob(c.env, jobId));
    started.push({ piece: p.slug, job_id: jobId });
  }
  return c.json({ ok: true, pieces: pieces.length, started });
});

// GET /v1/admin/backfill-library?confirm=1
//
// One-time repair for pieces created before two bugs were fixed:
//   1. Every upload defaulted to publication_status='working-material'
//      with no route anywhere that ever promoted it — so no uploaded
//      document could ever get a public page. New uploads now default to
//      'published'; this catches up everything ingested before that.
//   2. File uploads never derived a title from the document's own content
//      — every one showed the raw uploaded filename (hidden behind
//      "Untitled research document" on the Library page). New uploads now
//      pull the first markdown heading/line; this re-derives a title for
//      already-stored pieces from their own body_md where the current
//      title still looks like a machine filename.
// Probe-reachable, matches the reset-graph/reextract pattern.
const MACHINE_FILENAME_RE =
  /(\.(md|txt|pdf|html?|docx?|csv|json)$|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4})/i;

app.get("/backfill-library", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const nowIso = new Date().toISOString();

  // ⚠ This promoted EVERY working-material row. That was written when the
  // only working-material pieces were the operator's own older uploads; the
  // retired record-expand crawler has since banked ~100 third-party pages
  // (Wikipedia articles, news, transcripts) in the same table with the same
  // status, deliberately unpublished. One query string would have put all of
  // them on canopticon.com as Canopticon's own work under CC BY 4.0.
  // Now scoped to the operator's own uploads, matching /publish-uploads.
  const publishResult = await run(
    c.env.DB,
    `UPDATE pieces SET publication_status = 'published', published_at = ?
      WHERE user_id = ? AND publication_status = 'working-material'
        AND ${OWN_UPLOADS_SQL}`,
    [nowIso, userId],
  );

  const pieces = await all<{ id: string; title: string; body_md: string | null }>(
    c.env.DB,
    "SELECT id, title, body_md FROM pieces WHERE user_id = ?",
    [userId],
  );
  const retitled: Array<{ id: string; from: string; to: string }> = [];
  for (const p of pieces) {
    if (!p.body_md || !MACHINE_FILENAME_RE.test(p.title) || /\s/.test(p.title)) continue;
    const heading = p.body_md.match(/^#{1,2}\s+(.+)$/m);
    const firstLine = p.body_md
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l.length > 0);
    const newTitle =
      heading?.[1]?.trim().slice(0, 200) ||
      (firstLine && firstLine.length <= 200 ? firstLine : null);
    if (!newTitle || newTitle === p.title) continue;
    await run(c.env.DB, "UPDATE pieces SET title = ? WHERE id = ?", [newTitle, p.id]);
    retitled.push({ id: p.id, from: p.title, to: newTitle });
  }

  return c.json({
    ok: true,
    published: publishResult.meta.changes ?? 0,
    retitled_count: retitled.length,
    retitled,
  });
});

// GET /v1/admin/research-runs — read-only. Where every research run stopped.
//
// This did not exist, so when the operator reported "it got to step like five
// and didn't work", there was no way to look. The probe could read the corpus,
// the queue depths and the graph counts, but not the one table that records
// what a research run was doing when it stopped.
//
// Step five is "Dig deeper (N follow-up searches)" — the pass2_pending state.
// Pass 2 is dispatched by advanceResearchRun, and the only caller in the live
// system is POST /op/research/advance, a button. With the cron off (standing
// rule 4) nothing drains it on its own, so a run that proposed follow-ups
// parks there until a person presses it. A row sitting at pass2_pending is
// therefore not a failure — it is a run waiting for a press, and that is
// exactly what this endpoint is for saying out loud.
app.get("/research-runs", async (c) => {
  const userId = c.get("user_id");
  const runs = await all<{
    id: string;
    label: string;
    angle: string | null;
    status: string;
    error: string | null;
    followups: string | null;
    final_piece_id: string | null;
    created_at: string;
    updated_at: string | null;
  }>(
    c.env.DB,
    `SELECT id, label, angle, status, error,
            followup_queries AS followups, final_piece_id, created_at, updated_at
       FROM research_runs WHERE user_id = ?
      ORDER BY created_at DESC LIMIT 40`,
    [userId],
  ).catch(() => []);
  const byStatus = await all<{ status: string; n: number }>(
    c.env.DB,
    "SELECT status, COUNT(*) AS n FROM research_runs WHERE user_id = ? GROUP BY status",
    [userId],
  ).catch(() => []);
  const waiting = runs.filter((r) => r.status === "pass2_pending").length;
  return c.json({
    ok: true,
    by_status: byStatus,
    waiting_for_the_advance_button: waiting,
    advance_with: "POST /op/research/advance (one run per press)",
    runs,
  });
});

// GET /v1/admin/corpus-split — read-only. What is actually in the corpus,
// grouped so the three populations are visible before anything acts on them:
// the operator's own uploads, the crawler's banked pages (legacy rows only —
// since migration 0059 a fetched page is a `sources` row and never a piece,
// so this count only ever goes down), and the research pipeline's own briefs.
// `banked_sources` is where fetched pages live now.
// The record linking itself, as the live site computes it (site/content/
// store.ts linkIndex, site/links.ts): the graph's subjects as vocabulary,
// how many of them two or more public documents carry word for word, how
// many documents link out, and one document's links (?slug=, else three
// samples). Destinations are only ever public documents. Read-only.
app.get("/links", async (c) => {
  const store = await import("../site/content/store.ts");
  const { refreshUploads } = await import("../site/uploads.ts");
  await refreshUploads(c.env, true);
  const stats = store.linkIndexStats();
  const held = new Set(store.heldResearch().map((d) => d.id));
  const docs = store.publicResearch().map((d) => d.id);
  let toHeld = 0;
  let links = 0;
  for (const id of docs)
    for (const l of store.subjectLinks(id)) {
      links++;
      if (held.has(l.route.slice(3))) toHeld++;
    }
  // ?vocabulary=1: the subject names themselves (no document text), so the
  // link rules can be tuned against the live vocabulary.
  if (c.req.query("vocabulary") === "1") {
    const { subjectVocabulary } = await import("../graph/lib/crosslinks.ts");
    const userId = c.get("user_id");
    const kinds = await all<{ label: string; kind: string; type: string | null }>(
      c.env.DB,
      `SELECT DISTINCT label, kind, json_extract(metadata, '$.entity_type') AS type FROM nodes
        WHERE user_id = ? AND kind IN ('entity','event','theme') AND LENGTH(label) >= 8
          AND COALESCE(json_extract(metadata, '$.entity_type'), '') NOT IN ('person','organization','institution')`,
      [userId],
    ).catch(() => []);
    return c.json({ count: (await subjectVocabulary(c.env.DB, userId)).length, labels: kinds });
  }
  const slug = c.req.query("slug");
  const show = (id: string) => ({
    slug: id,
    links: store
      .subjectLinks(id)
      .slice(0, 8)
      .map((l) => ({ phrase: l.label, to: l.route })),
  });
  return c.json({
    vocabulary: stats.vocabulary,
    phrases_shared_by_2_or_more_documents: stats.labelsShared,
    documents_with_links: stats.docsWithLinks,
    index_built_in_ms: stats.buildMs,
    public_documents: docs.length,
    candidate_links_on_public_documents: links,
    links_to_held_documents: toHeld,
    sample: slug
      ? [show(slug)]
      : docs
          .filter((id) => store.subjectLinks(id).length)
          .slice(0, 3)
          .map(show),
  });
});

app.get("/corpus-split", async (c) => {
  const userId = c.get("user_id");
  const groups = await all<{
    ingested_from: string | null;
    publication_status: string;
    kind: string;
    n: number;
  }>(
    c.env.DB,
    `SELECT json_extract(metadata, '$.ingested_from') AS ingested_from,
            publication_status, kind, COUNT(*) AS n
       FROM pieces WHERE user_id = ?
      GROUP BY ingested_from, publication_status, kind
      ORDER BY n DESC`,
    [userId],
  );
  const own = await all<{ slug: string; title: string; publication_status: string; chars: number }>(
    c.env.DB,
    `SELECT slug, title, publication_status, COALESCE(length(body_md), 0) AS chars
       FROM pieces
      WHERE user_id = ? AND ${OWN_UPLOADS_SQL}
      ORDER BY COALESCE(published_at, created_at) DESC
      LIMIT 200`,
    [userId],
  );
  const webFetched = await one<{ n: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS n FROM pieces WHERE user_id = ? AND ${WEB_FETCHED_SQL}`,
    [userId],
  );
  const deepResearch = await one<{ n: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS n FROM pieces WHERE user_id = ? AND ${DEEP_RESEARCH_SQL}`,
    [userId],
  ).catch(() => null);
  const bankedSources = await one<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM sources WHERE user_id = ? AND ingested_via = 'record-expand'",
    [userId],
  ).catch(() => null);
  return c.json({
    ok: true,
    groups,
    own_uploads: { count: own.length, pieces: own },
    web_fetched: {
      count: webFetched?.n ?? 0,
      note: "legacy pieces rows only; fetched pages are sources since migration 0059",
    },
    deep_research: { count: deepResearch?.n ?? 0 },
    banked_sources: { count: bankedSources?.n ?? 0 },
  });
});

// GET /v1/admin/publish-uploads?confirm=1 — promote the operator's own
// uploads, and only those. Idempotent; safe to re-run.
// GET /v1/admin/reslug?confirm=1[&execute=1]
//
// Every document published before migration 0052 has a slug like
// `compass-artifact-wf-facec16e-…-text-markdown` — the upload's filename,
// with a UUID in it. That is the string a person pastes into a footnote and
// the string a machine keys on, and it signals nothing.
//
// Renaming gets more expensive with every inbound link that exists, so this
// is deliberately a one-time repair run early rather than a permanent
// feature. Scoped to the operator's OWN UPLOADS by the same guard as every
// other destructive endpoint here: third-party banked pages are never
// published and have no URL worth repairing.
//
// The old slug becomes an alias (0052) in the SAME batch as the rename, so
// there is no window in which the old URL is dead — and a citation already
// in the world keeps resolving, which is the whole reason this is safe to do.
//
// Dry run unless &execute=1.
app.get("/reslug", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const execute = c.req.query("execute") === "1";
  const userId = c.get("user_id");
  const rows = await all<{ id: string; slug: string; title: string; body_head: string }>(
    c.env.DB,
    `SELECT id, slug, title, SUBSTR(body_md, 1, 400) AS body_head
       FROM pieces
      WHERE user_id = ? AND ${OWN_UPLOADS_SQL}`,
    [userId],
  );

  const taken = new Set(
    (
      await all<{ slug: string }>(c.env.DB, "SELECT slug FROM pieces WHERE user_id = ?", [userId])
    ).map((r) => r.slug),
  );
  const aliased = new Set(
    (
      await all<{ old_slug: string }>(
        c.env.DB,
        "SELECT old_slug FROM piece_slug_aliases WHERE user_id = ?",
        [userId],
      ).catch(() => [])
    ).map((r) => r.old_slug),
  );

  const planned: Array<{ id: string; from: string; to: string; title: string }> = [];
  const skipped: Array<{ slug: string; why: string }> = [];
  for (const r of rows) {
    if (!looksLikeMachineSlug(r.slug)) {
      skipped.push({ slug: r.slug, why: "already readable" });
      continue;
    }
    // displayTitle, not the raw title: a piece whose stored title is also a
    // filename still has a real heading in its body, and that is the name
    // this slug should come from.
    const name = displayTitle(r.title, r.body_head);
    if (name === UNTITLED) {
      skipped.push({ slug: r.slug, why: "no title to build a slug from" });
      continue;
    }
    let candidate = pieceSlug(name);
    if (!candidate) {
      skipped.push({ slug: r.slug, why: "title produced an empty slug" });
      continue;
    }
    // Uniqueness across BOTH live slugs and retired ones: reusing an old slug
    // for a different document would silently redirect its citations to the
    // wrong page, which is worse than the ugly slug it replaced.
    if (taken.has(candidate) || aliased.has(candidate)) {
      let n = 2;
      while (taken.has(`${candidate}-${n}`) || aliased.has(`${candidate}-${n}`)) n++;
      candidate = `${candidate}-${n}`;
    }
    taken.add(candidate);
    planned.push({ id: r.id, from: r.slug, to: candidate, title: name });
  }

  if (execute) {
    for (const p of planned) {
      await run(
        c.env.DB,
        `INSERT OR IGNORE INTO piece_slug_aliases (id, user_id, piece_id, old_slug)
         VALUES (?, ?, ?, ?)`,
        [crypto.randomUUID(), userId, p.id, p.from],
      );
      await run(
        c.env.DB,
        "UPDATE pieces SET slug = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        [p.to, new Date().toISOString(), p.id, userId],
      );
    }
  }

  return c.json({
    ok: true,
    execute,
    considered: rows.length,
    renamed: execute ? planned.length : 0,
    would_rename: planned.length,
    planned: planned.slice(0, 60),
    skipped: skipped.slice(0, 20),
    ...(execute ? {} : { note: "DRY RUN — re-call with &execute=1 to apply" }),
  });
});

// GET /v1/admin/announce?slug=<piece>&confirm=1[&execute=1]
//
// Tell the confirmed subscribers about one published piece. The mailing list
// collected addresses and sent nothing since it shipped; this is the other
// half, and lib/email.ts is the sender.
//
// CONFIRMED SUBSCRIBERS ONLY, and never the unsubscribed. Anyone can type
// anyone's address into a public form, so an unconfirmed row is an assertion
// about someone who has not agreed to anything — mailing them is the one
// mistake here that cannot be taken back.
//
// Dry run unless &execute=1, because unlike every other endpoint in this file
// the effect is not in a database this operator controls. It is in other
// people's inboxes, and there is no undo.
app.get("/announce", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const slug = c.req.query("slug") ?? "";
  if (!slug) return c.json({ ok: false, error: "missing ?slug=" }, 400);
  const execute = c.req.query("execute") === "1";
  const userId = c.get("user_id");

  const piece = await one<{ slug: string; title: string; subtitle: string | null }>(
    c.env.DB,
    `SELECT slug, title, subtitle FROM pieces
      WHERE user_id = ? AND slug = ? AND publication_status IN ('published','canonical')`,
    [userId, slug],
  );
  if (!piece) return c.json({ ok: false, error: "no published piece with that slug" }, 404);

  const recipients = await all<{ email: string; unsubscribe_token: string }>(
    c.env.DB,
    `SELECT email, unsubscribe_token FROM pub_subscriptions
      WHERE user_id = ? AND confirmed = 1 AND unsubscribed_at IS NULL`,
    [userId],
  );

  if (!execute) {
    return c.json({
      ok: true,
      execute: false,
      piece: { slug: piece.slug, title: piece.title },
      recipients: recipients.length,
      note: "DRY RUN — re-call with &execute=1 to send. There is no undo.",
    });
  }

  const { sendAnnouncement } = await import("../lib/email");
  const url = `https://canopticon.com/p/${piece.slug}`;
  let sent = 0;
  const failures: string[] = [];
  for (const r of recipients) {
    const res = await sendAnnouncement(c.env, r.email, {
      title: piece.title,
      subtitle: piece.subtitle,
      url,
      unsubscribeToken: r.unsubscribe_token,
    });
    if (res.ok) sent++;
    else if (failures.length < 5 && res.reason) failures.push(res.reason);
  }
  return c.json({
    ok: true,
    execute: true,
    piece: { slug: piece.slug, title: piece.title },
    recipients: recipients.length,
    sent,
    // Surfaced rather than swallowed: a missing key and an unverified sending
    // domain both produce zero sends and look identical from the outside.
    ...(failures.length ? { failures } : {}),
  });
});

// GET /v1/admin/unpublish-briefs?confirm=1[&execute=1]
//
// The four published deep-research briefs are ~2KB pass-1 summaries of
// third-party web pages: no quotes, no receipts, no figures, published under a
// CC BY byline as this site's own work. The Joly brief's own closing section
// says the sources do not support any detail. They are the weakest pages on a
// site whose entire argument is provenance, and thin-content enforcement lands
// on a whole domain rather than a page.
//
// They are also pass-1 output of a two-pass process: researchOnDemand defers
// the follow-up searches and re-synthesis to advanceResearchRun, which only
// ever ran from the cron. With the cron off they were frozen mid-process and
// published anyway.
//
// UNPUBLISH, NEVER DELETE. The rows stay and only visibility changes, so this
// is reversible by flipping the column back. They leave /research, the
// sitemap, llms.txt and the feed, and renderPiece already refuses
// working-material so /p/<slug> stops resolving. The operator still reaches
// them: renderLibraryIndex links working-material drafts to the review screen.
//
// Dry run unless &execute=1.
app.get("/unpublish-briefs", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const execute = c.req.query("execute") === "1";
  const userId = c.get("user_id");
  const affected = await all<{ slug: string; title: string }>(
    c.env.DB,
    `SELECT slug, title FROM pieces
      WHERE user_id = ? AND publication_status IN ('published','canonical')
        AND ${DEEP_RESEARCH_SQL}`,
    [userId],
  );
  if (execute) {
    await run(
      c.env.DB,
      `UPDATE pieces SET publication_status = 'working-material', updated_at = ?
        WHERE user_id = ? AND publication_status IN ('published','canonical')
          AND ${DEEP_RESEARCH_SQL}`,
      [new Date().toISOString(), userId],
    );
  }
  return c.json({
    ok: true,
    execute,
    count: affected.length,
    pieces: affected,
    ...(execute ? {} : { note: "DRY RUN — re-call with &execute=1 to unpublish" }),
  });
});

app.get("/publish-uploads", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const willPublish = await all<{ slug: string; title: string }>(
    c.env.DB,
    `SELECT slug, title FROM pieces
      WHERE user_id = ? AND publication_status = 'working-material' AND ${OWN_UPLOADS_SQL}`,
    [userId],
  );
  const res = await run(
    c.env.DB,
    `UPDATE pieces
        SET publication_status = 'published',
            published_at = COALESCE(published_at, created_at),
            updated_at = ?
      WHERE user_id = ? AND publication_status = 'working-material' AND ${OWN_UPLOADS_SQL}`,
    [new Date().toISOString(), userId],
  );
  return c.json({
    ok: true,
    published: res.meta.changes ?? 0,
    slugs: willPublish.map((p) => p.slug),
    titles: willPublish.map((p) => p.title),
  });
});

// GET /v1/admin/purge-web-fetched?confirm=1[&execute=1]
//
// DRY RUN unless &execute=1. Reports exactly what would be destroyed so the
// operator sees the number before it happens.
//
// The deletion has to go through `nodes`, not `pieces`. `nodes.piece_id` is a
// plain TEXT column with no foreign key (migration 0027), so deleting a piece
// does NOT cascade — it would leave that piece's quotes alive but unmoored,
// and quote-receipt.ts's LEFT JOIN would render a receipt with no document
// behind it. Deleting the nodes DOES cascade correctly: quotes.source_id,
// quotes.node_id, edges.src/dst_node_id, node_props.node_id and
// assertions.node_id are all ON DELETE CASCADE. purgeTypedGraphForPiece()
// already does exactly that one delete, so it is reused rather than
// reimplemented here.
//
// NOT REVERSIBLE. The R2 objects and uploaded_files rows survive, but the
// extracted graph is not rebuildable without re-fetching the original URLs.
//
// Since migration 0059 nothing creates rows this matches: expandRecord banks
// a fetched page as a `sources` row only. This endpoint drains what is left
// from before. A research run that banked before 0059 still references these
// pieces by id (pass1_piece_ids / pass2_piece_ids); purging them makes that
// run's synthesis fail with "banked pieces no longer found (purged) — start a
// new run", a stated reason rather than a crash (deep-research.ts,
// loadBankedSources).
app.get("/purge-web-fetched", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const execute = c.req.query("execute") === "1";
  const userId = c.get("user_id");

  const pieces = await all<{ id: string; slug: string; title: string; source_id: string | null }>(
    c.env.DB,
    `SELECT id, slug, title, json_extract(metadata, '$.source_id') AS source_id
       FROM pieces WHERE user_id = ? AND ${WEB_FETCHED_SQL}
      ORDER BY created_at`,
    [userId],
  );
  if (!pieces.length) {
    return c.json({ ok: true, execute, pieces: 0, note: "nothing web-fetched left to purge" });
  }

  // Count the collateral up front. This is the number that gets shown to the
  // operator before anything is destroyed.
  const ids = pieces.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");
  const impact = await one<{ nodes: number; quotes: number }>(
    c.env.DB,
    `SELECT
       (SELECT COUNT(*) FROM nodes WHERE user_id = ? AND piece_id IN (${placeholders})) AS nodes,
       (SELECT COUNT(*) FROM quotes WHERE user_id = ? AND node_id IN
          (SELECT id FROM nodes WHERE user_id = ? AND piece_id IN (${placeholders}))) AS quotes`,
    [userId, ...ids, userId, userId, ...ids],
  ).catch(() => null);

  const summary = {
    ok: true,
    execute,
    pieces: pieces.length,
    nodes: impact?.nodes ?? 0,
    quotes: impact?.quotes ?? 0,
    sample: pieces.slice(0, 15).map((p) => p.title),
  };
  if (!execute) {
    return c.json({ ...summary, note: "DRY RUN — re-call with &execute=1 to destroy this" });
  }

  // One piece at a time. 13k nodes across ~100 pieces is far past what a
  // single D1 request should attempt, and a partial run is safe to resume
  // because the selection query no longer matches whatever already went.
  const { purgeTypedGraphForPiece } = await import("../graph/lib/digestion-typed.ts");
  let done = 0;
  for (const p of pieces) {
    await purgeTypedGraphForPiece(c.env, userId, p.id);
    if (p.source_id) {
      await run(c.env.DB, "DELETE FROM sources WHERE id = ? AND user_id = ?", [
        p.source_id,
        userId,
      ]).catch(() => undefined);
    }
    await run(c.env.DB, "DELETE FROM pieces WHERE id = ? AND user_id = ?", [p.id, userId]);
    done++;
  }
  return c.json({ ...summary, purged: done });
});

// GET /v1/admin/resettle?confirm=1&step=<name>
//
// Manually re-runs ONE step of the corpus-settle gate (surfacing_l1 →
// theme_surfacer → autoseed_pages → generate_profiles)
// without needing a new digest job to trigger it — digest-jobs.ts only
// fires the settle gate automatically when the LAST queued/running job
// finishes, so a bug fix to one of these steps has no way to re-run
// against an already-settled corpus short of re-extracting everything.
//
// ONE step per call, not all chained — confirmed live that chaining
// them (each step can make several real LLM calls) reliably exceeds
// whatever aggregate CPU/wall-clock budget Cloudflare gives a single
// waitUntil execution: two consecutive attempts logged a "resettle_started"
// breadcrumb and then nothing else at all — not even the try/catch's own
// "resettle_crashed" breadcrumb, meaning the platform tore down the
// execution context outright rather than the code throwing a catchable
// error. Reuses the same step map the automatic pipeline runs
// (graph/lib/settle-pipeline.ts) so a manual override here can never drift
// from what actually runs on its own. Call this once per step name below
// (see SETTLE_STEPS_ORDER) to run the whole gate; poll /runtime's
// events.by_type between calls.
const RESETTLE_STEPS = SETTLE_STEP_RUNNERS;

// GET /v1/admin/settle-advance?confirm=1 — diagnostic: call
// advanceSettleOneStep from a normal fetch-triggered request instead of
// the every-minute cron. If this reliably advances next_step where the
// cron-triggered call doesn't, that confirms scheduled()-handler waitUntil
// work runs under a tighter execution budget than fetch-triggered
// waitUntil work — a real, documented Cloudflare Workers distinction, not
// a code bug — and the fix is to have the cron self-fetch instead of
// calling the heavy step directly.
app.get("/settle-advance", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const env = c.env;
  const before = await one(env.DB, "SELECT * FROM settle_state WHERE user_id = ?", [userId]).catch(
    (err) => ({ error: (err as Error).message }),
  );
  const { advanceSettleOneStep } = await import("../graph/lib/settle-pipeline.ts");
  let advanceError: string | null = null;
  try {
    await advanceSettleOneStep(env, userId);
  } catch (err) {
    advanceError = (err as Error).message ?? "unknown error";
  }
  const after = await one(env.DB, "SELECT * FROM settle_state WHERE user_id = ?", [userId]).catch(
    (err) => ({ error: (err as Error).message }),
  );
  return c.json({ ok: true, before, advanceError, after });
});

// GET /v1/admin/settle-state — diagnostic: what does settle_state actually
// hold right now. Exists because the every-minute cron nudge kept
// re-running entity_resolution instead of advancing — need to see the raw
// row to know whether next_step is stuck or the read/write itself is
// failing silently (a waitUntil'd promise rejection has nowhere to surface).
app.get("/settle-state", async (c) => {
  const userId = c.get("user_id");
  const row = await one<{ user_id: string; next_step: string; last_advanced_at: string | null }>(
    c.env.DB,
    "SELECT user_id, next_step, last_advanced_at FROM settle_state WHERE user_id = ?",
    [userId],
  ).catch((err) => ({ error: (err as Error).message }) as never);
  return c.json({ ok: true, row });
});

// GET /v1/admin/profiles-state — diagnostic: what's actually in
// page_profiles right now (graph/lib/profile-generator.ts). Exists for the
// same reason /settle-state does — live-verifying a new pipeline step
// against the busy orchestrator_events log (capped at the last 50 rows via
// /runtime) is unreliable once other autonomous activity is pushing that
// window fast; this reads the table directly instead of racing the log.
app.get("/profiles-state", async (c) => {
  const userId = c.get("user_id");
  const rows = await all<{
    id: string;
    label: string;
    status: string;
    claims_verified: number;
    claims_killed: number;
    error: string | null;
    updated_at: string;
  }>(
    c.env.DB,
    `SELECT pp.id, n.label, pp.status, pp.claims_verified, pp.claims_killed, pp.error, pp.updated_at
       FROM page_profiles pp
       JOIN nodes n ON n.id = pp.subject_node_id
      WHERE pp.user_id = ?
      ORDER BY pp.updated_at DESC
      LIMIT 20`,
    [userId],
  ).catch((err) => [{ error: (err as Error).message } as never]);
  return c.json({ ok: true, rows });
});

// GET /v1/admin/readings-candidates — diagnostic: what does
// draft-reading.ts's own candidate query see right now. Exists because
// readings.drafted logged {"drafted":0,"skipped":0,"errors":[]} on every
// tick for 6+ consecutive hours (12:15-14:18 drafted 8 readings fine, then
// nothing) — need to see whether the pool is genuinely exhausted under the
// real thresholds or the query itself is silently failing (same
// .catch(() => []) shape that made generate_profiles hard to debug).
// Mirrors draftReadings' own query exactly rather than reimplementing it.
app.get("/readings-candidates", async (c) => {
  const userId = c.get("user_id");
  const MIN_QUOTES = 4;
  const rows = await all<{
    page_id: string;
    label: string;
    signed_status: string;
    score: number;
    qcount: number;
    claims_verified: number;
    claims_killed: number;
  }>(
    c.env.DB,
    `SELECT p.id AS page_id, n.label, p.signed_status, p.claims_verified, p.claims_killed,
            (SELECT COUNT(*) FROM assertions a JOIN nodes an ON an.id = a.node_id
               WHERE an.user_id = ? AND a.rank = 'contested'
                 AND EXISTS (SELECT 1 FROM edges e WHERE
                   (e.src_node_id = an.id AND e.dst_node_id = n.id) OR
                   (e.dst_node_id = an.id AND e.src_node_id = n.id))) * 3
          + (SELECT COUNT(*) FROM edges e WHERE e.src_node_id = n.id OR e.dst_node_id = n.id) AS score,
            (SELECT COUNT(*) FROM quotes q
              WHERE q.user_id = ?
                AND (q.node_id = n.id OR EXISTS (
                  SELECT 1 FROM edges e WHERE
                    (e.src_node_id = q.node_id AND e.dst_node_id = n.id) OR
                    (e.dst_node_id = q.node_id AND e.src_node_id = n.id)
                ))
            ) AS qcount
       FROM pages p JOIN nodes n ON n.id = p.subject_node_id
      WHERE p.user_id = ?
        AND n.kind IN ('entity', 'theme')
      ORDER BY score DESC
      LIMIT 20`,
    [userId, userId, userId],
  ).catch((err) => [{ error: (err as Error).message } as never]);
  const eligible = rows.filter(
    (r) =>
      r.qcount >= MIN_QUOTES &&
      (r.signed_status === "none" ||
        (r.signed_status === "draft" &&
          r.qcount >= r.claims_verified + r.claims_killed + MIN_QUOTES)),
  );
  return c.json({
    ok: true,
    total_pages_scanned: rows.length,
    eligible_count: eligible.length,
    rows,
  });
});

app.get("/resettle", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const stepName = c.req.query("step") ?? "";
  const stepFn = (
    RESETTLE_STEPS as Record<string, (typeof RESETTLE_STEPS)[keyof typeof RESETTLE_STEPS]>
  )[stepName];
  if (!stepFn) {
    return c.json(
      {
        ok: false,
        error: `missing or unknown ?step= — one of: ${Object.keys(RESETTLE_STEPS).join(", ")}`,
      },
      400,
    );
  }
  const userId = c.get("user_id");
  const env = c.env;
  c.executionCtx.waitUntil(
    (async () => {
      await insertOne(env.DB, "orchestrator_events", {
        user_id: userId,
        event_type: "resettle_step_started",
        subject_kind: "corpus",
        subject_id: userId,
        payload: JSON.stringify({ step: stepName, at: new Date().toISOString() }),
      }).catch(() => {});
      try {
        await stepFn(env, userId);
      } catch (err) {
        await insertOne(env.DB, "orchestrator_events", {
          user_id: userId,
          event_type: "settle_step_failed",
          subject_kind: "corpus",
          subject_id: userId,
          payload: JSON.stringify({
            step: stepName,
            error: (err as Error).message ?? "unknown error",
          }),
        }).catch(() => {});
      }
    })(),
  );
  return c.json({ ok: true, started: true, step: stepName });
});

// GET /v1/admin/health — model + binding probe.
//
// Pings each role in the router with a 5-token request and reports per-role
// status + latency. The goal: catch a sunset/wedged model the day it breaks
// instead of the next time the operator uploads a document. Designed to be
// cheap (Workers AI free; a handful of tiny calls) and safe to hit every
// deploy. A failed role doesn't fail the whole endpoint — each role is
// independently captured so a partial outage is visible.
//
// Returns:
//   {
//     ok: <all roles green>,
//     generated_at: ISO,
//     roles: {
//       bulk_extraction:    { model, status: "ok" | "fail", latency_ms, error? },
//       hard_extraction:    { ... },
//       ...
//     }
//   }
const HEALTH_ROLES: Role[] = [
  "bulk_extraction",
  "hard_extraction",
  "surfacing_ambitious",
  "judge",
  "large_context",
];

app.get("/health", async (c) => {
  const userId = c.get("user_id");
  const results: Record<string, unknown> = {};
  let allOk = true;
  for (const role of HEALTH_ROLES) {
    const cfg = modelForRole(role);
    const start = Date.now();
    try {
      const out = await callRole(c.env, role, {
        userId,
        system: "Reply with exactly: OK",
        messages: [{ role: "user", content: [{ type: "text", text: "ping" }] }],
        max_tokens: 8,
        idempotency_key: `health:${role}:${Math.floor(start / 60000)}`,
      });
      results[role] = {
        model: cfg.model,
        status: "ok",
        latency_ms: Date.now() - start,
        text_sample: (out.text ?? "").slice(0, 32),
      };
    } catch (err) {
      allOk = false;
      results[role] = {
        model: cfg.model,
        status: "fail",
        latency_ms: Date.now() - start,
        error: (err as Error).message ?? "unknown",
      };
    }
  }
  return c.json({
    ok: allOk,
    generated_at: new Date().toISOString(),
    roles: results,
  });
});

// GET /v1/admin/reembed-status
//
// One-time backfill for the 2026-07-24 bge-large-en-v1.5 -> bge-m3 swap
// (graph/lib/embeddings.ts). The actual work — graph/lib/embeddings.ts's
// advanceReembedBackfill — runs automatically off the cron tick (index.ts,
// same pattern as advanceResearchRun/advanceSettleOneStep): 5 pieces per
// tick, progress tracked via an orchestrator_events row rather than a
// request param so no caller has to remember an offset. This route is
// read-only: it just reports where the cron-driven backfill currently is,
// for checking progress without waiting on ~20 ticks to land one at a
// time. (An earlier version of this route drove the backfill itself,
// synchronously, one batch per call — dropped after a live probe run at
// batch size 10 silently died mid-request: the admin-probe's own curl call
// has a 30s client-side timeout, independent of any Cloudflare-side limit,
// and even a smaller batch would have meant ~20 manual round trips for a
// 102-piece corpus. Letting the existing cron infra own it is both safer
// and needs zero manual driving.)
app.get("/reembed-status", async (c) => {
  const userId = c.get("user_id");
  const total =
    (
      await one<{ n: number }>(c.env.DB, "SELECT COUNT(*) AS n FROM pieces WHERE user_id = ?", [
        userId,
      ])
    )?.n ?? 0;
  const doneEvent = await one<{ created_at: string }>(
    c.env.DB,
    "SELECT created_at FROM orchestrator_events WHERE user_id = ? AND event_type = 'embeddings.reembed_done' LIMIT 1",
    [userId],
  );
  const progress = await one<{ payload: string; created_at: string }>(
    c.env.DB,
    `SELECT payload, created_at FROM orchestrator_events
      WHERE user_id = ? AND event_type = 'embeddings.reembed_progress'
      ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  return c.json({
    ok: true,
    total,
    done: Boolean(doneEvent),
    done_at: doneEvent?.created_at ?? null,
    progress: progress ? { ...JSON.parse(progress.payload), at: progress.created_at } : null,
  });
});

// GET /v1/admin/debug-model?model=...&prompt=...
//
// Calls env.AI.run DIRECTLY (bypassing our callWorkersAi normalizer) and
// returns the raw response so we can see the exact output shape a model
// produces. Diagnoses "the model replied but we parsed nothing" — i.e. the
// adapter is reading the wrong field. Defaults to the bulk-extraction model.
app.get("/debug-model", async (c) => {
  const model = c.req.query("model") ?? modelForRole("bulk_extraction").model;
  const prompt =
    c.req.query("prompt") ??
    'Extract JSON from this text. Output ONLY JSON: {"entities":[{"name":"..."}]}. Text: OSFI raised the domestic stability buffer to 4.0% in 2026.';
  // Defaults to 512 (a quick sanity ping); pass ?max_tokens= to reproduce a
  // real caller's budget, e.g. digestion-typed.ts's EXTRACTION_MAX_TOKENS —
  // needed to diagnose reasoning-capable models that spend the whole budget
  // on reasoning_content and never reach the actual answer.
  const maxTokensParam = Number.parseInt(c.req.query("max_tokens") ?? "512", 10);
  const maxTokens = Number.isFinite(maxTokensParam) && maxTokensParam > 0 ? maxTokensParam : 512;
  const start = Date.now();
  try {
    const raw = (await c.env.AI.run(
      model as never,
      {
        messages: [
          { role: "system", content: "You output JSON only. No prose." },
          { role: "user", content: prompt },
        ],
        max_tokens: maxTokens,
      } as never,
    )) as unknown as Record<string, unknown> | string;
    const isObj = typeof raw === "object" && raw !== null;
    return c.json({
      ok: true,
      model,
      max_tokens: maxTokens,
      latency_ms: Date.now() - start,
      raw_type: typeof raw,
      raw_keys: isObj ? Object.keys(raw as Record<string, unknown>) : null,
      raw,
    });
  } catch (err) {
    return c.json({
      ok: false,
      model,
      max_tokens: maxTokens,
      latency_ms: Date.now() - start,
      error: (err as Error).message ?? "unknown",
    });
  }
});

// GET /v1/admin/beats — list standing coverage areas (newsroom phase 3).
app.get("/beats", async (c) => {
  const userId = c.get("user_id");
  const beats = await all<{
    id: string;
    label: string;
    created_at: string;
    last_swept_at: string | null;
  }>(
    c.env.DB,
    "SELECT id, label, created_at, last_swept_at FROM coverage_beats WHERE user_id = ? ORDER BY created_at ASC",
    [userId],
  ).catch(() => []);
  return c.json({ ok: true, beats });
});

// GET /v1/admin/beats/add?confirm=1&label=... — add one beat. Idempotent:
// the unique (user_id, label) index means adding the same label twice is a
// no-op, not an error.
app.get("/beats/add", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const label = (c.req.query("label") ?? "").trim();
  if (!label) return c.json({ ok: false, error: "missing ?label=" }, 400);
  const userId = c.get("user_id");
  await insertOne(c.env.DB, "coverage_beats", { user_id: userId, label }).catch(() => {});
  return c.json({ ok: true, label });
});

// GET /v1/admin/event-log?type=<event_type> — the raw orchestrator_events
// rows for any one event_type, most recent first. Generalizes the
// search-miss-log pattern below instead of adding a new single-purpose
// route every time a new pipeline step needs debugging against the
// /runtime feed, whose last-50-rows window fills fast once autonomous
// activity (the newsroom sweep, feed processing) is running concurrently.
app.get("/event-log", async (c) => {
  const userId = c.get("user_id");
  const eventType = (c.req.query("type") ?? "").trim();
  if (!eventType) return c.json({ ok: false, error: "missing ?type=" }, 400);
  const rows = await all<{
    id: string;
    payload: string;
    subject_kind: string | null;
    subject_id: string | null;
    created_at: string;
  }>(
    c.env.DB,
    `SELECT id, payload, subject_kind, subject_id, created_at FROM orchestrator_events
     WHERE user_id = ? AND event_type = ?
     ORDER BY created_at DESC LIMIT 30`,
    [userId, eventType],
  ).catch(() => []);
  return c.json({ ok: true, type: eventType, count: rows.length, events: rows });
});

// GET /v1/admin/search-miss-log — the raw orchestrator_events rows behind
// every "search.miss" (logged on every /search hit with zero corpus
// matches, from public.render/search.ts). Existed to answer one concrete
// question after the Brave Answers product blew through its $5/mo cap in
// days: was that public-visitor traffic, or repeated live-testing during
// this session? The query text + timestamps settle it either way — kept
// as a permanent diagnostic since "why did a metered call spike" will
// come up again.
app.get("/search-miss-log", async (c) => {
  const userId = c.get("user_id");
  const rows = await all<{ payload: string; created_at: string }>(
    c.env.DB,
    `SELECT payload, created_at FROM orchestrator_events
     WHERE user_id = ? AND event_type = 'search.miss'
     ORDER BY created_at DESC LIMIT 300`,
    [userId],
  ).catch(() => []);
  return c.json({
    ok: true,
    count: rows.length,
    events: rows.map((r) => {
      let query: string | null = null;
      try {
        query = (JSON.parse(r.payload) as { query?: string }).query ?? null;
      } catch {
        query = null;
      }
      return { query, created_at: r.created_at };
    }),
  });
});

// GET /v1/admin/backfill-citation-markers?confirm=1
//
// One-time cleanup: readings drafted before applyCitationMarkers existed
// (draft-reading.ts) have raw [qN] bracket text baked into their stored
// body_md/body_html — fixing draftOne only stops NEW drafts from getting
// this. Confirmed live at canopticon.com/p/larry-fink?mode=signed before
// this endpoint ran. Safe to re-run; pages with nothing left to fix are
// no-ops.
app.get("/backfill-citation-markers", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const { backfillCitationMarkers } = await import("../graph/lib/draft-reading.ts");
  const report = await backfillCitationMarkers(c.env, userId);
  return c.json({ ok: true, ...report });
});

// GET /v1/admin/expand-status?subject=X — reads getExpandStatus() for a
// subject, the same function the live banner/search page use to decide
// what to show and whether to keep polling. Safe, read-only — kept as a
// permanent diagnostic (like /beats) for checking a record-expand run's
// real state without waiting on the UI's own 5s refresh.
app.get("/expand-status", async (c) => {
  const subject = c.req.query("subject");
  if (!subject) return c.json({ ok: false, error: "missing ?subject=" }, 400);
  const userId = c.get("user_id");
  const { getExpandStatus } = await import("../graph/lib/record-builder.ts");
  const status = await getExpandStatus(c.env, userId, subject);
  return c.json({ ok: true, status });
});

// GET /v1/admin/backfill-cost-whitelists?confirm=1 — one-time sync: insert
// any DEFAULT_WHITELISTS (lib/seed.ts) entry the operator's account is
// missing. Needed because seedOperator only writes the whitelist once, at
// account creation — an operation_type added later (like
// browser_rendering.fetch, added for record-builder.ts's autonomous
// fetch-fallback) never reaches an already-seeded account on its own, and
// the cost gate (cost/approve.ts) treats a missing whitelist row as
// unauthorized. Deliberately NOT folded into the hot-path
// getOrSeedOperator, which runs on every request — see the comment on
// seedOperator in lib/seed.ts. Safe to re-run: INSERT OR IGNORE against
// the UNIQUE(user_id, operation_type) constraint.
app.get("/backfill-cost-whitelists", async (c) => {
  if (c.req.query("confirm") !== "1") {
    return c.json({ ok: false, error: "missing ?confirm=1" }, 400);
  }
  const userId = c.get("user_id");
  const { DEFAULT_WHITELISTS } = await import("../lib/seed.ts");
  let inserted = 0;
  for (const w of DEFAULT_WHITELISTS) {
    const before = await one<{ id: string }>(
      c.env.DB,
      "SELECT id FROM cost_whitelists WHERE user_id = ? AND operation_type = ?",
      [userId, w.operation_type],
    ).catch(() => null);
    if (before) continue;
    await run(
      c.env.DB,
      `INSERT OR IGNORE INTO cost_whitelists
         (id, user_id, operation_type, enabled, per_op_max_cents, daily_max_cents, monthly_max_cents, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        userId,
        w.operation_type,
        w.enabled ? 1 : 0,
        w.per_op_max_cents,
        w.daily_max_cents,
        w.monthly_max_cents,
        w.notes,
      ],
    );
    inserted++;
  }
  return c.json({ ok: true, checked: DEFAULT_WHITELISTS.length, inserted });
});

// ---- what the cheaper engine could run on, and where the Claude money went ----

/** The live Workers AI text-generation catalog (ids, context, tools, price
 *  as the catalog states them). ?try=<model> runs one tiny tool-calling call
 *  on that model and returns what came back; ?search=<query> tries the
 *  Web Search binding once. Read-only apart from those two small calls. */
app.get("/models", async (c) => {
  const ai = c.env.AI as unknown as {
    models?: (p?: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
    run: (model: string, input: unknown) => Promise<unknown>;
    websearch?: (input: Record<string, unknown>) => Promise<unknown>;
  };
  const out: Record<string, unknown> = {
    websearch_binding: typeof ai.websearch,
    ai_gateway_id_set: !!c.env.AI_GATEWAY_ID,
    search_gateway_id: c.env.SEARCH_GATEWAY_ID ?? null,
  };
  try {
    const list = (await ai.models?.({ task: "Text Generation", per_page: 300 })) ?? [];
    out.models = list.map((m) => ({
      name: m.name,
      description: String(m.description ?? "").slice(0, 160),
      created_at: m.created_at,
      properties: Object.fromEntries(
        ((m.properties as Array<{ property_id: string; value: unknown }>) ?? []).map((p) => [
          p.property_id,
          p.value,
        ]),
      ),
    }));
  } catch (err) {
    out.models_error = String(err);
  }
  const tryModel = c.req.query("try");
  if (tryModel) {
    const t0 = Date.now();
    try {
      out.try = {
        model: tryModel,
        result: await ai.run(tryModel, {
          messages: [
            { role: "system", content: "Use the tool when a question needs it." },
            { role: "user", content: "What is the population of Hamilton, Ontario? Look it up." },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "web_search",
                description: "Search the web.",
                parameters: {
                  type: "object",
                  properties: { query: { type: "string" } },
                  required: ["query"],
                },
              },
            },
          ],
          max_tokens: 400,
        }),
        ms: Date.now() - t0,
      };
    } catch (err) {
      out.try = { model: tryModel, error: String(err), ms: Date.now() - t0 };
    }
  }
  // The Workers AI engine's own web tools, as a research turn uses them.
  const { readPage, webSearch } = await import("../write/engines.ts");
  const ws = c.req.query("websearch");
  if (ws) {
    try {
      out.websearch = (await webSearch(c.env, ws)).slice(0, 5);
    } catch (err) {
      out.websearch = { error: String(err) };
    }
  }
  const read = c.req.query("read");
  if (read) {
    const t0 = Date.now();
    try {
      const page = await readPage(c.env, read);
      out.read = page
        ? {
            url: page.url,
            title: page.title,
            kind: page.kind,
            chars: page.text.length,
            start: page.text.slice(0, 600),
            ms: Date.now() - t0,
          }
        : { empty: true, ms: Date.now() - t0 };
    } catch (err) {
      out.read = { error: String(err), ms: Date.now() - t0 };
    }
  }
  const q = c.req.query("search");
  if (q && ai.websearch) {
    try {
      const r = (await ai.websearch({
        query: q,
        limit: 3,
        gatewayId:
          c.req.query("gateway") ?? c.env.SEARCH_GATEWAY_ID ?? c.env.AI_GATEWAY_ID ?? "default",
        ...(c.req.query("provider") ? { provider: c.req.query("provider") } : {}),
      })) as unknown;
      out.search =
        r instanceof Response ? { status: r.status, body: (await r.text()).slice(0, 4000) } : r;
    } catch (err) {
      out.search = { error: String(err) };
    }
  }
  return c.json(out);
});

/** Where the workspace's Claude spending went: per kind of conversation and
 *  the costliest conversations, by token type. No titles, no text. */
app.get("/spend", async (c) => {
  const userId = c.get("user_id");
  const rows = await all<{ id: string; kind: string; created_at: string; usage: string }>(
    c.env.DB,
    "SELECT id, kind, created_at, usage FROM drafts WHERE user_id = ?",
    [userId],
  ).catch(() => []);
  const msgs = await all<{ draft_id: string; n: number }>(
    c.env.DB,
    "SELECT draft_id, COUNT(*) AS n FROM draft_messages GROUP BY draft_id",
    [],
  ).catch(() => []);
  const pages = await all<{ draft_id: string; n: number }>(
    c.env.DB,
    "SELECT draft_id, COUNT(*) AS n FROM research_sources GROUP BY draft_id",
    [],
  ).catch(() => []);
  const count = (list: Array<{ draft_id: string; n: number }>) =>
    new Map(list.map((r) => [r.draft_id, r.n]));
  const m = count(msgs);
  const p = count(pages);
  const each = rows.map((r) => {
    const u = JSON.parse(r.usage || "{}") as Record<string, number>;
    return {
      kind: r.kind,
      created: r.created_at.slice(0, 10),
      dollars: Math.round(u.cents ?? 0) / 100,
      input: u.input ?? 0,
      output: u.output ?? 0,
      cache_read: u.cacheRead ?? 0,
      cache_write: u.cacheWrite ?? 0,
      message_rows: m.get(r.id) ?? 0,
      pages_read: p.get(r.id) ?? 0,
    };
  });
  const byKind: Record<string, Record<string, number>> = {};
  for (const e of each) {
    const k = (byKind[e.kind] ??= {
      drafts: 0,
      dollars: 0,
      input: 0,
      output: 0,
      cache_read: 0,
      cache_write: 0,
    });
    k.drafts = (k.drafts ?? 0) + 1;
    for (const f of ["dollars", "input", "output", "cache_read", "cache_write"] as const)
      k[f] = (k[f] ?? 0) + e[f];
  }
  return c.json({
    total_dollars: Math.round(each.reduce((a, e) => a + e.dollars, 0) * 100) / 100,
    by_kind: byKind,
    costliest: each.sort((a, b) => b.dollars - a.dollars).slice(0, 15),
  });
});

/** One research turn on a Workers AI engine, run in memory (nothing saved,
 *  nothing in the drafts list): what it did, the report it wrote, whether its
 *  quotations were found word for word in the pages it read, and the cost.
 *  ?q=<question>&model=<engine id>&steps=<max model calls, default 14>. */
app.get("/engine-try", async (c) => {
  const { runTurn } = await import("../write/agent.ts");
  const { memoryDrafts } = await import("../write/drafts.ts");
  const { memorySources, checkReport, citationProblems, figureProblems, writingProblems, rubric } =
    await import("../write/research.ts");
  const { memoryNotes } = await import("../write/notes.ts");
  const { evidenceProblems } = await import("../write/evidence.ts");
  const { polishList } = await import("../write/agent.ts");
  const { DEFAULT_ENGINE, isWorkersAi, engine } = await import("../write/engines.ts");
  const model = c.req.query("model") ?? DEFAULT_ENGINE;
  // Claude is billed per token on the operator's account: only when asked.
  const known = engine(model).id === model;
  if (!known) return c.json({ error: "Not an engine." }, 400);
  if (!isWorkersAi(model) && c.req.query("claude") !== "1")
    return c.json({ error: "A Claude engine needs &claude=1 (it is billed)." }, 400);
  // ?eval=N runs task N of the engine test (write/eval.ts) and grades it.
  const { EVAL_SET, grade, repeatedShare, verdictOf } = await import("../write/eval.ts");
  const task = c.req.query("eval") != null ? EVAL_SET[Number(c.req.query("eval"))] : undefined;
  if (c.req.query("eval") != null && !task) return c.json({ error: "No such task." }, 400);
  const kind = task?.kind ?? (c.req.query("kind") === "article" ? "article" : "research");
  const q =
    task?.text ??
    c.req.query("q") ??
    "How many housing units were started in the City of Toronto in the first half of 2026, and how does that compare with the previous decade?";
  const full = c.req.query("full") === "1";
  // Follow-ups, as Chris would send them: "keep going" while parts are unwritten.
  const follow = Math.min(3, Math.max(0, Number(c.req.query("follow")) || 0));
  const store = memoryDrafts();
  const sources = memorySources();
  const notes = memoryNotes();
  const created = await store.create(kind);
  const mode = task?.mode ?? (c.req.query("mode") === "thesis" ? "thesis" : undefined);
  if (mode) await store.save(created.id, { meta: { ...created.meta, mode } });
  const d = created;
  const events: Array<Record<string, unknown>> = [];
  const t0 = Date.now();
  const deadline = Math.min(1500, Math.max(20, Number(c.req.query("deadline")) || 240)) * 1000;
  const maxSteps = Math.min(100, Math.max(2, Number(c.req.query("steps")) || 14));
  const emit = (e: unknown) => {
    const x = e as Record<string, unknown>;
    // Claude's text arrives in small pieces: keep the rest, not those.
    if (x.type === "text" && !isWorkersAi(model)) return;
    const { check: _check, ...rest } = x;
    events.push({
      s: Math.round((Date.now() - t0) / 1000),
      ...rest,
      ...(typeof x.text === "string" ? { text: x.text.slice(0, 300) } : {}),
    });
  };
  const unwritten = (body: string) =>
    body.trim().length < 400 || /^#{2,3} [^\n]+\n+_\(to write\)_/m.test(body);
  const work = (async () => {
    let text = q;
    let turns = 0;
    for (;;) {
      turns++;
      await runTurn({
        stream: null,
        defaultEngine: model,
        env: c.env,
        store,
        sources,
        notes,
        draftId: d.id,
        text,
        maxSteps,
        emit,
      });
      const now = await store.get(d.id);
      if (turns > follow || !unwritten(now?.body ?? "")) return turns;
      text = "Keep going: write the parts still unwritten.";
    }
  })();
  // The answer is streamed: a space every fifteen seconds keeps the
  // connection open through a long turn (JSON allows leading whitespace).
  const { readable, writable } = new TransformStream();
  const out = writable.getWriter();
  const enc = new TextEncoder();
  const beat = setInterval(() => out.write(enc.encode(" ")).catch(() => {}), 15_000);
  const answer = (async () => {
    const turns = await Promise.race([
      work.catch((e) => {
        events.push({ s: Math.round((Date.now() - t0) / 1000), error: String(e).slice(0, 300) });
        return -1;
      }),
      new Promise<number>((r) => setTimeout(() => r(0), deadline)),
    ]);
    const done = await store.get(d.id);
    const pages = await sources.texts(d.id);
    const body = done?.body ?? "";
    let check = checkReport(body, pages);
    let publish: string[] = [];
    if (kind === "article" && done) {
      // An article quotes the record: checked as Publish checks it.
      const { checkQuotes, draftQuotes } = await import("../write/check.ts");
      const { sourceTexts } = await import("../write/sources.ts");
      const { publishProblems } = await import("../write/publish.ts");
      check = checkQuotes(
        body,
        await sourceTexts(
          c.env,
          draftQuotes(body).map((x) => x.doc),
        ),
      );
      publish = await publishProblems(c.env, c.get("user_id"), done).catch((e) => [String(e)]);
    }
    const kept = await notes.list(d.id);
    // The support check on the final report, for measuring it (support.ts).
    const { supportCheck } = await import("../write/support.ts");
    const support =
      kind === "research" ? await supportCheck(c.env, body, kept).catch(() => []) : [];
    const { echoGroups, independentCount } = await import("../write/independence.ts");
    const { sourceNumbers } = await import("../write/notes.ts");
    const numbers = sourceNumbers(kept);
    const echoes = kind === "research" ? echoGroups(pages, numbers) : [];
    const words = body.split(/\s+/).filter(Boolean).length;
    const figures = kind === "research" ? figureProblems(body, pages) : [];
    const cites = kind === "research" ? citationProblems(body) : [];
    const graded = grade({
      kind,
      finished: turns > 0,
      words,
      quotations: check.total,
      notFound: check.failed.length,
      unwritten: kind === "research" ? unwritten(body) : body.trim().length < 400,
      citations: cites.length,
      figuresNotInPages: figures.length,
      repeated: kind === "research" ? repeatedShare(body) : 0,
      ...(mode === "thesis" ? { verdict: verdictOf(body) !== null } : {}),
      pages: pages.length,
      publishProblems: publish,
    });
    clearInterval(beat);
    await out.write(
      enc.encode(
        JSON.stringify({
          model,
          ...(task ? { eval: Number(c.req.query("eval")), label: task.label } : {}),
          kind,
          ...(mode ? { mode, verdict: verdictOf(body) } : {}),
          grade: graded,
          q,
          finished: turns > 0,
          turns,
          seconds: Math.round((Date.now() - t0) / 1000),
          dollars: Math.round((done?.usage.cents ?? 0) * 100) / 10000,
          usage: done?.usage,
          pages_read: pages.map((p) => ({ url: p.url, chars: p.text.length })),
          notes: kept.length,
          report: {
            title: done?.meta.title,
            topic: done?.meta.topic,
            words,
            quotations: check.total,
            not_found: check.failed.map((f) => f.text.slice(0, 160)),
            citations: cites,
            figures_not_in_pages: figures,
            // Advisory: Key Findings with no citation, and summary figures
            // the Details never give (research.ts writingProblems).
            writing: kind === "research" ? writingProblems(body) : undefined,
            // How it reads against respected research writing (research.ts
            // RUBRIC): words per source, one publisher's share, sentence
            // length, certainty words, summary length, abstract-only sources.
            rubric: kind === "research" ? rubric(body, pages) : undefined,
            // Each cited sentence against what it cites (evidence.ts): the
            // figure on the cited page, certainty the kinds of source earn,
            // Key Findings on one publisher; and the sources by kind.
            evidence: kind === "research" ? evidenceProblems(body, kept, pages) : undefined,
            // What the editing pass would still ask for, once the report is done.
            polish: kind === "research" ? polishList(body) : undefined,
            repeated: Math.round(repeatedShare(body) * 1000) / 1000,
            // The reviewers' flags, and how many sentences changed after.
            review: (done?.meta.review ?? []).map((f) => ({
              ...f,
              changed: !body.replace(/\s+/g, " ").includes(f.sentence.replace(/\s+/g, " ").trim()),
            })),
            publish_problems: publish,
            independence: {
              cited: numbers.size,
              independent: independentCount(echoes, numbers.size),
              groups: echoes,
            },
            support: {
              checked: support.length,
              below_20: support.filter((x) => x.p < 0.2).length,
              below_50: support.filter((x) => x.p < 0.5).length,
              mean: support.length
                ? Math.round((support.reduce((a, x) => a + x.p, 0) / support.length) * 1000) / 1000
                : null,
              ...(full ? { sentences: support } : {}),
            },
            ...(full ? { notes: kept } : {}),
            unwritten: unwritten(body),
            ...(full ? { body } : { start: body.slice(0, 2500) }),
          },
          events,
        }),
      ),
    );
    await out.close();
  })();
  c.executionCtx.waitUntil(answer);
  return new Response(readable, { headers: { "content-type": "application/json" } });
});

/** A paper's free full text and its citation trail, live, for checking what
 *  a researcher is handed after reading a paper — from keyless sources only
 *  (Semantic Scholar, OpenCitations with Crossref titles, Europe PMC). No
 *  model. Each source's raw status is shown, since the lookups read a
 *  refusal as "nothing found". ?doi=10.… */
app.get("/paper", async (c) => {
  const { openAccessCopy, relatedWorks } = await import("../write/finder.ts");
  const doi = c.req.query("doi") ?? "10.3138/cpp.2019-070";
  const t0 = Date.now();
  const [freeText, related] = await Promise.all([
    openAccessCopy(doi).catch((e: Error) => `failed: ${e.message}`),
    relatedWorks(doi).catch((e: Error) => `failed: ${e.message}`),
  ]);
  const ua = { "user-agent": "CanopticonResearch/1.0 (+https://canopticon.com/about)" };
  const status = (url: string) =>
    fetch(url, { headers: ua })
      .then(async (r) => ({ status: r.status, body: (await r.text()).slice(0, 200) }))
      .catch((e: Error) => ({ error: e.message }));
  const [semanticScholar, openCitations] = await Promise.all([
    status(
      `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}?fields=title`,
    ),
    status(`https://opencitations.net/index/coci/api/v1/citations/${doi}`),
  ]);
  return c.json({
    doi,
    ms: Date.now() - t0,
    freeText,
    related,
    raw: { semanticScholar, openCitations },
  });
});

/** The free source finder, source by source, live: what each returned for
 *  a question, or why it failed. ?q=…&all=1 asks every source, not just the
 *  ones the question routes to. */
app.get("/finder", async (c) => {
  const { askSources, ALL_SOURCES, waybackCopy } = await import("../write/finder.ts");
  const q = c.req.query("q") ?? "Canada pharmacare drug coverage";
  const t0 = Date.now();
  const only = c.req.query("only")?.split(",").filter(Boolean);
  const lists = await askSources(
    q,
    only?.length ? only : c.req.query("all") === "1" ? Object.keys(ALL_SOURCES) : undefined,
  );
  const wayback = c.req.query("wayback")
    ? await waybackCopy(String(c.req.query("wayback"))).catch((e) => ({ error: String(e) }))
    : undefined;
  return c.json({
    q,
    ms: Date.now() - t0,
    sources: lists.map((l) => ({
      name: l.name,
      found: l.found.length,
      error: l.error,
      first: l.found[0],
    })),
    ...(wayback !== undefined ? { wayback } : {}),
  });
});

// POST /v1/admin/title {id, title} — set a document's title by hand, the way
// Admin's title form does (the first rename keeps original_title; the title
// counts as approved). For titles the pipeline got wrong whose original was a
// file name, so "Put it back" would only restore the file name. One document
// at a time, the operator's own uploads only.
app.post("/title", async (c) => {
  const { resolveOperatorId } = await import("../public/data.ts");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.json({ ok: false, error: "no operator user" }, 400);
  const body = (await c.req.json().catch(() => ({}))) as { id?: unknown; title?: unknown };
  const id = typeof body.id === "string" ? body.id : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!id || !title || title.length > 200)
    return c.json({ ok: false, error: "needs id and a title of 1–200 characters" }, 400);
  const before = await one<{ title: string }>(
    c.env.DB,
    "SELECT title FROM pieces WHERE id = ? AND user_id = ?",
    [id, userId],
  );
  if (!before) return c.json({ ok: false, error: "not one of the operator's documents" }, 404);
  const now = new Date().toISOString();
  await run(
    c.env.DB,
    `UPDATE pieces
        SET original_title = COALESCE(original_title, title), title = ?,
            title_auto_at = NULL, title_approved_at = ?, updated_at = ?
      WHERE id = ? AND user_id = ?`,
    [title, now, now, id, userId],
  );
  return c.json({ ok: true, id, from: before.title, to: title });
});

/** One Workers AI call, raw: POST {model, input} → what came back (or the
 *  error, which for a model with a schema says what it expected). For
 *  learning a new model's shape from the live site, which the sandbox cannot
 *  reach. Cloudflare-hosted models only (@cf/…, the regular bill). */
// What the Admin desk shows, as data, for the probe: uploads waiting for a
// decision, files that could not be read, the processing queue, every
// conversation with its one-line status (built from the drafts list, never a
// draft's text), and which published uploads have been read. Read-only.
app.get("/desk", async (c) => {
  const { resolveOperatorId } = await import("../public/data.ts");
  const { adminModel, processingModel } = await import("../site/admin-data.ts");
  const { d1Drafts } = await import("../write/drafts.ts");
  const { d1Reads } = await import("../write/read.ts");
  const { draftRow } = await import("../site/pages/admin.ts");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.json({ error: "no operator" }, 404);
  const model = await adminModel(c.env, userId);
  const reads = await d1Reads(c.env, userId).latestAll();
  const drafts = await d1Drafts(c.env, userId)
    .list()
    .catch(() => []);
  const byDraft = new Map(
    [...reads.values()].filter((r) => r.draftId).map((r) => [r.draftId as string, r]),
  );
  const piece = (p: {
    id: string;
    slug: string;
    title: string;
    sortedAs: string;
    createdAt: string;
    chars: number;
  }) => {
    const r = reads.get(p.slug);
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      sorted: p.sortedAs,
      created: p.createdAt.slice(0, 10),
      chars: p.chars,
      read: r ? { status: r.status, kept: r.kept, proposed: r.proposed ?? 0 } : null,
    };
  };
  const published = await all<{ id: string; title: string; slug: string }>(
    c.env.DB,
    `SELECT id, title, slug FROM pieces
      WHERE user_id = ? AND ${OWN_UPLOADS_SQL} AND publication_status = 'published'
      ORDER BY created_at DESC LIMIT 400`,
    [userId],
  ).catch(() => []);
  return c.json({
    counts: {
      waiting: model.waiting.length,
      failed: model.failed.length,
      kept_private: model.kept.length,
      published_uploads: published.length,
      published_never_read: published.filter((p) => !reads.has(p.slug)).length,
      reads_with_cards_waiting: [...reads.values()].filter((r) => (r.proposed ?? 0) > 0).length,
      drafts: drafts.length,
    },
    waiting: model.waiting.map(piece),
    failed: model.failed.map(piece),
    processing: await processingModel(c.env, userId),
    conversations: drafts.map((d) => {
      const row = draftRow(d, byDraft.get(d.id));
      return {
        id: d.id,
        kind: d.kind,
        title: row.title,
        status: row.status,
        finished: row.finished,
        cents: d.usage.cents ?? 0,
      };
    }),
    reads_needing_you: [...reads.values()]
      .filter((r) => (r.proposed ?? 0) > 0)
      .map((r) => ({
        docId: r.docId,
        draftId: r.draftId,
        proposed: r.proposed,
        kept: r.kept,
        status: r.status,
      })),
    published_never_read: published
      .filter((p) => !reads.has(p.slug))
      .map((p) => ({ id: p.id, slug: p.slug, title: p.title })),
  });
});

// The clipper (2026-12-08, src/clips/): run a check (and, with ?judge=1, the
// day's pick) and say what happened; list the day; cut one moment again.
app.post("/clips/run", async (c) => {
  const { runClipWatch } = await import("../clips/watch.ts");
  const ids = (c.req.query("ids") ?? "").split(",").filter(Boolean);
  // ?only=<source key> runs that source's step alone (as Check now does).
  const only = c.req.query("only") as import("../clips/source-registry.ts").SourceKey | undefined;
  const r = await runClipWatch(c.env, {
    judgeNow: c.req.query("judge") === "1",
    ids,
    ...(only ? { only } : {}),
  });
  return c.json({ ok: true, ...r });
});
// Every cut over the last N days, compact, for reading across them for
// stories (2026-12-11; read-only). ?days= (default 10, at most 30).
app.get("/clips/all", async (c) => {
  const days = Math.min(30, Math.max(1, Number(c.req.query("days")) || 10));
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const { results } = await c.env.DB.prepare(
    `SELECT m.id, m.day, m.kind, m.status, m.story, m.post_score AS score, m.headline, m.dek,
            m.background, m.why, m.risk, m.speaker, m.party, s.title AS recording, s.source,
            substr(m.text, 1, 1400) AS text
     FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.status IN ('cut', 'planned', 'chosen')
       AND m.kind NOT IN ('commentary', 'package', 'essay', 'practice')
     ORDER BY m.day DESC, m.post_score DESC LIMIT 400`,
  )
    .bind(since)
    .all();
  return c.json({ ok: true, since, n: results.length, clips: results });
});
// What is behind a clip (2026-12-26, clips/record.ts): what was found, all of
// it from public broadcasts and pages; POST files the job.
app.get("/clips/record", async (c) => {
  const k = await (await import("../clips/record.ts")).recordOf(c.env, c.req.query("id") ?? "");
  return c.json(k ? { ok: true, ...k } : { ok: false });
});
app.post("/clips/record", async (c) => {
  const id = c.req.query("id") ?? "";
  if (!/^[a-f0-9]{16}$/.test(id)) return c.json({ ok: false }, 400);
  const { enqueue } = await import("../clips/jobs.ts");
  const j = await enqueue(c.env, "record", id, "Looking up what is behind a clip", {
    page: `/admin/clips/${id}`,
    args: { writer: c.req.query("writer") === "opus" ? "opus" : "sonnet" },
  });
  return c.json({ ok: true, already: j.already });
});
// Put lookups that have been read on the clips' public pages, or take them off
// (`off=1`), when he asks for it here in place of pressing the button on each.
// GET names the ones waiting.
app.get("/clips/record/show", async (c) => {
  const { waitingToRead } = await import("../clips/record.ts");
  return c.json({ ok: true, waiting: await waitingToRead(c.env) });
});
app.post("/clips/record/show", async (c) => {
  const { recordOf, showRecord } = await import("../clips/record.ts");
  const on = c.req.query("off") !== "1";
  const ids = (c.req.query("ids") ?? "").split(",").filter((x) => /^[a-f0-9]{16}$/.test(x));
  const done: string[] = [];
  for (const id of ids.slice(0, 60)) {
    if (!(await recordOf(c.env, id))) continue;
    await showRecord(c.env, id, on);
    done.push(id);
  }
  return c.json({ ok: true, on, done });
});
// The best clips not looked behind yet: GET names them, POST files up to 40.
// None of it is on the site until the author puts it there.
app.on(["GET", "POST"], "/clips/record/best", async (c) => {
  const { bestToLookUp } = await import("../clips/record.ts");
  const n = Math.min(40, Math.max(1, Number(c.req.query("n")) || 10));
  const list = await bestToLookUp(c.env, n);
  if (c.req.method === "POST") {
    const { enqueue } = await import("../clips/jobs.ts");
    for (const x of list)
      await enqueue(c.env, "record", x.id, "Looking up what is behind a clip", {
        page: `/admin/clips/${x.id}`,
        args: { writer: c.req.query("writer") === "opus" ? "opus" : "sonnet" },
      });
  }
  return c.json({
    ok: true,
    filed: c.req.method === "POST" ? list.length : 0,
    clips: list.map((x) => [x.id, x.day, x.score, x.title, x.story ?? ""]),
  });
});
// The Clips list, checked live: what the filters count and how long it takes.
// Numbers only (2026-12-26, clips/board.ts).
app.get("/clips/board", async (c) => {
  const B = await import("../clips/board.ts");
  const t0 = Date.now();
  const q = B.readQuery((k) => c.req.query(k));
  const b = await B.board(c.env, q, { talk: new Set(), open: new Set() });
  return c.json({
    ok: true,
    ms: Date.now() - t0,
    every: b.every,
    total: b.total,
    rows: b.rows.length,
    places: b.places,
    chips: b.chips,
    days: b.days.map((d) => `${d.n}/${d.out}`).join(" "),
    from: b.from,
    toUpload: await B.toUpload(c.env),
    waiting: b.waiting,
    kinds: b.kinds,
    stories: b.stories.length,
    // Which day each clip listed was recorded and chosen, for the waiting ones.
    ...(q.stage === "wait" ? { rowsAt: b.rows.map((r) => [r.day, r.created_at, r.score]) } : {}),
  });
});
app.get("/clips", async (c) => {
  const { adminClips } = await import("../clips/data.ts");
  const { ottawaDay } = await import("../clips/watch.ts");
  const m = await adminClips(c.env, ottawaDay());
  return c.json({
    ok: true,
    day: m.day,
    spentToday: m.spentToday,
    spentMonth: m.spentMonth,
    sources: m.sources,
    chosen: m.chosen.map((r) => ({
      id: r.id,
      kind: r.kind,
      headline: r.headline,
      xQueue: r.x_queue_at,
      segments: r.segments,
      xUrl: r.x_url,
      buffer: r.buffer_sent,
      status: r.status,
      speaker: r.speaker,
      post: r.post,
      why: r.why,
      risk: r.risk,
      error: r.error,
      lag: r.lag_s,
      start: r.clip_start,
      end: r.clip_end,
      text: r.text,
    })),
    candidates: m.candidates.map((r) => ({
      id: r.id,
      score: r.score,
      speaker: r.speaker,
      party: r.party,
      quote: r.quote,
      reasons: r.reasons,
      source: r.source_title,
    })),
  });
});
// What autopilot and hand posting sent out in the last few days, with each
// cut's scores and room (read-only).
// Everything the clipper did today, read-only (2026-12-11, the author asked
// why nothing cleared any bar): the recordings seen, read and set aside, what
// each check said (where the editor's set-aside cuts and their scores are),
// the cuts by status with their scores, and the home downloader's jobs.
// Video essay ideas (2026-12-13): propose a batch now (one Claude call), or
// read the ideas kept.
app.post("/clips/essay-ideas", async (c) => {
  const { proposeIdeas } = await import("../clips/essay-ideas");
  return c.json(await proposeIdeas(c.env));
});
app.get("/clips/essay-ideas", async (c) => {
  const { essayIdeas } = await import("../clips/essay-ideas");
  return c.json({ ideas: await essayIdeas(c.env) });
});

// Big today (2026-12-13): the stories the news leads with, read afresh
// (?fresh=1, nothing stored) or as last kept, with the clips and pieces on
// each. Read-only.
app.get("/clips/big", async (c) => {
  const b = await import("../clips/bigtoday");
  if (c.req.query("fresh") === "1") {
    const report = { feeds: {} as Record<string, string> };
    const fresh = (await b.readBig(fetch, report)).slice(0, 12);
    return c.json({ ok: true, feeds: report.feeds, fresh });
  }
  return c.json({ ok: true, cards: await b.bigCards(c.env) });
});

// Recordings by title (2026-12-16): what was seen, read or set aside for an
// event, with how many cuts each gave. Read-only.
app.get("/clips/recordings", async (c) => {
  const days = Math.min(30, Math.max(1, Number(c.req.query("days")) || 7));
  const q = `%${(c.req.query("q") ?? "").slice(0, 60)}%`;
  const rows = await all(
    c.env.DB,
    `SELECT s.id, s.source, s.title, s.day, s.status, substr(s.note, 1, 200) AS note,
            (SELECT COUNT(*) FROM clip_moments m WHERE m.source_id = s.id AND m.status = 'cut') AS cuts,
            (SELECT COUNT(*) FROM clip_moments m WHERE m.source_id = s.id AND m.status = 'planned') AS planned
     FROM clip_sources s WHERE s.day >= date('now', ?) AND s.title LIKE ?
     ORDER BY s.day DESC, s.seen_at DESC LIMIT 300`,
    [`-${days} day`, q],
  ).catch((e) => [{ error: String(e) }]);
  const fetches = await all(
    c.env.DB,
    `SELECT j.source_id, j.status, substr(j.error, 1, 160) AS error FROM fetch_jobs j
     JOIN clip_sources s ON s.id = j.source_id WHERE s.day >= date('now', ?) AND s.title LIKE ?`,
    [`-${days} day`, q],
  ).catch(() => []);
  // &source=<id> also lists that recording's cuts, whatever its day.
  const source = c.req.query("source");
  const moments = source
    ? await all(
        c.env.DB,
        `SELECT id, kind, status, start_s, end_s, headline, post_score, substr(error, 1, 160) AS error,
                created_at FROM clip_moments WHERE source_id = ? AND status IN ('cut', 'planned', 'chosen', 'cutting', 'failed')
         ORDER BY created_at DESC LIMIT 40`,
        [source],
      ).catch((e) => [{ error: String(e) }])
    : undefined;
  return c.json({ ok: true, n: rows.length, recordings: rows, fetches, moments });
});
// Playlists by story (2026-12-17, clips/yt-playlists.ts): file the uploads
// of the last `days` days now. Uses YouTube quota (50 units an insert).
app.post("/clips/youtube/playlists", async (c) => {
  const pl = await import("../clips/yt-playlists.ts");
  const days = Math.min(120, Math.max(1, Number(c.req.query("days") ?? 30) || 30));
  const only = c.req.query("ch");
  const chans =
    only === "2" ? [2 as const] : only === "1" ? [1 as const] : [1 as const, 2 as const];
  const out: string[] = [];
  for (const ch of chans)
    out.push(
      (await pl.playlistsGranted(c.env, ch)) === true
        ? await pl.filePlaylists(c.env, ch, { days, max: 30 })
        : `Channel ${ch}: not granted yet (Reconnect on Settings).`,
    );
  return c.json({ ok: true, lines: out });
});
// Read-only: site traffic from Google Analytics (2026-12-17, site/traffic.ts),
// with which property is read; `?search=1` gives Search Console's report.
// No tokens or account addresses are returned.
app.get("/traffic", async (c) => {
  const tr = await import("../site/traffic.ts");
  const days = Math.min(365, Math.max(1, Number(c.req.query("days") ?? 28) || 28));
  const k = await tr.gaKey(c.env);
  if (!k) return c.json({ ok: false, connected: false });
  if (c.req.query("look") === "1") {
    const a = await tr.gaAccess(c.env);
    const listed = a.ok ? await tr.listProperties(a.access) : a;
    return c.json({
      connected: true,
      look: listed.ok ? listed.properties.map((p) => p.name) : listed.reason,
    });
  }
  if (c.req.query("search") === "1") {
    const sc = await import("../site/search-console.ts");
    return c.json({
      granted: sc.scGranted(k),
      site: k.scSite ?? null,
      ...(await sc.searchReport(c.env, days, fetch, { fresh: c.req.query("fresh") === "1" })),
    });
  }
  const report = await tr.traffic(c.env, days, fetch, { fresh: c.req.query("fresh") === "1" });
  return c.json({
    connected: true,
    property: k.propertyName ?? k.property ?? null,
    properties: (k.properties ?? []).map((p) => p.name),
    ...report,
  });
});
// Read-only: what each network has waiting, has posted today, and its next
// clip with its time, at each network's rhythm (2026-12-18).
app.get("/clips/flow", async (c) => {
  const { upNext } = await import("../clips/drip.ts");
  const now = new Date();
  const nets = await upNext(c.env, now).catch((e: Error) => e.message);
  return c.json({ ok: true, at: now.toISOString(), nets });
});
// Read-only (2026-12-19): one cut's row and the Admin jobs near it, to find
// what made a cut. Text fields are cut short; no tokens or addresses.
app.get("/clips/row", async (c) => {
  const id = c.req.query("id") ?? "";
  const row = await one<Record<string, unknown>>(
    c.env.DB,
    `SELECT id, kind, status, source_id, start_s, end_s, created_at, cut_at, updated_at,
            substr(quote, 1, 300) AS quote, substr(reasons, 1, 400) AS reasons,
            substr(segments, 1, 600) AS segments, headline, post_score, story, public,
            clip_start, clip_end, vertical_key, vertical_s, clip_key, kind AS cut_kind
       FROM clip_moments WHERE id = ?`,
    [id],
  ).catch((e) => ({ error: String(e) }));
  const at = String(
    (row as { cut_at?: string; created_at?: string })?.cut_at ??
      (row as { created_at?: string })?.created_at ??
      "",
  );
  const jobs = at
    ? await all(
        c.env.DB,
        `SELECT id, kind, target, label, status, substr(line, 1, 200) AS line, created_at, finished_at
           FROM admin_jobs
          WHERE target LIKE ? OR (created_at BETWEEN datetime(?, '-20 minutes') AND datetime(?, '+5 minutes'))
          ORDER BY created_at DESC LIMIT 20`,
        [`%${id}%`, at, at],
      ).catch((e) => [{ error: String(e) }])
    : [];
  return c.json({ ok: true, row, jobs });
});

// The automatic edits' switches (2026-12-19, clips/edits-state.ts): GET lists
// them; POST ?key=&on=0|1 switches one.
// Automatic posting, on or off (the Clips page's own switch).
app.post("/clips/autopilot", async (c) => {
  const { autopilotOn, setAutopilot } = await import("../clips/queue.ts");
  const on = c.req.query("on");
  if (on === "0" || on === "1") await setAutopilot(c.env, on === "1");
  return c.json({ ok: true, on: await autopilotOn(c.env) });
});
app.get("/clips/edits", async (c) => {
  const { editStates } = await import("../clips/edits-state.ts");
  return c.json({ ok: true, edits: await editStates(c.env) });
});
app.post("/clips/edits", async (c) => {
  const { editStates, setEditOn } = await import("../clips/edits-state.ts");
  const ok = await setEditOn(c.env, c.req.query("key") ?? "", c.req.query("on") === "1");
  return c.json({ ok, edits: await editStates(c.env) });
});

app.get("/clips/today", async (c) => {
  const { ottawaMidnightSql } = await import("../clips/data.ts");
  const { ottawaDay } = await import("../clips/watch.ts");
  // ?day=YYYY-MM-DD starts from an earlier day's midnight.
  const day = /^\d{4}-\d\d-\d\d$/.test(c.req.query("day") ?? "") ? c.req.query("day") : null;
  const since = ottawaMidnightSql(day ?? ottawaDay());
  const q = (sql: string) => all(c.env.DB, sql, [since]).catch((e) => [{ error: String(e) }]);
  const recordings = await q(
    `SELECT id, source, title, day, status, note, seen_at, read_at FROM clip_sources
     WHERE seen_at >= ?1 OR read_at >= ?1 ORDER BY seen_at DESC LIMIT 150`,
  );
  const checks = await q(
    "SELECT started_at, finished_at, only, lines, error FROM clip_checks WHERE started_at >= ? ORDER BY started_at DESC LIMIT 60",
  );
  const cuts = await q(
    `SELECT m.id, m.kind, m.status, m.post_score, m.post_timing, m.post_why, m.headline, m.error, s.source
     FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.created_at >= ? AND m.kind IS NOT NULL ORDER BY m.created_at DESC LIMIT 120`,
  );
  const fetches = await q(
    `SELECT j.id, j.status, j.error, j.created_at, s.source, s.title FROM fetch_jobs j
     LEFT JOIN clip_sources s ON s.id = j.source_id WHERE j.created_at >= ? ORDER BY j.created_at DESC LIMIT 60`,
  );
  const spend = await q(
    "SELECT what, source, ROUND(SUM(cents), 1) AS cents, COUNT(*) AS n FROM clip_spend WHERE at >= ? GROUP BY what, source",
  );
  return c.json({ ok: true, since, recordings, checks, cuts, fetches, spend });
});
app.get("/clips/sent", async (c) => {
  const { HOUSE_SQL } = await import("../clips/data.ts");
  const days = Math.min(Number(c.req.query("days") ?? 3) || 3, 14);
  const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const rows = await all(
    c.env.DB,
    `SELECT m.id, m.day, m.kind, m.headline, m.post_score, m.post_why, m.lead, m.shorts_fit, m.score,
            m.story, m.buffer_sent, m.x_posted_at, m.x_queue_at, s.title AS source,
            m.post_timing, m.yt_views, m.yt_likes, m.yt_comments, m.yt_checked_at,
            m.x_views, m.cut_at, s.source AS src,
            CASE WHEN ${HOUSE_SQL.replace("source_id", "m.source_id")} THEN 1 ELSE 0 END AS house
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND (m.buffer_sent IS NOT NULL OR m.x_posted_at IS NOT NULL)
     ORDER BY m.day DESC, m.post_score DESC`,
    [since],
  ).catch((e) => [{ error: String(e) }]);
  return c.json({ ok: true, since, rows });
});
// What YouTube says about our own uploads (2026-12-13, Shorts on the main
// channel stopped drawing views): each video's upload, privacy and embed
// status, a rejection or failure reason, region blocks (where a Content ID
// claim that blocks shows), made-for-kids and age rating. Read-only, both
// channels; ids comma-separated.
app.get("/clips/ytstatus", async (c) => {
  const { youtubeAccess } = await import("../clips/youtube");
  const ids = (c.req.query("ids") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^[\w-]{11}$/.test(x))
    .slice(0, 50);
  const out: Record<string, unknown> = {};
  for (const ch of [1, 2] as const) {
    const a = await youtubeAccess(c.env, fetch, ch);
    if (!a.ok) {
      out[`channel${ch}`] = { error: a.reason };
      continue;
    }
    // ?recent=1: the channel's newest uploads, finished or not.
    if (c.req.query("recent") === "1") {
      const g = async (path: string) =>
        (await (
          await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
            headers: { authorization: `Bearer ${a.access}` },
          })
        ).json()) as { items?: Array<Record<string, Record<string, unknown>>> };
      const me = await g("channels?part=contentDetails&mine=true");
      const list = (me.items?.[0]?.contentDetails?.relatedPlaylists as { uploads?: string })
        ?.uploads;
      const got = list
        ? await g(
            `playlistItems?part=snippet,status,contentDetails&maxResults=8&playlistId=${list}`,
          )
        : {};
      out[`channel${ch}`] = (got.items ?? []).map((v) => ({
        id: v.contentDetails?.videoId,
        title: v.snippet?.title,
        at: v.snippet?.publishedAt,
        privacy: v.status?.privacyStatus,
      }));
      continue;
    }
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=status,contentDetails,statistics&id=${ids.join(",")}`,
      { headers: { authorization: `Bearer ${a.access}` } },
    );
    type Item = {
      id: string;
      status?: unknown;
      contentDetails?: {
        regionRestriction?: unknown;
        contentRating?: unknown;
        licensedContent?: boolean;
        duration?: string;
      };
      statistics?: { viewCount?: string };
    };
    const j = (await res.json().catch(() => ({}))) as { items?: Item[] };
    out[`channel${ch}`] = (j.items ?? []).map((v) => ({
      id: v.id,
      status: v.status,
      regionRestriction: v.contentDetails?.regionRestriction ?? null,
      contentRating: v.contentDetails?.contentRating ?? null,
      licensedContent: v.contentDetails?.licensedContent ?? null,
      duration: v.contentDetails?.duration,
      views: v.statistics?.viewCount,
    }));
  }
  return c.json({ ok: true, ...out });
});
app.get("/clips/health", async (c) => {
  if (!c.env.VIDEO || !c.env.VIDEO_INTERNAL_TOKEN)
    return c.json({ ok: false, error: "no video binding or token" });
  const res = await c.env.VIDEO.fetch(
    new Request("https://video/clip/health", {
      headers: { "x-internal-token": c.env.VIDEO_INTERNAL_TOKEN },
    }),
  );
  return c.json({ status: res.status, body: await res.text() });
});
// Cut a stretch chosen by caption times: ?source=parlvu:46332&from=3019&to=3086&post=
app.post("/clips/stretch", async (c) => {
  const { cutStretch } = await import("../clips/watch.ts");
  const q = (k: string) => c.req.query(k) ?? "";
  // &job=1 cuts it as a background job (a cut outlasts the probe's request).
  if (q("job")) {
    const { enqueue } = await import("../clips/jobs.ts");
    const from = Number(q("from"));
    const job = await enqueue(
      c.env,
      "stretch",
      `${q("source")}@${Math.round(from)}`,
      "Cutting a stretch",
      {
        args: {
          source: q("source"),
          from,
          to: Number(q("to")),
          post: q("post") || undefined,
          related: q("related").split(",").filter(Boolean),
        },
        page: "/admin/clips",
      },
    );
    return c.json({ ok: true, job });
  }
  return c.json(
    await cutStretch(
      c.env,
      q("source"),
      Number(q("from")),
      Number(q("to")),
      q("post") || null,
      fetch,
      q("related").split(",").filter(Boolean),
    ),
  );
});

// Set a clip's related pieces by hand: ?id=&related=/articles/a,/articles/b
app.post("/clips/related", async (c) => {
  const { setRelated } = await import("../clips/watch.ts");
  return c.json(
    await setRelated(c.env, c.req.query("id") ?? "", (c.req.query("related") ?? "").split(",")),
  );
});

// Write a clip's page by hand: ?id=&headline=&dek=&background=&next=
// &names=Minister of Industry=Mélanie Joly|… (a field left out is kept).
app.post("/clips/page", async (c) => {
  const { setPage } = await import("../clips/watch.ts");
  const q = (k: string) => c.req.query(k);
  const names = Object.fromEntries(
    (q("names") ?? "")
      .split("|")
      .map((x) => x.split("="))
      .filter((x) => x.length === 2 && x[0])
      .map(([k, v]) => [String(k).trim(), String(v)]),
  );
  return c.json(
    await setPage(c.env, q("id") ?? "", {
      headline: q("headline"),
      dek: q("dek"),
      background: q("background"),
      next: q("next"),
      post: q("post"),
      story: q("story"),
      names,
    }),
  );
});

// Cut a recording's supercut: ?source=parlvu:46332[&force=1]
app.post("/clips/supercut", async (c) => {
  const { cutSupercut, SUPERCUT_MEMBERS } = await import("../clips/watch.ts");
  const m = SUPERCUT_MEMBERS[0];
  if (!m) return c.json({ ok: false, line: "No member listed." });
  return c.json(
    await cutSupercut(c.env, c.req.query("source") ?? "", m, fetch, {
      force: c.req.query("force") === "1",
    }),
  );
});

// The editor: plan a read recording's cuts, ?source=parlvu:46332[&force=1]
app.post("/clips/plan", async (c) => {
  const { planSession } = await import("../clips/watch.ts");
  return c.json(
    await planSession(c.env, c.req.query("source") ?? "", fetch, {
      force: c.req.query("force") === "1",
    }),
  );
});

// File the clips already cut under stories, once (2026-12-09).
app.post("/clips/stories", async (c) => {
  const { fileStories } = await import("../clips/watch.ts");
  return c.json(await fileStories(c.env, fetch, Number(c.req.query("days") ?? 7) || 7));
});

// Score recent cuts for posting (?days=2; &all=1 scores again those that
// already have one).
app.post("/clips/rescore", async (c) => {
  const { rescoreClips } = await import("../clips/watch.ts");
  return c.json(
    await rescoreClips(
      c.env,
      fetch,
      Number(c.req.query("days") ?? 2) || 2,
      c.req.query("all") === "1",
    ),
  );
});

// Join cuts across recordings now (?force=1 runs it again the same day).
app.post("/clips/across", async (c) => {
  const { planAcross } = await import("../clips/watch.ts");
  return c.json(await planAcross(c.env, fetch, { force: c.req.query("force") === "1" }));
});

// Today's who said what now (?force=1 runs it again the same day).
app.post("/clips/roundup", async (c) => {
  const { planRoundup } = await import("../clips/watch.ts");
  return c.json(await planRoundup(c.env, fetch, { force: c.req.query("force") === "1" }));
});

// The Fed's press conferences as the Worker sees them (2026-12-09), read-only:
// the newest on the calendar, whether its video and transcript are posted,
// and a fresh stream address. ?date=YYYYMMDD checks one by its date.
app.get("/clips/fed", async (c) => {
  const { fetchPressConference, listPressConferences, playable, FED } = await import(
    "../clips/fed.ts"
  );
  try {
    const list = await listPressConferences();
    const date = c.req.query("date") ?? list[0]?.date ?? "";
    const rec = await fetchPressConference(
      { date, url: `${FED}/monetarypolicy/fomcpresconf${date}.htm` },
      fetch,
    );
    if ("wait" in rec) return c.json({ listed: list.slice(0, 4), date, wait: rec.wait });
    const stream = await playable(rec.media);
    return c.json({
      listed: list.slice(0, 4),
      date,
      title: rec.title,
      cues: rec.cues.length,
      first: rec.cues.slice(0, 4),
      stream: stream.slice(0, 120),
    });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

// UN Security Council meetings as the Worker sees them (2026-12-09),
// read-only: the newest meetings listed, and one read (?entry=1_…, else the
// newest): its title, turns found and stream.
// What the Worker sees of DVIDS (read-only): the Pentagon videos the feed
// lists as worth reading, and one read through (?id= a video number).
app.get("/clips/dvids", async (c) => {
  const { fetchVideo, listVideos } = await import("../clips/dvids.ts");
  try {
    const list = await listVideos();
    const id = c.req.query("id");
    const v = id ? { id, title: "Pentagon video", day: "" } : list[0];
    if (!v) return c.json({ listed: [] });
    const rec = await fetchVideo(v, fetch);
    if ("wait" in rec) return c.json({ listed: list.slice(0, 8), id: v.id, wait: rec.wait });
    return c.json({
      listed: list.slice(0, 8),
      id: v.id,
      title: rec.title,
      cues: rec.cues.length,
      first: rec.cues.slice(0, 3),
      media: rec.media,
    });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

// The footage library (2026-12-09): fill it from recordings read before it
// existed, a few at a time, and search it.
app.post("/clips/library/backfill", async (c) => {
  const { backfillFootage } = await import("../clips/watch.ts");
  const n = Math.min(40, Math.max(1, Number(c.req.query("n") ?? 15)));
  try {
    return c.json({ lines: await backfillFootage(c.env, n) });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

app.get("/clips/library", async (c) => {
  const { librarySize, searchFootage } = await import("../clips/library.ts");
  const q = c.req.query("q") ?? "";
  return c.json({
    size: await librarySize(c.env),
    hits: q ? await searchFootage(c.env, q, 10) : [],
  });
});

// One recording's lines in order (2026-12-10, for research from a press
// conference): ?source=cpac:…&from=&to= (seconds), at most 600 lines.
app.get("/clips/footage", async (c) => {
  const source = c.req.query("source") ?? "";
  const from = Number(c.req.query("from") ?? 0) || 0;
  const to = Number(c.req.query("to") ?? 1e9) || 1e9;
  const rows = await c.env.DB.prepare(
    "SELECT t, t_end, speaker, text FROM footage WHERE source_id = ? AND t >= ? AND t <= ? ORDER BY t LIMIT 600",
  )
    .bind(source, from, to)
    .all()
    .then((r) => r.results ?? [])
    .catch((e: Error) => [{ error: e.message }]);
  return c.json({ source, lines: rows });
});

// Hansard (2026-12-10): read sittings into the archive (?session=451&from=1&n=10;
// without from, after the last read) and search it (?q=&name=&before=).
app.post("/clips/hansard/read", async (c) => {
  const { readHansard, CURRENT_SESSION } = await import("../clips/hansard.ts");
  const session = c.req.query("session") ?? CURRENT_SESSION;
  const from = c.req.query("from") ? Number(c.req.query("from")) : undefined;
  const n = Math.min(40, Math.max(1, Number(c.req.query("n") ?? 10)));
  try {
    return c.json(await readHansard(c.env, session, { from, n }));
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});
// Buffer's channels (to see what a service is called) and a Substack Note
// by hand (?id=), and what the Substack lane would take next.
// Take a network off a clip's Buffer record (2026-12-10): Buffer accepted
// three YouTube posts on 10 December and then refused them at its daily
// limit, so the record said they had gone out. ?id=<clip>&service=youtube
app.post("/clips/buffer/forget", async (c) => {
  const id = c.req.query("id") ?? "";
  const service = c.req.query("service") ?? "";
  const row = await c.env.DB.prepare("SELECT buffer_sent FROM clip_moments WHERE id = ?")
    .bind(id)
    .first<{ buffer_sent: string | null }>();
  if (!row) return c.json({ ok: false, error: "no such clip" }, 404);
  let sent: Array<{ service?: string }> = [];
  try {
    sent = JSON.parse(row.buffer_sent || "[]");
  } catch {}
  const kept = sent.filter((s) => s.service !== service);
  await c.env.DB.prepare("UPDATE clip_moments SET buffer_sent = ? WHERE id = ?")
    .bind(kept.length ? JSON.stringify(kept) : null, id)
    .run();
  return c.json({ ok: true, removed: sent.length - kept.length, kept });
});

// The home downloader (read-only): whether it has asked for work, and its
// last jobs. No tokens or addresses: probe answers are committed.
// Failed downloads back on the queue (after an agent fix).
app.post("/clips/fetcher/retry", async (c) => {
  const r = await c.env.DB.prepare(
    "UPDATE fetch_jobs SET status = 'queued', tries = 0, error = NULL, claimed_at = NULL WHERE status IN ('failed', 'claimed')",
  ).run();
  // The recordings set aside when those fetches failed wait again.
  const back = await c.env.DB.prepare(
    "UPDATE clip_sources SET status = 'seen', note = NULL WHERE id LIKE 'yt:%' AND status = 'skipped' AND note LIKE 'The home downloader could not fetch it%' AND id IN (SELECT source_id FROM fetch_jobs WHERE status = 'queued')",
  ).run();
  return c.json({ ok: true, requeued: r.meta.changes, waitingAgain: back.meta.changes });
});
app.get("/clips/fetcher", async (c) => {
  const { agentStatus } = await import("../clips/homefetch.ts");
  const status = await agentStatus(c.env);
  const { results } = await c.env.DB.prepare(
    `SELECT j.source_id, j.status, j.tries, j.bytes, j.seconds, substr(j.error, 1, 200) AS error, j.created_at, j.claimed_at, j.done_at, s.title, s.status AS source_status, s.note
     FROM fetch_jobs j LEFT JOIN clip_sources s ON s.id = j.source_id ORDER BY j.created_at DESC LIMIT 30`,
  ).all();
  const yt = await c.env.DB.prepare(
    "SELECT status, COUNT(*) AS n FROM clip_sources WHERE id LIKE 'yt:%' AND day >= date('now', '-3 days') GROUP BY status",
  ).all();
  return c.json({ ok: true, status, jobs: results, youtubeSources: yt.results });
});
app.get("/clips/buffer/channels", async (c) => {
  const { getSecret } = await import("../write/stored-key.ts");
  const { bufferChannels } = await import("../clips/buffer.ts");
  const token = (await getSecret(c.env, "buffer_token")).value;
  if (!token) return c.json({ error: "Buffer is not connected." });
  return c.json(await bufferChannels(token));
});
// A read-only GraphQL query against Buffer (2026-12-11, to learn what its API
// says about the account's plan and limits). Queries only: anything holding
// "mutation" is refused.
app.get("/clips/buffer/query", async (c) => {
  const q = c.req.query("q") ?? "";
  if (!/^\s*(query\b|\{)/.test(q) || /mutation/i.test(q))
    return c.json({ error: "Read-only queries only." });
  const { getSecret } = await import("../write/stored-key.ts");
  const { gql } = await import("../clips/buffer.ts");
  const token = (await getSecret(c.env, "buffer_token")).value;
  if (!token) return c.json({ error: "Buffer is not connected." });
  return c.json(await gql(token, q, {}, fetch));
});
app.post("/clips/substack", async (c) => {
  const { sendSubstack } = await import("../clips/substack.ts");
  return c.json(await sendSubstack(c.env, c.req.query("id") ?? ""));
});
app.get("/clips/substack", async (c) => {
  const { substackLane, substackToday, substackNext, piecesOf, noteText } = await import(
    "../clips/substack.ts"
  );
  const { clipById } = await import("../clips/data.ts");
  const lane = await substackLane(c.env);
  const first = lane[0];
  const row = first ? await clipById(c.env, first.id) : null;
  return c.json({
    today: await substackToday(c.env),
    up: await substackNext(c.env),
    lane: lane.map((r) => ({ id: r.id, day: r.day, score: r.post_score, headline: r.headline })),
    next: first
      ? noteText(
          {
            id: first.id,
            headline: first.headline,
            dek: first.dek,
            background: row?.background ?? null,
          },
          piecesOf(first.related)[0] ?? null,
        )
      : null,
  });
});

// The story desk as the page sees it: each story, its counts and pieces.
app.get("/clips/stories", async (c) => {
  const { deskStories } = await import("../clips/desk");
  const s = await deskStories(c.env);
  return c.json(
    s.map((x) => ({
      story: x.story,
      clips: x.clips.length,
      unwritten: x.unwritten.length,
      best: x.best,
      span: `${x.first} to ${x.last}`,
      pieces: x.pieces.map((p) => p.slug),
      file: x.file?.slug ?? null,
      status: x.status,
    })),
  );
});

// A story's brief as it would be sent (?story=).
app.get("/clips/stories/brief", async (c) => {
  const { briefFor } = await import("../clips/desk");
  const made = await briefFor(c.env, c.req.query("story") ?? "", "article");
  return c.json(made ? { story: made.story.story, brief: made.brief } : { ok: false });
});

// Said then, said now for a clip (?id=), at once.
app.post("/clips/thennow", async (c) => {
  const { makeThenNow } = await import("../clips/then-now");
  return c.json(
    await makeThenNow(c.env, c.req.query("id") ?? "", fetch, {
      redo: c.req.query("redo") === "1",
      // ?days= looks back that far at least (default THEN_MIN_DAYS, 60).
      ...(Number(c.req.query("days")) > 0 ? { minDays: Number(c.req.query("days")) } : {}),
    }),
  );
});

// A clip off the site (?id=).
app.post("/clips/hide", async (c) => {
  // &dismiss=1 also takes it off Admin's lists (status dismissed).
  await c.env.DB.prepare(
    c.req.query("dismiss")
      ? "UPDATE clip_moments SET public = 0, status = 'dismissed', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      : "UPDATE clip_moments SET public = 0 WHERE id = ?",
  )
    .bind(c.req.query("id") ?? "")
    .run();
  return c.json({ ok: true });
});

// This week in Parliament, arranged now (&force=1 again for a week already
// arranged), and a week's post.
app.post("/clips/week", async (c) => {
  const { planWeek } = await import("../clips/watch.ts");
  return c.json(
    await planWeek(c.env, fetch, {
      force: c.req.query("force") === "1",
      test: c.req.query("test") === "1",
    }),
  );
});
app.get("/clips/week", async (c) => {
  const { latestWeeks } = await import("../clips/week.ts");
  return c.json(await latestWeeks(c.env, 2));
});

// The day limits, as set on the Clips page (?x=&shorts=; either may be left out).
app.post("/clips/limits", async (c) => {
  const { postingLimits, setPostingLimits } = await import("../clips/queue.ts");
  const now = await postingLimits(c.env);
  const x = c.req.query("x");
  const shorts = c.req.query("shorts");
  return c.json(
    await setPostingLimits(c.env, x ? Number(x) : now.x, shorts ? Number(shorts) : now.shorts),
  );
});
// One YouTube source's feed as the Worker sees it (2026-12-16, read-only):
// the answer's status and each video's title, day and whether it is kept.
app.get("/clips/ytfeed", async (c) => {
  const ys = await import("../clips/ytsrc.ts");
  const ch = ys.channelOf(c.req.query("source") ?? "");
  if (!ch) return c.json({ ok: false, reason: "unknown source" });
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.channel}`);
  const text = await res.text();
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const vids = res.ok ? ys.parseFeed(text, day) : [];
  const author = /<author>\s*<name>([^<]+)<\/name>/.exec(text)?.[1] ?? null;
  return c.json({
    ok: res.ok,
    status: res.status,
    channel: author,
    videos: vids
      .slice(0, 15)
      .map((v) => ({ title: v.title, day: v.day, kept: ys.worthyOn(ch, v) })),
  });
});
// The weekly review (2026-12-16, review.ts): POST files it as a job (a
// Claude call outlasts the probe); GET shows the rules and the last review.
app.post("/clips/review", async (c) => {
  const { enqueue } = await import("../clips/jobs.ts");
  return c.json(
    await enqueue(c.env, "review", null, "The weekly review", {
      page: "/admin/clips/youtube#review",
    }),
  );
});
// Close-up tests (2026-12-16, closeup.ts): POST ?ids=a,b,c files one job
// each; GET lists what was made.
app.post("/clips/closeup", async (c) => {
  const { enqueue } = await import("../clips/jobs.ts");
  const ids = (c.req.query("ids") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^[a-f0-9]{16}$/.test(x))
    .slice(0, 6);
  const out = [];
  for (const id of ids)
    out.push(
      await enqueue(c.env, "closeup", id, "A close-up test", { page: "/admin/clips/closeups" }),
    );
  return c.json({ ids, jobs: out });
});
app.get("/clips/closeup", async (c) => {
  const { closeupTests } = await import("../clips/closeup.ts");
  return c.json({ tests: await closeupTests(c.env) });
});
app.get("/clips/review", async (c) => {
  const rv = await import("../clips/review.ts");
  return c.json({ last: await rv.lastReview(c.env), rules: await rv.rules(c.env) });
});
// How clips did through Buffer (2026-12-16): read now, and the week by
// network. Counts and headlines only.
app.post("/clips/buffer/stats", async (c) => {
  const bs = await import("../clips/buffer-stats.ts");
  const line = await bs.readBufferStats(c.env, fetch, { force: true });
  return c.json({ line, week: await bs.networkWeek(c.env) });
});
// A network's rhythm and bar, as the Clips page's form sets them
// (?net=tiktok&gap=120&from=07:00&until=23:00&min=6; any may be left out;
// perDay= is still taken and turned into a gap). GET shows every network's.
// What caught on (2026-12-16, caught-on.ts): the lines the editor reads, each
// clip against its platform's typical clip. Read-only.
app.get("/clips/caught-on", async (c) => {
  const { caughtOn } = await import("../clips/caught-on.ts");
  return c.json({ lines: await caughtOn(c.env) });
});

// The forecast (2026-12-16, predict.ts): how many clips it learned from, how
// well it ranks clips it was not fitted on, its effects as times the typical
// post, and today's waiting cuts with their forecasts. Read-only.
app.get("/clips/forecast", async (c) => {
  const p = await import("../clips/predict.ts");
  const m = await p.model(c.env, Date.now(), true);
  const waiting = await all<{ id: string; headline: string | null; post_score: number | null }>(
    c.env.DB,
    "SELECT id, headline, post_score FROM clip_moments WHERE status = 'cut' AND public = 1 AND day >= date('now', '-3 day') ORDER BY day DESC LIMIT 80",
  ).catch(() => []);
  const f = await p.forecasts(
    c.env,
    waiting.map((w) => w.id),
  );
  return c.json({
    ...p.explain(m),
    waiting: waiting
      .map((w) => ({
        headline: w.headline,
        score: w.post_score,
        times: f.has(w.id) ? Math.round(10 ** (f.get(w.id) as number) * 100) / 100 : null,
      }))
      .sort((a, b) => (b.times ?? 0) - (a.times ?? 0)),
  });
});
// Kino Casino (2026-12-20, clips/kino.ts), read-only: the latest list the
// home downloader read, its streams and where each stands, the downloader's
// Kick jobs and the planned and made cuts. No tokens or addresses.
app.get("/clips/kino", async (c) => {
  const { kinoPace } = await import("../clips/kino");
  const jobs = await all(
    c.env.DB,
    `SELECT id, source_id, mode, status, error, tries, bytes, seconds, created_at, done_at FROM fetch_jobs
      WHERE source_id LIKE 'kick%' ORDER BY created_at DESC LIMIT 30`,
  ).catch((e) => [{ error: String(e) }]);
  const streams = await all(
    c.env.DB,
    "SELECT id, title, day, status, note, read_at FROM clip_sources WHERE source = 'kino' AND id LIKE 'kick:%' ORDER BY day DESC LIMIT 20",
  ).catch((e) => [{ error: String(e) }]);
  const cuts = await all(
    c.env.DB,
    `SELECT id, source_id, status, kind, headline, story, post_score, post_why, error, buffer_sent, cut_at FROM clip_moments
      WHERE source_id LIKE 'kick%' ORDER BY created_at DESC LIMIT 40`,
  ).catch((e) => [{ error: String(e) }]);
  return c.json({ ok: true, pace: await kinoPace(c.env), streams, jobs, cuts });
});
// The Kino channel's pace: ?gap=&from=&until=&min= (gap 0 turns it off).
// Hold Kino (2026-12-20): no new streams; what is under way finishes.
app.post("/clips/kino/hold", async (c) => {
  const k = await import("../clips/kino.ts");
  return c.json({ ok: true, held: await k.setKinoHeld(c.env, c.req.query("on") !== "0") });
});
app.post("/clips/kino/pace", async (c) => {
  const { setKinoPace } = await import("../clips/kino");
  const q = (k: string) => c.req.query(k);
  return c.json({
    ok: true,
    pace: await setKinoPace(c.env, {
      ...(q("gap") ? { gapMin: Number(q("gap")) } : {}),
      ...(q("from") ? { from: String(q("from")) } : {}),
      ...(q("until") ? { until: String(q("until")) } : {}),
      ...(q("min") ? { min: Number(q("min")) } : {}),
    }),
  });
});
// Plan one heard stream again (the cuts not made yet are replaced), and ask
// for the stretches.
app.post("/clips/kino/plan", async (c) => {
  const id = c.req.query("id") ?? "";
  if (!id.startsWith("kick:")) return c.json({ ok: false, reason: "id=kick:<stream>" });
  await run(c.env.DB, "DELETE FROM clip_moments WHERE source_id = ? AND status = 'planned'", [id]);
  const { planKino, askSections } = await import("../clips/kino");
  const p = await planKino(c.env, id);
  return c.json({ ...p, asked: await askSections(c.env) });
});
app.get("/clips/pace", async (c) => {
  const { paces } = await import("../clips/drip.ts");
  return c.json(await paces(c.env));
});
app.post("/clips/pace", async (c) => {
  const { DRIP_NETS, setPaces } = await import("../clips/drip.ts");
  const net = c.req.query("net") ?? "";
  if (!(DRIP_NETS as string[]).includes(net)) return c.json({ ok: false, reason: "unknown net" });
  const q = (k: string) => c.req.query(k);
  const change = {
    ...(q("gap") ? { gapMin: Number(q("gap")) } : {}),
    ...(q("perDay") && !q("gap") ? { perDay: Number(q("perDay")) } : {}),
    ...(q("from") ? { from: String(q("from")) } : {}),
    ...(q("until") ? { until: String(q("until")) } : {}),
    ...(q("min") ? { min: Number(q("min")) } : {}),
  };
  return c.json({ ok: true, paces: await setPaces(c.env, { [net]: change }) });
});
// YouTube insights (2026-12-15): read them now and say what came back, and
// what each watched channel resolved to. Counts and public titles only.
// ?job=1 files the Read now job, which outlives the probe's request; GET
// shows what is stored without reading anything.
// What people are watching, by story (2026-12-18, demand.ts): GET the stories
// measured in the last twelve hours; POST measures the ones due now (YouTube
// searches, 100 quota units each, within the day's allowance).
app.get("/clips/demand", async (c) => {
  const d = await import("../clips/demand.ts");
  const stories = await d.currentDemand(c.env);
  return c.json({ ok: true, stories, lines: d.demandLines(stories) });
});
app.post("/clips/demand", async (c) => {
  const d = await import("../clips/demand.ts");
  const lines = await d.measureDemand(c.env);
  return c.json({ ok: true, lines, stories: await d.currentDemand(c.env) });
});
// What Canadians are searching on Google (2026-12-18, trends.ts): GET the
// newest read and when it ran; POST reads now. Search terms and counts only.
app.get("/clips/trends", async (c) => {
  const t = await import("../clips/trends.ts");
  const trends = await t.currentTrends(c.env);
  return c.json({ ok: true, last: await t.lastTrendsRead(c.env), trends });
});
app.post("/clips/trends", async (c) => {
  const t = await import("../clips/trends.ts");
  const lines = await t.readTrends(c.env, fetch, { force: true });
  return c.json({ ok: true, lines, trends: await t.currentTrends(c.env) });
});

app.get("/clips/youtube/insights", async (c) => {
  const yi = await import("../clips/yt-insights.ts");
  const { all } = await import("../lib/d1.ts");
  const job = await all<{ status: string; line: string | null; finished_at: string | null }>(
    c.env.DB,
    "SELECT status, line, finished_at FROM admin_jobs WHERE kind = 'insights' ORDER BY created_at DESC LIMIT 1",
  ).catch(() => []);
  const counts = await all<{ radar: number; comments: number; retention: number }>(
    c.env.DB,
    `SELECT (SELECT COUNT(*) FROM yt_radar) AS radar, (SELECT COUNT(*) FROM yt_comments) AS comments,
       (SELECT COUNT(*) FROM clip_moments WHERE yt_avg_pct IS NOT NULL) AS retention`,
  ).catch(() => []);
  return c.json({
    job: job[0] ?? null,
    counts: counts[0] ?? null,
    analytics: await yi.analyticsGranted(c.env, 1),
    channels: (await yi.radarChannels(c.env)).map((x) => ({
      q: x.q,
      title: x.title ?? null,
      handle: x.handle ?? null,
      missing: !!x.missing,
    })),
    top: (await yi.breakouts(c.env, 10)).map((b) => ({
      ratio: b.ratio,
      views: b.views,
      channel: b.channel_title,
      title: b.title,
    })),
  });
});
app.post("/clips/youtube/insights", async (c) => {
  const yi = await import("../clips/yt-insights.ts");
  if (c.req.query("job") === "1") {
    const { enqueue } = await import("../clips/jobs.ts");
    return c.json(
      await enqueue(c.env, "insights", null, "Reading YouTube", { page: "/admin/clips/youtube" }),
    );
  }
  const lines = await yi.readInsights(c.env, fetch, true);
  const channels = (await yi.radarChannels(c.env)).map((x) => ({
    q: x.q,
    title: x.title ?? null,
    handle: x.handle ?? null,
    missing: !!x.missing,
  }));
  const top = (await yi.breakouts(c.env, 10)).map((b) => ({
    ratio: b.ratio,
    views: b.views,
    channel: b.channel_title,
    title: b.title,
  }));
  return c.json({ lines, channels, top, analytics: await yi.analyticsGranted(c.env, 1) });
});
app.post("/clips/hansard/video", async (c) => {
  const item = c.req.query("item") ?? "";
  // ?job=1 files the same job as the Footage page's button, so a long cut
  // outlives the probe's request (2026-12-14).
  if (c.req.query("job") === "1") {
    if (!/^\d+$/.test(item)) return c.json({ error: "item must be a number" }, 400);
    const { enqueue } = await import("../clips/jobs.ts");
    return c.json(
      await enqueue(c.env, "hansard", item, "Finding a Hansard answer's video", {
        args: { item },
        page: "/admin/clips",
      }),
    );
  }
  const { videoForHansard } = await import("../clips/hansard-video.ts");
  try {
    return c.json(await videoForHansard(c.env, item));
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});
app.get("/clips/hansard", async (c) => {
  const { hansardSize, searchHansard } = await import("../clips/hansard.ts");
  const q = c.req.query("q") ?? "";
  return c.json({
    size: await hansardSize(c.env),
    hits: q
      ? await searchHansard(c.env, q, {
          name: c.req.query("name"),
          before: c.req.query("before"),
          limit: 10,
        })
      : [],
  });
});

app.get("/clips/nasa", async (c) => {
  const { fetchVideo, listVideos } = await import("../clips/nasa.ts");
  try {
    const list = await listVideos();
    const it = list.find((x) => x.id === c.req.query("id")) ?? list[0];
    if (!it) return c.json({ listed: [] });
    const rec = await fetchVideo(it, fetch);
    return c.json({
      listed: list.slice(0, 10),
      id: it.id,
      ...("wait" in rec
        ? { wait: rec.wait }
        : { media: rec.media, cues: rec.cues.length, first: rec.cues.slice(0, 3) }),
    });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

app.get("/clips/eu", async (c) => {
  const { fetchVideo, listVideos } = await import("../clips/eu.ts");
  try {
    const list = await listVideos();
    const ref = c.req.query("ref") ?? list[0]?.reference;
    const v = ref ? await fetchVideo(ref, fetch) : null;
    return c.json({ listed: list.slice(0, 15), ref, video: v });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

app.get("/clips/unifeed", async (c) => {
  const { fetchStory, listStories, usable } = await import("../clips/unifeed.ts");
  try {
    const list = await listStories();
    const id = c.req.query("id") ?? list[0]?.id;
    if (!id) return c.json({ listed: [] });
    const s = await fetchStory(id, fetch);
    return c.json({
      listed: list.slice(0, 12),
      id,
      title: s.title,
      media: s.media,
      seconds: s.seconds,
      restrictions: s.restrictions,
      dateline: s.dateline,
      soundbites: s.soundbites,
      unusable: usable(s),
    });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

app.get("/clips/un", async (c) => {
  const { fetchMeeting, listMeetings } = await import("../clips/un.ts");
  try {
    const list = await listMeetings();
    const a = list.find((x) => x.entry === c.req.query("entry")) ?? list[0];
    if (!a) return c.json({ listed: [] });
    const rec = await fetchMeeting(a, fetch);
    if ("wait" in rec) return c.json({ listed: list.slice(0, 6), entry: a.entry, wait: rec.wait });
    const turns = rec.cues.filter((x) => x.text.includes(">>")).length;
    return c.json({
      listed: list.slice(0, 6),
      entry: a.entry,
      title: rec.title,
      cues: rec.cues.length,
      turnMarks: turns,
      stream: rec.media,
    });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

// A receipt (2026-12-09): a clip (?from=<clip id>), or a stretch of it by
// caption times (&start=&end=), cut again with cards after it saying what the
// record shows (&cards=<JSON list of {kicker, quote, who, seconds}>), with
// its own &headline=, &dek= and &post=.
// Commentary from the probe (2026-12-09): write the notes for a clip
// (?id=), and, to test the whole path without a camera, stand the clip's own
// video in for a recording (?cid=&takes=[{clip_at,from,to}]) and make it.
app.post("/clips/commentary/notes", async (c) => {
  const { startCommentary, commentaryById } = await import("../clips/commentary.ts");
  const r = await startCommentary(c.env, c.req.query("id") ?? "");
  if (!r.ok) return c.json(r);
  const row = await commentaryById(c.env, r.id);
  return c.json({ ...r, token: row?.token, beats: JSON.parse(row?.beats ?? "[]") });
});
// A commentary with notes written by hand (2026-12-14): no Claude call.
// ?id=<clip>&beats=[{"after":"words in a caption","say":"…"} or {"at":12.5,"say":"…"}]
// A beat "after" words pauses at the end of the first burned caption holding them.
app.post("/clips/commentary/by-hand", async (c) => {
  const { clipById } = await import("../clips/data.ts");
  const { clipCues, saveNotes, commentaryById } = await import("../clips/commentary.ts");
  const { newId } = await import("../clips/watch.ts");
  const clip = await clipById(c.env, c.req.query("id") ?? "");
  if (!clip?.clip_key) return c.json({ ok: false, line: "That clip has no video yet." });
  let raw: unknown;
  try {
    raw = JSON.parse(c.req.query("beats") ?? "[]");
  } catch {
    return c.json({ ok: false, line: "beats is not JSON" }, 400);
  }
  const cues = clipCues(clip);
  const squash = (t: string) =>
    t
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const beats: Array<{ at: number; say: string }> = [];
  for (const b of Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : []) {
    const say = String(b.say ?? "").trim();
    if (!say) continue;
    if (typeof b.at === "number") {
      beats.push({ at: b.at, say });
      continue;
    }
    const after = squash(String(b.after ?? ""));
    const cue = after ? cues.find((q) => squash(q.text).includes(after)) : undefined;
    if (!cue)
      return c.json({
        ok: false,
        line: `No caption holds "${String(b.after)}".`,
        cues: cues.map((q) => ({ t0: q.t0, t1: q.t1, text: q.text })),
      });
    beats.push({ at: cue.t1, say });
  }
  if (!beats.length) return c.json({ ok: false, line: "No beats." });
  const id = newId();
  const token = crypto.randomUUID().replace(/-/g, "") + newId();
  await c.env.DB.prepare(
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats) VALUES (?, ?, 'draft', ?, '[]')",
  )
    .bind(id, clip.id, token)
    .run();
  await saveNotes(c.env, id, beats);
  const row = await commentaryById(c.env, id);
  return c.json({ ok: true, id, beats: JSON.parse(row?.beats ?? "[]") });
});
app.post("/clips/commentary/stand-in", async (c) => {
  const { commentaryById, renderCommentary } = await import("../clips/commentary.ts");
  const { clipById } = await import("../clips/data.ts");
  const r = await commentaryById(c.env, c.req.query("cid") ?? "");
  if (!r) return c.json({ ok: false, line: "No such commentary." });
  const clip = await clipById(c.env, r.clip_id);
  if (!clip?.clip_key) return c.json({ ok: false, line: "Its clip has no video." });
  const obj = await c.env.FILES.get(clip.clip_key);
  if (!obj) return c.json({ ok: false, line: "The clip's file is missing." });
  const key = `commentary/${r.id}/stand-in.mp4`;
  await c.env.FILES.put(key, await obj.arrayBuffer(), {
    httpMetadata: { contentType: "video/mp4" },
  });
  let takes: unknown = [];
  let plays: unknown = [];
  try {
    takes = JSON.parse(c.req.query("takes") ?? "[]");
    plays = JSON.parse(c.req.query("plays") ?? "[]");
  } catch {
    return c.json({ ok: false, line: "takes or plays is not JSON" }, 400);
  }
  // &style={"play":"corner","talk":"split"} tries a layout.
  const { styleOf } = await import("../clips/commentary.ts");
  await c.env.DB.prepare(
    "UPDATE clip_commentaries SET status = 'recorded', rec_key = ?, rec_mime = 'video/mp4', takes = ?, plays = ?, style = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  )
    .bind(
      key,
      JSON.stringify(takes),
      JSON.stringify(plays),
      JSON.stringify(styleOf(c.req.query("style") ?? null)),
      r.id,
    )
    .run();
  return c.json({ ...(await renderCommentary(c.env, r.id)), token: r.token });
});
// A news package from the probe (2026-12-09): write its script around a
// clip (?id=), stand a clip's own video in for his recording (&rec=<clip id>,
// default the same clip; its speech is heard as if he had read it), and file
// the job that makes it. GET /clips/package?cid= says where it stands.
// &piece=<slug> makes a video essay from that piece instead (&rec= needed).
// /clips/practice/stand-in?piece=&step=&rec= files a practice take the same way.
app.post("/clips/package/stand-in", async (c) => {
  const { startPackage } = await import("../clips/package.ts");
  const { commentaryById } = await import("../clips/commentary.ts");
  const { clipById } = await import("../clips/data.ts");
  const { enqueue } = await import("../clips/jobs.ts");
  const id = c.req.query("id") ?? "";
  const rec = await clipById(c.env, c.req.query("rec") || id);
  if (!rec?.clip_key) return c.json({ ok: false, line: "The stand-in clip has no video." });
  const obj = await c.env.FILES.get(rec.clip_key);
  if (!obj) return c.json({ ok: false, line: "The stand-in clip's file is missing." });
  // A video essay (2026-12-10): &piece=<slug> starts from the piece instead.
  const piece = c.req.query("piece");
  const s = piece
    ? await (await import("../clips/essay.ts")).startEssay(c.env, piece)
    : await startPackage(c.env, id);
  if (!s.ok) return c.json(s);
  const key = `commentary/${s.id}/stand-in.mp4`;
  await c.env.FILES.put(key, await obj.arrayBuffer(), {
    httpMetadata: { contentType: "video/mp4" },
  });
  const secs = Math.max(5, (rec.clip_end ?? 0) - (rec.clip_start ?? 0));
  await c.env.DB.prepare(
    "UPDATE clip_commentaries SET status = 'recorded', rec_key = ?, rec_mime = 'video/mp4', takes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  )
    .bind(key, JSON.stringify([{ clip_at: 0, from: 0, to: secs }]), s.id)
    .run();
  await enqueue(
    c.env,
    "commentary",
    s.id,
    piece ? "Making the video essay (stand-in)" : "Making the news package (stand-in)",
    { page: piece ? `/admin/clips/essays/${s.id}` : `/admin/clips/${id}/package/${s.id}` },
  );
  const row = await commentaryById(c.env, s.id);
  return c.json({ ...s, seconds: secs, script: row?.script });
});
app.post("/clips/practice/stand-in", async (c) => {
  const { startTake } = await import("../practice/practice.ts");
  const { clipById } = await import("../clips/data.ts");
  const { enqueue } = await import("../clips/jobs.ts");
  const rec = await clipById(c.env, c.req.query("rec") ?? "");
  if (!rec?.clip_key) return c.json({ ok: false, line: "The stand-in clip has no video." });
  const obj = await c.env.FILES.get(rec.clip_key);
  if (!obj) return c.json({ ok: false, line: "The stand-in clip's file is missing." });
  const slug = c.req.query("piece") ?? "";
  const s = await startTake(c.env, slug, Number(c.req.query("step")) || 1);
  if (!s.ok) return c.json(s);
  const key = `commentary/${s.id}/stand-in.mp4`;
  await c.env.FILES.put(key, await obj.arrayBuffer(), {
    httpMetadata: { contentType: "video/mp4" },
  });
  const secs = Math.max(5, (rec.clip_end ?? 0) - (rec.clip_start ?? 0));
  await c.env.DB.prepare(
    "UPDATE clip_commentaries SET status = 'recorded', rec_key = ?, rec_mime = 'video/mp4', takes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  )
    .bind(key, JSON.stringify([{ clip_at: 0, from: 0, to: secs }]), s.id)
    .run();
  await enqueue(c.env, "practice", s.id, "Listening to a practice take (stand-in)", {
    page: `/admin/practice/${slug}`,
  });
  return c.json({ ...s, seconds: secs });
});
// Videos put together from parts (2026-12-26, clips/stack.ts): numbers and
// states only, since a probe's answer is public. POST /videos starts one from
// a story or from parts in the body; /videos/stand-in gives it a clip's own
// sound and picture as his recording and makes it, to try the whole path.
app.get("/videos", async (c) => {
  const S = await import("../clips/stack.ts");
  const id = c.req.query("id");
  if (!id) {
    const rows = await S.stacks(c.env);
    return c.json({
      ok: true,
      videos: rows.map((r) => [r.id, r.status, S.planOf(r).parts.length]),
    });
  }
  const r = await S.stackById(c.env, id);
  if (!r) return c.json({ ok: false }, 404);
  const plan = S.planOf(r);
  return c.json({
    ok: true,
    status: r.status,
    error: r.error,
    out: r.out_id,
    parts: plan.parts.map((p) =>
      p.kind === "clip"
        ? [p.id, "clip", p.clip, p.from, p.to]
        : p.kind === "turn"
          ? [p.id, "turn", p.shot.src, p.shot.from, p.shot.to, !!p.shot.heard]
          : [p.id, "you", p.look],
    ),
    recs: plan.recs.map((x) => [x.mime, x.seconds ?? null, !!x.heard]),
    takes: S.stackTakes(r),
  });
});
app.post("/videos", async (c) => {
  const S = await import("../clips/stack.ts");
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const story = String(b.story ?? "");
  const id = c.req.query("id");
  if (id) return c.json(await S.saveStack(c.env, id, b));
  if (story && !b.parts) return c.json({ ok: true, ...(await S.startFromStory(c.env, story)) });
  return c.json({
    ok: true,
    ...(await S.newStack(c.env, { title: String(b.title ?? ""), story, parts: b.parts })),
  });
});
// Have one written (clips/writer.ts), which costs about 20 cents. ?id= writes
// an existing one; {story, take, minutes, tone, change, web} as the page sends
// them. &trial=1 marks one started here to be read back whole by /videos/trial:
// only a trial's script is ever given, since a probe's answer is public.
app.post("/videos/write", async (c) => {
  const W = await import("../clips/writer.ts");
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = c.req.query("id");
  if (id) {
    await W.queueWrite(c.env, id, b as never);
    return c.json({ ok: true, id });
  }
  const r = await W.begin(c.env, b as never);
  if (r.id && c.req.query("trial") === "1")
    await c.env.FILES.put(`commentary/${r.id}/trial`, "1").catch(() => null);
  return c.json(r);
});
app.post("/videos/line", async (c) => {
  const { writeLine } = await import("../clips/writer.ts");
  const b = (await c.req.json().catch(() => ({}))) as { part?: string; change?: string };
  const r = await writeLine(c.env, c.req.query("id") ?? "", b.part ?? "", b.change ?? "");
  return c.json(r);
});
// The trial is over: what is done to it from here is his, and not read back.
app.post("/videos/trial/end", async (c) => {
  const id = c.req.query("id") ?? "";
  if (/^[a-f0-9]{16}$/.test(id)) await c.env.FILES.delete(`commentary/${id}/trial`);
  return c.json({ ok: true });
});
app.get("/videos/trial", async (c) => {
  const S = await import("../clips/stack.ts");
  const W = await import("../clips/writer.ts");
  const r = await S.stackById(c.env, c.req.query("id") ?? "");
  if (!r || !(await c.env.FILES.head(`commentary/${r.id}/trial`)))
    return c.json({ ok: false }, 404);
  const plan = S.planOf(r);
  const clips = await S.clipsIn(c.env, plan);
  const heard = W.heardIn(clips.values());
  return c.json({
    ok: true,
    title: plan.title,
    note: plan.note,
    script: W.scriptText(
      plan,
      [...clips.values()],
      new Set(),
      await W.heardClips(c.env, clips.values()),
    ).split("\n"),
    parts: plan.parts.map((p) =>
      p.kind !== "you"
        ? [p.id, p.kind, p.why]
        : [p.id, p.look, p.why, p.rests ?? [], W.checksOn(p, heard)],
    ),
  });
});
// Answering somebody else's video (clips/answer.ts): begin from a link; give
// the answers; look at how it stands.
app.post("/videos/answer", async (c) => {
  const { startAnswer } = await import("../clips/answer.ts");
  const b = (await c.req.json().catch(() => ({}))) as { link?: string };
  return c.json(await startAnswer(c.env, String(b.link ?? "")));
});
app.post("/videos/answers", async (c) => {
  const { checkRests, fixWords, putAnswers } = await import("../clips/answer.ts");
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  for (const w of (Array.isArray(b.words) ? b.words : []) as Array<Record<string, unknown>>)
    await fixWords(c.env, c.req.query("id") ?? "", Number(w.line), String(w.text ?? ""));
  const raw = (Array.isArray(b.answers) ? b.answers : []) as Array<Record<string, unknown>>;
  const answers = await Promise.all(
    raw.map(async (x) => ({
      ...x,
      first: Number(x.first),
      last: Number(x.last),
      rests: await checkRests(c.env, x.rests),
    })),
  );
  const r = await putAnswers(c.env, c.req.query("id") ?? "", answers, {
    afresh: b.afresh === true,
    ...(b.play === "all" || b.play === "answered" ? { play: b.play } : {}),
    ...(typeof b.close === "string" ? { close: b.close } : {}),
    ...(typeof b.point === "string" ? { point: b.point } : {}),
  });
  return c.json({ ...r, unread: answers.flatMap((x) => x.rests.filter((q) => q.unread)) });
});
app.get("/videos/answer", async (c) => {
  const A = await import("../clips/answer.ts");
  const S = await import("../clips/stack.ts");
  const id = c.req.query("id") ?? "";
  await A.settle(c.env, id);
  const r = await S.stackById(c.env, id);
  if (!r) return c.json({ ok: false }, 404);
  const plan = S.planOf(r);
  const t = await A.theirs(c.env, plan);
  return c.json({
    ok: true,
    status: r.status,
    error: r.error,
    title: plan.title,
    on: plan.on,
    out: r.out_id,
    seconds: t?.length,
    said: t?.said.map((s, i) => `${i + 1}. ${s.t0.toFixed(1)}-${s.t1.toFixed(1)} ${s.text}`),
    parts: plan.parts.map((p) =>
      p.kind === "clip"
        ? [p.id, p.from, p.to]
        : p.kind === "turn"
          ? [p.id, "turn"]
          : [
              p.id,
              p.mark?.name ?? "",
              (p.rests ?? []).map((q) => (q.unread ? "NOT FOUND" : "found")),
            ],
    ),
  });
});
/** The older videos and the pieces, opened in the one editor (clips/older.ts):
 *  what kind of part each has, never the words. ?of= opens one, ?piece= starts
 *  one, with neither it lists what is still to open. */
app.post("/videos/open", async (c) => {
  const O = await import("../clips/older.ts");
  const S = await import("../clips/stack.ts");
  const piece = c.req.query("piece");
  const of = c.req.query("of");
  if (!piece && !of) {
    const { all } = await import("../lib/d1.ts");
    const opened = await O.openedAs(c.env);
    const rows = await all<{ id: string; kind: string | null; status: string }>(
      c.env.DB,
      "SELECT id, kind, status FROM clip_commentaries WHERE COALESCE(kind, 'commentary') IN ('commentary', 'package', 'essay') AND clip_id NOT LIKE 'practice:%' ORDER BY created_at",
    );
    const made = await all<{ slug: string }>(c.env.DB, "SELECT slug FROM video_productions");
    return c.json({
      ok: true,
      recorded: rows.filter((r) => !opened.has(r.id)),
      laidOut: made.map((r) => `production:${r.slug}`).filter((x) => !opened.has(x)),
      opened: opened.size,
    });
  }
  const r = piece ? await O.startFromPiece(c.env, piece) : await O.openOlder(c.env, of ?? "");
  if (!r.ok) return c.json(r, 400);
  const v = await S.stackById(c.env, r.id);
  const plan = v ? S.planOf(v) : null;
  return c.json({
    ok: true,
    id: r.id,
    parts: plan?.parts.map((p) =>
      p.kind !== "you" ? p.kind : `${p.look}${p.show ? `:${p.show.kind}` : ""}`,
    ),
    recordings: plan?.recs.length,
    said: v ? S.stackTakes(v).length : 0,
  });
});

app.post("/videos/delete", async (c) => {
  const { removeStack } = await import("../clips/stack.ts");
  return c.json(await removeStack(c.env, c.req.query("id") ?? ""));
});
app.post("/videos/stand-in", async (c) => {
  const S = await import("../clips/stack.ts");
  const { clipById } = await import("../clips/data.ts");
  const r = await S.stackById(c.env, c.req.query("id") ?? "");
  const rec = await clipById(c.env, c.req.query("rec") ?? "");
  const obj = rec?.clip_key ? await c.env.FILES.get(rec.clip_key) : null;
  if (!r || !rec || !obj) return c.json({ ok: false }, 404);
  const key = `commentary/${r.id}/stand-in-${S.planOf(r).recs.length}.mp4`;
  await c.env.FILES.put(key, obj.body, { httpMetadata: { contentType: "video/mp4" } });
  // &voice=1: taken as sound only. {"watched": [...]} in the body: as if he had
  // recorded while watching (stack.ts fromWatching).
  const watched = ((await c.req.json().catch(() => ({}))) as { watched?: unknown }).watched;
  await S.addRecording(c.env, r, {
    key,
    mime: c.req.query("voice") === "1" ? "audio/mp4" : "video/mp4",
    seconds: Math.max(3, (rec.clip_end ?? 0) - (rec.clip_start ?? 0)),
    at: new Date().toISOString(),
    ...(Array.isArray(watched) ? { watched: true } : {}),
  });
  if (Array.isArray(watched)) await S.addWatched(c.env, r.id, watched);
  await (await import("../clips/turns.ts")).makeVideo(c.env, r.id);
  return c.json({ ok: true });
});
app.get("/clips/package", async (c) => {
  const { commentaryById } = await import("../clips/commentary.ts");
  const r = await commentaryById(c.env, c.req.query("cid") ?? "");
  if (!r) return c.json({ ok: false, line: "No such package." });
  let plan: unknown = null;
  try {
    plan = JSON.parse(r.plan ?? "null");
  } catch {}
  return c.json({
    status: r.status,
    error: r.error,
    out: r.out_id,
    cents: r.cents,
    script: r.script,
    plan,
  });
});
// Stills from a made commentary or package (2026-12-09), to look at it from
// the probe: ?cid=&at=2,20,40 (seconds) &v=1 for the vertical. JPEGs as base64.
app.get("/clips/frames", async (c) => {
  const { commentaryById, SITE } = await import("../clips/commentary.ts");
  const { video } = await import("../clips/watch.ts");
  // A clip by its id (?id=), else a commentary or package (?cid=).
  const clip = c.req.query("id");
  const r = clip ? null : await commentaryById(c.env, c.req.query("cid") ?? "");
  if (!clip && !r?.out_id) return c.json({ ok: false, line: "Nothing made yet." });
  const url = clip
    ? `${SITE}/clips/${clip}${c.req.query("v") ? "-v" : ""}.mp4`
    : `${SITE}/clips/rec/${r?.token}/out${c.req.query("v") ? "-v" : ""}.mp4`;
  const ats = (c.req.query("at") ?? "2")
    .split(",")
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0)
    .slice(0, 12);
  const frames: Array<{ at: number; jpg?: string; error?: string }> = [];
  for (const at of ats) {
    const res = await video(c.env, "/clip/frame", { url, at_s: at }).catch(
      (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response,
    );
    if (!res.ok) {
      frames.push({ at, error: `${res.status} ${(await res.text()).slice(0, 120)}` });
      continue;
    }
    const b = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < b.length; i += 0x8000)
      bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    frames.push({ at, jpg: btoa(bin) });
  }
  // Not the address: a probe's answer is public, and it is unlisted.
  return c.json({ ok: true, frames });
});
// Undo a stand-in test: its video dismissed, the commentary back to its notes.
app.post("/clips/commentary/reset", async (c) => {
  const { commentaryById } = await import("../clips/commentary.ts");
  const r = await commentaryById(c.env, c.req.query("cid") ?? "");
  if (!r) return c.json({ ok: false, line: "No such commentary." });
  if (r.out_id)
    await c.env.DB.prepare("UPDATE clip_moments SET status = 'dismissed', public = 0 WHERE id = ?")
      .bind(r.out_id)
      .run();
  await c.env.DB.prepare(
    "UPDATE clip_commentaries SET status = 'draft', out_id = NULL, takes = NULL, plays = NULL, style = NULL, rec_key = NULL, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  )
    .bind(r.id)
    .run();
  return c.json({ ok: true, line: "Back to its notes; the test video is dismissed." });
});

app.post("/clips/receipt", async (c) => {
  const { makeReceipt } = await import("../clips/watch.ts");
  const q = (k: string) => c.req.query(k);
  const num = (k: string) => (q(k) !== undefined && q(k) !== "" ? Number(q(k)) : undefined);
  let cards: unknown = null;
  try {
    cards = JSON.parse(q("cards") ?? "null");
  } catch {
    return c.json({ ok: false, line: "cards is not JSON" }, 400);
  }
  const start = num("start");
  const end = num("end");
  return c.json(
    await makeReceipt(c.env, {
      from: q("from") ?? "",
      ...(start !== undefined ? { start } : {}),
      ...(end !== undefined ? { end } : {}),
      cards,
      ...(q("headline") ? { headline: q("headline") as string } : {}),
      ...(q("dek") ? { dek: q("dek") as string } : {}),
      ...(q("post") ? { post: q("post") as string } : {}),
    }),
  );
});

// Join cut clips into one video, in order (2026-12-14):
// ?parts=[{"clip":"…","start":9.6,"end":17,"chapter":"Now: …"}]&headline=&dek=&post=&story=
// Files the cut as a job, so it outlives the request.
app.post("/clips/join", async (c) => {
  const { makeJoin } = await import("../clips/watch.ts");
  const { enqueue } = await import("../clips/jobs.ts");
  let parts: unknown;
  try {
    parts = JSON.parse(c.req.query("parts") ?? "[]");
  } catch {
    return c.json({ ok: false, line: "parts is not JSON" }, 400);
  }
  if (!Array.isArray(parts)) return c.json({ ok: false, line: "parts must be a list" }, 400);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const r = await makeJoin(c.env, {
    parts: parts.map((p: Record<string, unknown>) => {
      const start = num(p.start);
      const end = num(p.end);
      return {
        clip: String(p.clip ?? ""),
        ...(start !== undefined ? { start } : {}),
        ...(end !== undefined ? { end } : {}),
        ...(typeof p.chapter === "string" ? { chapter: p.chapter } : {}),
      };
    }),
    headline: c.req.query("headline") ?? "",
    dek: c.req.query("dek") ?? "",
    post: c.req.query("post") ?? "",
    story: c.req.query("story") ?? "",
  });
  if (!r.ok || !r.id) return c.json(r);
  const job = await enqueue(c.env, "cut", r.id, "Cutting a joined clip", { page: "/admin/clips" });
  return c.json({ ...r, job: job.id });
});

// Cut one planned cut (?id=) or the next n (?n=, default 1).
app.post("/clips/cut-planned", async (c) => {
  const { cutPlanned, cutNextPlanned } = await import("../clips/watch.ts");
  const id = c.req.query("id");
  if (id) return c.json(await cutPlanned(c.env, id));
  return c.json(await cutNextPlanned(c.env, Math.min(4, Number(c.req.query("n")) || 1)));
});

// Queue clips for X in the order given (?ids=a,b), hold one (?hold=id), or
// send one's vertical to Buffer (?shorts=id&when=queue|now).
app.post("/clips/queue", async (c) => {
  const { queueForX, holdX, sendShorts } = await import("../clips/queue.ts");
  const hold = c.req.query("hold");
  if (hold) {
    await holdX(c.env, hold);
    return c.json({ ok: true, line: "Held." });
  }
  const shorts = c.req.query("shorts");
  if (shorts)
    return c.json(
      await sendShorts(c.env, shorts, c.req.query("when") === "now" ? "now" : "queue", {
        ...(c.req.query("only") ? { only: c.req.query("only") as string } : {}),
      }),
    );
  return c.json(await queueForX(c.env, (c.req.query("ids") ?? "").split(",").filter(Boolean)));
});

// Queue one Admin job by hand: ?kind=cut|vertical|choose&target=<clip id>
// (2026-12-17: a cut runs longer than a request lasts).
app.post("/clips/job", async (c) => {
  const { enqueue } = await import("../clips/jobs.ts");
  const kind = c.req.query("kind") ?? "";
  const target = c.req.query("target") ?? "";
  if (!["cut", "vertical", "choose"].includes(kind) || !/^[a-f0-9]{16}$/.test(target))
    return c.json({ ok: false, line: "kind must be cut, vertical or choose, target a clip id." });
  const job = await enqueue(c.env, kind as "cut", target, `${kind} ${target} (by hand)`, {
    page: `/admin/clips/${target}`,
  });
  return c.json({ ok: true, job });
});

// Read any archived House recording by its ParlVU number (2026-12-19, the
// retrace: Trudeau's statement on Nijjar, 18 September 2023, was not an
// Oral Questions answer, so Hansard's own route could not reach it):
// ?event=39591&day=2023-09-18&han=441/219. Captions written in capitals are
// set back in ordinary case from that sitting's Hansard. Nothing is planned.
app.post("/clips/archive", async (c) => {
  const { readArchive, lexiconOf } = await import("../clips/hansard-video.ts");
  const event = c.req.query("event") ?? "";
  const day = c.req.query("day") ?? "";
  const han = c.req.query("han") ?? "";
  if (!/^\d{4,6}$/.test(event) || !/^\d{4}-\d{2}-\d{2}$/.test(day))
    return c.json({ ok: false, line: "event must be a ParlVU number, day YYYY-MM-DD." });
  const texts: string[] = [];
  const names: string[] = [];
  const m = /^(\d{3})\/(\d{1,3})$/.exec(han);
  if (m) {
    const n = (m[2] ?? "").padStart(3, "0");
    const r = await fetch(
      `https://www.ourcommons.ca/Content/House/${m[1]}/Debates/${n}/HAN${n}-E.XML`,
    ).catch(() => null);
    if (r?.ok) {
      const xml = await r.text();
      // Members' names only: no titles ("The Speaker", "Right Hon.") or roles.
      for (const x of xml.matchAll(/<Affiliation[^>]*>([^<]*)<\/Affiliation>/g)) {
        const n = (x[1] ?? "")
          .replace(/\(.*$/, "")
          .replace(/\b(The|Right|Hon|Mr|Mrs|Ms|Dr|Speaker|Acting|Deputy|Assistant)\b\.?/g, "")
          .trim();
        // Initials ("A.") would capitalise every "a".
        const full = n
          .split(/\s+/)
          .filter((w) => w.replace(/\./g, "").length > 2)
          .join(" ");
        if (full) names.push(full);
      }
      texts.push(xml.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " "));
    }
  }
  const r = await readArchive(c.env, event, day, lexiconOf(texts, names));
  if ("error" in r) return c.json({ ok: false, line: r.error });
  return c.json({
    ok: true,
    source: r.sourceId,
    start_s: r.startS,
    lines: r.cues.length,
    hansard: texts.length > 0,
  });
});

// Hear one stretch of a recording again in English and replace its lines:
// ?source=&from=&to= (seconds, under 170).
app.post("/clips/rehear", async (c) => {
  const { rehear } = await import("../clips/watch.ts");
  return c.json(
    await rehear(
      c.env,
      c.req.query("source") ?? "",
      Number(c.req.query("from")),
      Number(c.req.query("to")),
    ),
  );
});

// Correct a recording's transcript by hand, before its clips are cut again:
// ?source=&from=&to= with the body {lines: [{t, end, text}]}.
app.post("/clips/captions", async (c) => {
  const { correctCaptions } = await import("../clips/watch.ts");
  const b = (await c.req.json().catch(() => ({}))) as { lines?: unknown };
  return c.json(
    await correctCaptions(
      c.env,
      c.req.query("source") ?? "",
      Number(c.req.query("from")),
      Number(c.req.query("to")),
      b.lines,
    ),
  );
});

// Read recordings by id in the background: ?ids=cpac:<uuid>[&only=cpac]
// (2026-12-17: an 18-minute CPAC episode took longer to transcribe than a
// request lasts, so `run?ids=` was cut off). Files a check job.
// Ask the home downloader for YouTube videos the clipper has seen, by id
// (2026-12-18): past each channel's allowance, then read and planned as usual
// once downloaded. Only videos already listed from a watched channel.
app.post("/clips/fetch", async (c) => {
  const { requestFetch } = await import("../clips/homefetch.ts");
  const { ASKED_BY_HAND } = await import("../clips/watch.ts");
  const ids = (c.req.query("ids") ?? "")
    .split(",")
    .filter((x) => /^yt:[\w-]{11}$/.test(x))
    .slice(0, 10);
  const out: string[] = [];
  for (const id of ids) {
    const r = await c.env.DB.prepare("SELECT id, title, status FROM clip_sources WHERE id = ?")
      .bind(id)
      .first<{ id: string; title: string; status: string }>();
    if (!r) {
      out.push(`${id}: not listed`);
      continue;
    }
    await c.env.DB.prepare(
      "UPDATE clip_sources SET status = 'seen', note = ? WHERE id = ? AND status IN ('seen', 'skipped')",
    )
      .bind(ASKED_BY_HAND, id)
      .run();
    await requestFetch(c.env, id, `https://www.youtube.com/watch?v=${id.slice(3)}`);
    out.push(`${r.title}: asked for`);
  }
  return c.json({ ok: true, lines: out });
});
// Videos from any YouTube channel, by link or id (2026-12-27, outside.ts):
// {videos: [{link, day?}]}, ten at most. Read into the footage library only.
app.post("/clips/outside", async (c) => {
  const { askOutside } = await import("../clips/outside.ts");
  const { linkSource } = await import("../clips/find.ts");
  const b = (await c.req.json().catch(() => ({}))) as {
    videos?: Array<{ link?: string; day?: string; name?: string }>;
  };
  const lines: string[] = [];
  for (const v of (Array.isArray(b.videos) ? b.videos : []).slice(0, 10)) {
    const id = linkSource(String(v.link ?? ""));
    lines.push(
      id && /^(yt|tt):/.test(id)
        ? (await askOutside(c.env, id, { day: v.day, link: String(v.link ?? ""), name: v.name }))
            .line
        : "Not a YouTube or TikTok link.",
    );
  }
  return c.json({ ok: true, lines });
});
// Open a slot for a finished montage (2026-12-27, clips/montage.ts):
// ?hash=<SHA-256 of a key the caller keeps>[&id=<a montage to replace>].
app.post("/clips/montage", async (c) => {
  const { openSlot } = await import("../clips/montage.ts");
  return c.json(
    await openSlot(c.env, { hash: c.req.query("hash") ?? "", id: c.req.query("id") || undefined }),
  );
});
// Short turns inside a video (clips/turns.ts): change what runs through them,
// make it, and read how one stands. Never its unlisted address. ?open=1 makes
// the montages from before turns were parts into videos of the editor.
app.post("/videos/turns", async (c) => {
  const T = await import("../clips/turns.ts");
  if (c.req.query("open") === "1") {
    const { all: rows } = await import("../lib/d1.ts");
    const old = await rows<{ id: string }>(
      c.env.DB,
      "SELECT id FROM clip_commentaries WHERE kind = 'montage'",
    );
    const opened: string[] = [];
    for (const r of old) if (await T.openMontage(c.env, r.id)) opened.push(r.id);
    return c.json({ ok: true, opened });
  }
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  return c.json({ ok: await T.setVoices(c.env, c.req.query("id") ?? "", b) });
});
app.post("/videos/make", async (c) => {
  const S = await import("../clips/stack.ts");
  const r = await S.stackById(c.env, c.req.query("id") ?? "");
  if (!r) return c.json({ ok: false, line: "No such video." });
  const j = await (await import("../clips/turns.ts")).makeVideo(c.env, r.id);
  return c.json({ ok: true, already: j.already });
});
app.get("/videos/turns", async (c) => {
  const S = await import("../clips/stack.ts");
  const T = await import("../clips/turns.ts");
  const M = await import("../clips/montage-make.ts");
  const { all: rows } = await import("../lib/d1.ts");
  const id = c.req.query("id") ?? "";
  if (!id)
    return c.json({
      videos: (await S.stacks(c.env)).flatMap((r) => {
        const p = S.planOf(r);
        const n = S.turnParts(p).length;
        return n ? [{ id: r.id, status: r.status, turns: n, parts: p.parts.length }] : [];
      }),
    });
  const r = await S.stackById(c.env, id);
  if (!r) return c.json({ ok: false }, 404);
  const plan = S.planOf(r);
  const laid = T.laidOut(plan);
  const files = await M.drawnFiles(c.env, r, laid);
  const jobs = await rows(
    c.env.DB,
    "SELECT kind, status, stage, pct, line, started_at, finished_at FROM admin_jobs WHERE target = ? ORDER BY created_at DESC LIMIT 3",
    [id],
  );
  return c.json({
    ok: true,
    status: r.status,
    error: r.error,
    out: r.out_id,
    parts: plan.parts.map((p) => p.kind),
    runs: [...laid.starts],
    drawn: files.film.size,
    pictures: files.pics.size,
    undos: plan.was?.length ?? 0,
    jobs,
    checks: T.turnChecks(plan),
    ...(c.req.query("shots") === "1" ? { shots: laid.plan.shots } : {}),
  });
});
app.post("/clips/read", async (c) => {
  const { enqueue } = await import("../clips/jobs.ts");
  const ids = (c.req.query("ids") ?? "").split(",").filter(Boolean).slice(0, 5);
  if (!ids.length) return c.json({ ok: false, line: "No ids." });
  const job = await enqueue(
    c.env,
    "check",
    c.req.query("only") ?? null,
    "Reading recordings by id",
    {
      args: { ids },
    },
  );
  return c.json({ ok: true, job });
});

// An older US Senate hearing by its page (2026-12-18, the author asked for
// Dario Amodei's July 2023 testimony): ?page=<the committee's hearing page>.
// The body may carry the printed record's turns, {turns: [{who, text}]},
// each turn's first words, which name the speakers once the hearing is
// heard. A hearing archived without captions is heard with Whisper a part
// a check (ussenate.ts HEAR_PART_S); ask again to go on. Files a check job.
app.post("/clips/hearing", async (c) => {
  const U = await import("../clips/ussenate.ts");
  const { enqueue } = await import("../clips/jobs.ts");
  const page = c.req.query("page") ?? "";
  if (!/^https:\/\/www\.[a-z]+\.senate\.gov\//.test(page))
    return c.json({ ok: false, line: "Give a senate.gov committee hearing page." });
  const res = await fetch(page, { headers: { "user-agent": "Mozilla/5.0" } }).catch(() => null);
  const hp = res?.ok ? U.parseHearingPage(await res.text()) : null;
  if (!hp?.day) return c.json({ ok: false, line: "No Senate player found on that page." });
  const id = `ussen:${hp.comm}:${hp.filename}`;
  await run(
    c.env.DB,
    "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'ussen', ?, ?, ?)",
    [id, `${U.committeeName(hp.comm)}: ${hp.title}`.slice(0, 300), hp.day, page],
  );
  await run(
    c.env.DB,
    "UPDATE clip_sources SET status = 'seen' WHERE id = ? AND status = 'skipped'",
    [id],
  );
  const body = (await c.req.json().catch(() => ({}))) as { turns?: unknown };
  const turns = Array.isArray(body.turns)
    ? body.turns
        .map((t) => t as { who?: unknown; text?: unknown })
        .filter((t) => typeof t.who === "string" && typeof t.text === "string")
        .map((t) => ({ who: String(t.who).slice(0, 80), text: String(t.text).slice(0, 200) }))
        .slice(0, 800)
    : null;
  const turnsKey = `hearing/${id}-turns.json`;
  if (turns || !(await c.env.FILES.head(turnsKey)))
    await c.env.FILES.put(turnsKey, JSON.stringify({ start: hp.start, turns: turns ?? [] }));
  const job = await enqueue(c.env, "check", "ussen", `Reading the hearing ${hp.title}`, {
    args: { ids: [id] },
  });
  const row = await one<{ status: string; note: string | null }>(
    c.env.DB,
    "SELECT status, note FROM clip_sources WHERE id = ?",
    [id],
  );
  return c.json({ ok: true, id, title: hp.title, day: hp.day, start: hp.start, row, job });
});

// A YouTube channel's brake: GET shows both; POST ?ch=1|2&open=1 opens one.
app.get("/clips/brake", async (c) => {
  const { brakeOf } = await import("../clips/yt-brake.ts");
  return c.json({ ok: true, ch1: await brakeOf(c.env, 1), ch2: await brakeOf(c.env, 2) });
});
// ?ch=1|2&open=1, or &pause=1&until=<ISO> (then it tests with one new cut).
app.post("/clips/brake", async (c) => {
  const { openBrake, pauseBrake } = await import("../clips/yt-brake.ts");
  const ch = c.req.query("ch") === "1" ? 1 : 2;
  if (c.req.query("pause") === "1") {
    const until = new Date(c.req.query("until") ?? "");
    if (!Number.isFinite(until.getTime()))
      return c.json({ ok: false, line: "until=<ISO> needed." });
    return c.json({
      ok: true,
      brake: await pauseBrake(c.env, ch, until, c.req.query("why") || "Paused by hand"),
    });
  }
  if (c.req.query("open") !== "1") return c.json({ ok: false, line: "open=1 or pause=1." });
  return c.json({ ok: true, brake: await openBrake(c.env, ch) });
});

// Take down uploads that never arrived whole (2026-12-27: two public copies of
// one montage with no length): ?ids=. A video with any length is left alone.
app.post("/clips/youtube/broken", async (c) => {
  const { removeBroken, youtubeAccess } = await import("../clips/youtube.ts");
  const a = await youtubeAccess(c.env, fetch, c.req.query("channel") === "2" ? 2 : 1);
  if (!a.ok) return c.json({ ok: false, line: a.reason });
  const ids = (c.req.query("ids") ?? "").split(",").filter((x) => /^[\w-]{11}$/.test(x));
  return c.json({ ok: true, lines: await removeBroken(a.access, ids.slice(0, 5)) });
});

// Upload one clip to YouTube by hand: ?id=&channel=1|2[&form=short|video]
// (2026-12-17, the author asked for one clip on each channel now). Files the
// same job as the clip page's button; a hand upload is never held by the
// main channel's pace or the brake.
app.post("/clips/youtube/send", async (c) => {
  const { enqueue } = await import("../clips/jobs.ts");
  const id = c.req.query("id") ?? "";
  if (!id) return c.json({ ok: false, line: "No clip." });
  const channel = c.req.query("channel") === "2" ? 2 : 1;
  const form = c.req.query("form");
  const job = await enqueue(
    c.env,
    "youtube",
    id,
    channel === 2
      ? "Uploading a clip to the second YouTube channel"
      : "Uploading a clip to YouTube",
    {
      args: { channel, ...(form === "short" || form === "video" ? { form } : {}) },
      page: `/admin/clips/${id}`,
    },
  );
  return c.json({ ok: true, job });
});

// The schedule's heartbeat and the posting step: GET says when the
// every-minute schedule last ran, the locks held and the latest jobs; POST
// runs the posting step now (clips due on X, then autopilot's lanes).
app.get("/clips/tick", async (c) => {
  const { all } = await import("../lib/d1.ts");
  const { lineUp, nextUp } = await import("../clips/queue.ts");
  const line = await lineUp(c.env).catch(() => null);
  return c.json({
    scores: await all(
      c.env.DB,
      "SELECT id, day, kind, lead, post_score, post_why, headline, buffer_sent FROM clip_moments WHERE post_score IS NOT NULL AND day >= date('now', '-2 days') ORDER BY day DESC, post_score DESC LIMIT 60",
    ).catch(() => []),
    locks: await all(c.env.DB, "SELECT name, until FROM clip_locks").catch(() => []),
    jobs: await all(
      c.env.DB,
      "SELECT id, kind, label, status, stage, line, created_at, started_at, finished_at FROM admin_jobs ORDER BY created_at DESC LIMIT 8",
    ).catch(() => []),
    next: await nextUp(c.env).catch((e: Error) => e.message),
    outlets: await (await import("../clips/outlets.ts"))
      .outlets(c.env)
      .catch((e: Error) => e.message),
    line: line ? { x: Object.fromEntries(line.x), shorts: Object.fromEntries(line.shorts) } : null,
  });
});

app.post("/clips/tick", async (c) => {
  const { autoQueue, postDue } = await import("../clips/queue.ts");
  const due = await postDue(c.env).catch((e: Error) => e.message);
  const auto = await autoQueue(c.env).catch((e: Error) => [e.message]);
  return c.json({ due, auto });
});

// Make a clip's vertical version again: ?id=
app.post("/clips/vertical", async (c) => {
  const { cutVertical } = await import("../clips/watch.ts");
  return c.json(await cutVertical(c.env, c.req.query("id") ?? ""));
});

// Read a clip's exchange again from its stored captions: ?id=
// Retire the old processing pipeline (2026-12-08): every queued, running or
// failed row is closed with a note. Publish no longer queues new ones.
// Dry run unless ?execute=1.
app.post("/processing/retire", async (c) => {
  const rows = await all<{ status: string; n: number }>(
    c.env.DB,
    "SELECT status, COUNT(*) AS n FROM piece_processing WHERE status IN ('queued','running','failed') GROUP BY status",
  ).catch(() => []);
  if (c.req.query("execute") !== "1") return c.json({ would_close: rows });
  await run(
    c.env.DB,
    `UPDATE piece_processing SET status = 'done', step = 'done',
       error = COALESCE(error || ' / ', '') || 'Retired 2026-12-08: the old pipeline no longer runs.',
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE status IN ('queued','running','failed')`,
  );
  return c.json({ closed: rows });
});

app.post("/clips/turns", async (c) => {
  const { refreshTurns } = await import("../clips/watch.ts");
  return c.json(await refreshTurns(c.env, c.req.query("id") ?? ""));
});

app.post("/clips/cut", async (c) => {
  const { cutMoment } = await import("../clips/watch.ts");
  const id = c.req.query("id") ?? "";
  return c.json(await cutMoment(c.env, id));
});

// Tell search engines (IndexNow: Bing, Yandex, Seznam, Naver; Bing feeds
// several answer engines) that pages changed. The Publish button does this for
// uploads and workspace articles; pages that ship as files in content/ only
// change on deploy, so the deploy calls this with what changed. `?paths=` is a
// comma list of site paths; with none, every address in the sitemap is sent
// (2026-12-02: it had been theories, papers and articles only). Only
// canopticon.com addresses are ever sent, 10,000 a request at most.
app.post("/indexnow", async (c) => {
  const { pingIndexNow } = await import("../lib/indexnow.ts");
  const given = (c.req.query("paths") ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter((p) => /^\/[\w\-/.]*$/.test(p));
  let paths = given;
  if (!paths.length) {
    // The site's own sitemap, asked as a stranger would: no cookies, so
    // nothing held or private can be in it.
    const { default: app } = await import("../index.ts");
    const res = await app.fetch(new Request("https://canopticon.com/sitemap.xml"), c.env);
    const xml = await res.text();
    paths = [...xml.matchAll(/<loc>https:\/\/canopticon\.com([^<]*)<\/loc>/g)]
      .map((m) => m[1] || "/")
      .slice(0, 10_000);
  }
  const result = await pingIndexNow(c.env, paths);
  // The count, not the list: the probe keeps this answer in the repository.
  return c.json(
    result.sent
      ? {
          sent: true,
          status: result.status,
          endpoint: result.endpoint,
          count: result.urls.length,
        }
      : { ...result, count: paths.length },
  );
});

app.post("/ai-run", async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { model?: unknown; input?: unknown };
  const model = String(b.model ?? "");
  if (!/^@cf\//.test(model)) return c.json({ error: "Give model (@cf/…) and input." }, 400);
  const ai = c.env.AI as unknown as { run: (m: string, i: unknown) => Promise<unknown> };
  const t0 = Date.now();
  try {
    const result = await ai.run(model, b.input ?? {});
    const text = JSON.stringify(result);
    return c.json({
      ms: Date.now() - t0,
      result: text.length > 20_000 ? `${text.slice(0, 20_000)}…` : result,
    });
  } catch (err) {
    return c.json({ ms: Date.now() - t0, error: String(err).slice(0, 4000) });
  }
});

/** Productions (2026-12-21): lay a video out from a plan (the JSON body), make
 *  pictures for its shots (`?slug=&n=1,2&count=2`, at once, or `&job=1` in the
 *  background), look at them, and keep one. */
app.get("/productions", async (c) => {
  const p = await import("../productions/productions");
  const slug = c.req.query("slug") ?? "";
  if (!slug) return c.json({ productions: await p.productions(c.env) });
  const v = await p.production(c.env, slug);
  if (!v) return c.json({ error: "No such video." }, 404);
  const shots = await p.shotsOf(c.env, v.id);
  const pics = await p.picturesOf(c.env, v.id);
  return c.json({
    title: v.title,
    shots: shots.map((s) => ({
      n: s.n,
      id: s.id,
      line: s.line,
      how: s.how,
      seconds: p.secondsOf(s),
      todo: p.readyFor(s),
      kept: s.picture_id,
      pictures: pics.filter((x) => x.shot_id === s.id).map((x) => x.id),
    })),
  });
});
app.post("/productions", async (c) => {
  const p = await import("../productions/productions");
  return c.json(await p.layOut(c.env, (await c.req.json().catch(() => ({}))) as never));
});
app.post("/productions/pictures", async (c) => {
  const p = await import("../productions/productions");
  const v = await p.production(c.env, c.req.query("slug") ?? "");
  if (!v) return c.json({ error: "No such video." }, 404);
  const want = (c.req.query("n") ?? "").split(",").map(Number);
  const count = Number(c.req.query("count")) || 2;
  const shots = (await p.shotsOf(c.env, v.id)).filter((s) => want.includes(s.n));
  if (c.req.query("job") === "1") {
    const { enqueue } = await import("../clips/jobs");
    for (const s of shots)
      await enqueue(c.env, "picture", s.id, `Pictures for shot ${s.n}`, {
        args: { count },
        page: `/admin/productions/${v.slug}`,
      });
    return c.json({ queued: shots.length });
  }
  return c.json(await Promise.all(shots.map((s) => p.makePictures(c.env, s.id, { count }))));
});
app.get("/productions/picture", async (c) => {
  const p = await import("../productions/productions");
  const pic = await p.picture(c.env, c.req.query("id") ?? "");
  const o = pic ? await c.env.FILES.get(pic.key) : null;
  if (!pic || !o) return c.json({ error: "No such picture." }, 404);
  const { Buffer } = await import("node:buffer");
  return c.json({ mime: pic.mime, b64: Buffer.from(await o.arrayBuffer()).toString("base64") });
});
/** Every picture tried for up to six shots, small, on one sheet: a row a shot. */
app.get("/productions/sheet", async (c) => {
  const p = await import("../productions/productions");
  const v = await p.production(c.env, c.req.query("slug") ?? "");
  if (!v) return c.json({ error: "No such video." }, 404);
  const want = (c.req.query("n") ?? "").split(",").map(Number);
  const shots = (await p.shotsOf(c.env, v.id)).filter((s) => want.includes(s.n)).slice(0, 6);
  const pics = await p.picturesOf(c.env, v.id);
  const { Buffer } = await import("node:buffer");
  let cells = "";
  let x = 0;
  const order: string[] = [];
  for (const s of shots)
    for (const pic of pics.filter((q) => q.shot_id === s.id).slice(0, 4)) {
      const o = await c.env.FILES.get(pic.key);
      if (!o) continue;
      const b64 = Buffer.from(await o.arrayBuffer()).toString("base64");
      cells += `<image x="${x}" y="0" width="216" height="384" href="data:${pic.mime};base64,${b64}"/>`;
      order.push(`${s.n}:${pic.id}`);
      x += 220;
    }
  if (!order.length) return c.json({ error: "No pictures." }, 404);
  const { renderPng } = await import("../site/og/render");
  const png = await renderPng(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="384">${cells}</svg>`,
  );
  return c.json({ order, mime: "image/png", b64: Buffer.from(png).toString("base64") });
});
app.post("/productions/keep", async (c) => {
  const p = await import("../productions/productions");
  const ids = (c.req.query("ids") ?? "").split(",");
  return c.json({ kept: await Promise.all(ids.map((id) => p.choose(c.env, id))) });
});

/** How the workspace's conversations actually behaved, from their stored
 *  messages: model calls per message, tools used and how much each returned,
 *  pages fetched more than once, whole-report rewrites against passage edits,
 *  failed quotation checks. Counts only — no titles, no text.
 *  ?kind=research|article|read (default research)&limit=12. */
app.get("/turns", async (c) => {
  const { d1Drafts } = await import("../write/drafts.ts");
  const store = d1Drafts(c.env, c.get("user_id"));
  const kind = c.req.query("kind") ?? "research";
  const drafts = (await store.list())
    .filter((d) => d.kind === kind)
    .slice(0, Math.min(30, Number(c.req.query("limit")) || 12));
  const out: Array<Record<string, unknown>> = [];
  for (const d of drafts) {
    const msgs = await store.messages(d.id).catch(() => []);
    let said = 0;
    let calls = 0;
    const tools: Record<string, number> = {};
    const resultChars: Record<string, number> = {};
    const names = new Map<string, string>();
    const urls = new Map<string, number>();
    const reports: number[] = [];
    let edits = 0;
    let failedChecks = 0;
    let errors = 0;
    let thinkingBlocks = 0;
    for (const m of msgs) {
      const blocks = (
        typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content
      ) as Array<Record<string, unknown>>;
      if (m.role === "assistant") {
        calls++;
        for (const b of blocks) {
          if (b.type === "thinking") thinkingBlocks++;
          if (b.type === "tool_use" || b.type === "server_tool_use") {
            const name = String(b.name);
            tools[name] = (tools[name] ?? 0) + 1;
            names.set(String(b.id), name);
            const input = (b.input ?? {}) as Record<string, unknown>;
            if (name === "web_fetch" && typeof input.url === "string" && !input.offset)
              urls.set(input.url, (urls.get(input.url) ?? 0) + 1);
            if (name === "write_report" || name === "write_draft")
              reports.push(String(input.body ?? "").length);
            if (name === "edit_draft") edits++;
          }
          if (String(b.type).endsWith("_tool_result")) {
            const name = names.get(String(b.tool_use_id)) ?? String(b.type);
            resultChars[name] = (resultChars[name] ?? 0) + JSON.stringify(b.content ?? "").length;
          }
        }
      } else {
        if (blocks.some((b) => b.type === "text")) said++;
        for (const b of blocks) {
          if (b.type !== "tool_result") continue;
          const name = names.get(String(b.tool_use_id)) ?? "?";
          const text = JSON.stringify(b.content ?? "");
          resultChars[name] = (resultChars[name] ?? 0) + text.length;
          if (b.is_error) errors++;
          if (/NOT FOUND|not word for word|not found word for word/i.test(text)) failedChecks++;
        }
      }
    }
    out.push({
      created: d.createdAt.slice(0, 10),
      engine: d.meta.engine ?? "claude",
      dollars: Math.round(d.usage.cents) / 100,
      messages_from_chris: said,
      model_calls: calls,
      tools,
      result_chars_by_tool: resultChars,
      pages_fetched: urls.size,
      pages_fetched_more_than_once: [...urls.values()].filter((n) => n > 1).length,
      whole_writes: reports.length,
      whole_write_chars: reports,
      passage_edits: edits,
      failed_quote_checks: failedChecks,
      tool_errors: errors,
      thinking_blocks: thinkingBlocks,
    });
  }
  return c.json({ kind, conversations: out });
});

/** Who was agreed the most and was never named in Question Period
 *  (records/unsaid.ts). `types` are the file's own letters. Read-only. */
app.get("/records/unsaid", async (c) => {
  const u = await import("../records/unsaid.ts");
  const { loaded } = await import("../records/store.ts");
  const at = await loaded(c.env);
  if (!at) return c.json({ error: "the payments file is not loaded" }, 503);
  const started = Date.now();
  const span = await u.hansardSpan(c.env);
  const from = c.req.query("from") ?? span.first;
  const types = (c.req.query("types") ?? "F").split("").filter((t) => /[A-Z]/.test(t));
  const limit = Math.min(900, Number(c.req.query("limit") ?? 400) || 400);
  const rows = u.joined(await u.biggest(c.env, at, { from, types, limit }));
  const took = Date.now() - started;
  const checked: Array<(typeof rows)[number] & { said: number }> = [];
  for (let i = 0; i < rows.length; i += 20)
    checked.push(
      ...(await Promise.all(
        rows.slice(i, i + 20).map(async (r) => ({
          ...r,
          said: await u.timesSaid(c.env, u.waysToSay(r.recipient)).catch(() => -1),
        })),
      )),
    );
  const line = (r: (typeof checked)[number]) => [
    r.recipient,
    Math.round(r.total),
    r.n,
    r.type,
    r.first,
    r.last,
    r.departments.slice(0, 90),
    (r.what ?? "").slice(0, 90),
    r.said,
  ];
  return c.json({
    hansard: span,
    from,
    loaded: at.loaded,
    sum_ms: took,
    ms: Date.now() - started,
    names: checked.length,
    unsaid_count: checked.filter((r) => r.said === 0).length,
    unsaid: checked
      .filter((r) => r.said === 0)
      .slice(0, 130)
      .map(line),
    said_top: checked
      .filter((r) => r.said !== 0)
      .slice(0, 25)
      .map(line),
  });
});

/** Published (site/published-data.ts): how many are out, how many have been
 *  counted and sent, and the most viewed. The email's readers are left out. */
app.get("/published", async (c) => {
  const { publishedData, viewsOf } = await import("../site/published-data.ts");
  const started = Date.now();
  const d = await publishedData(c.env, null);
  const kind = (k: "piece" | "clip") => d.items.filter((o) => o.kind === k);
  const top = (k: "piece" | "clip") =>
    [...kind(k)]
      .sort((x, y) => viewsOf(y) - viewsOf(x))
      .slice(0, 5)
      .map((o) => ({
        title: o.title,
        views: viewsOf(o),
        site: o.site,
        seen: o.seen,
        sent: o.sent,
      }));
  const count = (k: "piece" | "clip") => ({
    all: kind(k).length,
    opened: kind(k).filter((o) => o.site).length,
    sent: kind(k).filter((o) => o.sent.length).length,
    top: top(k),
  });
  return c.json({
    ms: Date.now() - started,
    clips_read: d.clips,
    counted: d.counted,
    visitors: d.traffic && [d.traffic.totals.users, d.traffic.before.users],
    pieces: count("piece"),
    clips: count("clip"),
  });
});

/** Admin's add-ons (src/addons/): which are off and what each one says it
 *  has. Accounts and readers are left out. Read-only. */
app.get("/add-ons", async (c) => {
  const { ADD_ONS, works } = await import("../addons/list.ts");
  const { addOnsOff } = await import("../addons/state.ts");
  const { addOnsNow } = await import("../addons/now.ts");
  const { resolveOperatorId } = await import("../public/data.ts");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const started = Date.now();
  const off = userId ? await addOnsOff(c.env, userId) : new Set<string>();
  const now = await addOnsNow(c.env, userId);
  return c.json({
    ms: Date.now() - started,
    addOns: ADD_ONS.map((a) => ({
      id: a.id,
      on: !off.has(a.id),
      works: works(a.id, off),
      read: !!now[a.id],
      ...(a.id === "social" || a.id === "email" ? {} : { line: now[a.id]?.line }),
    })),
  });
});

/** What names would bring to a story before it has them: `n` is
 *  "name~as spoken~as paid", several apart by "|". Public records only. */
app.get("/story/names", async (c) => {
  const { paidTo, saidInHouse, saidOnVideo } = await import("../story/find.ts");
  const names = (c.req.query("n") ?? "").split("|").filter(Boolean).slice(0, 24);
  const after = c.req.query("after") ?? "2026-12-01";
  const out = [];
  for (const line of names) {
    const [name = "", said, paid] = line.split("~");
    const n = {
      name,
      ...(said === undefined ? {} : { said }),
      ...(paid === undefined ? {} : { paid }),
    };
    const [m, h, v] = await Promise.all([
      paidTo(c.env, [n]).catch(() => null),
      saidInHouse(c.env, [n], after, 3).catch(() => null),
      saidOnVideo(c.env, [n], after).catch(() => null),
    ]);
    out.push({
      name: line,
      money: m && [
        m.count,
        m.total,
        ...m.rows.slice(0, 6).map((r) => `${r.recipient}: ${r.value}`),
      ],
      house: h && [h.count, h.since, ...h.rows.map((r) => `${r.day} ${r.subject}`)],
      video: v && [
        v.count,
        v.since,
        ...v.rows.slice(0, 3).map((r) => `${r.day} ${r.source}: ${r.text.slice(0, 110)}`),
      ],
    });
  }
  return c.json(out);
});

/** A story's page (src/story/): what each part holds and how long it took.
 *  Public records and counts only, never a chat's title. Read-only. */
app.get("/story", async (c) => {
  const { storyDesk } = await import("../story/view.ts");
  const { followed } = await import("../story/own.ts");
  const { waitsOnDocument } = await import("../write/check.ts");
  const { resolveOperatorId } = await import("../public/data.ts");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const story = await followed(c.env, userId, c.req.query("slug") ?? "");
  if (!story) return c.json({ error: "no such story with a page" }, 404);
  const started = Date.now();
  const d = await storyDesk(c.env, userId, story);
  return c.json({
    slug: story.slug,
    ms: Date.now() - started,
    names: d.names.map((x) => x.name),
    kept: d.kept.length,
    chats: d.work.length,
    // How far each got, in numbers: never a title or a word of it.
    work: await Promise.all(
      d.work.slice(0, 10).map(async (w) => {
        const { pieceState } = await import("../chat/piece.ts");
        const { chatStore } = await import("../chat/store.ts");
        const chat = userId ? await chatStore(c.env, userId).get(w.id) : null;
        const p = userId && chat ? await pieceState(c.env, userId, chat).catch(() => null) : null;
        return {
          kind: w.kind,
          // The draft's number and whether its report was kept: no words.
          draft: p?.draft.id ?? null,
          kept: Boolean(p?.draft.meta.savedAs),
          working: w.working,
          chars: p?.draft.body.length ?? 0,
          stopped: p?.stopped ?? false,
          problems: p?.problems.length ?? 0,
          waitsOnDocument: p?.problems.filter(waitsOnDocument).length ?? 0,
          replies: p?.items.filter((i) => i.who !== "you").length ?? 0,
          cents: Math.round((chat?.cents ?? 0) + (p?.draft.usage.cents ?? 0)),
        };
      }),
    ),
    last: d.last,
    pieces: d.pieces.length,
    reports: d.reports.map((r) => r.id),
    statements: d.statements,
    money: d.money && {
      count: d.money.count,
      total: d.money.total,
      first: d.money.rows.slice(0, 40).map((r) => `${r.recipient}: ${r.value} (${r.start})`),
    },
    house: d.house && { count: d.house.count, since: d.house.since, newest: d.house.rows[0]?.day },
    video: d.video && {
      count: d.video.count,
      more: d.video.more,
      recordings: d.video.recordings,
      since: d.video.since,
      cut: d.video.rows.filter((h) => h.clip).length,
      newest: d.video.rows.slice(0, 12).map((h) => `${h.day} ${h.source}: ${h.text.slice(0, 140)}`),
    },
    clips: d.clips && { count: d.clips.length, live: d.clips.filter((x) => x.public).length },
    cutting: d.cutting.map((j) => j.status),
    recorded: d.recorded.length,
    cards: d.cards.length,
  });
});

/** Stories, Making (src/story/making.ts): how many of each kind and how long
 *  it took. Counts only, never a title. Read-only. */
app.get("/making", async (c) => {
  const { isResting, making, makingMore } = await import("../story/making.ts");
  const { resolveOperatorId } = await import("../public/data.ts");
  const started = Date.now();
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [list, more] = await Promise.all([making(c.env, userId), makingMore(c.env)]);
  const kinds: Record<string, number> = {};
  for (const m of list) kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
  return c.json({
    ms: Date.now() - started,
    kinds,
    ready: list.filter((m) => m.yours && !m.untouched).length,
    untouched: list.filter((m) => m.untouched).length,
    onHome: list.filter((m) => !m.untouched && !isResting(m)).length,
    ideas: more.ideas,
    practised: !!more.practised,
  });
});

/** Admin's one search (src/find/all.ts): how many each part finds and how
 *  long it took, with the first few public results. Counts only for his own
 *  work, never a chat's title. Read-only. */
app.get("/find", async (c) => {
  const { PARTS, searchAll, yoursCount } = await import("../find/all.ts");
  const q = (c.req.query("q") ?? "").slice(0, 200);
  const only = PARTS.find((p) => p === c.req.query("in"));
  const started = Date.now();
  const { d1Facts } = await import("../write/facts.ts");
  const { resolveOperatorId } = await import("../public/data.ts");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const facts = userId ? d1Facts(c.env, userId) : null;
  const f = await searchAll(c.env, null, q, only);
  return c.json({
    q,
    facts: facts && {
      all: await facts.count(),
      found: (await facts.search(q).catch(() => [])).length,
      about: (await facts.about(q).catch(() => [])).length,
    },
    ms: Date.now() - started,
    money: f.money && {
      count: f.money.count,
      total: f.money.total,
      first: f.money.rows.slice(0, 4).map((r) => `${r.recipient}: ${r.value}`),
    },
    house: f.house && {
      count: f.house.length,
      first: f.house.slice(0, 4).map((h) => `${h.day} ${h.name}`),
    },
    video: f.video && {
      count: f.video.length,
      cut: f.video.filter((h) => h.clip).length,
      first: f.video.slice(0, 4).map((h) => `${h.day} ${h.source} ${h.speaker}`),
    },
    yours: f.yours && {
      count: yoursCount(f.yours),
      clips: f.yours.clips.length,
      pieces: f.yours.pieces.length,
      passages: f.yours.passages.length,
    },
  });
});

/** The Records desk, as a probe can read it (2026-12-22): what is loaded,
 *  and the first rows of a search asked the way the page asks it. Public
 *  government records only. Read-only. */
app.get("/records", async (c) => {
  const store = await import("../records/store.ts");
  const { askOf } = await import("../site/pages/records.ts");
  const at = await store.loaded(c.env);
  if (!at) return c.json({ loaded: null, bound: !!c.env.RECORDS });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const ask = askOf((k) => c.req.query(k), today);
  const started = Date.now();
  try {
    const found = await store.search(c.env, at, ask);
    return c.json({
      loaded: at,
      ask,
      ms: Date.now() - started,
      count: found.count,
      total: found.total,
      rows: found.rows.slice(0, 8).map((r) => ({
        org: r.org,
        ref: r.ref,
        recipient: r.recipient,
        title: r.title,
        value: r.value,
        start: r.start,
      })),
    });
  } catch (e) {
    return c.json({ loaded: at, ask, error: (e as Error).message }, 500);
  }
});

/** The cards made from records: what each says. Read-only. */
app.get("/records/cards", async (c) => {
  const { listCards } = await import("../records/cards.ts");
  const cards = await listCards(c.env.DB);
  return c.json(
    cards.map((k) => ({
      org: k.org,
      ref: k.ref,
      recipient: k.record.recipient,
      value: k.record.value,
      context: k.context,
      piece: k.piece,
      updated: k.updatedAt,
    })),
  );
});

/** Make or change a record's card: {org, ref, context, piece}. The same
 *  checks as the page's form. The card waits in Admin; nothing is posted. */
app.post("/records/card", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const org = String(body.org ?? "").slice(0, 40);
  const ref = String(body.ref ?? "").slice(0, 120);
  const context = String(body.context ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const piece = String(body.piece ?? "").trim();
  const store = await import("../records/store.ts");
  const cards = await import("../records/cards.ts");
  const at = await store.loaded(c.env);
  const r = at ? await store.record(c.env, at, org, ref).catch(() => null) : null;
  if (!r) return c.json({ error: "That record is not in the file." }, 404);
  const problem = cards.cardProblem(context, piece);
  if (problem) return c.json({ error: problem }, 400);
  const card = await cards.saveCard(c.env.DB, r, context, piece);
  return c.json({
    saved: !!card,
    org,
    ref,
    context: card?.context ?? "",
    piece: card?.piece ?? "",
  });
});

/** The workspace's conversations, newest first: id, kind, title, spend.
 *  Read-only; no text. */
app.get("/write/list", async (c) => {
  const { d1Drafts } = await import("../write/drafts.ts");
  const drafts = await d1Drafts(c.env, c.get("user_id")).list();
  return c.json(
    drafts.slice(0, Math.min(40, Number(c.req.query("limit")) || 15)).map((d) => ({
      id: d.id,
      kind: d.kind,
      title: d.meta.title ?? null,
      mode: d.meta.mode ?? null,
      created: d.createdAt,
      updated: d.updatedAt,
      dollars: Math.round(d.usage.cents) / 100,
      status: d.status,
      stopAt: d.meta.stopAt ?? null,
      closed: d.meta.closed ?? null,
    })),
  );
});

/** One conversation, to take it over elsewhere: its body, its notes, and
 *  what Chris typed (which names any upload he attached). Read-only. */
app.get("/write/draft", async (c) => {
  const { d1Drafts } = await import("../write/drafts.ts");
  const { d1Notes } = await import("../write/notes.ts");
  const userId = c.get("user_id");
  const id = c.req.query("id") ?? "";
  const store = d1Drafts(c.env, userId);
  const d = await store.get(id).catch(() => null);
  if (!d) return c.json({ error: "no such draft" }, 404);
  const msgs = await store.messages(id).catch(() => []);
  const said: string[] = [];
  for (const m of msgs) {
    if (m.role !== "user") continue;
    const blocks = typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content;
    for (const b of blocks as Array<{ type: string; text?: string }>)
      if (b.type === "text" && b.text) said.push(b.text.slice(0, 4000));
  }
  const notes = await d1Notes(c.env, userId)
    .list(id)
    .catch(() => []);
  const { frame: _frame, ...rest } = d as unknown as Record<string, unknown>;
  return c.json({ draft: rest, said, notes });
});

/** Stop a running turn (as the workspace's Stop does); with &close=1 also
 *  take the conversation off Admin's list. */
app.post("/write/stop", async (c) => {
  const { d1Drafts } = await import("../write/drafts.ts");
  const store = d1Drafts(c.env, c.get("user_id"));
  const id = c.req.query("id") ?? "";
  const d = await store.get(id).catch(() => null);
  if (!d) return c.json({ error: "no such draft" }, 404);
  const at = new Date().toISOString();
  const meta = { ...d.meta, stopAt: at, ...(c.req.query("close") === "1" ? { closed: at } : {}) };
  await store.save(id, { meta });
  return c.json({ ok: true, id, stopAt: at, closed: meta.closed ?? null });
});

/** An upload's own text, to work it elsewhere. Read-only. */
app.get("/upload/text", async (c) => {
  const row = await one<{
    id: string;
    slug: string;
    title: string;
    status: string;
    body_md: string | null;
  }>(
    c.env.DB,
    "SELECT id, slug, title, publication_status AS status, body_md FROM pieces WHERE (id = ? OR slug = ?) AND user_id = ?",
    [c.req.query("id") ?? "", c.req.query("id") ?? "", c.get("user_id")],
  );
  return row ? c.json(row) : c.json({ error: "no such upload" }, 404);
});

/** Remove an upload as Admin's Remove does (graph first, then the row).
 *  Dry run unless &execute=1. */
app.post("/upload/remove", async (c) => {
  const userId = c.get("user_id");
  const id = c.req.query("id") ?? "";
  const row = await one<{ id: string; slug: string; title: string; status: string }>(
    c.env.DB,
    "SELECT id, slug, title, publication_status AS status FROM pieces WHERE (id = ? OR slug = ?) AND user_id = ?",
    [id, id, userId],
  );
  if (!row) return c.json({ error: "no such upload" }, 404);
  if (c.req.query("execute") !== "1") return c.json({ dryRun: true, would_remove: row });
  const { purgeTypedGraphForPiece } = await import("../graph/lib/digestion-typed.ts");
  const { invalidateUploads } = await import("../site/uploads.ts");
  await purgeTypedGraphForPiece(c.env, userId, row.id);
  await run(c.env.DB, "DELETE FROM pieces WHERE id = ? AND user_id = ?", [row.id, userId]);
  invalidateUploads();
  return c.json({ removed: row });
});

export default app;
