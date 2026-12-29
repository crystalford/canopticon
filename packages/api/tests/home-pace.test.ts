// The home downloader asks YouTube only as fast as YouTube will have it
// (2026-12-29, carried over from Aldershot).

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { BURST, PACES, QUIET_MS, paceSays, restOf, stepOf } from "../src/clips/home-pace";
import { claimNext, failFetch, requestFetch } from "../src/clips/homefetch";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (path: string) => Sqlite;
};
const NOW = Date.parse("2026-12-29T15:00:00Z");
const MIN = 60_000;

describe("the pace", () => {
  it("spreads them over the hour from the first", () => {
    const asked = (n: number) => JSON.stringify(Array.from({ length: n }, () => NOW));
    expect(BURST).toBe(0);
    expect(restOf({ asked: asked(0) }, NOW)).toBeNull();
    expect(restOf({ asked: asked(1) }, NOW)).toMatchObject({ why: "pace", until: NOW + 3 * MIN });
    expect(restOf({ asked: asked(1) }, NOW + 3 * MIN)).toBeNull();
    expect(restOf({ asked: asked(PACES[0] as number) }, NOW)?.why).toBe("enough");
    // An hour later nothing is counted.
    expect(restOf({ asked: asked(20) }, NOW + 61 * MIN)).toBeNull();
  });
  it("goes a step slower each time it is asked, and faster after three quiet days", () => {
    const told = [0, 1, 2].map((h) => ({ at: NOW - h * 60 * MIN, hour: 9 })).reverse();
    expect(stepOf(told, NOW)).toBe(3);
    expect(stepOf(told, NOW + QUIET_MS)).toBe(2);
    expect(stepOf(told, NOW + 9 * QUIET_MS)).toBe(0);
    expect(paceSays({ told: JSON.stringify(told) }, NOW).pace).toContain("up to 4 videos an hour");
  });
});

it("rests when YouTube asks, loses no video by it, and goes on with the rest", async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  const db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  const env = { DB: sqliteD1(db) } as never;
  await requestFetch(env, "yt:a", "https://www.youtube.com/watch?v=a");
  await requestFetch(env, "yt:b", "https://www.youtube.com/watch?v=b");
  await requestFetch(env, "kick:c", "https://kick.com/c");
  const a = await claimNext(env, "6");
  expect(a?.source_id).toBe("yt:a");
  await failFetch(env, a?.id ?? "", "ERROR: [youtube] a: Sign in to confirm you’re not a bot.");
  // Nothing more from YouTube, and the other site goes on.
  expect((await claimNext(env, "6"))?.source_id).toBe("kick:c");
  expect(await claimNext(env, "6")).toBeNull();
  const row = db.prepare("SELECT status, tries FROM fetch_jobs WHERE source_id = 'yt:a'").get();
  expect(row).toMatchObject({ status: "queued", tries: 0 });
  vi.setSystemTime(NOW + 61 * MIN);
  expect((await claimNext(env, "6"))?.source_id).toMatch(/^yt:/);
  vi.useRealTimers();
});

it("stops waiting for a turn that never comes back", async () => {
  const { soon } = await import("../src/clips/montage-make");
  await expect(soon(new Promise(() => {}), 20, "Turn 3 was not drawn")).rejects.toThrow("Turn 3");
  expect(await soon(Promise.resolve(1), 20, "")).toBe(1);
});
