// Admin's Sources page and the source list (2026-12-11).
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { costSource, forSource } from "../src/clips/attribution";
import { inWatchWindow } from "../src/clips/queue";
import { CLIP_SOURCES, keyOfRecording } from "../src/clips/source-registry";
import { setSourceOn, sourcesOff } from "../src/clips/source-state";
import { sourcesReport } from "../src/clips/source-stats";
import type { Env } from "../src/env";
import { ROOMS } from "../src/site/pages/clips";
import { renderSourcesAdmin, whenWords } from "../src/site/pages/clips-sources-admin";
import { SOURCE_LOGOS, logoKey } from "../src/site/source-logos";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (
    p: string,
  ) => {
    exec(sql: string): void;
    prepare(sql: string): {
      all(...a: unknown[]): Array<Record<string, unknown>>;
      run(...a: unknown[]): unknown;
    };
  };
};
function sqliteD1() {
  const db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  const d1 = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) {
          args = a;
          return stmt;
        },
        async all() {
          return { results: db.prepare(sql).all(...args) };
        },
        async first() {
          return db.prepare(sql).all(...args)[0] ?? null;
        },
        async run() {
          const r = db.prepare(sql).run(...args) as { changes?: number };
          return { results: [], meta: { changes: r?.changes ?? 0 } };
        },
      };
      return stmt;
    },
  } as unknown as D1Database;
  return { db, d1 };
}

describe("the sources", () => {
  it("lists each once, with a room for every Videos room", () => {
    const keys = CLIP_SOURCES.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const r of ROOMS) expect(CLIP_SOURCES.some((s) => s.room === r.id)).toBe(true);
  });

  it("knows which source a recording belongs to", () => {
    expect(keyOfRecording("parlvu", "Question Period for HoC Sitting No. 180")).toBe("house");
    expect(keyOfRecording("parlvu", "INDU (45-1) - Industry")).toBe("committees");
    expect(keyOfRecording("senvu", "Senate sitting No. 60")).toBe("senate");
    expect(keyOfRecording("dvids", "x")).toBe("pentagon");
    expect(keyOfRecording("wh", "x")).toBe("wh");
  });

  it("has a real logo for every source but committees, each a PNG", () => {
    for (const s of CLIP_SOURCES) {
      const k = logoKey(s.key);
      if (s.key === "committees") expect(k).toBeNull();
      else expect(k).not.toBeNull();
    }
    for (const b64 of Object.values(SOURCE_LOGOS))
      expect(Buffer.from(b64, "base64").subarray(1, 4).toString()).toBe("PNG");
  });

  it("keeps the switched-off list", async () => {
    const { d1 } = sqliteD1();
    const env = { DB: d1, SESSION_SECRET: "s3cret" } as unknown as Env;
    expect([...(await sourcesOff(env))]).toEqual([]);
    await setSourceOn(env, "nasa", false);
    await setSourceOn(env, "eu", false);
    await setSourceOn(env, "nope", false);
    expect([...(await sourcesOff(env))].sort()).toEqual(["eu", "nasa"]);
    await setSourceOn(env, "nasa", true);
    expect([...(await sourcesOff(env))]).toEqual(["eu"]);
  });

  it("books costs to the source the work is for", async () => {
    expect(costSource()).toBeNull();
    const inner = await forSource("wh", async () => {
      await new Promise((r) => setTimeout(r, 1));
      return costSource();
    });
    expect(inner).toBe("wh");
    expect(costSource()).toBeNull();
  });

  it("can look every half hour all day, weekends too", () => {
    const sat10 = new Date("2026-12-12T15:00:00Z"); // Sat 10 am Ottawa
    expect(inWatchWindow(sat10)).toBe(false);
    expect(inWatchWindow(sat10, "daytime")).toBe(true);
    expect(inWatchWindow(new Date("2026-12-12T10:00:00Z"), "daytime")).toBe(false); // 5 am
  });
});

