// One program on the author's computer fetches for Canopticon and Aldershot
// (2026-12-29, clips/one-downloader.ts), asked the way it asks: over HTTP.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { AGENT_VERSION, newFetcherToken, upcomingWait } from "../src/clips/homefetch";
import { cleanPace, videoOf } from "../src/clips/one-downloader";
import type { Env } from "../src/env";
import app from "../src/index";
import { fetcherRow } from "../src/site/pages/settings";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (path: string) => Sqlite;
};
const MIN = 60_000;
// SQLite's own clock is the real one, so the tests stand on it.
const NOW = Date.now();
const YT = "https://www.youtube.com/watch?v=";
const id = (n: number) => String(n).padStart(16, "0");

let db: Sqlite;
let env: Env;
let token: string;

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  env = { DB: sqliteD1(db), SESSION_SECRET: "s".repeat(40), LOG_LEVEL: "error" } as unknown as Env;
  token = await newFetcherToken(env);
});
afterEach(() => vi.useRealTimers());

const add = (n: number, url: string, mode: string | null = null, args: string | null = null) =>
  db
    .prepare(
      "INSERT INTO fetch_jobs (id, source_id, url, mode, args, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id(n), `s${n}`, url, mode, args, `2026-12-01 00:00:${String(n).padStart(2, "0")}`);
const job = (n: number) =>
  ({ ...db.prepare("SELECT * FROM fetch_jobs WHERE id = ?").get(id(n)) }) as Record<
    string,
    unknown
  >;
const agent = () =>
  ({ ...db.prepare("SELECT * FROM fetch_agents WHERE id = 'home'").get() }) as Record<
    string,
    unknown
  >;
const call = (path: string, init: RequestInit = {}, key: string | null = token) =>
  app.fetch(
    new Request(`https://canopticon.com${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(key ? { authorization: `Bearer ${key}` } : {}),
      },
    }),
    env,
  );
type Said = {
  ok: boolean;
  jobs: Array<{ id: string; url: string; mode: string; from?: number; to?: number }>;
  pace: unknown;
};
const post = async (path: string, body: unknown): Promise<Said> => {
  const r = await call(path, { method: "POST", body: JSON.stringify(body) });
  expect(r.status).toBe(200);
  return r.json();
};
const work = (b: object = {}) => post("/fetcher/work", { program: "1", youtube: true, ...b });
const nums = (s: Said) => s.jobs.map((j) => Number(j.id));
const old = async () =>
  (await call(`/fetcher/next?v=${AGENT_VERSION}`)).json() as Promise<{
    agent: string;
    id?: string;
  }>;

it("answers nobody without the key, on all four", async () => {
  for (const p of ["work", "claim", "back", "alive"])
    for (const key of [null, "0".repeat(48)]) {
      const r = await call(`/fetcher/${p}`, { method: "POST", body: "{}" }, key);
      expect(r.status, p).toBe(403);
    }
  expect(agent()).toEqual({});
});

describe("what is waiting", () => {
  it("says the same twice, in the old order, and claims nothing", async () => {
    add(1, `${YT}aaaaaaaaaaa`);
    add(2, "https://kick.com/x/videos/9", "section", '{"from":120,"to":184}');
    add(3, "https://kick.com/x/videos", "list");
    add(4, `${YT}bbbbbbbbbbb`);
    db.exec(`UPDATE fetch_jobs SET not_before = datetime('now', '+1 hour') WHERE id = '${id(4)}'`);
    const a = await work();
    expect(a).toEqual(await work());
    expect(a.jobs).toEqual([
      { id: id(3), url: "https://kick.com/x/videos", mode: "list" },
      { id: id(2), url: "https://kick.com/x/videos/9", mode: "section", from: 120, to: 184 },
      { id: id(1), url: `${YT}aaaaaaaaaaa`, mode: "video" },
    ]);
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM fetch_jobs WHERE status != 'queued'").get(),
    ).toEqual({ n: 0 });
    expect(agent()).toMatchObject({ version: "one-1", one_seen_at: NOW });
  });
  it("leaves YouTube out while it rests, keeps Kick, and gives at most twenty", async () => {
    add(1, `${YT}aaaaaaaaaaa`);
    add(2, "https://youtu.be/bbbbbbbbbbb");
    add(3, "https://kick.com/x/videos/9", "audio");
    expect(nums(await work({ youtube: false }))).toEqual([3]);
    for (let n = 10; n < 40; n++) add(n, `https://kick.com/x/videos/${n}`);
    expect((await work()).jobs).toHaveLength(20);
  });
  it("does not decide about YouTube itself, even with a rest on file", async () => {
    add(1, `${YT}aaaaaaaaaaa`);
    const s = await work({ pace: { pause_until: NOW + 60 * MIN, asked: [], told: [] } });
    expect(nums(s)).toEqual([1]);
  });
  it("gives back the pace as it was before, and keeps the one it was sent", async () => {
    expect((await work()).pace).toBeNull();
    const pace = { pause_until: 5, asked: [NOW], told: [{ at: NOW, hour: 7 }] };
    expect((await work({ pace })).pace).toBeNull();
    // Not sent: left alone.
    expect((await work()).pace).toEqual(pace);
    // Not what it should be: left alone too.
    await work({ pace: { pause_until: "x", asked: 1, told: null } });
    expect((await work()).pace).toEqual(pace);
    const long = cleanPace({
      pause_until: 0,
      asked: [...Array.from({ length: 60 }, (_, i) => i), "no", null],
      told: [...Array.from({ length: 30 }, (_, i) => ({ at: i, hour: 1 })), { at: "no" }, null],
    });
    expect(long?.asked).toHaveLength(50);
    expect(long?.asked.at(-1)).toBe(59);
    expect(long?.told).toHaveLength(20);
    expect(long?.told.at(-1)).toEqual({ at: 29, hour: 1 });
  });
  it("on starting, puts back what it had and leaves the old program's alone", async () => {
    add(1, "https://kick.com/x/videos/1");
    expect((await old()).id).toBe(id(1));
    add(2, "https://kick.com/x/videos/2");
    await post("/fetcher/claim", { id: id(2) });
    expect(nums(await work())).toEqual([]);
    expect(nums(await work({ started: true }))).toEqual([2]);
    expect(job(2)).toMatchObject({ status: "queued", tries: 0, taken_by: null, claimed_at: null });
    expect(job(1)).toMatchObject({ status: "claimed", taken_by: null });
  });
});

