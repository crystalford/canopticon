// What a report could say (src/write/points.ts): points found from its checked
// facts, argued against by a second reader, held to those facts by code, picked
// by the author, and written from.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { finishCutOff, pieceState, researchAsked, researchNow, work } from "../src/chat/piece";
import { chatStore } from "../src/chat/store";
import type { Env } from "../src/env";
import { renderChat } from "../src/site/pages/chat";
import { questionOf, renderResearch, shortVersion } from "../src/site/pages/research";
import type { StreamFn } from "../src/write/agent";
import { d1Drafts } from "../src/write/drafts";
import { d1Notes } from "../src/write/notes";
import {
  type Backing,
  findPoints,
  fingerprint,
  looseFigures,
  pointStore,
  pointsBrief,
  wording,
} from "../src/write/points";
import { d1Sources } from "../src/write/research";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = "../../supabase/migrations";
const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();
const U = "u1";
const FACTS = [
  ["Nine of the forty stations had opened by December.", "Nine of forty stations are open.", 2],
  ["The fund signed 40 agreements worth $310,000,000.", "Forty agreements, $310 million.", 1],
  ["Three companies hold agreements worth $207,000,000.", "Three companies hold $207 million.", 1],
  ["Thirty-one stations are due by March 2028.", "The rest are due by March 2028.", 2],
] as const;
const PAGE = "https://example.ca/audit";
const BODY = `## TL;DR

This looked at a made-up fund. Nine stations are open.

## Key Findings

- Nine are open. [1]

## Details

### 1. What was agreed

"${FACTS[1][0]}" [1]

### 2. What was built

"${FACTS[0][0]}" [1]

## Open questions

When the rest open. The fund has not said, and the audit gives one date for all of them together.

## Sources

1. [Audit](${PAGE})
`;

let env: Env;
let draftId: string;
let chatId: string;

/** Answers each call with the next tool input, and keeps what it was sent. */
function fake(script: Array<Record<string, unknown> | string>) {
  const calls: Array<{ model: string; system: string; messages: Array<{ content: unknown }> }> = [];
  const stream = ((p: (typeof calls)[number] & { tools: Array<{ name: string }> }) => {
    calls.push(structuredClone(p));
    const next = script.shift() ?? "(out of script)";
    return {
      on() {
        return this;
      },
      finalMessage: async () => ({
        content: [
          typeof next === "string"
            ? { type: "text", text: next }
            : { type: "tool_use", id: "t", name: p.tools[0]?.name, input: next },
        ],
        usage: { input_tokens: 10_000, output_tokens: 1_000 },
      }),
    };
  }) as unknown as StreamFn;
  return { stream, calls };
}
const FOUND = {
  points: [
    {
      point: "The fund paid for forty stations and only nine exist.",
      why: "Money beside use.",
      facts: [1, 2],
    },
    {
      point: "Three companies hold $207 million of the $310 million.",
      why: "Who got it.",
      facts: [2, 3],
    },
    { point: "The fund slowed private building.", why: "A cost.", facts: [2] },
    { point: "A point on nothing.", why: "", facts: [99] },
  ],
};
const JUDGED = {
  points: [
    {
      n: 1,
      against: "Most are not due yet.",
      facts: [4],
      verdict: "limit",
      say: "Nine of forty stations are open and the rest are due by March 2028.",
    },
    { n: 2, against: "They may be the only ones who applied.", verdict: "holds", say: "" },
    { n: 3, against: "Nothing counts private stations.", verdict: "fails" },
  ],
};

beforeEach(async () => {
  const lite = new DatabaseSync(":memory:");
  for (const f of files) lite.exec(readFileSync(`${DIR}/${f}`, "utf8"));
  lite.exec("INSERT INTO users (id, email) VALUES ('u1', 'x@example.com')");
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite) } as unknown as Env;
  const store = chatStore(env, U);
  const drafts = d1Drafts(env, U);
  chatId = await store.create("Research this: did the fund build what it paid for?");
  const d = await drafts.create("research");
  draftId = d.id;
  await drafts.save(d.id, { meta: { title: "The made-up fund", topic: "Economy" }, body: BODY });
  await drafts.append(d.id, [
    { role: "user", content: "did the fund build what it paid for?" },
    { role: "assistant", content: [{ type: "text", text: "The report is done." }] },
  ]);
  await store.write(chatId, d.id, 0);
  await d1Sources(env, U).add(d.id, [
    {
      url: PAGE,
      title: "Audit",
      retrievedAt: null,
      kind: "text",
      text: FACTS.map((f) => f[0]).join(" "),
    },
  ]);
  for (const [quote, claim, section] of FACTS)
    await d1Notes(env, U).add(d.id, { url: PAGE, quote, claim, section });
});

const find = async (script: Parameters<typeof fake>[0], more = {}) => {
  const f = fake(script);
  const r = await findPoints({
    env,
    stream: f.stream,
    draftId,
    title: "The made-up fund",
    body: BODY,
    notes: await d1Notes(env, U).list(draftId),
    ...more,
  });
  return { ...r, calls: f.calls };
};

