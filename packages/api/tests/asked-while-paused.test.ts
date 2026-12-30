// While finding clips is paused, a video asked for by its link is still read and
// the news is not looked at (2026-12-30: a check by id asked for 13 news videos).

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";

const ran = vi.hoisted(() => [] as Array<{ only?: string; ids?: string[] }>);
vi.mock("../src/clips/watch", async (real) => ({
  ...(await real<object>()),
  runClipWatch: async (_e: unknown, o: { only?: string; ids?: string[] }) => {
    ran.push(o);
    return { ok: true, lines: ["read"] };
  },
}));
const { enqueue, runJobs } = await import("../src/clips/jobs");
const { setClipping } = await import("../src/clips/queue");
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (path: string) => Sqlite;
};

let db: Sqlite;
let env: Env;
beforeEach(() => {
  ran.length = 0;
  db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  env = { DB: sqliteD1(db), SESSION_SECRET: "s".repeat(40), LOG_LEVEL: "error" } as unknown as Env;
  const add = db.prepare(
    "INSERT INTO clip_sources (id, source, title, day, page_url) VALUES (?, ?, 't', '2026-12-30', 'https://x')",
  );
  add.run("yt:aaaaaaaaaaa", "web:A channel");
  add.run("yt:bbbbbbbbbbb", "ctv");
});
const check = async (ids: string[]) => {
  await enqueue(env, "check", null, "Reading", { args: { ids } });
  await runJobs(env);
};

it("reads only the video asked for by its link", async () => {
  await setClipping(env, false);
  await check(["yt:aaaaaaaaaaa", "yt:bbbbbbbbbbb"]);
  expect(ran.map((r) => r.only)).toEqual(["web:A channel"]);
});
it("does nothing for one from a watched channel, or for none", async () => {
  await setClipping(env, false);
  await check(["yt:bbbbbbbbbbb"]);
  await check([]);
  expect(ran).toEqual([]);
});
it("checks everything while it is on, as before", async () => {
  await check(["yt:bbbbbbbbbbb"]);
  expect(ran).toHaveLength(1);
  expect(ran[0]?.only).toBeUndefined();
});
it("keeps one where nobody talks for its pictures", async () => {
  const { keepTranscribed } = await import("../src/clips/watch");
  const row = (id: string) =>
    ({ ...db.prepare("SELECT * FROM clip_sources WHERE id = ?").get(id) }) as never;
  const rec = { media: "https://v/x.mp4", title: "The line", day: "2023-12-22", cues: [] };
  const rest = { note: "", ctx: {}, mps: [], f: fetch, plan: false };
  await keepTranscribed(env, row("yt:aaaaaaaaaaa"), { ...rec, ...rest } as never);
  expect(row("yt:aaaaaaaaaaa")).toMatchObject({ status: "read", media_url: "https://v/x.mp4" });
  // News with nothing said is still set aside.
  await keepTranscribed(env, row("yt:bbbbbbbbbbb"), { ...rec, ...rest, plan: true } as never);
  expect(row("yt:bbbbbbbbbbb")).toMatchObject({ status: "skipped" });
});
it("looks past the news waiting ahead of it", () => {
  const src = readFileSync("src/clips/watch.ts", "utf8");
  expect(src).toContain('opts.only?.startsWith("web:") ? "AND s.source = ?" : ""');
});
