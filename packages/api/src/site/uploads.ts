// Published Admin uploads, as library rows — the D1 half of the public list.
//
// The content store is the record as the handoff delivered it; everything
// published from Admin since lives in D1 (`pieces`, own uploads only, via
// OWN_UPLOADS_SQL). This reads those rows into the same LibraryItem shape and
// hands them to the store (setUploadedRows), at most once a minute per
// isolate, so a page view does not cost a query and a fresh publish shows up
// within the minute — or at once in the isolate that published it, which
// calls invalidateUploads().

import { OWN_UPLOADS_SQL } from "../admin/runtime";
import { liveEdits } from "../chat/store";
import type { Env } from "../env";
import { subjectVocabulary } from "../graph/lib/crosslinks";
import { all } from "../lib/d1";
import { resolveOperatorId } from "../public/data";
import { publicStories } from "../story/own";
import { publicReports } from "../story/research";
import { piecesOfStories } from "../story/store";
import { d1Entries, entryOverlay } from "../write/entries";
import { liveArticles } from "../write/publish";
import { d1Reads } from "../write/read";
import {
  type LibraryItem,
  citedUrls,
  conceptsNamedIn,
  fieldOf,
  setGraphLabels,
  setProjectReports,
  setPublishedArticles,
  setRecordEntries,
  setShownReads,
  setStartedStories,
  setStoryPieces,
  setUploadedConcepts,
  setUploadedRows,
  setUploadedSources,
  setUploadedTexts,
  tagsOfTopic,
} from "./content/store";
import { setSiteEdits } from "./edits";
import { plain } from "./md";
import { shortDate } from "./theme";

const TTL_MS = 60_000;
let fetchedAt = 0;
let inflight: Promise<void> | null = null;
/** Whether a list has been read into this isolate at least once. */
let loaded = false;
/** Counts reads started, so a read ends only its own claim on `inflight`. */
let reads = 0;
/** Bumped by invalidateUploads(): a read that started before it is stale. */
let generation = 0;

export function invalidateUploads(): void {
  fetchedAt = 0;
  generation++;
  inflight = null;
}

const KIND: Record<string, LibraryItem["kind"]> = {
  research: "Research",
  paper: "Paper",
  // An uploaded article is the author's own writing, arguing a case.
  article: "Essay",
};

/** The first prose paragraph, for the row's dek. */
function firstParagraph(md: string): string {
  for (const block of md.split(/\n\s*\n/)) {
    const b = block.trim();
    if (!b || /^(#|\||>|-{3,}|\*\*\*)/.test(b)) continue;
    const t = plain(b);
    if (t.length > 40) return t.length > 240 ? `${t.slice(0, 239).trimEnd()}…` : t;
  }
  return "";
}

export async function refreshUploads(env: Env, force = false): Promise<void> {
  if (force) invalidateUploads();
  if (Date.now() - fetchedAt < TTL_MS) return;
  // Another request is already reading. Workers kill a request that awaits a
  // promise another request started once that request ends (2026-12-11: 50
  // "promise was created by a request that has since ended" errors in a
  // day, pages and /styles.css alike), so a page with a list in hand serves
  // it, and one without reads for itself.
  if (inflight && loaded) return;
  const started = generation;
  const run = ++reads;
  const mine: Promise<void> = (async () => {
    try {
      const userId = await resolveOperatorId(env.DB);
      if (!userId) return;
      const rows = await all<{
        slug: string;
        title: string;
        body_md: string | null;
        published_at: string | null;
        metadata: string | null;
        full_md: string | null;
      }>(
        env.DB,
        `SELECT slug, title, substr(body_md, 1, 4000) AS body_md, body_md AS full_md, published_at, metadata, length(body_md) AS chars
           FROM pieces
          WHERE user_id = ? AND publication_status IN ('published', 'canonical') AND ${OWN_UPLOADS_SQL}
          ORDER BY published_at DESC LIMIT 500`,
        [userId],
      );
      setUploadedRows(
        rows.map((r) => {
          let meta: { sorted_as?: string; library_topic?: string; topic?: string } = {};
          try {
            meta = JSON.parse(r.metadata ?? "{}");
          } catch {
            // Unreadable metadata files the row as research under Other.
          }
          const date = (r.published_at ?? "").slice(0, 10);
          const chars = (r as unknown as { chars?: number }).chars ?? (r.body_md ?? "").length;
          return {
            route: `/p/${r.slug}`,
            doc: r.slug,
            kind: KIND[meta.sorted_as ?? ""] ?? "Research",
            // Stored before the fields were named, it may be an old topic:
            // read as its field, with its tags (content/fields.json).
            topic: fieldOf(meta.library_topic ?? "Other"),
            ...(tagsOfTopic(meta.library_topic ?? "").length
              ? { tags: tagsOfTopic(meta.library_topic ?? "") }
              : {}),
            date,
            dateLabel: date ? shortDate(date) : "",
            title: r.title,
            dek: firstParagraph(r.body_md ?? ""),
            stat: `${Math.max(1, Math.round(chars / 1000))}k characters`,
            min: Math.max(1, Math.round(chars / 1500)),
          };
        }),
      );
      // The pages each one cites, for "Shares sources with".
      setUploadedSources(new Map(rows.map((r) => [r.slug, citedUrls(r.full_md ?? "")])));
      // Articles published from the workspace join the same way.
      setPublishedArticles(await liveArticles(env, userId));
      // So do the concepts, open problems and figures added from it.
      setRecordEntries(await entryOverlay(env, await d1Entries(env, userId).added()));
      // And what reads found, where the author put it on the page.
      setShownReads(await d1Reads(env, userId).shownAll());
      // The subjects documents share, from the typed graph (no model), and
      // the concepts each upload names — the links inside a document's text.
      setGraphLabels(await subjectVocabulary(env.DB, userId));
      setUploadedTexts(new Map(rows.map((r) => [r.slug, r.full_md ?? ""])));
      setUploadedConcepts(
        new Map(rows.map((r) => [r.slug, conceptsNamedIn(r.full_md ?? "").map((t) => t.id)])),
      );
      // What the author changed from Admin's chat: the lead, a title, a photograph.
      setSiteEdits(await liveEdits(env, userId));
      // Pieces written from a story's page belong to that story.
      const written = await piecesOfStories(env, userId).catch(() => null);
      if (written) setStoryPieces(written);
      // The stories started in Admin that are on the site.
      const begun = await publicStories(env, userId).catch(() => null);
      if (begun) setStartedStories(begun.own, begun.named, begun.cut);
      // And the published reports filed in each.
      const filed = await publicReports(env, userId).catch(() => null);
      if (filed) setProjectReports(filed);
      loaded = true;
      if (started === generation) fetchedAt = Date.now();
    } catch {
      // A failed read leaves the last good list in place; the page still serves.
    } finally {
      if (reads === run) inflight = null;
    }
  })();
  inflight = mine;
  return mine;
}
