// The seeded test copy's Records database: the 233 real rows of
// scripts/records/sample-grants.csv, built and loaded exactly as the loader
// does it, so the desk can be photographed with real records.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { D1Database } from "@cloudflare/workers-types";
import { loaded, record } from "../src/records/store";
import { build } from "./records/build.mts";
import { loadSqlDir, sqliteD1 } from "./records/sqlite-d1.mts";

const here = dirname(fileURLToPath(import.meta.url));

export async function fixtureRecords(): Promise<D1Database> {
  const dir = mkdtempSync(join(tmpdir(), "records-"));
  try {
    await build(join(here, "records/sample-grants.csv"), dir, "a", {
      quiet: true,
      loaded: "2026-12-22",
    });
    return sqliteD1(loadSqlDir(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** One card already made, as its row in the site's database: the record of
 *  22 December 2026 that the desk was first run on. */
export async function fixtureCardRow(db: D1Database) {
  const env = { RECORDS: db };
  const at = await loaded(env);
  const r = at ? await record(env, at, "dfatd-maecd", "064-2025-2026-Q4-0095") : null;
  if (!r) throw new Error("the sample has lost the record the card is made from");
  return {
    id: "c0ffee000001",
    org: r.org,
    ref: r.ref,
    record: JSON.stringify(r),
    context:
      "This is Canada's stake in an investment fund run by Deetken Impact, a Canadian firm. Ottawa announced it at COP30 in November 2025 as $106 million; a second record of $6 million makes up the rest.",
    piece: "",
    created_at: "2026-12-22T23:50:00.000Z",
    updated_at: "2026-12-22T23:50:00.000Z",
  };
}
