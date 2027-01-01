// The script of a video, written whole (src/clips/writer.ts): what code holds
// whatever the model answers.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { ClipRow } from "../src/clips/data";
import {
  type StackPlan,
  type YouPart,
  newStack,
  planOf,
  stackById,
  stackTakes,
  undoStack,
  writeParts,
} from "../src/clips/stack";
import {
  EXPLAIN_HOW,
  LINE_HOW,
  SAY_HOW,
  WRITE_HOW,
  begin,
  checksOn,
  clipsFor,
  playing,
  readScript,
  restsOf,
  sentencesOf,
  stretchOf,
  writeLine,
  writeScript,
} from "../src/clips/writer";
import type { Env } from "../src/env";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const A = "a".repeat(16);
const B = "b".repeat(16);
const C = "c".repeat(16);
const CUES = [
  { t0: 1, t1: 3, text: "We have seen a rise." },
  { t0: 3.2, t1: 6, text: "Attacks have probably gone up" },
  { t0: 6, t1: 9, text: "tenfold in the last few months." },
  { t0: 9.4, t1: 12, text: "But that is not a warning of anything soon." },
];

let env: Env;
let db: Sqlite;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec(
    "INSERT INTO clip_sources (id, day, title, source) VALUES ('s1', '2026-12-15', 'News', 'ctv')",
  );
  for (const [id, headline, start] of [
    [A, "Carney on attacks rising tenfold", 100],
    // The same half minute of the same recording, cut again.
    [B, "Carney on attacks, cut again", 104],
    [C, "Macklem on payments going down", 900],
  ] as const)
    db.prepare(
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, reasons, related, around, status, public, clip_key, clip_start, clip_end, headline, story, post_score, burn_cues)
       VALUES (?, 's1', '2026-12-15', ?, ?, 'x', 1, '[]', '[]', '[]', 'cut', 1, ?, ?, ?, ?, 'Cyberattacks', ?, ?)`,
    ).run(
      id,
      start,
      start + 30,
      `clips/${id}.mp4`,
      start,
      start + 30,
      headline,
      id === A ? 9 : 7,
      JSON.stringify(CUES),
    );
  env = {
    DB: sqliteD1(db),
    SESSION_SECRET: "x".repeat(40),
    FILES: { get: async () => null, put: async () => {}, delete: async () => {} },
  } as unknown as Env;
});

/** Claude, answering with these through whichever tool it is given. */
const claude = (...answers: Array<Record<string, unknown>>) => {
  const asked: string[] = [];
  const stream = ((p: {
    tools: Array<{ name: string }>;
    messages: Array<{ content: string }>;
  }) => ({
    finalMessage: async () => {
      asked.push(String(p.messages[0]?.content));
      return {
        content: [{ type: "tool_use", name: p.tools[0]?.name, input: answers.shift() ?? {} }],
        usage: { input_tokens: 10_000, output_tokens: 4_000 },
      };
    },
  })) as never;
  return { stream, asked };
};
const plan = async (id: string): Promise<StackPlan> => planOf((await stackById(env, id)) as never);

describe("a clip as sentences", () => {
  it("joins captions, and ends one only where a caption ends", () => {
    const s = sentencesOf(CUES);
    expect(s.map((x) => x.text)).toEqual([
      "We have seen a rise.",
      "Attacks have probably gone up tenfold in the last few months.",
      "But that is not a warning of anything soon.",
    ]);
    expect(s[1]).toMatchObject({ t0: 3.2, t1: 9 });
  });
  it("ends one in the middle of a caption where the word was heard", () => {
    const cues = [
      { t0: 0, t1: 4, text: "We are doing a lot. We are getting" },
      { t0: 4, t1: 6, text: "bombarded, you know." },
    ];
    const heard = "We are doing a lot We are getting bombarded you know"
      .split(" ")
      .map((word, i) => ({ word, start: i * 0.5, end: i * 0.5 + 0.4 }));
    expect(sentencesOf(cues, heard)).toEqual([
      { t0: 0, t1: 2.4, text: "We are doing a lot." },
      { t0: 2.5, t1: 5.4, text: "We are getting bombarded, you know." },
    ]);
    expect(sentencesOf(cues)).toHaveLength(1);
  });
  it("takes its times from the captions, never into the sentence beside it", () => {
    const s = sentencesOf(CUES);
    expect(stretchOf(s, 2, 2, 30)).toEqual({ from: 3, to: 9.35 });
    expect(stretchOf(s, 1, 3, 30)).toEqual({ from: 0, to: 12.35 });
    expect(stretchOf(s, 3, 2, 30)).toBeNull();
    expect(stretchOf(s, 2, 9, 30)).toBeNull();
    expect(playing(s, 3, 9.35)).toEqual([2, 2]);
  });
});

describe("what the writer answers", () => {
  const clip = {
    id: A,
    clip_start: 100,
    clip_end: 130,
    burn_cues: JSON.stringify(CUES),
  } as never as ClipRow;
  const page = {
    title: "The centre's report",
    url: "https://example.org/r",
    text: "It handled 2,561 incidents in the year.",
  };

  it("keeps real stretches and joins two lines in a row", () => {
    const got = readScript(
      [
        { kind: "clip", clip: 1, first: 2, last: 2, why: "The number" },
        { kind: "you", say: "That is his number.", look: "pause" },
        { kind: "you", say: "Nobody else has it.", look: "full" },
        { kind: "clip", clip: 7, first: 1, last: 1 },
        { kind: "clip", clip: 1, first: 2, last: 2 },
        { kind: "clip", clip: 1, first: 3, last: 3 },
      ],
      [clip],
      [],
    );
    expect(
      got.map((p) => (p.kind === "clip" ? [p.from, p.to] : p.kind === "you" && p.say)),
    ).toEqual([[3, 9.35], "That is his number. Nobody else has it.", [9.2, 12.35]]);
  });

  it("keeps a source only when its words are there", () => {
    expect(restsOf([{ source: 1, quote: "handled 2,561 incidents" }], [page])).toEqual([
      { quote: "handled 2,561 incidents", title: page.title, url: page.url },
    ]);
    expect(restsOf([{ source: 1, quote: "handled 9,000 incidents" }], [page])).toEqual([]);
    expect(restsOf([{ source: 4, quote: "handled 2,561 incidents" }], [page])).toEqual([]);
  });

  it("marks a figure nothing gives and words nobody said", () => {
    const p = (say: string, rests: YouPart["rests"] = []): YouPart => ({
      id: "p1",
      kind: "you",
      look: "pause",
      say,
      rests,
    });
    const heard = "Attacks have probably gone up tenfold";
    expect(checksOn(p("They counted 4,100 of them."), heard)[0]).toContain("4,100");
    expect(
      checksOn(
        p("About 2,561 of them.", [{ quote: "handled 2,561 incidents", title: "", url: "" }]),
        heard,
      ),
    ).toEqual([]);
    expect(checksOn(p("He said “gone up tenfold, for sure”."), heard)).toHaveLength(1);
    expect(checksOn(p("He said “probably gone up tenfold”."), heard)).toEqual([]);
    // What stands between two quotations is his.
    expect(
      checksOn(p('It had a "probably" on it, and it meant "gone up tenfold".'), heard),
    ).toEqual([]);
  });

  it("is never told to write a kind of video, which puts on a voice", () => {
    for (const how of [WRITE_HOW, LINE_HOW])
      expect(how).not.toMatch(
        /video essay|documentary|reaction video|script writer|viral|engaging/i,
      );
  });
});

describe("writing a video", () => {
  const ANSWER = {
    point: "Nobody can say where tenfold comes from.",
    title: "The tenfold claim",
    parts: [
      { kind: "clip", clip: 1, first: 1, last: 2 },
      { kind: "you", say: "Tenfold is his number, and he gave no source for it.", look: "pause" },
      { kind: "clip", clip: 2, first: 3, last: 3 },
      { kind: "you", say: "So which is it?", look: "full" },
    ],
    needs: [{ fact: "The centre's own count", search: "cyber centre annual count" }],
  };

  it("reads each stretch of a recording once", async () => {
    const { id } = await newStack(env, { title: "Cyberattacks", story: "Cyberattacks" });
    expect((await clipsFor(env, await plan(id))).map((c) => c.id)).toEqual([A, C]);
  });

  it("goes from a story to a whole script, through the job list", async () => {
    const b = await begin(env, { story: "Cyberattacks", minutes: 2, tone: "edge" });
    const id = String(b.id);
    const job = db.prepare("SELECT kind, args, page FROM admin_jobs").get() as Record<
      string,
      string
    >;
    expect(job.kind).toBe("script");
    const c = claude(ANSWER);
    const r = await writeScript(env, id, JSON.parse(String(job.args)), () => {}, c);
    expect(r.ok).toBe(true);
    expect(c.asked[0]).toContain("LENGTH: about 2 minutes");
    expect(c.asked[0]).toContain("2. (3 s) Attacks have probably gone up tenfold");
    const p = await plan(id);
    expect(p.title).toBe("The tenfold claim");
    expect(p.parts.map((x) => (x.kind === "clip" ? x.clip : x.kind === "you" && x.say))).toEqual([
      A,
      "Tenfold is his number, and he gave no source for it.",
      C,
      "So which is it?",
    ]);
    expect(p.note).toMatchObject({ point: ANSWER.point, cents: 12, minutes: 2 });
  });

  it("checks what is claimed before writing one to read out, and has its clips drawn", async () => {
    const { beginSpoken, getReady } = await import("../src/clips/spoken");
    const b = await beginSpoken(env, { story: "Cyberattacks", minutes: 1 });
    const id = String(b.id);
    const job = () =>
      db.prepare("SELECT kind, args, page FROM admin_jobs ORDER BY rowid DESC").get() as Record<
        string,
        string
      >;
    expect(job().page).toBe(`/admin/say/${id}`);
    const c = claude(
      { checks: [{ fact: "How many attacks there were", search: "cyberattacks yearly count" }] },
      {
        ...ANSWER,
        parts: [
          { kind: "clip", clip: 1, first: 1, last: 2 },
          {
            kind: "you",
            say: "The count went from 40 to 44.",
            look: "show",
            rests: [{ source: 1, quote: "from 40 to 44" }],
            show: {
              kind: "chart",
              title: "Attacks",
              items: [
                { label: "2025", value: 40, text: "40" },
                { label: "2026", value: 44, text: "44" },
              ],
            },
          },
        ],
      },
      {
        lines: [
          {
            line: 1,
            heard: "something went up",
            comment: "It still went up.",
            beaten: true,
            clear: false,
            say: "Attacks went from 40 a year to 44 a year, so they did go up, but only by a few.",
          },
        ],
      },
    );
    const searched: string[] = [];
    const look = {
      search: async (_e: unknown, q: string) => {
        searched.push(q);
        return [{ url: "https://stat.example/count", title: "Count" }];
      },
      read: async (_e: unknown, url: string) => ({
        url,
        title: "The count",
        text: "Attacks a year went from 40 to 44.",
      }),
    };
    const r = await writeScript(env, id, JSON.parse(String(job().args)), () => {}, {
      ...c,
      look,
    } as never);
    expect(r).toMatchObject({ ok: true });
    expect(searched).toEqual(["cyberattacks yearly count"]);
    expect(c.asked).toHaveLength(3);
    expect(c.asked[1]).toContain("Attacks a year went from 40 to 44.");
    // The listener is given what is heard, and nothing else.
    expect(c.asked[2]).toContain("CHRIS, LINE 1: The count went from 40 to 44.");
    expect(c.asked[2]).not.toContain("stat.example");
    const p = await plan(id);
    // Written to start on a clip, it is given an opening of his: the point.
    expect(p.parts.map((x) => x.kind)).toEqual(["you", "clip", "you"]);
    expect((p.parts[2] as YouPart).say).toContain("so they did go up");
    expect((p.parts[2] as YouPart).back).toEqual({ say: "It still went up.", beaten: true });
    // What he changes before he reads it goes to the writer the next time.
    const { hisChanges } = await import("../src/clips/talk");
    expect(await hisChanges(env)).toBe("");
    const mine = "So they went up a bit, from 40 to 44, and he is calling that a flood.";
    const parts = p.parts.map((x) => (x.kind === "you" ? { ...x, say: mine } : x));
    await writeParts(env, id, parts, { point: "", needs: [], cents: 0 });
    expect(await hisChanges(env)).toContain(`WHAT HE MADE IT: ${mine}`);
    expect(p.parts[2]).toMatchObject({ look: "show", show: { kind: "chart" } });
    expect(job().kind).toBe("ready");
    // Its clip becomes a turn straight from the recording, or stays if that has gone.
    const ready = await getReady(env, id, async () => {}).catch((e: Error) => ({
      line: e.message,
    }));
    expect((await plan(id)).parts.map((x) => x.kind)).toEqual([
      "you",
      expect.stringMatching(/^(turn|clip)$/),
      "you",
    ]);
    expect(ready.line).toBeTruthy();
  });

  it("does not take a plainer line that brings in a figure nobody gave", async () => {
    const { id } = await newStack(env, {
      title: "Cyberattacks",
      story: "Cyberattacks",
      more: { spoken: true },
    });
    const none = { search: async () => [], read: async () => null };
    const c = claude({ checks: [] }, ANSWER, {
      lines: [
        {
          line: 1,
          heard: "",
          clear: false,
          say: "There were 9,312 of them, so tenfold is his number.",
        },
      ],
    });
    await writeScript(env, id, {}, () => {}, { ...c, look: none } as never);
    expect((await plan(id)).parts.some((x) => x.kind === "you" && /9,312/.test(x.say))).toBe(false);
  });

  it("changes what he asks for, keeps the rest and its recordings, and can be undone", async () => {
    const { id } = await newStack(env, { title: "Mine", story: "Cyberattacks" });
    await writeScript(env, id, {}, () => {}, claude(ANSWER));
    const before = await plan(id);
    const [, first, , last] = before.parts;
    db.prepare("UPDATE clip_commentaries SET takes = ? WHERE id = ?").run(
      JSON.stringify([{ part: first?.id, rec: 0, from: 1, to: 5 }]),
      id,
    );
    const c = claude({
      ...ANSWER,
      parts: [
        { kind: "same", id: before.parts[0]?.id },
        { kind: "same", id: first?.id },
        { kind: "clip", clip: 2, first: 1, last: 1 },
        { kind: "you", say: "He never said.", look: "full" },
      ],
    });
    await writeScript(env, id, { change: "Shorter ending" }, () => {}, c);
    expect(c.asked[0]).toContain("WHAT HE WANTS CHANGED: Shorter ending");
    expect(c.asked[0]).toContain(`[${first?.id}] CHRIS (recorded)`);
    const after = await plan(id);
    // A title he typed stays.
    expect(after.title).toBe("Mine");
    expect(after.parts[1]?.id).toBe(first?.id);
    expect(after.parts[3]?.id).not.toBe(last?.id);
    expect(stackTakes((await stackById(env, id)) as never)).toHaveLength(1);
    expect(await undoStack(env, id)).toBe(true);
    expect((await plan(id)).parts.map((x) => x.id)).toEqual(before.parts.map((x) => x.id));
  });

  it("looks up what was missing and lets a line rest on the page it read", async () => {
    const { id } = await newStack(env, { title: "Cyberattacks", story: "Cyberattacks" });
    await writeScript(env, id, {}, () => {}, claude(ANSWER));
    const c = claude({
      ...ANSWER,
      needs: [],
      parts: [
        { kind: "clip", clip: 1, first: 2, last: 2 },
        {
          kind: "you",
          say: "The centre handled 2,561 of them all year.",
          look: "over",
          rests: [{ source: 1, quote: "handled 2,561 incidents" }],
        },
      ],
    });
    const look = {
      search: async () => [],
      find: async () => ({ urls: ["https://www.cyber.gc.ca/r"], cents: 1 }),
      read: async (_: Env, url: string) => ({
        title: "Report",
        url,
        text: "It handled 2,561 incidents.",
      }),
    } as never;
    await writeScript(env, id, { web: true }, () => {}, { ...c, look });
    const line = (await plan(id)).parts[1] as YouPart;
    expect(line.rests).toEqual([
      { quote: "handled 2,561 incidents", title: "Report", url: "https://www.cyber.gc.ca/r" },
    ]);
  });

  it("says why when nothing usable came back, and leaves the script alone", async () => {
    const { id } = await newStack(env, { title: "Cyberattacks", story: "Cyberattacks" });
    await writeScript(env, id, {}, () => {}, claude(ANSWER));
    const had = (await plan(id)).parts;
    const r = await writeScript(env, id, { change: "x" }, () => {}, claude({ parts: [] }));
    expect(r.ok).toBe(false);
    const p = await plan(id);
    expect(p.parts).toEqual(had);
    expect(p.note?.error).toContain("Try again");
  });

  it("rewrites one line without taking the old recording for it", async () => {
    const { id } = await newStack(env, { title: "Cyberattacks", story: "Cyberattacks" });
    await writeScript(env, id, {}, () => {}, claude(ANSWER));
    const had = await plan(id);
    const line = had.parts[1] as YouPart;
    await writeParts(env, id, had.parts, had.note as never);
    const r = await writeLine(env, id, line.id, "Shorter", claude({ say: "Says who?", rests: [] }));
    expect(r.ok).toBe(true);
    const now = (await plan(id)).parts[1] as YouPart;
    expect(now.say).toBe("Says who?");
    expect(now.id).toBe(r.part);
    expect(now.id).not.toBe(line.id);
  });
});

describe("what he asked of every script (1 January 2027)", () => {
  it("is in front of every writer of his lines", () => {
    for (const how of [SAY_HOW, EXPLAIN_HOW, LINE_HOW]) {
      expect(how).toContain("He never does a sum out loud");
      expect(how).toContain("Real names");
    }
  });
  it("explains by telling one story, and argues by testing a claim", () => {
    expect(EXPLAIN_HOW).toContain("Who wants what?");
    expect(EXPLAIN_HOW).not.toContain("IT IS A JUDGEMENT");
    expect(SAY_HOW).toContain("IT IS A JUDGEMENT");
    expect(SAY_HOW).not.toContain("Who wants what?");
  });
});
