// A D1 database for tests and the seeded test copy, backed by Node's own
// SQLite, so the Records desk's real SQL runs (full-text search included)
// against real rows. Only what src/records/store.ts uses: prepare, bind,
// all, first, run, batch.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import type { D1Database } from "@cloudflare/workers-types";

// Node's own SQLite, loaded with require: the test runner's bundler does not
// yet know "node:sqlite" as a built-in when it is imported.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};

export function sqliteD1(db: Sqlite): D1Database {
  const statement = (sql: string, binds: unknown[] = []) => ({
    bind: (...b: unknown[]) => statement(sql, b),
    all: async () => ({
      results: db
        .prepare(sql)
        .all(...(binds as never[]))
        .map((r) => ({ ...r })),
      success: true,
      meta: {},
    }),
    first: async () => {
      const r = db.prepare(sql).get(...(binds as never[]));
      return r ? { ...r } : null;
    },
    run: async () => {
      const r = db.prepare(sql).run(...(binds as never[]));
      return { success: true, meta: { changes: Number(r.changes) } };
    },
  });
  return {
    prepare: (sql: string) => statement(sql),
    batch: async (list: Array<{ all: () => Promise<unknown> }>) =>
      Promise.all(list.map((s) => s.all())),
    exec: async (sql: string) => {
      db.exec(sql);
      return { count: 0, duration: 0 };
    },
  } as unknown as D1Database;
}

/** A database with every .sql file of a directory run in name order: what
 *  the loader's import does. */
export function loadSqlDir(dir: string): Sqlite {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(dir).sort()) {
    if (f.endsWith(".sql")) db.exec(readFileSync(join(dir, f), "utf8"));
  }
  return db;
}
