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
    for (const r of ROOMS.filter((x) => x.id !== "montages"))
      expect(CLIP_SOURCES.some((s) => s.room === r.id)).toBe(true);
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
      // The State Department's site refused this environment (2026-12-16),
      // so it keeps the two-letter mark until its logo is fetched.
      if (s.key === "committees" || s.key === "state" || s.key === "kino") expect(k).toBeNull();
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
      settings: { cbc: { perDay: 5 } },
      defaultBar: () => 7,
      radar: [
        {
          story: "Stellantis Brampton",
          sources: ["house", "cbc", "cpac"],
          cuts: 6,
          planned: 1,
          best: { id: "m1", headline: "Joly on the money", score: 8 },
        },
      ],
      ranking: [
        {
          key: "house",
          read: 9,
          cuts: 20,
          posted: 8,
          avgScore: 7.2,
          xViews: 5000,
          cents: 120,
          capDays: 0,
          advice: "Strong: its cuts score well and get posted.",
        },
      ],
      flash: {},
    });
    expect(html).toContain('src="/sources/logo/house.png"');
    expect(html).toContain('class="tm"'); // committees: the placeholder
    expect(html).toContain('id="src-nasa"');
    expect(html).toMatch(/id="src-nasa"[\s\S]*?aria-checked="false"/);
    expect(html).toContain("Checking…");
    expect(html).toContain("19 of 20");
    expect(html).toContain("Home downloader: 0 waiting, 0 downloaded, 1 failed this week");
    expect(whenWords(null)).toBe("not yet");
    expect(html).toContain("Stories several sources are on");
    expect(html).toContain("3 sources · 6 cuts, 1 planned · best 8");
    expect(html).toContain("Which sources earn their place");
    expect(html).toContain("Reads up to 5 a day; posts at 7 out of 10 and up (set here).");
    expect(html).toContain('name="perDay"');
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

describe("the radar, the ranking and the alerts", () => {
  it("reads them from the tables", async () => {
    const { storyRadar, sourceRanking, sourceAlerts } = await import("../src/clips/source-stats");
    const { db, d1 } = sqliteD1();
    db.exec(`
      INSERT INTO clip_sources (id, source, title, day, status, read_at, note, seen_at) VALUES
        ('parlvu:1', 'parlvu', 'Question Period for HoC Sitting No. 180', '2026-12-10', 'read', datetime('now'), NULL, datetime('now')),
        ('yt:a', 'cbc', 'Stellantis deal', '2026-12-11', 'read', datetime('now'), NULL, datetime('now')),
        ('un:1', 'un', 'Security Council', '2026-12-11', 'failed', NULL, 'No transcript', datetime('now', '-1 hour')),
        ('un:2', 'un', 'Security Council 2', '2026-12-11', 'failed', NULL, 'No transcript yet', datetime('now'));
      INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, story, post_score, headline, x_id) VALUES
        ('m1', 'parlvu:1', '2026-12-10', 0, 9, 'x', 1, 'cut', 'Stellantis Brampton', 8, 'Joly on the money', 'x1'),
        ('m2', 'yt:a', '2026-12-11', 0, 9, 'y', 1, 'cut', 'stellantis brampton', 6, 'Payne on jobs', NULL),
        ('m3', 'yt:a', '2026-12-11', 20, 29, 'z', 1, 'planned', 'Modi visit', NULL, NULL, NULL);
    `);
    const env = { DB: d1 } as unknown as Env;
    const radar = await storyRadar(env, "2026-12-11");
    expect(radar[0]).toMatchObject({ story: "Stellantis Brampton", cuts: 2, planned: 0 });
    expect(radar[0]?.sources.sort()).toEqual(["cbc", "house"]);
    expect(radar[0]?.best?.id).toBe("m1");
    const rank = await sourceRanking(env, "2026-12-11", () => 1);
    expect(rank[0]?.key).toBe("house");
    expect(rank.find((r) => r.key === "cbc")).toMatchObject({ read: 1, cuts: 1, posted: 0 });
    const alerts = await sourceAlerts(env, new Date(), {
      off: new Set(),
      watching: true,
      names: (k) => k.toUpperCase(),
    });
    expect(alerts.map((a) => a.text)).toEqual(["UN failed twice in a row"]);
    const quiet = await sourceAlerts(env, new Date(), {
      off: new Set(["un"]),
      watching: true,
      names: (k) => k,
    });
    expect(quiet).toEqual([]);
  });

  it("keeps a source's own limits within bounds", async () => {
    const { cleanSetting, setSourceSetting, sourceSettings, sourceBars } = await import(
      "../src/clips/source-state"
    );
    expect(cleanSetting({ perDay: 99, bar: 0 })).toEqual({ perDay: 50, bar: 1 });
    const { d1 } = sqliteD1();
    const env = { DB: d1, SESSION_SECRET: "s3cret" } as unknown as Env;
    await setSourceSetting(env, "cbc", { perDay: 5, bar: 8 });
    await setSourceSetting(env, "un", { bar: 6 });
    expect(await sourceSettings(env)).toEqual({ cbc: { perDay: 5, bar: 8 }, un: { bar: 6 } });
    expect(await sourceBars(env)).toEqual({ cbc: 8, un: 6 });
    await setSourceSetting(env, "cbc", {});
    expect(await sourceSettings(env)).toEqual({ un: { bar: 6 } });
  });
});

