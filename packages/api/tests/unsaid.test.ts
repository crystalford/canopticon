// Who was agreed the most and was never named in Question Period
// (2026-12-25, src/records/unsaid.ts).

import { describe, expect, it } from "vitest";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import type { Env } from "../src/env";
import { loaded } from "../src/records/store";
import { type Biggest, biggest, joined, plainName, waysToSay } from "../src/records/unsaid";

describe("a name as it would be said", () => {
  it("drops the legal ending and the brackets", () => {
    expect(plainName("Umicore Rechargeable Battery Materials Canada Inc.")).toBe(
      "Umicore Rechargeable Battery Materials",
    );
    expect(plainName("FCA CANADA INC. (Windsor)")).toBe("FCA");
    expect(plainName("Société générale Ltée")).toBe("Societe generale");
  });

  it("looks for each side of a bilingual name", () => {
    expect(waysToSay("Vector Institute / Institut Vecteur")).toEqual([
      "vector institute institut vecteur",
      "vector institute",
      "institut vecteur",
    ]);
    expect(waysToSay("IFAD - International Fund for Agricultural Development")).toContain(
      "international fund for agricultural development",
    );
    // Too short to look for alone: it would be found everywhere.
    expect(waysToSay("3M Canada Inc.")).toEqual(["3m canada inc"]);
  });
});

describe("the largest recipients", () => {
  it("adds one name's spellings together", () => {
    const r = (recipient: string, total: number, first: string): Biggest => ({
      recipient,
      total,
      first,
      type: "F",
      n: 1,
      last: first,
      departments: "D",
      what: "",
    });
    const j = joined([
      r("Acme Inc.", 5, "2020-01-01"),
      r("Other", 6, "2020-01-01"),
      r("ACME INC", 4, "2018-01-01"),
    ]);
    expect(j.map((x) => [x.recipient, x.total, x.n, x.first])).toEqual([
      ["Acme Inc.", 9, 2, "2018-01-01"],
      ["Other", 6, 1, "2020-01-01"],
    ]);
  });

  it("reads them from the file, largest first", async () => {
    const env = { RECORDS: await fixtureRecords() } as unknown as Env;
    const at = await loaded(env);
    if (!at) throw new Error("no sample file");
    const rows = await biggest(env, at, {
      from: "2016-01-01",
      types: ["F", "N", "I", "S", "O"],
      limit: 20,
    });
    expect(rows.length).toBeGreaterThan(3);
    for (let i = 1; i < rows.length; i++)
      expect(rows[i - 1]?.total ?? 0).toBeGreaterThanOrEqual(rows[i]?.total ?? 0);
  });
});
