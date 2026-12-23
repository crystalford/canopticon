// The Records desk (2026-12-22): federal grants and contributions in a
// database of Canopticon's own. The sample is 233 real rows of the
// government's file; every test runs the loader's real SQL against it.

import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { build } from "../scripts/records/build.mts";
import { loadSqlDir, sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { amount, csvReader, english, fold, isoDate, tidy, versionOf } from "../src/records/shape";
import * as store from "../src/records/store";
import { ADMIN_PLACES } from "../src/site/pages/admin-frame";
import {
  askOf,
  exact,
  hrefOf,
  money,
  periods,
  renderRecord,
  renderRecords,
} from "../src/site/pages/records";

const SAMPLE = join(__dirname, "../scripts/records/sample-grants.csv");

function parse(text: string, pieces = 1): Array<Record<string, string>> {
  const rows: Array<Record<string, string>> = [];
  const r = csvReader((row) => rows.push(row));
  const size = Math.max(1, Math.ceil(text.length / pieces));
  for (let i = 0; i < text.length; i += size) r.push(text.slice(i, i + size));
  r.end();
  return rows;
}

describe("reading the government's file", () => {
  it("reads quoted commas, doubled quotes and line breaks inside a field", () => {
    const text = '\uFEFFa,b,c\r\n1,"x, y","he said ""no"""\r\n2,"two\nlines",\r\n3,,last';
    expect(parse(text)).toEqual([
      { a: "1", b: "x, y", c: 'he said "no"' },
      { a: "2", b: "two\nlines", c: "" },
      { a: "3", b: "", c: "last" },
    ]);
  });

  it("gives the same rows however the text is cut into pieces", () => {
    const text = readFileSync(SAMPLE, "utf8");
    const whole = parse(text);
    expect(whole).toHaveLength(233);
    expect(parse(text, 7)).toEqual(whole);
    expect(parse(text.slice(0, 40_000), 40_000)).toEqual(parse(text.slice(0, 40_000)));
  });

  it("keeps a row's fields as plain, bounded text", () => {
    expect(tidy("  two\r\n\r\nlines\there ")).toBe("two lines here");
    expect(tidy("x".repeat(7000))).toHaveLength(6000);
    expect(amount("100000000.0")).toBe(100000000);
    expect(amount("-9999999.7")).toBe(-9999999.7);
    expect(amount("")).toBeNull();
    expect(amount("n/a")).toBeNull();
    expect(isoDate("2026-02-24")).toBe("2026-02-24");
    expect(isoDate("24/02/2026")).toBe("");
    expect(english("Global Affairs Canada | Affaires mondiales Canada")).toBe(
      "Global Affairs Canada",
    );
  });

  it("folds an agreement's amendments into one record", () => {
    const rows = parse(readFileSync(SAMPLE, "utf8"))
      .map(versionOf)
      .filter((v) => v.recipient === "Rideau Hall Foundation");
    expect(rows.length).toBe(6);
    const r = fold(rows.reverse());
    expect(r.amendments).toBe(5);
    expect(r.firstValue).toBe(1500000);
    expect(r.value).toBe(3000000);
    expect(r.amended).toBe("2020-10-13");
    expect(r.history.map((h) => h[0])).toEqual([0, 1, 2, 3, 4, 5]);
    const one = fold([rows[0] as (typeof rows)[number]]);
    expect(one.amendments).toBe(0);
    expect(one.history).toEqual([]);
    expect(one.firstValue).toBeNull();
  });
});

describe("the loader and the desk, on the sample", () => {
  let dir = "";
  let env: store.RecordsEnv;
  let at: store.Loaded;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "records-test-"));
    const made = await build(SAMPLE, dir, "a", { quiet: true, loaded: "2026-12-22" });
    expect(made).toMatchObject({ sourceRows: 233, rows: 197 });
    env = { RECORDS: sqliteD1(loadSqlDir(dir)) };
    at = (await store.loaded(env)) as store.Loaded;
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("writes no statement D1 would refuse", () => {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql"))) {
      for (const s of readFileSync(join(dir, f), "utf8").split(";\n")) {
        expect(Buffer.byteLength(s), f).toBeLessThan(100_000);
      }
    }
  });

  it("says what is loaded", () => {
    expect(at).toEqual({ slot: "a", rows: 197, sourceRows: 233, loaded: "2026-12-22" });
  });

  it("says nothing is loaded when there is no database or no table", async () => {
    expect(await store.loaded({})).toBeNull();
    const empty = mkdtempSync(join(tmpdir(), "records-empty-"));
    expect(await store.loaded({ RECORDS: sqliteD1(loadSqlDir(empty)) })).toBeNull();
    rmSync(empty, { recursive: true, force: true });
  });

  it("lists the departments with their counts", async () => {
    const orgs = await store.orgs(env, at.slot);
    expect(orgs.map((o) => o.title)).toContain("Global Affairs Canada");
    expect(orgs.reduce((n, o) => n + o.n, 0)).toBe(197);
  });

  it("answers by department, amount and dates, largest first", async () => {
    const found = await store.search(env, at, {
      org: "dfatd-maecd",
      min: 50_000_000,
      from: "2025-04-01",
      to: "2026-03-31",
    });
    expect(found.count).toBe(5);
    expect(found.rows[0]?.value).toBe(918_000_000);
    expect(found.rows.map((r) => r.recipient)).toContain("Inclusive Climate Action Fund LP");
    expect(found.total).toBeCloseTo(
      found.rows.reduce((n, r) => n + (r.value ?? 0), 0),
      2,
    );
    const values = found.rows.map((r) => r.value ?? 0);
    expect([...values].sort((a, b) => b - a)).toEqual(values);
  });

  it("finds words in the recipient, title, program or description, whatever is typed", async () => {
    const found = await store.search(env, at, { q: "inclusive climate fun" });
    expect(found.rows[0]?.ref).toBe("064-2025-2026-Q4-0095");
    expect((await store.search(env, at, { q: "ukraine" })).count).toBeGreaterThan(0);
    // Nothing typed can be read as search syntax.
    for (const q of ['"', "AND OR NOT", "a* (b", "recipient: x", "--", "''; DROP TABLE gc_a"]) {
      await expect(store.search(env, at, { q })).resolves.toBeTruthy();
    }
    expect(store.ftsQuery('Québec "fund')).toBe('"Québec" "fund"*');
    expect(store.ftsQuery("a ! ?")).toBe("");
    expect((await store.search(env, at, { q: "a ! ?" })).count).toBe(197);
  });

  it("sorts every way, and leaves records with no amount out of smallest first", async () => {
    const newest = await store.search(env, at, { sort: "newest" });
    const starts = newest.rows.map((r) => r.start);
    expect([...starts].sort().reverse()).toEqual(starts);
    const smallest = await store.search(env, at, { sort: "smallest" });
    expect(smallest.rows.every((r) => r.value !== null)).toBe(true);
  });

  it("pages fifty at a time", async () => {
    const one = await store.search(env, at, {});
    expect(one.rows).toHaveLength(50);
    expect(one.more).toBe(true);
    const four = await store.search(env, at, { page: 4 });
    expect(four.rows).toHaveLength(47);
    expect(four.more).toBe(false);
  });

  it("finds one record by its department and reference number", async () => {
    const r = await store.record(env, at, "dfatd-maecd", "064-2025-2026-Q4-0095");
    expect(r).toMatchObject({
      recipient: "Inclusive Climate Action Fund LP",
      value: 100_000_000,
      start: "2026-02-24",
      end: "2026-03-31",
      kind: "C",
      recipientType: "F",
      agreementNumber: "7474743 P014260001",
    });
    expect(r?.results).toContain("gender-responsive");
    expect(await store.record(env, at, "dfatd-maecd", "nothing")).toBeNull();
    expect(store.sourceUrl("dfatd-maecd", "064-2025-2026-Q4-0095")).toBe(
      "https://search.open.canada.ca/grants/record/dfatd-maecd%2C064-2025-2026-Q4-0095%2Ccurrent",
    );
  });

  it("switches the desk to a new load and drops the old one", async () => {
    const two = mkdtempSync(join(tmpdir(), "records-test-b-"));
    try {
      await build(SAMPLE, two, "b", { quiet: true, loaded: "2027-01-05" });
      const db = loadSqlDir(dir);
      for (const f of readdirSync(two).sort()) {
        if (f.endsWith(".sql")) db.exec(readFileSync(join(two, f), "utf8"));
      }
      const after = await store.loaded({ RECORDS: sqliteD1(db) });
      expect(after).toMatchObject({ slot: "b", loaded: "2027-01-05", rows: 197 });
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'gc_%'")
        .all()
        .map((t) => String(t.name));
      expect(tables.some((t) => t === "gc_a")).toBe(false);
      expect(tables).toContain("gc_b");
    } finally {
      rmSync(two, { recursive: true, force: true });
    }
  });

  it("draws the search page: what was asked as chips, the count, the total, the rows", async () => {
    const today = "2026-12-22";
    const ask = askOf(
      (k) => ({ org: "dfatd-maecd", min: "50000000", when: "fy-1" })[k as "org"],
      today,
    );
    expect(ask).toMatchObject({ from: "2025-04-01", to: "2026-03-31", when: "fy-1" });
    const html = renderRecords({
      at,
      ask,
      orgs: await store.orgs(env, at.slot),
      found: await store.search(env, at, ask),
      today,
    });
    expect(html).toContain("197 federal grants and contributions");
    expect(html).toContain("loaded Dec 22, 2026");
    expect(html).toContain("5 records");
    expect(html).toContain("$1.46 billion in total");
    expect(html).toContain("$100 million");
    expect(html).toContain("Started last fiscal year (2025–26)");
    expect(html).toContain("$50 million or more");
    expect(html).toContain('href="/admin/records?org=dfatd-maecd&amp;when=fy-1"');
    expect(html).toContain("/admin/records/record?org=dfatd-maecd&amp;ref=064-2025-2026-Q4-0095");
    expect(html).toContain('aria-current="page"');
  });

  it("draws one record with everything the department filed, and where it came from", async () => {
    const record = await store.record(env, at, "dfatd-maecd", "064-2025-2026-Q4-0095");
    const html = renderRecord({ record, same: [] });
    expect(html).toContain("$100 million");
    expect(html).toContain("$100,000,000");
    expect(html).toContain("For-profit organization");
    expect(html).toContain("Feb 24, 2026 to Mar 31, 2026");
    expect(html).toContain("Expected results");
    expect(html).toContain(
      "search.open.canada.ca/grants/record/dfatd-maecd%2C064-2025-2026-Q4-0095%2Ccurrent",
    );
    const amended = await store.record(
      env,
      at,
      "ic",
      (await store.search(env, at, { q: "Rideau Hall Foundation" })).rows[0]?.ref ?? "",
    );
    const page = renderRecord({ record: amended, same: [] });
    expect(page).toContain("Amended 5 times");
    expect(page).toContain("As first filed");
    expect(renderRecord({ record: null, same: [] })).toContain("That record is not in the file");
  });
});

