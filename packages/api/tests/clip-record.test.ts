// What is behind a clip (src/clips/record.ts): the exchange cut into who says
// what, the claims beside sources that hold their words, earlier statements,
// and nothing on the public page until the author puts it there.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { ClipRow } from "../src/clips/data";
import { clipById } from "../src/clips/data";
import {
  bestToLookUp,
  buildRecord,
  choose,
  claudeFind,
  cutTurns,
  knownName,
  makeRecord,
  nearest,
  nextToRead,
  recordOf,
  showRecord,
  titleOf,
  waitingToRead,
} from "../src/clips/record";
import { resetShelf, setClipCards } from "../src/clips/shelf";
import type { Env } from "../src/env";
import { clipMarkdown } from "../src/site/clip-text";
import { renderClip } from "../src/site/pages/clips";
import { renderClipAdmin } from "../src/site/pages/clips-admin";
import type { StreamFn } from "../src/write/agent";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = "../../supabase/migrations";
const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();
const ID = "aaaaaaaaaaaaaaaa";
const TEXT =
  "The government told people to keep cash at home. Is that enough? Well, we have given that advice for a decade. We are seeing a tenfold increase in attacks. But is it enough? We are working with the provinces.";
const PAGE =
  "The centre’s yearly report.\n\nIt counted 2,300 attacks on federal systems in 2025, up from 230 in 2020.\n\nNothing else here.";
const OLD = "Canadians should keep an emergency kit with cash in small bills.";

let env: Env;
beforeEach(() => {
  const lite = new DatabaseSync(":memory:");
  for (const f of files) lite.exec(readFileSync(`${DIR}/${f}`, "utf8"));
  lite.exec(
    "INSERT INTO clip_sources (id, source, title, day) VALUES ('ctv:1', 'ctv', 'A year-end interview', '2026-12-25')",
  );
  lite
    .prepare(
      "INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, public, clip_key, clip_start, clip_end, headline, dek, background) VALUES (?, 'ctv:1', '2026-12-25', 0, 60, ?, 5, 'cut', 1, 'k', 0, 60, 'Carney on keeping cash at home', 'The prime minister, Mark Carney, on the advice.', 'The old background.')",
    )
    .run(ID, TEXT);
  lite
    .prepare(
      "INSERT INTO hansard (text, name, detail, party, subject, sitting, day, clock, lang, kind, person_id, item_id) VALUES (?, 'Mark Carney', '', 'Lib.', 'Emergency Preparedness', '451:20', '2025-10-02', '14:20', 'en', 'q', '1', '77')",
    )
    .run(OLD);
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite) } as unknown as Env;
});

const READ = {
  turns: [
    { who: "The interviewer", start: "The government told people" },
    { who: "Mark Carney", start: "Well, we have given that advice" },
    { who: "Anderson Cooper", start: "But is it enough?" },
    { who: "Mark Carney", start: "We are working with" },
  ],
  claims: [
    {
      who: "Mark Carney",
      quote: "We are seeing a tenfold increase in attacks.",
      claim: "Attacks on federal systems are up tenfold.",
      searches: ["cyber centre report attacks", "federal cyber attacks 2025"],
    },
    { who: "Mark Carney", quote: "Words he never said here.", claim: "x", searches: ["y"] },
  ],
  asked: [
    {
      question: "Is that enough?",
      answer: "we have given that advice for a decade",
      left: "Whether it is enough.",
    },
    { question: "A question nobody asked?", answer: "", left: "z" },
  ],
  subject: ["emergency kit"],
  people: ["Mark Carney"],
  payees: [],
};
const WROTE = {
  claims: [
    {
      n: 1,
      standing: "backed",
      says: "The centre counted 2,300 attacks in 2025, up from 230 in 2020.",
      passages: [
        {
          source: 1,
          quote: "It counted 2,300 attacks on federal systems in 2025, up from 230 in 2020.",
        },
        { source: 1, quote: "Words the page does not have at all." },
      ],
    },
  ],
  before: [
    {
      source: 2,
      quote: "Canadians should keep an emergency kit with cash",
      note: "He gave the advice in October 2025.",
    },
    { source: 1, quote: "The centre's yearly report.", note: "Not a person." },
  ],
  background: [
    { text: "The centre reports once a year.", source: 1, quote: "The centre's yearly report." },
    { text: "It cost $400 million.", source: 1, quote: "The centre's yearly report." },
    { text: "It counted 2,300 attacks.", source: 1, quote: "It counted 2,300 attacks" },
  ],
};
function fake(script: unknown[]) {
  const calls: Array<{ messages: Array<{ content: string }> }> = [];
  const stream = ((p: { tools: Array<{ name: string }>; messages: Array<{ content: string }> }) => {
    calls.push(structuredClone({ messages: p.messages }));
    const input = script.shift();
    return {
      on() {
        return this;
      },
      finalMessage: async () => ({
        content: [{ type: "tool_use", id: "t", name: p.tools[0]?.name, input }],
        usage: { input_tokens: 10_000, output_tokens: 1_000 },
      }),
    };
  }) as unknown as StreamFn;
  return { stream, calls };
}
const look = {
  search: async (_: Env, q: string) =>
    [
      { title: "Report", url: "https://centre.example/report", description: "" },
      { title: "A post", url: "https://www.youtube.com/watch?v=1", description: "" },
    ].slice(0, q ? 2 : 0),
  read: async (_: Env, url: string) => ({
    url,
    title: "Yearly report",
    retrievedAt: null,
    kind: "text" as const,
    text: PAGE,
  }),
} as never;
const row = async () => (await clipById(env, ID)) as ClipRow;

