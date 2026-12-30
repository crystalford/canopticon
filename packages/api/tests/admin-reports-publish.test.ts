// A report from the inbox, against the real tables: it is in Admin's waiting
// list (on 30 December 2026 it was stored but not listed, because the list
// knew only dropped files), and publishing names the ones that go.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import { adminModel } from "../src/site/admin-data";
import { libraryItems } from "../src/site/content/store";
import { refreshUploads } from "../src/site/uploads";

vi.mock("../src/auth/middleware", async (real) => ({
  ...(await real<object>()),
  requireAuth: () => async (c: { set: (k: string, v: string) => void }, next: () => unknown) => {
    c.set("user_id", "op1");
    await next();
  },
}));
vi.mock("../src/operator/routes/upload", async (real) => ({
  ...(await real<object>()),
  createAndExtract: async () => ({ pieceId: "new", title: "New", duplicate: false }),
}));
const { default: app } = await import("../src/admin/reports");

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
let env: Env;
let db: InstanceType<typeof Sqlite>;

const add = (id: string, from: string) =>
  db
    .prepare(
      `INSERT INTO pieces (id, user_id, slug, kind, title, body_md, publication_status, metadata, created_at, updated_at)
       VALUES (?, 'op1', ?, 'research-report', ?, ?, 'working-material', ?, '2026-12-30T00:00:00Z', '2026-12-30T00:00:00Z')`,
    )
    .run(
      id,
      `report-${id}`,
      `Report ${id}`,
      `# Report ${id}\n\nWhat the record says about the subject, in enough words to be a paragraph.`,
      JSON.stringify({
        ingested_from: from,
        admin_status: "waiting",
        artifact_id: `art-${id}`,
        report_date: "2026-12-24",
        content_sha256: `sha-${id}`,
      }),
    );
const status = (id: string) =>
  db.prepare("SELECT publication_status AS s, published_at AS at FROM pieces WHERE id = ?").get(id);

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec("PRAGMA foreign_keys = OFF");
  db.prepare("INSERT INTO users (id, email) VALUES ('op1', 'op@example.com')").run();
  env = { DB: sqliteD1(db) } as unknown as Env;
  for (const id of ["a", "b"]) add(id, "claude-report");
  add("c", "record-expand");
});

const publish = (body: unknown) =>
  app.request("/reports/publish", { method: "POST", body: JSON.stringify(body) }, env as never);

describe("a report from the inbox", () => {
  it("waits in Admin beside dropped files, and a fetched page does not", async () => {
    const m = await adminModel(env, "op1");
    expect(m.waiting.map((p) => p.id).sort()).toEqual(["a", "b"]);
  });

  it("goes on the site when named, dated the day it was made, and no other does", async () => {
    const res = await publish({
      reports: [
        { artifact_id: "art-a", topic: "Health" },
        { artifact_id: "art-c" },
        { artifact_id: "" },
      ],
    });
    const said = (await res.json()) as { published: Array<{ slug: string }>; refused: string[] };
    expect(said.published.map((p) => p.slug)).toEqual(["report-a"]);
    expect(said.refused).toEqual(["art-c", ""]);
    expect(status("a")).toEqual({ s: "published", at: "2026-12-24" });
    expect(status("b")).toEqual({ s: "working-material", at: null });
    expect(status("c")).toEqual({ s: "working-material", at: null });
    await refreshUploads(env, true);
    const row = libraryItems().find((r) => r.route === "/p/report-a");
    expect(row).toMatchObject({ topic: "Health", kind: "Research", date: "2026-12-24" });
    expect(libraryItems().some((r) => r.route === "/p/report-b")).toBe(false);
  });

  it("gives its place to a corrected copy only while it waits", async () => {
    const send = (artifact_id: string) =>
      app.request(
        "/reports",
        { method: "POST", body: JSON.stringify({ text: "# Corrected", artifact_id }) },
        env as never,
      );
    await publish({ reports: [{ artifact_id: "art-b" }] });
    expect(await (await send("art-a")).json()).toMatchObject({ ok: true, replaced: 1 });
    expect(status("a")).toBeUndefined();
    expect(await (await send("art-b")).json()).toMatchObject({ ok: true, replaced: 0 });
    expect(status("b")).toMatchObject({ s: "published" });
  });

  it("publishes nothing when none is named", async () => {
    expect((await publish({})).status).toBe(400);
    expect(status("a")).toEqual({ s: "working-material", at: null });
  });
});