describe("the desk's words", () => {
  it("says an amount as a person would", () => {
    expect(money(100_000_000)).toBe("$100 million");
    expect(money(1_458_200_000)).toBe("$1.46 billion");
    expect(money(63_200_000)).toBe("$63.2 million");
    expect(money(74_741)).toBe("$74,741");
    expect(money(-9_999_999.7)).toBe("−$10 million");
    expect(money(null)).toBe("No amount given");
    expect(exact(100_000_000)).toBe("$100,000,000");
    expect(exact(1234.5)).toBe("$1,234.50");
  });

  it("works out the federal fiscal year from the day", () => {
    expect(periods("2026-12-22")[0]).toMatchObject({ from: "2026-04-01", to: "2027-03-31" });
    expect(periods("2026-12-22")[1]).toMatchObject({ from: "2025-04-01", to: "2026-03-31" });
    expect(periods("2026-03-31")[0]).toMatchObject({ from: "2025-04-01", to: "2026-03-31" });
    expect(periods("2026-04-01")[0]).toMatchObject({ from: "2026-04-01" });
  });

  it("reads an ask from the address, exact dates before a period", () => {
    const get = (o: Record<string, string>) => (k: string) => o[k];
    expect(askOf(get({ when: "y", from: "2020-01-01" }), "2026-12-22")).toEqual({
      from: "2020-01-01",
    });
    expect(
      askOf(get({ min: "abc", kind: "x", sort: "sideways", page: "0" }), "2026-12-22"),
    ).toEqual({});
    expect(askOf(get({ q: "  roads ", kind: "g", page: "3" }), "2026-12-22")).toEqual({
      q: "roads",
      kind: "G",
      page: 3,
    });
    expect(hrefOf({ q: "a b", min: 1000000, sort: "largest" })).toBe(
      "/admin/records?q=a%20b&min=1000000",
    );
    expect(hrefOf({})).toBe("/admin/records");
  });

  it("says so when nothing is loaded, with the job to start", () => {
    const html = renderRecords({ at: null, ask: {}, orgs: [], found: null, today: "2026-12-22" });
    expect(html).toContain("Nothing is loaded yet");
    expect(html).toContain("actions/workflows/records-load.yml");
  });

  it("is one of Admin's places", () => {
    expect(ADMIN_PLACES.find((p) => p.id === "records")?.href).toBe("/admin/records");
  });
});

