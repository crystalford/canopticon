// Never named in Question Period (2026-12-25, src/records/never-named.ts,
// site/pages/never-named.ts): the amounts and the counts are read, a name the
// House says moves itself, and money under a number is said to be.

import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import { FROM, GROUPS, countNames } from "../src/records/never-named";
import { finishSql, inserter, schemaSql, versionOf } from "../src/records/shape";
import { loaded } from "../src/records/store";
import { neverNamedMarkdown, renderNeverNamed } from "../src/site/pages/never-named";
import site from "../src/site/routes";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};

function file(rows: Array<[string, number, string]>) {
  const db = new DatabaseSync(":memory:");
  for (const s of schemaSql("a")) db.exec(s);
  const ins = inserter("a", (s) => db.exec(s));
  rows.forEach(([recipient_legal_name, value, agreement_start_date], i) => {
    const {
      amendment: _a,
      amendmentDate: _d,
      ...v
    } = versionOf({
      recipient_legal_name,
      agreement_start_date,
      agreement_value: String(value),
      owner_org: "ic",
      owner_org_title: "Innovation",
      ref_number: `r${i}`,
    });
    ins.add(i + 1, { ...v, amendments: 0, firstValue: null, amended: "", history: [] });
  });
  ins.end();
  for (const s of finishSql("a", {
    rows: rows.length,
    sourceRows: rows.length,
    loaded: "2026-12-25",
  }))
    db.exec(s);
  return sqliteD1(db);
}

const ROWS: Array<[string, number, string]> = [
  ["Digital Research Alliance of Canada", 60_000_000, "2019-04-01"],
  ["11593765 Canada Association", 40_000_000, "2025-04-01"],
  ["TRIUMF", 300_000_000, "2020-10-31"],
  ["TRIUMF Inc.", 100_000_000, "2020-10-31"],
  ["Smith, Jane (TRIUMF)", 7_000_000, "2020-10-31"],
  ["TRIUMF", 200_000_000, "2010-04-01"],
  ["COSTI IMMIGRANT SERVICES", 90_000_000, "2020-04-01"],
];
const env = { LOG_LEVEL: "error", RECORDS: file(ROWS), DB: fixtureSaid([]) } as unknown as Env;
const read = async () => {
  const at = await loaded(env);
  if (!at) throw new Error("not loaded");
  return countNames(env, at);
};
const all = (d: Awaited<ReturnType<typeof read>>) => d.groups.flatMap((g) => g.names);

describe("the list", () => {
  it("adds up every spelling, since the first day searched, and nobody else", async () => {
    const d = await read();
    const by = new Map(all(d).map((c) => [c.name, c]));
    expect(by.get("TRIUMF")).toMatchObject({ total: 400_000_000, n: 2 });
    expect(by.get("Digital Research Alliance of Canada")).toMatchObject({
      total: 100_000_000,
      underNumber: 40_000_000,
    });
    // A name the file does not hold is left out, never shown as nothing.
    expect([...by.keys()].sort()).toEqual([
      "COSTI Immigrant Services",
      "Digital Research Alliance of Canada",
      "TRIUMF",
    ]);
    expect(d).toMatchObject({ count: 3, total: 590_000_000, loaded: "2026-12-25" });
  });

  it("moves a name the House says, and stops counting it as never named", async () => {
    await env.DB.prepare(
      "INSERT INTO hansard (text, name, subject, detail, party, sitting, day, clock, lang, kind, person_id, item_id, seq, is_role) VALUES ('I met with COSTI last week.', 'Sample Member', 'Immigration', '', 'X', '451:70', '2026-12-08', '14:40', 'EN', 'question', '1', '9900', 9, 0)",
    ).run();
    const d = await read();
    expect(all(d).map((c) => c.name)).not.toContain("COSTI Immigrant Services");
    expect(d.named).toMatchObject([
      { name: "COSTI Immigrant Services", times: 1, latest: { day: "2026-12-08" } },
    ]);
    expect(d.count).toBe(2);
    expect(renderNeverNamed(d)).toContain("Named once, by Sample Member on");
  });

  it("gives every name at least one spelling and one way to say it, once", () => {
    const names = GROUPS.flatMap((g) => g.names);
    const filed = names.flatMap((c) => c.filed.map((f) => f.toLowerCase()));
    expect(new Set(filed).size).toBe(filed.length);
    for (const c of names) {
      expect(c.said.length, c.name).toBeGreaterThan(0);
      if (c.number) expect(c.filed, c.name).toContain(c.number);
    }
    expect(FROM).toBe("2015-12-03");
  });
});

describe("the page", () => {
  it("says how much is under a number, and links each to its payments", async () => {
    const page = renderNeverNamed(await read());
    expect(page).toContain("$40 million of it filed as 11593765 Canada Association");
    expect(page).toContain('href="/paid?q=Digital+Research+Alliance+of+Canada&amp;in=recipient"');
    expect(page).toContain("which can be more than has been paid");
    expect(neverNamedMarkdown(await read())).toContain("Searched for in Hansard as: TRIUMF.");
  });

  it("is open to anyone, listed, and says so while the file is loading", async () => {
    const get = async (path: string, e: Env) => (await site.request(path, {}, e)).text();
    expect(await get("/never-named", env)).toContain("Never named in Question Period</h1>");
    expect(await get("/never-named.md", env)).toContain("# Never named in Question Period");
    expect(await get("/sitemap.xml", env)).toContain("https://canopticon.com/never-named<");
    expect(await get("/paid", env)).toContain('href="/never-named"');
    const none = { ...env, RECORDS: undefined } as unknown as Env;
    expect(await get("/never-named", none)).toContain("being loaded again");
  });
});