describe("finding the points", () => {
  it("keeps each with its facts and the case against it, the strongest first", async () => {
    const r = await find([FOUND, JUDGED]);
    expect(r.points.map((p) => [p.n, p.verdict])).toEqual([
      [1, "holds"],
      [2, "limit"],
      [3, "fails"],
    ]);
    expect(r.points[0]?.carries.map((c) => c.quote)).toEqual([FACTS[1][0], FACTS[2][0]]);
    expect(r.points[1]?.counters[0]?.quote).toBe(FACTS[3][0]);
    expect(wording(r.points[1] as never)).toBe(JUDGED.points[0]?.say);
    // A point that names no fact there is does not get as far as the second reader.
    expect(JSON.stringify(r.calls[1]?.messages)).not.toContain("A point on nothing");
    expect(r.cents).toBeGreaterThan(0);
  });

  it("asks a different model, which is never told why the first liked them", async () => {
    const r = await find([FOUND, JUDGED]);
    expect(r.calls[0]?.model).not.toBe(r.calls[1]?.model);
    expect(JSON.stringify(r.calls[1])).not.toContain("Money beside use");
    expect(JSON.stringify(r.calls[1])).toContain(FACTS[3][0]);
  });

  it("leaves out a point nobody argued against, and asks twice for the tool", async () => {
    const one = { points: [JUDGED.points[1]] };
    const r = await find(["Here are some thoughts.", FOUND, one, one]);
    // The two it passed over were put to it again, on their own.
    expect(JSON.stringify(r.calls[3]?.messages)).toContain("Judge all 2");
    expect(r.points.map((p) => p.point)).toEqual([FOUND.points[1]?.point]);
    await expect(find(["words", "words"])).rejects.toThrow(/without giving/);
    await expect(find([FOUND, { points: [] }, { points: [] }])).rejects.toThrow(/second reader/);
  });

  it("does not let a figure through that its facts do not give", async () => {
    const r = await find([
      { points: [{ point: "The fund has spent $512 million.", why: "", facts: [2] }] },
      { points: [{ n: 1, against: "It is a total.", verdict: "holds" }] },
    ]);
    expect(r.points[0]).toMatchObject({ verdict: "limit", loose: ["512 million"] });
  });

  it("argues against a point of his own and adds it to the rest", async () => {
    const had = (await find([FOUND, JUDGED])).points;
    const r = await find(
      [{ points: [{ n: 1, against: "One year only.", verdict: "holds", carries: [3] }] }],
      { own: "Three firms got most of it.", had },
    );
    expect(r.points).toHaveLength(4);
    expect(r.points.find((p) => p.own)).toMatchObject({ point: "Three firms got most of it." });
    expect(new Set(r.points.map((p) => p.n)).size).toBe(4);
    expect(r.calls).toHaveLength(1);
  });

  it("is told what was offered before when he asks for others", async () => {
    const had = (await find([FOUND, JUDGED])).points;
    const r = await find([FOUND, JUDGED], { had });
    expect(JSON.stringify(r.calls[0]?.messages)).toContain("OFFERED BEFORE");
  });
});

it("compares figures by size, however they are written", () => {
  const b = (quote: string): Backing[] => [{ claim: "", quote, url: "" }];
  expect(looseFigures("It agreed to $310 million.", b("a value of $309,874,112"))).toEqual([]);
  expect(looseFigures("About $15.6 billion.", b("$15,587,000,000"))).toEqual([]);
  expect(looseFigures("A $2.3 billion contract.", b("a $2.3-billion contract"))).toEqual([]);
  // A table in millions, and one in thousands.
  expect(looseFigures("A gap of $48.3 billion.", b("TOTAL 2025 | 333,619.7 | -48,302.3"))).toEqual(
    [],
  );
  expect(looseFigures("About 13.93 million.", b("an all-time high of 13,933.800"))).toEqual([]);
  expect(looseFigures("A gap of $90 billion.", b("-48,302.3 and 900"))).toEqual(["90 billion"]);
  expect(looseFigures("It fell 4.2%.", b("down 4.2 per cent"))).toEqual([]);
  expect(looseFigures("In 2026, 3 of 9 closed.", b("nothing"))).toEqual([]);
  expect(looseFigures("It agreed to $312 million.", b("$309,874,112"))).toEqual(["312 million"]);
});