describe("the exchange", () => {
  it("is cut where each person starts, with every word kept", () => {
    const t = cutTurns(TEXT, READ.turns);
    expect(t.map((x) => x.who)).toEqual([
      "The interviewer",
      "Mark Carney",
      "Anderson Cooper",
      "Mark Carney",
    ]);
    expect(t.map((x) => x.text).join(" ")).toBe(TEXT);
  });
  it("leaves words with the speaker before when a start is not in the transcript", () => {
    const t = cutTurns(TEXT, [
      { who: "A", start: "Something else" },
      { who: "B", start: "words that are not there" },
      { who: "A", start: "But is it enough?" },
    ]);
    expect(t).toEqual([{ who: "A", text: TEXT }]);
  });
  it("uses only a name the clip already carries", () => {
    const known = "Mark Carney on the advice. Anderson asked.";
    expect(knownName("Mark Carney", known)).toBe("Mark Carney");
    expect(knownName("Anderson Cooper", known)).toBe("Speaker");
    expect(knownName("King Charles III", "King Charles on AI")).toBe("King Charles III");
    expect(knownName("the interviewer", known)).toBe("The interviewer");
  });
});

describe("what was found", () => {
  it("keeps what its sources hold and drops the rest", async () => {
    const f = fake([READ, WROTE]);
    const { record: r, cents } = await buildRecord(env, await row(), {
      stream: f.stream,
      look,
      on: "2026-12-26",
    });
    expect(r.turns[2]?.who).toBe("Speaker");
    // A claim whose words are not in the transcript was never looked up.
    expect(r.claims).toHaveLength(1);
    expect(r.claims[0]).toMatchObject({ standing: "backed", who: "Mark Carney" });
    expect(r.claims[0]?.passages).toHaveLength(1);
    expect(r.asked).toHaveLength(1);
    expect(r.before).toEqual([
      expect.objectContaining({
        who: "Mark Carney",
        day: "2025-10-02",
        own: "house",
        note: "He gave the advice in October 2025.",
      }),
    ]);
    // The sentence with a figure its passage does not have is gone.
    expect(r.background.map((b) => b.text)).toEqual([
      "The centre reports once a year.",
      "It counted 2,300 attacks.",
    ]);
    expect(r.looked).toMatchObject({ pages: 1, house: 1, dropped: 2 });
    expect(cents).toBeCloseTo(6);
    // Video sites are not a source for a claim.
    expect(JSON.stringify(f.calls[1]?.messages)).not.toContain("youtube.com");
  });

  it("leaves a claim out when nothing it quotes is there", async () => {
    const w = structuredClone(WROTE);
    w.claims[0] = {
      n: 1,
      standing: "differs",
      says: "It is wrong.",
      passages: [{ source: 1, quote: "Words the page does not have at all." }],
    } as never;
    const { record } = await buildRecord(env, await row(), {
      stream: fake([READ, w]).stream,
      look,
    });
    expect(record.claims).toEqual([]);
    expect(record.looked.why?.join(" ")).toContain("nothing to show for it");
  });

  it("takes the parts of a long page nearest the claim", () => {
    const long = `${"Weather was mild that week. ".repeat(400)}The centre counted 2,300 attacks on federal systems. ${"Sports results followed. ".repeat(400)}`;
    const cut = nearest(long, "attacks on federal systems counted", 600);
    expect(cut).toContain("2,300 attacks");
    expect(cut.length).toBeLessThan(700);
  });
});

