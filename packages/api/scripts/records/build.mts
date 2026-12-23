// Turns the government's grants and contributions file into the SQL files
// the records database imports (src/records/shape.ts says why).
//
//   pnpm tsx scripts/records/build.mts <grants.csv> <outDir> <slot: a|b>
//
// Reads the CSV as a stream, keeps each row's fields in a working SQLite file
// beside the output, folds each agreement's amendments into one record, and
// writes 000-schema.sql, numbered data files of about 150 MB, and
// 999-finish.sql. .github/workflows/records-load.yml runs it and imports the
// files in order.

import { createReadStream, createWriteStream, mkdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import {
  type GrantRecord,
  type Slot,
  type Version,
  csvReader,
  finishSql,
  fold,
  inserter,
  schemaSql,
  versionOf,
} from "../../src/records/shape";

// Node's own SQLite, loaded with require: the test runner's bundler does not
// yet know "node:sqlite" as a built-in when it is imported.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};

export interface BuildResult {
  sourceRows: number;
  rows: number;
  files: string[];
}

/** How much SQL one data file holds before the next is started. */
const FILE_MAX = 150_000_000;

export async function build(
  csvPath: string,
  outDir: string,
  slot: Slot,
  opts: { fileMax?: number; loaded?: string; quiet?: boolean } = {},
): Promise<BuildResult> {
  mkdirSync(outDir, { recursive: true });
  const workPath = join(outDir, "work.sqlite");
  rmSync(workPath, { force: true });
  const work = new DatabaseSync(workPath);
  work.exec("PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;");
  work.exec("CREATE TABLE v (org TEXT, ref TEXT, amendment INTEGER, n INTEGER, body TEXT)");
  const put = work.prepare("INSERT INTO v VALUES (?, ?, ?, ?, ?)");

  // 1. Every row of the file into the working table.
  let sourceRows = 0;
  work.exec("BEGIN");
  const reader = csvReader((raw) => {
    const version = versionOf(raw);
    sourceRows += 1;
    // A row with no reference number cannot be matched to its amendments:
    // it stands as its own record.
    put.run(
      version.org,
      version.ref || `#${sourceRows}`,
      version.amendment,
      sourceRows,
      JSON.stringify(version),
    );
    if (sourceRows % 50_000 === 0) {
      work.exec("COMMIT; BEGIN");
      if (!opts.quiet) console.log(`read ${sourceRows.toLocaleString("en-CA")} rows`);
    }
  });
  const stream = createReadStream(csvPath, { encoding: "utf8", highWaterMark: 1 << 20 });
  for await (const chunk of stream) reader.push(chunk as string);
  reader.end();
  work.exec("COMMIT");
  work.exec("CREATE INDEX v_key ON v (org, ref, amendment, n)");

  // 2. One record per agreement, written as SQL.
  const files: string[] = [];
  const writeFile = async (name: string, statements: string[]) => {
    const out = createWriteStream(join(outDir, name));
    for (const s of statements) out.write(`${s};\n`);
    await new Promise<void>((done) => out.end(done));
    files.push(name);
  };
  await writeFile("000-schema.sql", schemaSql(slot));

  const fileMax = opts.fileMax ?? FILE_MAX;
  let part = 0;
  let out: ReturnType<typeof createWriteStream> | null = null;
  let written = 0;
  const open = () => {
    part += 1;
    const name = `${String(part).padStart(3, "0")}-data.sql`;
    out = createWriteStream(join(outDir, name));
    files.push(name);
    written = 0;
  };
  const close = async () => {
    const o = out;
    out = null;
    if (o) await new Promise<void>((done) => o.end(done));
  };
  let ins = inserter(slot, (s) => {
    out?.write(`${s};\n`);
    written += s.length + 2;
  });
  // The inserter numbers its search-index statements by id, so one inserter
  // runs for the whole load; a file ends only after it has flushed.
  open();
  let rows = 0;
  let group: Version[] = [];
  let key = "";
  const emit = async () => {
    if (!group.length) return;
    const record: GrantRecord = fold(group);
    rows += 1;
    ins.add(rows, record);
    group = [];
    if (written > fileMax) {
      ins.end();
      await close();
      open();
    }
  };
  const each = work
    .prepare("SELECT org, ref, body FROM v ORDER BY org, ref, amendment, n")
    .iterate() as Iterable<{
    org: string;
    ref: string;
    body: string;
  }>;
  for (const row of each) {
    const k = `${row.org}\u0000${row.ref}`;
    if (k !== key) {
      await emit();
      key = k;
    }
    group.push(JSON.parse(row.body) as Version);
  }
  await emit();
  ins.end();
  await close();
  ins = null as never;

  await writeFile(
    "999-finish.sql",
    finishSql(slot, {
      rows,
      sourceRows,
      // The day in Toronto, where the author reads it.
      loaded:
        opts.loaded ?? new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }),
    }),
  );
  work.close();
  rmSync(workPath, { force: true });
  if (!opts.quiet) {
    console.log(
      `${sourceRows.toLocaleString("en-CA")} rows in the file, ${rows.toLocaleString("en-CA")} records`,
    );
    for (const f of files)
      console.log(`  ${f}  ${(statSync(join(outDir, f)).size / 1e6).toFixed(1)} MB`);
  }
  return { sourceRows, rows, files };
}

if (process.argv[1]?.endsWith("build.mts")) {
  const [csvPath, outDir, slot] = process.argv.slice(2);
  if (!csvPath || !outDir || (slot !== "a" && slot !== "b")) {
    console.error("usage: build.mts <grants.csv> <outDir> <a|b>");
    process.exit(2);
  }
  await build(csvPath, outDir, slot);
}
