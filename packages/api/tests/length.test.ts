// How long a piece is: read from what he says, counted in code (length.ts).

import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { holdLength } from "../src/chat/piece";
import type { Env } from "../src/env";
import { reportChecks } from "../src/site/pages/write";
import { type StreamFn, runTurn } from "../src/write/agent";
import { memoryDrafts } from "../src/write/drafts";
import { lengthAsked, lengthLine, offLength } from "../src/write/length";
import { wordCount } from "../src/write/progress";
import { teamReport } from "../src/write/team";

const said = (t: string, now = 0, kind: "article" | "research" = "article") =>
  lengthAsked(t, now, kind);

describe("the length he asks for", () => {
  it("is read from his own words", () => {
    expect(said("Write a short piece about the clean aircraft fund")).toMatchObject({ max: 650 });
    expect(said("write me a 500 word article on coal")).toMatchObject({ min: 425, max: 575 });
    expect(said("An essay on McLuhan, 2,500 to 3,000 words")).toMatchObject({
      min: 2500,
      max: 3000,
    });
    expect(said("a piece on rent, under 800 words")).toEqual({
      max: 800,
      say: "at most 800 words",
    });
    expect(said("a long essay on figure and ground")).toEqual({
      min: 1800,
      say: "a long piece: at least 1,800 words",
    });
    expect(said("a short report on drones", 0, "research")).toMatchObject({ max: 1200 });
  });

  it("is worked out from the piece there is", () => {
    expect(said("make it half as long", 2000)).toMatchObject({ min: 850, max: 1150 });
    expect(said("cut it in half", 2000)).toMatchObject({ max: 1150 });
    expect(said("cut 500 words", 2000)).toMatchObject({ min: 1275, max: 1725 });
    expect(said("cut it down to 500 words", 2000)).toMatchObject({ min: 425, max: 575 });
    expect(said("it's still too long", 1000)).toMatchObject({ max: 747 });
    expect(said("Make this longer", 1000)).toMatchObject({ min: 1300 });
  });

  it("is not made up when he names none, or means only a part", () => {
    for (const t of [
      "Write an essay about tax and McLuhan",
      "Research how long it takes to build a rail line",
      "write a piece from the short report I added",
      "keep the first 20 words",
    ])
      expect(said(t), t).toBeNull();
    for (const t of [
      "add a 300 word section on Ontario",
      "the opening is too long",
      "say that spending fell by half",
      "> A paragraph he clicked.\n\nmake it half as long",
    ])
      expect(said(t, 2000), t).toBeNull();
    // A research report is as long as its evidence unless he says.
    expect(said("a detailed long report on rail", 0, "research")).toBeNull();
  });

  it("counts what a reader reads", () => {
    expect(
      wordCount(
        '## A heading\nOne <q doc="a" section="Some long words here">two three</q> [four](doc:x-y).\n## Sources\n1. No',
      ),
    ).toBe(4);
  });
});

const env = {
  LOG_LEVEL: "error",
  DB: {
    prepare: () => ({
      bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }),
    }),
  },
} as unknown as Env;
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
function script(list: unknown[][]) {
  const calls: Array<{ messages: unknown[] }> = [];
  const stream = ((params: { messages: unknown[] }) => {
    calls.push(structuredClone(params));
    const content = list.shift() ?? [{ type: "text", text: "done" }];
    const tool = content.some((b) => (b as { type: string }).type === "tool_use");
    return {
      on() {
        return this;
      },
      finalMessage: async () =>
        ({
          role: "assistant",
          content,
          stop_reason: tool ? "tool_use" : "end_turn",
          usage: { input_tokens: 1, output_tokens: 1 },
        }) as unknown as Anthropic.Beta.BetaMessage,
    };
  }) as unknown as StreamFn;
  return { stream, calls };
}
const write = (id: string, body: string) => [
  {
    type: "tool_use",
    id,
    name: "write_draft",
    input: { title: "T", dek: "D", topic: "Economy", thesis: "Th", based_on: ["d"], body },
  },
];
const ok = [{ type: "text", text: "It is on the page." }];

