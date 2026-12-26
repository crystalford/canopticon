// The record's own data as the research team reads it (own-records.ts): every
// answer is a kept page, sums are the code's, and a note, a quotation and a
// figure are checked against it like any web page.

import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import { withAddOns } from "../src/addons/state";
import type { Env } from "../src/env";
import { loaded, orgs, search, sums } from "../src/records/store";
import site from "../src/site/routes";
import { type StreamFn, researchTools, runTurn } from "../src/write/agent";
import { memoryDrafts } from "../src/write/drafts";
import { sourceKind } from "../src/write/evidence";
import { siteOf } from "../src/write/independence";
import { memoryNotes, placeNote } from "../src/write/notes";
import { departmentOf, lookUp, ownHow, ownTools } from "../src/write/own-records";
import { checkReport, figureProblems, memorySources } from "../src/write/research";
import { RESEARCHER_TOOLS, researcherSystem } from "../src/write/team";

const env = {
  LOG_LEVEL: "error",
  RECORDS: await fixtureRecords(),
  DB: fixtureSaid(CLIPS),
} as unknown as Env;
const at = await loaded(env);
if (!at) throw new Error("the sample file is missing");

describe("federal payments", () => {
  it("adds up every agreement that matches, by year, recipient, department and program", async () => {
    const found = await search(env, at, { q: "climate" });
    const s = await sums(env, at, { q: "climate" });
    expect(found.count).toBeGreaterThan(3);
    expect(s.year.reduce((n, r) => n + r.n, 0)).toBe(found.count);
    expect(s.year.reduce((n, r) => n + r.total, 0)).toBeCloseTo(found.total, 1);

    const a = await lookUp(env, "federal_payments", { words: "climate" });
    expect(a.error).toBeUndefined();
    const p = a.pages[0];
    if (!p) throw new Error("no page");
    expect(p.kind).toBe("record");
    const total = found.total.toLocaleString("en-CA", { maximumFractionDigits: 2 });
    expect(p.text).toContain(`${found.count} agreements add up to $${total}`);
    expect(p.text).toContain("which can be more than was paid");
    // A line of it can be noted, and its figures are found in it.
    const line = /^- \d{4}: .*$/m.exec(p.text)?.[0].slice(2) ?? "";
    expect(placeNote(line, p.url, [p])).toEqual({ url: p.url });
    expect(figureProblems(`Ottawa agreed to $${total} [1].`, [p])).toEqual([]);
    expect(figureProblems("Ottawa agreed to $987,654,321 [1].", [p])).toHaveLength(1);
  });

  it("is cited to a public page that shows the same figures", async () => {
    const a = await lookUp(env, "federal_payments", {
      recipients: ["World Bank", "Terry Fox"],
      from: "2010-01-01",
    });
    const url = new URL(a.pages[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://canopticon.com/paid");
    const text = await (await site.request(url.pathname + url.search, {}, env)).text();
    expect(text).toContain("How it adds up");
    expect(text).toContain("World Bank or Terry Fox");
    const years = [...(a.pages[0]?.text ?? "").matchAll(/^- (\d{4}): .*?(\$[\d,.]+)/gm)];
    expect(years.length).toBeGreaterThan(0);
    for (const [, y, v] of years) {
      expect(text).toContain(`<th scope="row">${y}</th>`);
      expect(text).toContain(v?.replace(/[.,]$/, ""));
    }
    // It is the government's file, and one voice with its records.
    expect(siteOf(url.href)).toBe("search.open.canada.ca");
    expect(sourceKind(url.href)).toBe("official");
  });

  it("asks which department when a name could be several, and refuses the whole file", async () => {
    const list = await orgs(env, at.slot);
    const one = list[0];
    if (!one) throw new Error("no departments");
    expect(departmentOf(list, one.org)).toBe(one);
    expect(departmentOf(list, one.title.toUpperCase())).toBe(one);
    expect(
      departmentOf(
        [
          { org: "a", title: "Health Canada", n: 1, total: 1 },
          { org: "b", title: "Canadian Institutes of Health Research", n: 1, total: 2 },
        ],
        "health",
      ),
    ).toHaveLength(2);
    expect((await lookUp(env, "federal_payments", { words: "canada" })).error).toBe(true);
    expect((await lookUp(env, "federal_payments", {})).error).toBe(true);
    const none = await lookUp(env, "federal_payments", { recipients: ["Nobody By This Name"] });
    expect(none.pages).toEqual([]);
    expect(none.text).toContain("legal names");
  });

  it("gives one agreement in full, cited to the government's own page", async () => {
    const a = await lookUp(env, "federal_agreement", {
      department_code: "dfatd-maecd",
      ref: "064-2025-2026-Q4-0095",
    });
    expect(a.pages[0]?.url).toContain("https://search.open.canada.ca/grants/record/");
    expect(a.text).toContain("Agreed: $100,000,000 ($100 million)");
    // When it was filed, beside a start date that can be years earlier.
    expect(a.text).toMatch(/In the government's file: Filed for the fourth quarter of 2025/);
    expect((await lookUp(env, "federal_agreement", { department_code: "x", ref: "y" })).error).toBe(
      true,
    );
  });
});

describe("what was said", () => {
  it("gives a question or answer with what stood beside it, at its place in Hansard", async () => {
    const a = await lookUp(env, "question_period", { words: "climate fund", from: "2026-01-01" });
    const p = a.pages.find((x) => x.text.includes("paid back"));
    if (!p) throw new Error("not found");
    // The answer brings its question, and nothing of another subject.
    expect(p.text).toContain("how many dollars of it are loans");
    expect(p.text).not.toContain("belongs to the provinces");
    expect(p.url).toMatch(/^https:\/\/www\.ourcommons\.ca\/.*#Int-\d+$/);
    expect(a.pages.find((x) => x.text.includes("told to wait"))?.text).toContain(
      "spoken in French; Hansard's translation",
    );
    expect(a.pages.filter((x) => x.text.includes("paid back"))).toHaveLength(1);
    expect((await lookUp(env, "question_period", { words: "zebra" })).pages).toEqual([]);
    expect(
      (await lookUp(env, "question_period", { words: "climate", to: "2020-01-01" })).pages,
    ).toEqual([]);
  });

  it("gives a moment in a recording, and leaves out the ones that are not open", async () => {
    const a = await lookUp(env, "recordings", { words: "climate fund" });
    expect(a.pages.length).toBeGreaterThan(0);
    expect(a.text).toContain("Captions can mishear");
    expect(a.text).toContain("outlook for prices");
    // CPAC's.
    expect(a.text).not.toContain("repaid over twenty years");
  });
});

type Tool = { name: string };
const names = (list: unknown[]) => list.map((t) => (t as Tool).name);

describe("the research team", () => {
  it("has them, beside the web, unless he has switched them off", () => {
    const mine = names(ownTools());
    expect(mine).toEqual([
      "federal_payments",
      "federal_agreement",
      "question_period",
      "recordings",
    ]);
    expect(names(researchTools(true))).toEqual(expect.arrayContaining([...mine, "web_search"]));
    expect(names(researchTools(false))).toEqual(expect.arrayContaining(mine));
    for (const t of mine) expect(RESEARCHER_TOOLS.has(t)).toBe(true);
    expect(researcherSystem()).toContain("federal_payments");
    withAddOns(new Set(["payments", "hansard", "recordings"]), () => {
      expect(ownTools()).toEqual([]);
      expect(ownHow()).toBe("");
      expect(researcherSystem()).not.toContain("federal_payments");
    });
  });

  it("refuses a look-up in what is switched off", async () => {
    const a = await withAddOns(new Set(["payments"]), () =>
      lookUp(env, "federal_payments", { words: "climate" }),
    );
    expect(a.error).toBe(true);
  });

  it("keeps what it found once, and a note and a quotation are checked against it", async () => {
    const store = memoryDrafts();
    const d = await store.create("research");
    const sources = memorySources();
    const notes = memoryNotes();
    const look = await lookUp(env, "federal_payments", { words: "climate" });
    const url = look.pages[0]?.url ?? "";
    const line = /^\d+ agreements add up to [^.]+(?:\.\d\d)? \([^)]*\)/m.exec(
      look.pages[0]?.text ?? "",
    )?.[0];
    if (!line) throw new Error("no total line");
    const use = (id: string, name: string, input: unknown) => ({
      type: "tool_use",
      id,
      name,
      input,
    });
    const turns: unknown[][] = [
      [use("a", "federal_payments", { words: "climate" })],
      [use("b", "federal_payments", { words: "climate" })],
      [use("c", "note_evidence", { url, quote: line, claim: "The total", section: 1 })],
      [use("e", "note_evidence", { url, quote: "It was all paid out in full.", claim: "Paid" })],
      [{ type: "text", text: "Done." }],
    ];
    const calls: Array<{ messages: unknown[] }> = [];
    const stream = ((params: { messages: unknown[] }) => {
      calls.push(structuredClone(params));
      const content = turns.shift() ?? [{ type: "text", text: "Done." }];
      return {
        on() {
          return this;
        },
        finalMessage: async () =>
          ({
            role: "assistant",
            content,
            stop_reason:
              (content[0] as Tool & { type: string }).type === "tool_use" ? "tool_use" : "end_turn",
            usage: { input_tokens: 1, output_tokens: 1 },
          }) as unknown as Anthropic.Beta.BetaMessage,
      };
    }) as unknown as StreamFn;
    const did: string[] = [];
    await runTurn({
      stream,
      env,
      store,
      sources,
      notes,
      draftId: d.id,
      text: "What did Ottawa agree to on climate?",
      emit: (e) => {
        if (e.type === "activity") did.push(e.text);
      },
    });
    expect(await sources.texts(d.id)).toHaveLength(1);
    expect(await notes.list(d.id)).toHaveLength(1);
    expect(JSON.stringify(calls[4]?.messages)).toContain("Not noted");
    expect(did).toContain("Looked up federal payments: climate");
    const r = checkReport(`The file says "${line}" [1].`, await sources.texts(d.id));
    expect(r).toMatchObject({ total: 1, failed: [] });
  });
});