describe("one video, everything due for it", () => {
  it("knows a video however its link is written", () => {
    for (const u of [
      "https://www.youtube.com/watch?v=a_cdefghijk",
      "https://youtube.com/watch?app=desktop&v=a_cdefghijk&t=10s",
      "https://m.youtube.com/watch?v=a_cdefghijk#x",
      "https://youtu.be/a_cdefghijk?si=1",
      "https://www.youtube.com/shorts/a_cdefghijk",
      "https://www.youtube.com/live/a_cdefghijk?feature=share",
      "https://www.youtube.com/embed/a_cdefghijk",
    ])
      expect(videoOf(u).key, u).toBe("yt:a_cdefghijk");
    expect(videoOf("https://kick.com/x/videos/9?a=1#b").key).toBe("https://kick.com/x/videos/9");
  });
  it("by one job, takes the whole video and a stretch of it together", async () => {
    add(1, `${YT}aaaaaaaaaaa`);
    add(2, "https://youtu.be/aaaaaaaaaaa?t=9", "section", '{"from":1,"to":2}');
    add(3, `${YT}bbbbbbbbbbb`);
    const s = await post("/fetcher/claim", { id: id(1) });
    expect(nums(s).sort()).toEqual([1, 2]);
    expect(s.jobs.find((j) => j.mode === "section")).toMatchObject({ from: 1, to: 2 });
    expect(job(1)).toMatchObject({ status: "claimed", taken_by: "one" });
    expect(job(2)).toMatchObject({ status: "claimed", taken_by: "one" });
    expect(job(3)).toMatchObject({ status: "queued", taken_by: null });
    // Already claimed: nothing the second time. And it is the program that counts.
    expect((await post("/fetcher/claim", { id: id(1) })).jobs).toEqual([]);
    expect(agent().asked ?? null).toBeNull();
  });
  it("by a link, takes nothing nobody wants, nothing not due, and never a list", async () => {
    add(1, "https://kick.com/x/videos", "list");
    add(2, `${YT}aaaaaaaaaaa`);
    db.exec(`UPDATE fetch_jobs SET again_at = ${NOW + MIN} WHERE id = '${id(2)}'`);
    const none = { ok: true, jobs: [] };
    expect(await post("/fetcher/claim", { url: `${YT}zzzzzzzzzzz` })).toEqual(none);
    expect(await post("/fetcher/claim", { url: "https://kick.com/x/videos" })).toEqual(none);
    expect(await post("/fetcher/claim", { url: `${YT}aaaaaaaaaaa` })).toEqual(none);
    expect(await post("/fetcher/claim", {})).toEqual(none);
    expect(nums(await post("/fetcher/claim", { id: id(1) }))).toEqual([1]);
  });
  it("does not take two ids for one because of an underscore, or one address inside another", async () => {
    add(1, `${YT}a_cdefghijk`);
    add(2, `${YT}abcdefghijk`);
    add(3, "https://kick.com/x/videos/1");
    add(4, "https://kick.com/x/videos/12");
    expect(nums(await post("/fetcher/claim", { url: "https://youtu.be/a_cdefghijk" }))).toEqual([
      1,
    ]);
    expect(nums(await post("/fetcher/claim", { url: "https://kick.com/x/videos/1?a=b" }))).toEqual([
      3,
    ]);
  });
});