describe("how the file is loaded", () => {
  const wf = readFileSync(join(__dirname, "../../../.github/workflows/records-load.yml"), "utf8");
  const deploy = readFileSync(join(__dirname, "../../../.github/workflows/deploy-api.yml"), "utf8");
  const toml = readFileSync(join(__dirname, "../wrangler.toml"), "utf8");

  it("runs only when started by hand", () => {
    expect(wf).toContain("workflow_dispatch");
    expect(wf).not.toMatch(/^\s*schedule:/m);
    expect(wf).not.toMatch(/^\s*push:/m);
  });

  it("keeps every one-line command free of a colon and a space", () => {
    // GitHub read the file as having no manual trigger when a one-line `run:`
    // held ": " (2026-12-22): in YAML that starts a new key. A command that
    // needs one goes in a block (`run: |`).
    for (const line of wf.split("\n")) {
      const m = /^\s+run: (?![|>])(.*)$/.exec(line);
      if (m) expect(m[1], line).not.toContain(": ");
    }
  });

  it("loads a database of its own, never the site's", () => {
    expect(toml).toContain('binding = "RECORDS"');
    expect(toml).toContain('database_name = "canopticon-records"');
    expect(deploy).toContain("wrangler d1 create canopticon-records");
    expect(deploy).toContain("RECORDS_ID_FILLED_BY_THE_DEPLOY");
    for (const line of wf.split("\n").filter((l) => l.includes("d1 execute"))) {
      expect(line).toContain("canopticon-records");
    }
  });
});
