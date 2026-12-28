// A recorded commentary's job makes its video. From 21 to 25 December 2026 it
// fell through to the job that draws still pictures and failed with "No such
// shot." (src/clips/jobs.ts).
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { type JobKind, enqueue, runJobs } from "../src/clips/jobs";
import type { Env } from "../src/env";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;

describe("each kind of recording's job", () => {
  it("goes to the code that makes it", async () => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(DIR)
      .filter((f) => /^\d{4}_.*\.sql$/.test(f))
      .sort())
      db.exec(readFileSync(DIR + f, "utf8"));
    const env = { DB: sqliteD1(db) } as unknown as Env;
    const lineOf = async (kind: JobKind) => {
      const { id } = await enqueue(env, kind, "a".repeat(16), kind);
      await runJobs(env);
      return db.prepare("SELECT line FROM admin_jobs WHERE id = ?").get(id).line;
    };
    expect(await lineOf("commentary")).toBe("Nothing recorded.");
    expect(await lineOf("practice")).toBe("Nothing recorded.");
    expect(await lineOf("picture")).toBe("No line was given for the picture.");
  });
});
