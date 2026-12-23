// Cards made from one record (2026-12-22): the record's own figures, and one
// line the author writes on what the record leaves out.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { build } from "../scripts/records/build.mts";
import { loadSqlDir, sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import {
  RECORD_CARD_H,
  RECORD_CARD_W,
  contextFits,
  contextLines,
  recordCardSvg,
} from "../src/records/card";
import { cardFor, cardProblem, listCards, removeCard, saveCard } from "../src/records/cards";
import { type GrantRecord, placeOf, properCase } from "../src/records/shape";
import * as store from "../src/records/store";
import { measure } from "../src/site/og/card";
import { HUES } from "../src/site/pages/covers";
import { cardFile, renderCards, renderRecord } from "../src/site/pages/records";

const LINE =
  "This is Canada's stake in an investment fund run by Deetken Impact, a Canadian firm. Ottawa announced it at COP30 in November 2025 as $106 million; a second record of $6 million makes up the rest.";

let dir = "";
let icaf: GrantRecord;
let fund: GrantRecord;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "record-cards-"));
  await build(join(__dirname, "../scripts/records/sample-grants.csv"), dir, "a", { quiet: true });
  const env = { RECORDS: sqliteD1(loadSqlDir(dir)) };
  const at = (await store.loaded(env)) as store.Loaded;
  icaf = (await store.record(env, at, "dfatd-maecd", "064-2025-2026-Q4-0095")) as GrantRecord;
  fund = (await store.record(env, at, "dfatd-maecd", "064-2025-2026-Q4-0258")) as GrantRecord;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("the card's picture", () => {
  it("draws the record's own amount, recipient, department, dates and reference", () => {
    const svg = recordCardSvg(icaf, LINE);
    expect(svg).toContain(`width="${RECORD_CARD_W}" height="${RECORD_CARD_H}"`);
    expect(svg).toContain(">$100 million<");
    expect(svg).toContain(">Inclusive Climate Action Fund LP<");
    expect(svg).toContain(">Federal contribution · Global Affairs Canada<");
    expect(svg).toContain(">Feb 24, 2026 to Mar 31, 2026 · Toronto, ON<");
    expect(svg).toContain("064-2025-2026-Q4-0095");
    expect(svg).toContain(">What the record leaves out<");
  });

  it("sets the author's line whole, in three lines at most, inside the panel", () => {
    const lines = contextLines(LINE);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ")).toBe(LINE);
    const svg = recordCardSvg(icaf, LINE);
    for (const line of lines) {
      expect(svg).toContain(`>${line.replace(/&/g, "&amp;")}<`);
      expect(measure(line, 28, "Medium")).toBeLessThanOrEqual(RECORD_CARD_W - 2 * 64 - 2 * 28);
    }
    expect(svg).not.toContain("…");
  });

  it("refuses a line too long for the card, and a piece that is not an address on the site", () => {
    expect(contextFits(LINE)).toBe(true);
    expect(contextFits(`${LINE} ${LINE}`)).toBe(false);
    expect(cardProblem(`${LINE} ${LINE}`, "")).toContain("too long for the card");
    expect(cardProblem(LINE, "https://example.com/x")).toContain("starting with a slash");
    expect(cardProblem(LINE, "/essays/the-name")).toBe("");
    expect(cardProblem("", "")).toBe("");
  });

  it("shows the agreement's title where no line has been written", () => {
    const svg = recordCardSvg(fund, "");
    expect(svg).not.toContain("What the record leaves out");
    expect(svg).toContain(">$918 million<");
    expect(svg).toContain("Institutional support");
    expect(svg).toContain(">2026 to 2028<");
    expect(svg).toContain("Grand-Saconnex, CH");
  });

  it("is one of the covers' six colours, by the record, and never amber", () => {
    const svg = recordCardSvg(icaf, LINE);
    expect(HUES.some((h) => svg.includes(`stop-color="${h.a}"`))).toBe(true);
    expect(recordCardSvg(icaf, "")).toContain(
      HUES.find((h) => svg.includes(`stop-color="${h.a}"`))?.a ?? "none",
    );
    expect(svg).not.toMatch(/#(a8782a|f59e0b|fbbf24|d97706|ffbf00)/i);
  });

  it("writes a place as it is written, where the file shouts it", () => {
    expect(properCase("TORONTO")).toBe("Toronto");
    expect(properCase("SAULT STE. MARIE")).toBe("Sault Ste. Marie");
    expect(properCase("QUÉBEC")).toBe("Québec");
    expect(properCase("Grand-Saconnex")).toBe("Grand-Saconnex");
    expect(properCase("NY")).toBe("NY");
    expect(placeOf({ city: "ROME", province: "", country: "IT" })).toBe("Rome, IT");
    expect(placeOf({ city: "Ottawa", province: "ON", country: "CA" })).toBe("Ottawa, ON");
  });
});

describe("the cards kept", () => {
  it("keeps one card a record, with the record as it stood", async () => {
    const db = loadSqlDir(mkdtempSync(join(tmpdir(), "record-cards-empty-")));
    const d1 = sqliteD1(db);
    // Before the migration there are no cards, and nothing throws.
    expect(await listCards(d1)).toEqual([]);
    expect(await cardFor(d1, icaf.org, icaf.ref)).toBeNull();
    db.exec(
      readFileSync(join(__dirname, "../../../supabase/migrations/0121_record_cards.sql"), "utf8"),
    );
    const first = await saveCard(d1, icaf, "A first line.", "");
    expect(first).toMatchObject({
      org: icaf.org,
      ref: icaf.ref,
      context: "A first line.",
      piece: "",
    });
    expect(first?.record.value).toBe(100_000_000);
    const again = await saveCard(d1, icaf, LINE, "/news/the-name");
    expect(again?.id).toBe(first?.id);
    expect(again?.context).toBe(LINE);
    expect(again?.piece).toBe("/news/the-name");
    expect(await listCards(d1)).toHaveLength(1);
    await saveCard(d1, fund, "", "");
    expect((await listCards(d1)).map((c) => c.record.recipient)).toContain(
      "Inclusive Climate Action Fund LP",
    );
    await removeCard(d1, icaf.org, icaf.ref);
    expect(await cardFor(d1, icaf.org, icaf.ref)).toBeNull();
    expect(await listCards(d1)).toHaveLength(1);
  });

  it("shows the card on its record's page, with the picture to download", () => {
    const card = {
      id: "c1",
      org: icaf.org,
      ref: icaf.ref,
      record: icaf,
      context: LINE,
      piece: "/news/the-name",
      createdAt: "2026-12-22T23:50:00.000Z",
      updatedAt: "2026-12-22T23:50:00.000Z",
    };
    const html = renderRecord({ record: icaf, same: [], card });
    expect(html).toContain("<h2>The card</h2>");
    expect(html).toContain("/admin/records/card.png?org=dfatd-maecd&amp;ref=064-2025-2026-Q4-0095");
    expect(html).toContain('download="canopticon-record-064-2025-2026-q4-0095.png"');
    expect(html).toContain("Save the changes");
    expect(html).toContain("Remove the card");
    expect(html).toContain('href="/news/the-name"');
    expect(cardFile("199-2019-2020-Q4- CSGC16725277")).toBe(
      "canopticon-record-199-2019-2020-q4-csgc16725277.png",
    );
    const none = renderRecord({ record: icaf, same: [] });
    expect(none).toContain("<h2>Make a card</h2>");
    expect(none).not.toContain("Remove the card");
    const refused = renderRecord({
      record: icaf,
      same: [],
      flash: { error: "That line is too long for the card." },
      typed: { context: "what was typed" },
    });
    expect(refused).toContain("That line is too long for the card.");
    expect(refused).toContain(">what was typed</textarea>");
    expect(renderCards([card])).toContain("Inclusive Climate Action Fund LP");
    expect(renderCards([])).toContain("No cards yet");
  });
});
