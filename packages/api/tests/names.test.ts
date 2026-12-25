// One page for each name (2026-12-25, src/names, site/pages/name.ts): the
// money and the talk joined, each line to its source.

import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import { NAMES, nameDef } from "../src/names/list";
import {
  type NamePage,
  inContext,
  piecesOn,
  plainMember,
  quarterFiled,
  quarterName,
  quarterOf,
  readName,
  whatFor,
} from "../src/names/read";
import { finishSql, inserter, joinVersions, schemaSql, versionOf } from "../src/records/shape";
import { loaded } from "../src/records/store";
import { storyDef } from "../src/site/content/store";
import { nameLead, nameMarkdown, renderName, timeline } from "../src/site/pages/name";
import site from "../src/site/routes";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};

const row = (who: string, value: number, ref: string, title: string, amendment = 0) => {
  const {
    amendment: _a,
    amendmentDate,
    ...v
  } = versionOf({
    recipient_legal_name: who,
    agreement_value: String(value),
    agreement_start_date: "2018-01-01",
    agreement_end_date: "2030-12-31",
    agreement_title_en: title,
    agreement_number: "816251",
    owner_org: "ic",
    owner_org_title: "Innovation",
    ref_number: ref,
  });
  return {
    amendment,
    record: { ...v, amendments: 0, firstValue: null, amended: amendmentDate, history: [] },
  };
};

function file() {
  const db = new DatabaseSync(":memory:");
  for (const s of schemaSql("a")) db.exec(s);
  const ins = inserter("a", (s) => db.exec(s));
  const [grown] = joinVersions([
    row("FCA Canada Inc.", 400_000_000, "033-2022-2023-Q2-816251", "Windsor plant"),
    row("FCA CANADA INC.", 529_000_000, "033-2024-2025-Q4-900000", "Windsor plant", 1),
  ]);
  if (!grown) throw new Error("the two versions were not joined");
  ins.add(1, grown);
  ins.add(2, row("NEXTSTAR ENERGY INC.", 15_000_000_000, "033-2023-2024-Q2-1", "Batteries").record);
  ins.add(3, row("FCA Forum", 9_000_000, "141-2010-2011-Q1-1", "Apprentices").record);
  ins.end();
  for (const s of finishSql("a", { rows: 3, sourceRows: 4, loaded: "2026-12-25" })) db.exec(s);
  return sqliteD1(db);
}

const env = { LOG_LEVEL: "error", RECORDS: file(), DB: fixtureSaid(CLIPS) } as unknown as Env;
const d = nameDef("stellantis");
if (!d) throw new Error("no Stellantis page");
const say = (text: string, name: string, party: string, day: string, id: string) =>
  env.DB.prepare(
    "INSERT INTO hansard (text, name, subject, detail, party, sitting, day, clock, lang, kind, person_id, item_id, seq, is_role) VALUES (?, ?, 'Automotive Industry', 'Windsor', ?, '421:9', ?, '14:40', 'EN', 'question', ?, ?, 9, 0)",
  )
    .bind(text, name, party, day, name, id)
    .run();
await say(
  "Fiat Chrysler will cut a shift.",
  "Hon. Older Member (Windsor, NDP)",
  "NDP",
  "2019-04-01",
  "501",
);
await say("The plant matters to us all.", "Quiet Member", "GP", "2019-04-02", "502");

const page = async (): Promise<NamePage> => {
  const at = await loaded(env);
  if (!at) throw new Error("not loaded");
  return readName(env, at, d);
};

describe("what is joined", () => {
  it("finds the money under the name it is filed by, and nobody else's", async () => {
    const p = await page();
    expect(p.total).toBe(529_000_000);
    expect(p.agreements).toHaveLength(1);
    // First reported in the government's second quarter of 2022-23, although
    // the file starts the agreement in 2018 and has a newer reference now.
    expect(p.agreements[0]).toMatchObject({ first: 400_000_000, updates: 1 });
    expect(quarterName(p.agreements[0]?.quarter ?? 0)).toBe("July to September 2022");
    expect(p.beside).toEqual([{ name: "NextStar Energy", total: 15_000_000_000 }]);
  });

  it("finds what was said under every name, and shows only lines that say one", async () => {
    const p = await page();
    expect(p.house.count).toBe(2);
    expect(p.house.parties).toContainEqual(["CPC", 1]);
    expect(p.house.first).toMatchObject({ name: "Older Member", day: "2019-04-01" });
    expect(p.house.first?.href).toContain("sitting-9/hansard#Int-501");
    // The member who spoke under the subject without saying a name is counted
    // nowhere: "Automotive Industry" is not one of the names.
    expect(p.house.newest.map((l) => l.party)).not.toContain("GP");
  });

  it("quotes whole sentences, never the middle of one", () => {
    const text =
      "Mr. Speaker, one thing. Two things are here. FCA Canada owes us. Hon. members know it. That is all.";
    expect(inContext(text, ["FCA Canada"], 60)).toBe(
      "… FCA Canada owes us. Hon. members know it. That is all.",
    );
    expect(inContext(text, ["FCA Canada"], 20)).toBe("… FCA Canada owes us. …");
    expect(inContext(text, ["FCA Canada"], 500)).toBe(text);
  });

  it("reads quarters, members and descriptions plainly", () => {
    expect(quarterFiled("094-2024-2025-Q4-1")).toBe(quarterOf("2025-02-01"));
    expect(quarterFiled("Q212")).toBeNull();
    expect(plainMember("Right Hon. Sample Leader (Papineau, Lib.)")).toBe("Sample Leader");
    expect(whatFor({ title: "816251", description: "Rebuild a plant", program: "SIF" })).toBe(
      "Rebuild a plant",
    );
    expect(piecesOn(["Stellantis"])[0]).toBe("what-stellantis-owes-for-brampton");
  });
});

describe("the page", () => {
  it("opens with a sentence that can be read aloud, and links each part to its source", async () => {
    const p = await page();
    expect(nameLead(d, p)).toBe(
      "Ottawa has agreed to pay Stellantis $529 million in 1 agreement, and it has been named twice in Question Period since December 2015.",
    );
    const html = renderName(d, p);
    expect(html).toContain('href="/paid/record?org=ic&amp;ref=033-2024-2025-Q4-900000"');
    expect(html).toContain("Up from $400,000,000");
    expect(html).toContain("Stellantis sold its share of it in February 2026");
    expect(html).toContain("which can be more than has been paid");
    expect(timeline(p)).toContain("The numbers by year");
    expect(nameMarkdown(d, p)).toContain("By party:");
  });

  it("is live, linked from nowhere and kept from search engines until it is listed", async () => {
    const get = async (path: string) => {
      const res = await site.request(path, {}, env);
      return { status: res.status, text: await res.text() };
    };
    const one = await get("/names/stellantis");
    expect(one.status).toBe(200);
    expect(one.text).toContain('content="noindex');
    expect((await get("/names/stellantis.md")).text).toContain("# Stellantis");
    expect((await get("/names/nobody")).status).toBe(404);
    expect((await get("/sitemap.xml")).text).not.toContain("/names/");
  });

  it("has a spelling, a way to say it and a real story for every name", () => {
    expect(new Set(NAMES.map((x) => x.slug)).size).toBe(NAMES.length);
    for (const x of NAMES) {
      expect(x.filed.length + x.said.length, x.slug).toBeGreaterThan(1);
      if (x.story) expect(storyDef(x.story), x.slug).toBeTruthy();
    }
  });
});