describe("the writer", () => {
  it("cannot finish at three times the length he asked for", async () => {
    const store = memoryDrafts();
    const d = await store.create();
    await holdLength(store, d.id, ["Go ahead", "Write a short piece about coal"]);
    const f = script([write("a", words(1950)), ok, write("b", words(600)), ok]);
    await runTurn({
      stream: f.stream,
      env,
      store,
      draftId: d.id,
      text: "Go ahead",
      emit: () => {},
    });
    const after = await store.get(d.id);
    expect(wordCount(after?.body ?? "")).toBe(600);
    // The length asked for outlives the save that names the piece.
    expect(after?.meta).toMatchObject({ title: "T", length: { max: 650 } });
    expect(f.calls).toHaveLength(4);
    expect(JSON.stringify(f.calls[1]?.messages)).toContain("Cut it to 650 words or fewer");
  });

  it("is told twice at most, and once when the evidence runs out", async () => {
    for (const [text, size, calls] of [
      ["about 500 words", 3000, 4],
      ["a long essay", 700, 3],
    ] as const) {
      const store = memoryDrafts();
      const d = await store.create();
      await holdLength(store, d.id, [`Write ${text} on coal`]);
      const f = script([write("a", words(size)), ok, ok, ok, ok]);
      await runTurn({ stream: f.stream, env, store, draftId: d.id, text: "Go", emit: () => {} });
      expect(f.calls, text).toHaveLength(calls);
    }
  });

  it("writes as long as it needs when no length was asked for", async () => {
    const store = memoryDrafts();
    const d = await store.create();
    await holdLength(store, d.id, ["Write an essay on tax and McLuhan"]);
    const f = script([write("a", words(6000)), ok]);
    await runTurn({ stream: f.stream, env, store, draftId: d.id, text: "Go", emit: () => {} });
    expect(f.calls).toHaveLength(2);
    expect(wordCount((await store.get(d.id))?.body ?? "")).toBe(6000);
  });

  it("is held to a length only until he asks for something else", async () => {
    const store = memoryDrafts();
    const d = await store.create();
    await holdLength(store, d.id, ["A short piece on coal"]);
    await holdLength(store, d.id, ["Go ahead with those"]);
    expect((await store.get(d.id))?.meta.length?.max).toBe(650);
    await store.save(d.id, { body: words(600) });
    await holdLength(store, d.id, ["Add what Alberta said"]);
    expect((await store.get(d.id))?.meta.length).toBeUndefined();
    await holdLength(store, d.id, ["make it half as long"]);
    expect((await store.get(d.id))?.meta.length).toMatchObject({ max: 345 });
  });
});

describe("a research report", () => {
  const found = [{ n: 1, heading: "Cost", notes: 9, pages: 4, said: "" }];
  it("runs as long as its evidence, unless he asked for a length", () => {
    expect(teamReport(found, { sources: 20 })).toContain("about 5,000 words across the Details");
    const short = teamReport(found, { sources: 20, asked: "a short report: 600 to 1,200 words" });
    expect(short).toContain("Chris asked for a short report");
    expect(short).not.toContain("5,000");
  });

  it("must be planned to the length he asked for", async () => {
    const store = memoryDrafts();
    const d = await store.create("research");
    await holdLength(store, d.id, ["A short report on rail costs"]);
    const outline = (n: number) => [
      {
        type: "tool_use",
        id: `o${n}`,
        name: "write_outline",
        input: { title: "Rail", topic: "Economy", sections: [{ heading: "Cost", words: n }] },
      },
    ];
    const f = script([outline(4000), outline(700), ok]);
    await runTurn({ stream: f.stream, env, store, draftId: d.id, text: "Go", emit: () => {} });
    expect(JSON.stringify(f.calls[1]?.messages)).toContain("at most 900 words in all");
    expect((await store.get(d.id))?.body).toContain("## Details");
  });

  it("shows what the reviewers raised and which sources are one", async () => {
    const store = memoryDrafts();
    const d = await store.create("research");
    await store.save(d.id, {
      body: "Rail costs fell in 2024.",
      meta: {
        review: [
          {
            section: 1,
            kind: "overstated",
            sentence: "Rail costs fell in 2024.",
            why: "One line did.",
          },
          { section: 2, kind: "unsupported", sentence: "Gone now.", why: "Not in it." },
        ],
        sources: {
          cited: 9,
          independent: 7,
          echoes: [{ why: "publisher", sources: [2, 5], runs: 0, sample: "cbc.ca" }],
        },
      },
    });
    const html = reportChecks((await store.get(d.id)) as never);
    expect(html).toContain("The reviewers raised 2 points, 1 not changed yet");
    expect(html).toContain("9 sources cited, about 7 of them independent");
    expect(html).toContain("Sources 2, 5: all from cbc.ca");
  });
});

it("says how far off a piece is, in words", () => {
  const a = lengthAsked("a short piece");
  if (!a) throw new Error("no length");
  expect(offLength(a, 1950)).toBe(true);
  expect(lengthLine(a, 500)).toContain("That is the length Chris asked for");
  expect(lengthLine(undefined, 6000)).toBe(
    "LENGTH: 6,000 words, not counting Sources or headings.",
  );
});

it("gives a live check numbers and never what was said", async () => {
  const src = (await import("node:fs")).readFileSync("src/operator/routes/chat.ts", "utf8");
  const answer = src.slice(src.indexOf("numbers only"), src.indexOf("// Stop: the writer"));
  expect(answer).toContain("words: wordCount(");
  expect(answer).not.toMatch(/title|\.text|\bsaid:|items/);
});