describe("a source's own posting bar", () => {
  it("holds its cuts to it in the lanes, never under X's own bar", async () => {
    const { barSql, X_MIN_SCORE, MIN_POST_SCORE } = await import("../src/clips/queue");
    const { db } = sqliteD1();
    db.exec(`
      INSERT INTO clip_sources (id, source, title, day) VALUES
        ('un:1', 'un', 'Security Council', '2026-12-11'), ('yt:a', 'cbc', 'Stellantis', '2026-12-11');
      INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, post_score) VALUES
        ('u6', 'un:1', '2026-12-11', 0, 9, 'x', 1, 'cut', 6), ('c7', 'yt:a', '2026-12-11', 0, 9, 'y', 1, 'cut', 7);
    `);
    const now = new Date("2026-12-11T20:00:00Z"); // the House away: outside bar 7
    const ids = (sql: string) =>
      db
        .prepare(`SELECT id FROM clip_moments WHERE ${sql} ORDER BY id`)
        .all()
        .map((r) => r.id);
    expect(ids(barSql(MIN_POST_SCORE, now))).toEqual(["c7"]);
    expect(ids(barSql(MIN_POST_SCORE, now, { un: 6, cbc: 8 }))).toEqual(["u6"]);
    // At 8 neither clears.
    expect(ids(barSql(8, now, { un: 6 }))).toEqual([]);
    // X's own bar in the drip (7 since 2026-12-13): the news channels' own
    // footage needs one point more, so the CBC 7 waits.
    const { laneBarSql } = await import("../src/clips/queue");
    expect(X_MIN_SCORE).toBe(7);
    expect(ids(laneBarSql(X_MIN_SCORE, { un: 6 }, 1))).toEqual([]);
    expect(ids(laneBarSql(6, {}, 1))).toEqual(["c7", "u6"]);
  });
});

describe("a finished download", () => {
  it("files a check of its source straight away", async () => {
    const { readSoon } = await import("../src/clips/homefetch");
    const { db, d1 } = sqliteD1();
    db.exec(`
      INSERT INTO clip_sources (id, source, title, day) VALUES ('yt:a', 'cbc', 'Stellantis', '2026-12-11');
      INSERT INTO fetch_jobs (id, source_id, url, token, status) VALUES ('0123456789abcdef', 'yt:a', 'u', 't', 'done');
    `);
    await readSoon({ DB: d1 } as unknown as Env, "0123456789abcdef");
    await readSoon({ DB: d1 } as unknown as Env, "0123456789abcdef");
    const jobs = db.prepare("SELECT kind, target, status FROM admin_jobs").all();
    expect(jobs).toEqual([{ kind: "check", target: "cbc", status: "queued" }]);
  });
});
