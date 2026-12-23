// The seeded test copy's Records database: the 233 real rows of
// scripts/records/sample-grants.csv, built and loaded exactly as the loader
// does it, so the desk can be photographed with real records.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { D1Database } from "@cloudflare/workers-types";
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
