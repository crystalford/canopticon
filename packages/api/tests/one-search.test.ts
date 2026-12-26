// One search (2026-12-24, src/find/all.ts, step 3 of docs/admin-plan.md):
// payments, Question Period, the recordings and his own work in one box, on
// the real tables. A part that fails says so and never looks like "nothing".

import { describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import type { Env } from "../src/env";
import { searchAll, yoursCount } from "../src/find/all";
import app from "../src/index";
import { ftsQuery } from "../src/records/store";
import { renderFind } from "../src/site/pages/find";
import { siteHits } from "../src/site/pages/search";

const said = fixtureSaid(CLIPS);
const DB = {
  prepare(sql: string) {
    if (/FROM (footage|hansard)\b/i.test(sql)) return said.prepare(sql);
    const results = /COALESCE\(clip_start, start_s\) AS a/.test(sql)
      ? CLIPS.map((c) => ({ ...c, a: c.clip_start, b: c.clip_end }))
      : /m\.clip_key IS NOT NULL/.test(sql)
        ? [
            ...CLIPS,
            { ...CLIPS[0], id: "c1a00000000000ff", headline: "A climate cut kept back", public: 0 },
          ]
        : [];
    const st = { bind: () => st, all: async () => ({ results }), first: async () => null };
    return st;
  },
};
const env = { LOG_LEVEL: "error", DB, RECORDS: await fixtureRecords() } as unknown as Env;
const size = { payments: 0, answers: 0, since: "", recordings: 0 };

describe("one search", () => {
  it("answers from all four parts at once", async () => {
    const f = await searchAll(env, null, "climate fund");
    expect(f.money?.count).toBeGreaterThan(0);
    expect(f.house?.length).toBe(5);
    expect(f.video?.length).toBe(5);
    expect(
      yoursCount(f.yours ?? { clips: [], chats: [], pieces: [], passages: [] }),
    ).toBeGreaterThan(0);
    const html = renderFind({ found: f, size });
    for (const h of ["Money", "In the House", "Recordings", "Yours"])
      expect(html).toContain(`>${h}</h2>`);
    expect(html).toContain("<mark>climate</mark>");
    expect(html).toContain("/admin/records?q=climate%20fund");
    expect(html).toContain("grants and contributions");
  });

  it("offers what can be done with each: open the record, find the video, cut the moment, or the clip already cut", async () => {
    const f = await searchAll(env, null, "climate fund");
    const html = renderFind({ found: f, size });
    expect(html).toContain('href="/admin/records/record?org=');
    expect(html).toContain('action="/op/admin/clips/library/hansard"');
    expect(html).toContain('action="/op/admin/clips/library/cut"');
    expect(html).toContain('name="back" value="search"');
    // Said in French: Hansard's words are a translation, so the video search
    // by those words is not offered, and the row says so.
    const fr = html.slice(
      html.indexOf("Second Sample Member"),
      html.indexOf("</li>", html.indexOf("Second Sample Member")),
    );
    expect(fr).toContain("Said in French");
    expect(fr).not.toContain("Find the video");
    // One moment lies inside a clip he already has.
    const video = renderFind({
      found: await searchAll(env, null, "climate fund loan", "video"),
      only: "video",
      size,
    });
    expect(video).toContain('href="/admin/clips/c1a0000000000001"');
    expect(video).toContain("Open the clip");
  });

  it("searches one part alone when asked, and shows no count for the rest", async () => {
    const f = await searchAll(env, null, "climate", "yours");
    expect(f.house).toEqual([]);
    const html = renderFind({ found: f, only: "yours", size });
    expect(html).toContain("A climate cut kept back");
    expect(html).toContain("not on the site");
    expect(html).toMatch(/in=house">In the House<\/a>/);
  });

  it("says when a part did not answer, and lets the others show", async () => {
    const broken = {
      ...env,
      RECORDS: {
        prepare: (sql: string) => {
          if (/FROM meta/.test(sql))
            return (env as unknown as { RECORDS: D1Database }).RECORDS.prepare(sql);
          throw new Error("busy");
        },
      },
    } as unknown as Env;
    const f = await searchAll(broken, null, "climate fund");
    expect(f.money).toBeNull();
    const html = renderFind({ found: f, size });
    expect(html).toContain("Money did not answer in time");
    expect(html).toContain(">In the House</h2>");
    expect(html).not.toMatch(/Nothing for[^<]*Money/);
  });

  it("says so when nothing matches, and never searches for nothing", async () => {
    const html = renderFind({ found: await searchAll(env, null, "zzzz"), size });
    expect(html).toContain("Nothing matches “zzzz”");
    const empty = await searchAll(env, null, "   ");
    expect(yoursCount(empty.yours ?? { clips: [], chats: [], pieces: [], passages: [] })).toBe(0);
    expect(renderFind({ found: null, size: { ...size, payments: 1200 } })).toContain(
      "1,200 federal grants",
    );
  });

  it("puts the payments that hold the words together ahead of the largest", async () => {
    expect(ftsQuery('"supply management"')).toBe('"supply management"');
    expect(ftsQuery('Ontario "supply management" dair')).toBe(
      '"Ontario" "supply management" "dair"*',
    );
    expect(ftsQuery('a "stray mark')).toBe('"stray" "mark"*');
    const m = (await searchAll(env, null, "climate action", "money")).money;
    expect(m?.together).toBeGreaterThan(0);
    const held = (r: { recipient: string; title: string; program: string; description: string }) =>
      /climate action/i.test(`${r.recipient} ${r.title} ${r.program} ${r.description}`);
    expect(m?.rows[0] && held(m.rows[0])).toBe(true);
    expect(new Set(m?.rows.map((r) => r.id)).size).toBe(m?.rows.length);
  });

  it("keeps typed markup as text", async () => {
    const html = renderFind({ found: await searchAll(env, null, '"><script>x'), size });
    expect(html).not.toContain('"><script>x');
  });

  it("reads the public search's own index for his pieces and research", () => {
    const { pages, passages } = siteHits("whey");
    expect(pages.length).toBeGreaterThan(0);
    const listed = new Set(pages.map((p) => p.route));
    for (const p of passages) expect(listed.has(`/p/${p.id}`)).toBe(false);
  });

  it("is closed to a stranger", async () => {
    const r = await app.fetch(new Request("http://test/admin/search?q=x"), {
      LOG_LEVEL: "error",
    } as never);
    expect(r.status).toBe(401);
  });
});