describe("on the clip's page", () => {
  const args = { claude: true, apify: null, x: null, flash: {} };
  it("waits for him, then shows on the page and in its text", async () => {
    expect(renderClipAdmin(await row(), args)).toContain("Look it up");
    const made = await makeRecord(env, ID, () => {}, { stream: fake([READ, WROTE]).stream, look });
    expect(made.ok).toBe(true);
    let k = await recordOf(env, ID);
    expect(k?.shown).toBe(false);
    expect(await waitingToRead(env)).toEqual([ID]);
    const admin = renderClipAdmin(await row(), { ...args, record: k });
    expect(admin).toContain("Read it on the page");
    expect(admin).toContain("Put it on the page");
    await showRecord(env, ID, true);
    expect(await waitingToRead(env)).toEqual([]);
    k = await recordOf(env, ID);
    const html = renderClip(await row(), { record: k?.record ?? null });
    expect(html).toContain("The claims, and what the sources show");
    expect(html).toContain("The sources say the same");
    expect(html).toContain("Left out of the answer");
    expect(html).toContain("Said before");
    expect(html).not.toContain("The old background.");
    expect(html).not.toContain("Speaker not named in the captions");
    const md = clipMarkdown(await row(), k?.record ?? null);
    expect(md).toContain("**The interviewer:**");
    expect(md).toContain("## Said before");
    // Looked up again, it waits for him again.
    await makeRecord(env, ID, () => {}, { stream: fake([READ, WROTE]).stream, look });
    expect((await recordOf(env, ID))?.shown).toBe(false);
  });
  it("leaves a page without one as it was", async () => {
    const html = renderClip(await row());
    expect(html).toContain("The old background.");
    expect(html).not.toContain('class="cr"');
  });
});

describe("which pages are read", () => {
  it("takes the original first, an outlet as well, and an encyclopedia last", () => {
    const got = choose(
      [
        "https://en.wikipedia.org/wiki/CSE",
        "https://www.cbc.ca/a",
        "https://www.cse-cst.gc.ca/report",
        "https://www.youtube.com/watch?v=1",
        "https://globalnews.ca/b",
        "https://www.cyber.gc.ca/c",
        "https://www.canada.ca/d",
      ],
      4,
    );
    expect(got).toEqual([
      "https://www.cse-cst.gc.ca/report",
      "https://www.cyber.gc.ca/c",
      "https://www.cbc.ca/a",
      "https://globalnews.ca/b",
    ]);
    expect(choose(["https://en.wikipedia.org/wiki/CSE"], 4)).toHaveLength(1);
  });
  it("searches with Haiku, and with Sonnet when Haiku finds nothing", async () => {
    const asked: string[] = [];
    const stream = (empty: string[]) =>
      ((p: { model: string }) => ({
        finalMessage: async () => {
          asked.push(p.model);
          return {
            content: empty.includes(p.model)
              ? [{ type: "text", text: "done" }]
              : [
                  { type: "server_tool_use", name: "web_search" },
                  { type: "web_search_tool_result", content: [{ url: "https://a.gc.ca/1" }] },
                ],
            usage: {
              input_tokens: 10_000,
              output_tokens: 100,
              server_tool_use: { web_search_requests: 1 },
            },
          };
        },
      })) as unknown as StreamFn;
    const f = await claudeFind(stream([]))("x");
    expect(f.urls).toEqual(["https://a.gc.ca/1"]);
    expect(f.cents).toBeCloseTo(1.105);
    const g = await claudeFind(stream(["claude-haiku-5-5"]))("x");
    expect(g.urls).toEqual(["https://a.gc.ca/1"]);
    expect(g.cents).toBeCloseTo(4.205);
    expect(asked).toEqual(["claude-haiku-5-5", "claude-haiku-5-5", "claude-sonnet-5-6"]);
  });
});

