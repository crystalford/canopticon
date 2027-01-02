import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import { libraryItems } from "../src/site/content/store";
import { NEEDS_NO_LISTS } from "../src/site/routes";
import { invalidateUploads, refreshUploads } from "../src/site/uploads";

// The Library a reader is shown, read behind them (2027-01-01).
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;

function site() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec("PRAGMA foreign_keys = OFF");
  const need = (
    db.prepare("PRAGMA table_info(users)").all() as Array<{
      name: string;
      notnull: number;
      dflt_value: unknown;
    }>
  ).filter((c) => c.name === "id" || (c.notnull && c.dflt_value === null));
  db.prepare(
    `INSERT INTO users (${need.map((c) => c.name).join(", ")}) VALUES (${need.map(() => "?").join(", ")})`,
  ).run(...need.map((c) => (c.name === "id" ? "u1" : "operator")));
  const asked: string[] = [];
  const d1 = sqliteD1(db) as D1Database;
  const spied = {
    ...d1,
    prepare: (q: string) => {
      asked.push(q);
      return d1.prepare(q);
    },
  } as D1Database;
  const put = (slug: string, body: string) =>
    db
      .prepare(
        `INSERT OR REPLACE INTO pieces (id, user_id, slug, title, kind, publication_status, body_md, metadata, published_at, created_at, updated_at)
         VALUES (?, 'u1', ?, ?, 'research-report', 'published', ?, '{"ingested_from":"feed-upload"}', '2026-12-30T00:00:00Z', '2026-12-30', '2026-12-30')`,
      )
      .run(slug, slug, `The ${slug} report`, body);
  const texts = () => asked.filter((q) => /SELECT slug, body_md FROM pieces/.test(q)).length;
  return { env: { DB: spied } as unknown as Env, put, texts };
}
const shown = (slug: string) => libraryItems().some((r) => r.route === `/p/${slug}`);

describe("the lists every page shows", () => {
  afterEach(() => {
    vi.useRealTimers();
    invalidateUploads();
  });

  it("are read again behind a reader, who is not kept waiting", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T12:00:00Z") });
    const s = site();
    s.put("first-lists", "A paragraph long enough to be the line under the title of this one.");
    await refreshUploads(s.env, true);
    expect(shown("first-lists")).toBe(true);
    expect(s.texts()).toBe(1);

    // A minute on, nothing has changed: looked at, and no text read.
    vi.setSystemTime(new Date("2027-01-01T12:02:00Z"));
    const behind: Array<Promise<unknown>> = [];
    const later = { waitUntil: (p: Promise<unknown>) => void behind.push(p) };
    await refreshUploads(s.env, false, later);
    expect(behind).toHaveLength(1);
    await Promise.all(behind);
    expect(s.texts()).toBe(1);

    // Something new is there for the next one.
    s.put("second-lists", "Another paragraph long enough to be the line under its title here.");
    vi.setSystemTime(new Date("2027-01-01T12:04:00Z"));
    await refreshUploads(s.env, false, later);
    await Promise.all(behind);
    expect(shown("second-lists")).toBe(true);
    expect(s.texts()).toBe(2);

    // Left alone for an hour, the next reader waits for today's.
    s.put("third-lists", "A third paragraph long enough to be the line under the title of it.");
    vi.setSystemTime(new Date("2027-01-01T13:30:00Z"));
    behind.length = 0;
    await refreshUploads(s.env, false, later);
    expect(behind).toHaveLength(0);
    expect(shown("third-lists")).toBe(true);
  });

  it("are not read for a file, the downloader or a proposal's demo", () => {
    for (const p of [
      "/site.css",
      "/say.js",
      "/fetcher/work",
      "/proposals/your-tax-line-by-line/demo",
      "/clips/0123456789abcdef.jpg",
      "/clips/0123456789abcdef-v.mp4",
      "/admin/say/0123456789abcdef/state",
    ])
      expect(NEEDS_NO_LISTS.test(p), p).toBe(true);
    for (const p of [
      "/",
      "/library",
      "/p/a-report",
      "/articles/one",
      "/proposals/your-tax-line-by-line",
      "/clips/0123456789abcdef",
      "/admin/say/0123456789abcdef",
      "/sitemap.xml",
    ])
      expect(NEEDS_NO_LISTS.test(p), p).toBe(false);
  });
});
