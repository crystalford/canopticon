// Keeping a finished research report: it goes to his uploads the same way any
// file does and waits there for Publish. It leaves only when every quotation
// is found in the pages that were read.

import { OWN_UPLOADS_SQL } from "../admin/runtime";
import type { Env } from "../env";
import { purgeTypedGraphForPiece } from "../graph/lib/digestion-typed";
import { one, run } from "../lib/d1";
import { createAndExtract } from "../operator/routes/upload";
import { invalidateUploads } from "../site/uploads";
import { slugify } from "./article";
import { d1Drafts } from "./drafts";
import { methodNote } from "./method";
import { d1Notes } from "./notes";
import { articleTopics } from "./publish";
import { checkReport, d1Sources, reportFile, reportProblems } from "./research";

export type Kept = { ok: true; slug: string; done: string } | { ok: false; problems: string[] };

/** Null when there is no such report. */
export async function keepReport(env: Env, userId: string, id: string): Promise<Kept | null> {
  const store = d1Drafts(env, userId);
  const d = await store.get(id);
  if (!d || d.kind !== "research") return null;
  const pages = await d1Sources(env, userId).texts(id);
  const check = checkReport(d.body, pages);
  const problems = reportProblems(d, check, articleTopics());
  if (problems.length) return { ok: false, problems };
  // Saved before under the same title: the same report, revised.
  const prior =
    d.meta.savedAs && d.meta.savedTitle && d.meta.savedTitle === d.meta.title
      ? await one<{ id: string; publication_status: string }>(
          env.DB,
          `SELECT id, publication_status FROM pieces WHERE slug = ? AND user_id = ? AND ${OWN_UPLOADS_SQL}`,
          [d.meta.savedAs, userId],
        ).catch(() => null)
      : null;
  // How it was researched, in counts code made (write/method.ts).
  const notes = await d1Notes(env, userId)
    .list(id)
    .catch(() => []);
  const method = methodNote(d, notes, pages, { total: check.total, failed: check.failed.length });
  const bytes = new TextEncoder().encode(reportFile(d, method));
  const p = await createAndExtract(
    env,
    userId,
    bytes,
    `${slugify(d.meta.title ?? "research")}.md`,
    "text/markdown",
    bytes.length,
    {
      hold: true,
      extraMetadata: { origin: "workspace-research", draft_id: id, pages_read: pages.length },
    },
  );
  let done = "Saved to Admin. It waits there for Publish.";
  if (p.duplicate) done = "Already in Admin, unchanged.";
  else if (prior && prior.id !== p.pieceId && prior.publication_status !== "published") {
    // The same report, revised: the new copy replaces the one still waiting
    // (Admin's Remove: the graph first, then the row).
    await purgeTypedGraphForPiece(env, userId, prior.id);
    await run(env.DB, "DELETE FROM pieces WHERE id = ? AND user_id = ?", [prior.id, userId]);
    done = "Updated in Admin. It waits there for Publish.";
  } else if (prior)
    done =
      "The earlier version is already published, so this one was saved as a new document in Admin. It waits there for Publish.";
  else if (d.meta.savedAs)
    done =
      "Saved to Admin as a new document; the earlier report stays there too. It waits there for Publish.";
  await store.save(id, { meta: { ...d.meta, savedAs: p.slug, savedTitle: d.meta.title ?? "" } });
  invalidateUploads();
  return { ok: true, slug: p.slug, done };
}