describe("the Sources page", () => {
  it("counts the week by source from the tables", async () => {
    const { db, d1 } = sqliteD1();
    db.exec(`
      INSERT INTO clip_sources (id, source, title, day, status, read_at) VALUES
        ('parlvu:1', 'parlvu', 'Question Period for HoC Sitting No. 180', '2026-12-10', 'read', '2026-12-10 20:00:00'),
        ('parlvu:2', 'parlvu', 'INDU (45-1)', '2026-12-10', 'skipped', NULL),
        ('yt:abc', 'wh', 'Press Briefing', '2026-12-11', 'failed', NULL);
      INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, post_score, public, x_id, x_views) VALUES
        ('m1', 'parlvu:1', '2026-12-10', 0, 30, 'x', 1, 'cut', 8, 1, 'x1', 1200),
        ('m2', 'parlvu:1', '2026-12-10', 40, 70, 'y', 1, 'cut', 6, 1, NULL, NULL);
      INSERT INTO clip_spend (id, day, what, cents, source) VALUES
        ('s1', '2026-12-10', 'claude', 6, 'house'), ('s2', '2026-12-11', 'whisper', 2, 'wh'), ('s3', '2026-12-11', 'claude-week', 9, NULL);
      INSERT INTO fetch_jobs (id, source_id, url, token, status, error) VALUES ('j1', 'yt:abc', 'u', 't', 'failed', 'ERROR: no');
    `);
    const r = await sourcesReport({ DB: d1 } as unknown as Env, "2026-12-11");
    expect(r.stats.house).toMatchObject({
      found: 1,
      read: 1,
      cuts: 2,
      best: 8,
      posted: 1,
      xViews: 1200,
      cents: 6,
    });
    expect(r.stats.house?.avgScore).toBe(7);
    expect(r.stats.house?.daily.at(-2)).toBe(2);
    expect(r.stats.committees).toMatchObject({ found: 1, aside: 1 });
    expect(r.stats.wh?.lastFailure?.title).toBe("Press Briefing");
    expect(r.stats.wh?.downloads.failed).toBe(1);
    expect(r.totalCents).toBe(17);
    expect(r.costsSince).toBe("2026-12-10");
    expect(r.costDays).toBe(2);

    const html = renderSourcesAdmin({
      report: r,
      off: new Set(["nasa"]),
      hours: "daytime",
      agent: { seenAt: null, online: false, seen: "never", version: null },
      bars: { house: "H", outside: "O", commentary: "C" },
      checking: new Set(["wh"]),
      flash: {},
    });
    expect(html).toContain('src="/sources/logo/house.png"');
    expect(html).toContain('class="tm"'); // committees: the placeholder
    expect(html).toContain('id="src-nasa"');
    expect(html).toMatch(/id="src-nasa"[\s\S]*?aria-checked="false"/);
    expect(html).toContain("Checking…");
    expect(html).toContain("16 of 17");
    expect(html).toContain("Home downloader: 0 waiting, 0 downloaded, 1 failed this week");
    expect(whenWords(null)).toBe("not yet");
  });
});

describe("what's happening now", () => {
  it("says the next check, the last one and each stage of the hopper", async () => {
    const { nextCheck, pipelineNow, clockWords } = await import("../src/clips/pipeline");
    const { pipelinePanel } = await import("../src/site/pages/clips-pipeline");
    const now = new Date("2026-12-12T02:42:00Z"); // 9:42 pm Ottawa, a Friday
    expect(clockWords(nextCheck(now, "daytime") as Date)).toBe("10:00 pm");
    // Weekday afternoons: Monday 1:30 pm is next.
    expect(nextCheck(now, "afternoons")?.toISOString()).toBe("2026-12-14T18:30:00.000Z");
    const { db, d1 } = sqliteD1();
    db.exec(`
      INSERT INTO clip_checks (id, started_at, finished_at, lines) VALUES
        ('c1', '2026-12-12 02:30:00', '2026-12-12 02:33:00', '["Read the Global News video: 1 moments kept."]');
      INSERT INTO clip_sources (id, source, title, day, status) VALUES
        ('yt:a', 'cbc', 'Stellantis deal', '2026-12-11', 'seen'),
        ('yt:b', 'ctv', 'Modi in Toronto', '2026-12-11', 'seen'),
        ('parlvu:9', 'parlvu', 'Question Period for HoC Sitting No. 181', '2026-12-11', 'read');
      INSERT INTO fetch_jobs (id, source_id, url, token, status) VALUES ('j1', 'yt:a', 'u', 't1', 'done'), ('j2', 'yt:b', 'u', 't2', 'claimed');
      INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, headline) VALUES
        ('m1', 'parlvu:9', date('now'), 0, 10, 'x', 1, 'planned', 'Poilievre on the deficit'),
        ('m2', 'parlvu:9', date('now'), 20, 30, 'y', 1, 'cutting', 'Carney on tariffs');
    `);
    const p = await pipelineNow({ DB: d1 } as unknown as Env, now, "daytime");
    expect(p.running).toBeNull();
    expect(p.last?.lines).toEqual(["Read the Global News video: 1 moments kept."]);
    expect(p.downloading.map((d) => d.title)).toEqual(["Modi in Toronto"]);
    expect(p.toRead.map((d) => d.title)).toEqual(["Stellantis deal"]);
    expect(p.plannedCount).toBe(1);
    expect(p.planned.map((x) => x.title)).toEqual(["Poilievre on the deficit"]);
    expect(p.cutting[0]?.title).toBe("Carney on tariffs");
    const html = pipelinePanel(p, { agentOnline: true, now });
    expect(html).toContain("Next check at 10:00 pm");
    expect(html).toContain("Last check 9:33 pm</b>, 9 minutes ago");
    expect(html).toContain("Downloading 1 now");
    expect(html).toContain("CBC News");
    expect(html).toContain("What the last check did");
  });
});