describe("in the chat", () => {
  const go = async (script: Parameters<typeof fake>[0]) => {
    const store = chatStore(env, U);
    expect(await store.begin(chatId)).toBe(true);
    await work(env, U, chatId, "", () => {}, fake(script).stream);
  };
  const page = async (at?: string) => {
    const store = chatStore(env, U);
    const chat = await store.get(chatId);
    if (!chat) throw new Error("no chat");
    return renderChat({
      chat,
      messages: await store.messages(chatId),
      changes: [],
      piece: await pieceState(env, U, chat),
      start: false,
      at,
    });
  };

  it("works them out when asked, counts the cost and shows them", async () => {
    expect(await page()).toContain("Find the points it could make");
    await pointStore(env, U).want(draftId);
    expect(await page()).toContain("The points are not worked out yet");
    await go([FOUND, JUDGED]);
    const row = await pointStore(env, U).get(draftId);
    expect(row).toMatchObject({ status: "ready", madeFrom: fingerprint(BODY) });
    expect((await d1Drafts(env, U).get(draftId))?.usage.cents).toBeCloseTo(row?.cents ?? 0);
    expect(await page()).toContain("See the 2 points it could make");
    const points = await page("points");
    expect(points.match(/type="checkbox" name="p"/g)).toHaveLength(2);
    expect(points).toContain("Did not hold up");
    expect(points).toContain("The best case against it");
    expect(points).toContain("How it was first put");
    expect((await researchAsked(env, U))[0]).toMatchObject({ state: "2 points to choose from" });
  });

  it("is finished by the every-minute check when the page was closed", async () => {
    const store = chatStore(env, U);
    await pointStore(env, U).want(draftId);
    await store.begin(chatId);
    await env.DB.prepare("UPDATE admin_chats SET work_beat = '2026-01-01T00:00:00.000Z'").run();
    expect(await finishCutOff(env, fake([FOUND, JUDGED]).stream)).toBe(chatId);
    expect((await pointStore(env, U).get(draftId))?.points).toHaveLength(3);
  });

  it("says why when it could not, and keeps the points there were", async () => {
    await pointStore(env, U).want(draftId);
    await go([FOUND, JUDGED]);
    await pointStore(env, U).want(draftId);
    await go(["words", "words"]);
    const row = await pointStore(env, U).get(draftId);
    expect(row?.status).toBe("failed");
    expect(row?.points).toHaveLength(3);
    expect(await page("points")).toContain("It answered without giving the points.");
  });

  it("says when the report has changed since", async () => {
    await pointStore(env, U).want(draftId);
    await go([FOUND, JUDGED]);
    await d1Drafts(env, U).save(draftId, { body: `${BODY}\nMore.` });
    expect(await page("points")).toContain("The report has changed since");
  });

  it("shows what a report has so far while it is being written", async () => {
    expect(await researchNow(env, U, draftId)).toBeNull();
    const half = BODY.replace(`"${FACTS[0][0]}" [1]`, "_(to write)_");
    await d1Drafts(env, U).save(draftId, { body: half });
    const now = await researchNow(env, U, draftId);
    expect(now).toMatchObject({ notes: 4, pages: 1 });
    expect(now?.sections).toEqual([
      { heading: "What was agreed", facts: 2, written: true },
      { heading: "What was built", facts: 2, written: false },
    ]);
    await chatStore(env, U).begin(chatId);
    const html = await page();
    expect(html).toContain("facts checked");
    expect(html).toContain("Did the fund build what it paid for?");
    expect(html).not.toContain("Read the report");
  });
});

it("gives the writer the picked points, their facts and the case to answer", async () => {
  const { points } = await find([FOUND, JUDGED]);
  const brief = pointsBrief("The made-up fund", "the-made-up-fund", points.slice(0, 2));
  expect(brief).toContain("(id: the-made-up-fund)");
  expect(brief).toContain("do not ask me about them again");
  expect(brief).toContain(FACTS[2][0]);
  expect(brief).toContain("The case against it, to be answered beside it: Most are not due yet.");
  expect(brief).not.toContain("only nine exist");
});

describe("asking", () => {
  it("offers what for, how long and who, and works without a script", () => {
    const html = renderResearch({ list: [], connected: true, claim: true });
    expect(html).toContain('action="/op/research/start"');
    expect(html.match(/type="radio" form="rs-ask"/g)).toHaveLength(6);
    expect(html).toMatch(/value="claim" checked/);
    expect(html).toContain('id="rs-ask"');
  });
  it("reads his question and the report's short version plainly", () => {
    expect(questionOf("Research this: did it work?\n\nMake it a short report.")).toBe(
      "Did it work?",
    );
    expect(shortVersion(BODY)).toBe("This looked at a made-up fund. Nine stations are open.");
    expect(shortVersion("## TL;DR\n\n_(to write)_\n")).toBe("");
  });
});

it("starts nothing without a point that held up", async () => {
  const { default: app } = await import("../src/operator/routes/research-tool");
  const { points } = await find([FOUND, JUDGED]);
  const store = pointStore(env, U);
  await store.want(draftId);
  await store.keep(draftId, points, fingerprint(BODY), 1);
  const post = async (p: number[]) => {
    const r = await app.request(
      `/chat/${chatId}/points/write`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ p }),
      },
      env,
    );
    return { status: r.status, body: (await r.json()) as { error?: string } };
  };
  expect(await post([])).toMatchObject({ status: 409, body: { error: "Pick a point first." } });
  // Number 3 is the one that did not hold up.
  expect((await post([3])).body.error).toMatch(/did not hold up/);
});
