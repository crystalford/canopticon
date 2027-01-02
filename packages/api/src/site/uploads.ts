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
  fieldOf,
  setGraphLabels,
  setProjectReports,
  setPublishedArticles,
  setRecordEntries,
  setShownReads,
  setStartedStories,
  setStoryPieces,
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

/** Something that outlives the answer to a request: a Worker's own context. */
export interface Later {
  waitUntil(p: Promise<unknown>): void;
}
/** A list this old is still shown to a reader while a newer one is read behind
 *  them; past it they wait, so an isolate left alone for an hour never shows
 *  yesterday's Library. */
export const STALE_MS = 15 * 60_000;
/** The subjects come from the typed graph, which changes only when it is run. */
const LABELS_MS = 60 * 60_000;
/** A read that has not ended by now was ended with the request that began it. */
const GIVEN_UP_MS = 30_000;
let readAt = 0;
let startedAt = 0;
let labelsAt = 0;
/** What the uploads looked like when their texts were last read, and those rows. */
let seen = "";

interface UploadRow {
  slug: string;
  title: string;
  published_at: string | null;
  updated_at: string | null;
  metadata: string | null;
  bytes: number | null;
}

/** The uploads as the store takes them, from rows and their texts. */
function takeUploads(rows: UploadRow[], texts: Map<string, string>): void {
  setUploadedRows(
    rows.map((r) => {
      let meta: { sorted_as?: string; library_topic?: string; topic?: string } = {};
      try {
        meta = JSON.parse(r.metadata ?? "{}");
      } catch {
        // Unreadable metadata files the row as research under Other.
      }
      const date = (r.published_at ?? "").slice(0, 10);
      const body = texts.get(r.slug) ?? "";
      // Counted as SQLite counts them: characters, not UTF-16 halves.
      const chars = /[\ud800-\udbff]/.test(body) ? [...body].length : body.length;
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
        dek: firstParagraph(body.slice(0, 4000)),
        stat: `${Math.max(1, Math.round(chars / 1000))}k characters`,
        min: Math.max(1, Math.round(chars / 1500)),
      };
    }),
  );
  // The pages each one cites, for "Shares sources with", and its words, for the
  // subjects and the concepts documents share.
  setUploadedSources(new Map(rows.map((r) => [r.slug, citedUrls(texts.get(r.slug) ?? "")])));
  setUploadedTexts(texts);
}

/** With `later`, a reader never waits for a list that is a little old: they are
 *  given it, and the newer one is read behind them (2027-01-01: everybody waited
 *  once a minute for a dozen queries and 4.8 MB of text, one after another). */
export async function refreshUploads(env: Env, force = false, later?: Later): Promise<void> {
  if (force) invalidateUploads();
  if (Date.now() - fetchedAt < TTL_MS) return;
  // Another request is already reading. Workers kill a request that awaits a
  // promise another request started once that request ends (2026-12-11: 50
  // "promise was created by a request that has since ended" errors in a
  // day, pages and /styles.css alike), so a page with a list in hand serves
  // it, and one without reads for itself.
  if (inflight && loaded && Date.now() - startedAt < GIVEN_UP_MS) return;
  const mine = readLists(env);
  inflight = mine;
  if (later && loaded && fetchedAt && Date.now() - readAt < STALE_MS) {
    later.waitUntil(mine);
    return;
  }
  return mine;
}

async function readLists(env: Env): Promise<void> {
  const started = generation;
  const run = ++reads;
  startedAt = Date.now();
  try {
    const userId = await resolveOperatorId(env.DB);
    if (!userId) return;
    const where = `user_id = ? AND publication_status IN ('published', 'canonical') AND ${OWN_UPLOADS_SQL}`;
    const uploads = async () => {
      // What there is, without the texts: two milliseconds. They are read again
      // only when this says one of them changed.
      const rows = await all<UploadRow>(
        env.DB,
        `SELECT slug, title, published_at, updated_at, metadata, octet_length(body_md) AS bytes
           FROM pieces WHERE ${where} ORDER BY published_at DESC LIMIT 500`,
        [userId],
      );
      const now = JSON.stringify(rows);
      if (now === seen) return null;
      const texts = await all<{ slug: string; body_md: string | null }>(
        env.DB,
        `SELECT slug, body_md FROM pieces WHERE ${where} ORDER BY published_at DESC LIMIT 500`,
        [userId],
      );
      return { now, rows, texts: new Map(texts.map((r) => [r.slug, r.body_md ?? ""])) };
    };
    const labelsOld = Date.now() - labelsAt > LABELS_MS;
    // All at once: each is a journey to the database and back.
    const [ups, articles, entries, shown, labels, edits, written, begun, filed] = await Promise.all(
      [
        uploads(),
        liveArticles(env, userId),
        d1Entries(env, userId)
          .added()
          .then((x) => entryOverlay(env, x)),
        d1Reads(env, userId).shownAll(),
        labelsOld ? subjectVocabulary(env.DB, userId) : null,
        liveEdits(env, userId),
        piecesOfStories(env, userId).catch(() => null),
        publicStories(env, userId).catch(() => null),
        publicReports(env, userId).catch(() => null),
      ],
    );
    // Something was published while this was being read: a newer read has it.
    if (started !== generation && loaded) return;
    if (ups) {
      takeUploads(ups.rows, ups.texts);
      seen = ups.now;
    }
    // Articles published from the workspace join the same way.
    setPublishedArticles(articles);
    // So do the concepts, open problems and figures added from it.
    setRecordEntries(entries);
    // And what reads found, where the author put it on the page.
    setShownReads(shown);
    // The subjects documents share, from the typed graph (no model): the links
    // inside a document's text.
    if (labels) {
      setGraphLabels(labels);
      // None read is a failed read: asked again next time.
      if (labels.length) labelsAt = Date.now();
    }
    // What the author changed from Admin's chat: the lead, a title, a photograph.
    setSiteEdits(edits);
    // Pieces written from a story's page belong to that story.
    if (written) setStoryPieces(written);
    // The stories started in Admin that are on the site.
    if (begun) setStartedStories(begun.own, begun.named, begun.cut);
    // And the published reports filed in each.
    if (filed) setProjectReports(filed);
    loaded = true;
    readAt = Date.now();
    if (started === generation) fetchedAt = Date.now();
  } catch {
    // A failed read leaves the last good list in place; the page still serves.
  } finally {
    if (reads === run) inflight = null;
  }
}