it("leaves out a remark put as a question, and a claim with no explanation", async () => {
  const r = (await clipById(env, ID)) as ClipRow;
  const { record } = await buildRecord(env, r, {
    stream: fake([
      { ...READ, asked: [{ question: "But is it enough", answer: "", left: "All of it." }] },
      {
        claims: [
          {
            n: 1,
            standing: "none",
            says: "",
            passages: [{ source: 1, quote: "It counted 2,300 attacks" }],
          },
        ],
        before: [],
        background: [],
      },
    ]).stream,
    look,
  });
  expect(record.asked).toEqual([]);
  expect(record.claims).toEqual([]);
});

it("reads a title that came with its HTML marks", () => {
  expect(titleOf("Canada&#x27;s advice &amp; what it says")).toBe("Canada's advice & what it says");
});

it("lines up the best clips nobody has looked behind, and the ones to read", async () => {
  const put = (id: string, score: number, from: number, more = "") =>
    env.DB.prepare(
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, public, clip_key, clip_start, clip_end, headline, post_score, kind) VALUES (?, 'ctv:1', date('now', '-1 day'), 0, 60, 'x', 5, 'cut', 1, 'k', ?, ?, ?, ?, 'clip')${more}`,
    )
      .bind(id, from, from + 60, `Clip ${score}`, score)
      .run();
  await put("bbbbbbbbbbbbbbbb", 9, 1000);
  await put("cccccccccccccccc", 7, 2000);
  // Another cut of the best one's exchange.
  await put("dddddddddddddddd", 6, 1005);
  setClipCards([]);
  resetShelf();
  expect((await bestToLookUp(env, 5)).map((c) => c.id).slice(0, 2)).toEqual([
    "bbbbbbbbbbbbbbbb",
    "cccccccccccccccc",
  ]);
  const keep = (id: string) =>
    env.DB.prepare(
      "INSERT INTO clip_records (clip_id, data, shown, cents, updated_at) VALUES (?, '{}', 0, 1, 'x')",
    )
      .bind(id)
      .run();
  await keep("bbbbbbbbbbbbbbbb");
  resetShelf();
  // Done, and its other cut does not take its place.
  expect((await bestToLookUp(env, 5)).map((c) => c.id)[0]).toBe("cccccccccccccccc");
  expect((await bestToLookUp(env, 5)).map((c) => c.id)).not.toContain("dddddddddddddddd");
  await keep("cccccccccccccccc");
  expect(await nextToRead(env, "bbbbbbbbbbbbbbbb")).toEqual({ next: "cccccccccccccccc", left: 1 });
  expect(await nextToRead(env, "cccccccccccccccc")).toEqual({ next: "bbbbbbbbbbbbbbbb", left: 1 });
});

it("shows no verdict without its sentence, whenever it was kept", async () => {
  const r = (await clipById(env, ID)) as ClipRow;
  const record = {
    turns: [],
    claims: [
      { who: "A", quote: "One.", standing: "none", says: "", passages: [] },
      {
        who: "B",
        quote: "Two.",
        standing: "backed",
        says: "The clerk gives 415.",
        passages: [{ quote: "| Total | 415 | 5 |", title: "Roll call", url: "https://x.gov/1" }],
      },
    ],
    asked: [],
    before: [],
    background: [],
    money: null,
    on: "2026-12-26",
    looked: { pages: 1, house: 0, video: 0, facts: 0, dropped: 0 },
  } as never;
  const html = renderClip(r, { record });
  expect(html).not.toContain("No source found for it");
  expect(html).toContain("“Total, 415, 5”");
  expect(clipMarkdown(r, record)).not.toContain("One.");
});

it("reads a table's row as a line, and matches it in the source", async () => {
  const r = (await clipById(env, ID)) as ClipRow;
  const { record } = await buildRecord(env, r, {
    stream: fake([
      READ,
      {
        claims: [
          {
            n: 1,
            standing: "differs",
            says: "The bureau gives $48.3 billion for 2025.",
            passages: [{ source: 1, quote: "| TOTAL 2025 | 333,619.7 | \\-48,302.3 |" }],
          },
        ],
        before: [],
        background: [],
      },
    ]).stream,
    look: {
      search: async () => [
        { title: "Report", url: "https://centre.example/report", description: "" },
      ],
      read: async (_e: Env, url: string) => ({
        url,
        title: "Trade in goods",
        text: "In millions of dollars.\n\n| TOTAL 2025 | 333,619.7 | \\-48,302.3 |",
      }),
    } as never,
  });
  expect(record.claims[0]?.passages[0]?.quote).toBe("TOTAL 2025, 333,619.7, -48,302.3");
});
