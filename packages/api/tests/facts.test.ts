// What Canopticon already knows (src/write/facts.ts): notes found again across
// reports, handed to the next one, checked again when used, and what a newer
// figure or another source says kept beside them.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import type Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import { searchAll } from "../src/find/all";
import { renderFind } from "../src/site/pages/find";
import { foundWords } from "../src/story/look";
import { type StreamFn, researchTools, runTurn } from "../src/write/agent";
import { d1Drafts } from "../src/write/drafts";
import { d1Facts, figuresIn, knownBrief, mayClash, subjectWords } from "../src/write/facts";
import { d1Notes } from "../src/write/notes";
import { d1Sources } from "../src/write/research";
import { RESEARCHER_TOOLS, teamReport } from "../src/write/team";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = "../../supabase/migrations";
const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const RENT = "Average asking rents in Toronto fell 4.2% to $2,590 in October 2025.";
const RENT_URL = "https://example.ca/rents-2025";
const NEW = "Average asking rents in Toronto fell to $2,310 in October 2026.";
const NEW_URL = "https://example.ca/rents-2026";

let env: Env;
let old: string;
const U = "u1";
const facts = () => d1Facts(env, U);

beforeEach(async () => {
  const lite = new DatabaseSync(":memory:");
  for (const f of files) lite.exec(readFileSync(`${DIR}/${f}`, "utf8"));
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite) } as unknown as Env;
  const drafts = d1Drafts(env, U);
  const d = await drafts.create("research");
  old = d.id;
  await drafts.save(d.id, { meta: { title: "Rents after the visitor-home rules" } });
  await d1Sources(env, U).add(d.id, [
    {
      url: RENT_URL,
      title: "Rent report",
      retrievedAt: null,
      kind: "text",
      text: `Intro. ${RENT} More.`,
    },
  ]);
  const notes = d1Notes(env, U);
  await notes.add(d.id, {
    url: RENT_URL,
    quote: RENT,
    claim: "Average asking rents in Toronto fell to $2,590",
    section: 1,
  });
  await notes.add(d.id, {
    url: "https://example.ca/whey",
    quote: "Whey protein curdles above seventy degrees in an acidic drink.",
    claim: "Whey curdles in hot acidic coffee",
    section: 2,
  });
});

const write = async (title = "A second report") => {
  const drafts = d1Drafts(env, U);
  const d = await drafts.create("research");
  await drafts.save(d.id, { meta: { title } });
  return d.id;
};

describe("finding them", () => {
  it("searches every report's notes, each with its source and its report", async () => {
    const [f, ...more] = await facts().search("asking rents");
    expect(more).toEqual([]);
    expect(f).toMatchObject({ quote: RENT, title: "Rent report", url: RENT_URL, draftId: old });
    expect(f?.report).toBe("Rents after the visitor-home rules");
    expect(await facts().search("rents coffee")).toEqual([]);
    // Another person's are never his.
    expect(await d1Facts(env, "u2").search("asking rents")).toEqual([]);
    expect(await facts().count()).toEqual({ facts: 2, reports: 1 });
  });

  it("finds what bears on a question by its subject, and nothing for a stray word", async () => {
    const q = "Have asking rents for housing fallen in Toronto since the rules on rentals?";
    expect((await facts().about(q)).map((f) => f.quote)).toEqual([RENT]);
    expect(await facts().about(q, { not: [old] })).toEqual([]);
    expect(await facts().about("How many people in Canada report total spending?")).toEqual([]);
    expect(await facts().about("rents")).toEqual([]);
  });

  it("lists a passage noted twice once, and takes out every copy together", async () => {
    const again = await write();
    await d1Notes(env, U).add(again, {
      url: RENT_URL,
      quote: RENT,
      claim: "Rents fell",
      section: 1,
    });
    const list = await facts().search("rents fell");
    expect(list).toHaveLength(1);
    expect(await facts().forReport(again, [])).toMatchObject({ known: 1, differs: [] });
    expect(await facts().forReport(again, [old])).toMatchObject({ known: 0 });
    const id = list[0]?.id ?? "";
    expect(await facts().drop(id)).toBe(true);
    expect(await facts().search("rents fell")).toEqual([]);
    expect((await facts().count()).facts).toBe(1);
    await facts().drop(id, true);
    expect(await facts().search("rents fell")).toHaveLength(1);
    expect(await d1Facts(env, "u2").drop(id)).toBe(false);
  });
});

describe("what may clash", () => {
  it("is the same subject with other figures", () => {
    const a = { claim: "Average asking rents in Toronto fell to $2,590", quote: RENT };
    expect(
      mayClash(a, { claim: "Average asking rents in Toronto fell to $2,310", quote: NEW }),
    ).toBe(true);
    // The same figure, no figure, or another subject.
    expect(mayClash(a, { claim: "Asking rents average $2,590", quote: "It was $2,590." })).toBe(
      false,
    );
    expect(mayClash(a, { claim: "Average asking rents fell", quote: "They fell." })).toBe(false);
    expect(mayClash(a, { claim: "Condo sales in Toronto fell 40%", quote: "Down 40%." })).toBe(
      false,
    );
  });
  it("reads figures and subjects plainly", () => {
    expect(figuresIn("In 2025, 3 of the 1,200 homes, or 0.5%, cost $2,590.")).toEqual([
      "1200",
      "0.5",
      "2590",
    ]);
    expect(subjectWords("Canada's asking rents in 2025")).toEqual(["asking", "rent"]);
  });
});