it("giving one back leaves its tries, its error and its wait as they were", async () => {
  add(1, "https://kick.com/x/videos/1");
  add(2, "https://kick.com/x/videos/2");
  db.exec(`UPDATE fetch_jobs SET tries = 2, error = 'why', again_at = 7 WHERE id = '${id(1)}'`);
  await post("/fetcher/claim", { id: id(1) });
  db.exec(`UPDATE fetch_jobs SET status = 'claimed' WHERE id = '${id(2)}'`);
  expect(await post("/fetcher/back", { ids: [id(1), id(2), "' OR 1=1"] })).toEqual({ ok: true });
  expect(job(1)).toMatchObject({
    status: "queued",
    tries: 2,
    error: "why",
    again_at: 7,
    taken_by: null,
    claimed_at: null,
  });
  // The old program's own is not touched.
  expect(job(2)).toMatchObject({ status: "claimed" });
  expect(await post("/fetcher/back", {})).toEqual({ ok: true });
});

it("a long download is not taken for a dead one while it says it is working", async () => {
  add(1, "https://kick.com/x/videos/1");
  await post("/fetcher/claim", { id: id(1) });
  const late = () => db.exec("UPDATE fetch_jobs SET claimed_at = datetime('now', '-100 minutes')");
  late();
  vi.setSystemTime(NOW + MIN);
  expect(await post("/fetcher/alive", { ids: [id(1)] })).toEqual({ ok: true });
  expect(agent().one_seen_at).toBe(NOW + MIN);
  await work();
  expect(job(1)).toMatchObject({ status: "claimed", tries: 0 });
  // Said nothing: it goes back, as before.
  late();
  await work();
  expect(job(1)).toMatchObject({ status: "queued", tries: 1, taken_by: null });
  expect(await post("/fetcher/alive", { ids: [] })).toEqual({ ok: true });
});

describe("when it could not fetch one", () => {
  const fail = (n: number, error: string) => post(`/fetcher/${id(n)}/fail`, { error });
  it("counts a refusal by YouTube once: in the program, not here", async () => {
    add(1, `${YT}aaaaaaaaaaa`);
    const told = [{ at: NOW - MIN, hour: 3 }];
    await work({ pace: { pause_until: 9, asked: [], told } });
    await post("/fetcher/claim", { id: id(1) });
    await fail(1, "ERROR: [youtube] a: Sign in to confirm you’re not a bot.");
    expect(job(1)).toMatchObject({ status: "queued", tries: 0, again_at: null, taken_by: null });
    expect(String(job(1).error)).toContain("not a bot");
    expect(agent()).toMatchObject({ pause_until: 9, told: JSON.stringify(told) });
  });
  it("waits for a live stream, and counts any other failure, as it did", async () => {
    const live = "[download] Some title does not pass filter (!is_live), skipping ..";
    expect(upcomingWait(live)).toBe(7200);
    add(1, `${YT}aaaaaaaaaaa`);
    add(2, `${YT}bbbbbbbbbbb`);
    await post("/fetcher/claim", { id: id(1) });
    await post("/fetcher/claim", { id: id(2) });
    await fail(1, live);
    await fail(2, "ERROR: Video unavailable");
    expect(job(1)).toMatchObject({ status: "queued", tries: 0, taken_by: null });
    expect(job(1).not_before).toBeTruthy();
    expect(job(2)).toMatchObject({ status: "queued", tries: 1, taken_by: null });
    expect(job(2).again_at).toBe(NOW + 2 * MIN);
  });
});

it("holds the old program while this one is asking, and lets it carry on after", async () => {
  add(1, "https://kick.com/x/videos/1");
  await work();
  vi.setSystemTime(NOW + 9 * MIN);
  expect(await old()).toEqual({ agent: "6" });
  expect(agent().version).toBe("one-1");
  expect(job(1).status).toBe("queued");
  vi.setSystemTime(NOW + 11 * MIN);
  expect(await old()).toEqual({
    agent: "6",
    id: id(1),
    url: "https://kick.com/x/videos/1",
    mode: "video",
  });
  expect(agent().version).toBe("6");
});

it("Settings names it, and puts the old one's install and removal away", () => {
  const seenAt = new Date().toISOString().slice(0, 19).replace("T", " ");
  const status = { seenAt, version: "one-1", queued: 0, done: 0, failed: 0, recent: [] };
  const now = fetcherRow({ status, hasToken: true });
  expect(now).toContain("One downloader for Canopticon and Aldershot");
  expect(now).not.toContain("/op/admin/fetcher/setup");
  expect(now).not.toContain("uninstall.ps1");
  const before = fetcherRow({ status: { ...status, version: "6" }, hasToken: true });
  expect(before).toContain("version 6");
  expect(before).toContain("/op/admin/fetcher/setup");
});