const use = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input });
function script(turns: unknown[][]) {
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
            (content[0] as { type: string }).type === "tool_use" ? "tool_use" : "end_turn",
          usage: { input_tokens: 1, output_tokens: 1 },
        }) as unknown as Anthropic.Beta.BetaMessage,
    };
  }) as unknown as StreamFn;
  return { stream, calls };
}
const turn = (draftId: string, stream: StreamFn) =>
  runTurn({
    stream,
    env,
    store: d1Drafts(env, U),
    sources: d1Sources(env, U),
    notes: d1Notes(env, U),
    facts: facts(),
    draftId,
    text: "What are rents doing?",
    emit: () => {},
  });

describe("the next report", () => {
  it("uses a known fact without reading its page again, checked again word for word", async () => {
    const id = await write();
    const f = script([
      [use("a", "known_facts", { about: "Toronto asking rents" })],
      [use("b", "note_evidence", { url: RENT_URL, quote: RENT, claim: "Rents fell in 2025" })],
      [use("c", "note_evidence", { url: RENT_URL, quote: `${RENT} Twice.`, claim: "Made up" })],
    ]);
    await turn(id, f.stream);
    expect(JSON.stringify(f.calls[1]?.messages)).toContain("fell 4.2% to $2,590");
    // The page came with it, so the report's own checks still have it.
    expect((await d1Sources(env, U).texts(id)).map((p) => p.url)).toEqual([RENT_URL]);
    expect(await d1Notes(env, U).list(id)).toHaveLength(1);
    expect(JSON.stringify(f.calls[3]?.messages)).toContain("Not noted");
  });

  it("is told when its figure differs, and what it says is kept beside both", async () => {
    const id = await write();
    await d1Sources(env, U).add(id, [
      { url: NEW_URL, title: "Rent report 2026", retrievedAt: null, kind: "text", text: NEW },
    ]);
    const before = (await facts().search("asking rents"))[0]?.id ?? "";
    const claim = "Average asking rents in Toronto fell to $2,310";
    const f = script([
      [use("a", "note_evidence", { url: NEW_URL, quote: NEW, claim })],
      [
        use("b", "settle_fact", {
          fact: before,
          note: 1,
          how: "replaced",
          why: "This is a year later.",
        }),
      ],
      [use("c", "settle_fact", { fact: "nope", note: 1, how: "replaced", why: "x" })],
    ]);
    await turn(id, f.stream);
    const told = JSON.stringify(f.calls[1]?.messages);
    expect(told).toContain("AN EARLIER REPORT HAS A DIFFERENT FIGURE");
    expect(told).toContain(before);
    expect(JSON.stringify(f.calls[3]?.messages)).toContain("no earlier fact with that id");

    const was = (await facts().search("4.2")).find((x) => x.url === RENT_URL);
    expect(was?.links).toMatchObject([{ how: "replaced", newer: true, claim, url: NEW_URL }]);
    expect(knownBrief(was ? [was] : [])).toContain("A NEWER FIGURE REPLACED IT");
    const r = await facts().forReport(id, []);
    expect(r.differs).toMatchObject([{ how: "replaced", now: claim }]);
    expect(
      teamReport([{ n: 1, heading: "Rents", notes: 1, pages: 1, said: "" }], {
        differs: r.differs,
      }),
    ).toContain("What this research changed");
    // A replaced fact is not asked about again: the newer one is.
    const later = await facts().clash(
      { claim: "Average asking rents in Toronto fell to $2,100", quote: "Now $2,100.", url: "x" },
      [],
    );
    expect(later?.url).toBe(NEW_URL);
  });

  it("gives them to the writer and the researchers", () => {
    const names = researchTools(true).map((t) => (t as { name: string }).name);
    for (const t of ["known_facts", "settle_fact"]) {
      expect(names).toContain(t);
      expect(RESEARCHER_TOOLS.has(t)).toBe(true);
    }
  });
});

describe("in Admin's search", () => {
  it("shows each with its source, its report, and a way to take it out", async () => {
    const found = await searchAll(env, U, "asking rents", "facts");
    const size = { payments: 0, answers: 0, since: "", recordings: 0 };
    const html = renderFind({ found, only: "facts", size });
    expect(html).toContain("Checked facts</h2>");
    expect(html).toContain(`href="${RENT_URL}"`);
    expect(html).toContain("Rents after the visitor-home rules");
    expect(html).toContain('/out"');
    const id = found.facts?.[0]?.id ?? "";
    expect(renderFind({ found, size, flash: { done: "Taken out." }, out: id })).toContain(
      `action="/op/facts/${id}/back"`,
    );
    expect(foundWords(found)).toContain("Already found by his research".toUpperCase());
    const empty = renderFind({ found: null, size: { ...size, facts: { facts: 2, reports: 1 } } });
    expect(empty).toContain("2 facts from 1 research report");
  });
});
