// Answering somebody else's video in the Studio (src/clips/answer.ts).

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import {
  checkLines,
  checkRests,
  creditOf,
  fixWords,
  overreach,
  partsFor,
  prepare,
  putAnswers,
  readAnswers,
  setPlay,
  settle,
  settleFor,
  startAnswer,
  theirs,
  withAnswers,
} from "../src/clips/answer";
import {
  type ClipPart,
  type StackPart,
  type YouPart,
  changeParts,
  newStack,
  planOf,
  removeStack,
  renderParts,
  saveStack,
  setAnswering,
  stackById,
  undoStack,
} from "../src/clips/stack";
import { callDesk } from "../src/clips/stack-mcp";
import { checksOn } from "../src/clips/writer";
import type { Env } from "../src/env";
import operator from "../src/operator/routes";
import { markField, transcript } from "../src/site/pages/video-answer";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const TT = "tt:7719990825383415047";
const LINK = "https://www.tiktok.com/@someone/video/7719990825383415047";
const W = "d".repeat(16);
const SAID = [
  { t0: 0, t1: 4, text: "This bill passed yesterday." },
  { t0: 4.5, t1: 9, text: "It is a disaster for this country." },
  { t0: 9.5, t1: 15, text: "Nothing will get built because every project ends up in court." },
  { t0: 16, t1: 22, text: "And these projects will wipe out whole species by spring." },
  { t0: 23, t1: 26, text: "I am really tired today." },
];
const LEN = 27;

let env: Env;
let db: Sqlite;
let files: Map<string, string | ArrayBuffer>;
let id: string;
beforeEach(async () => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  files = new Map();
  env = {
    DB: sqliteD1(db),
    FILES: {
      get: async (k: string) => {
        const v = files.get(k);
        return v === undefined ? null : { text: async () => String(v) };
      },
      put: async (k: string, v: string) => void files.set(k, v),
      list: async () => ({ objects: [] }),
      delete: async (k: string | string[]) => {
        for (const x of [k].flat()) files.delete(x);
      },
    },
  } as unknown as Env;
  db.prepare(
    "INSERT INTO clip_sources (id, source, title, day, status, media_url, cues_key) VALUES (?, 'web:Someone', 'The bill', '2026-12-16', 'read', 'https://x.example/v.mp4', 'cues')",
  ).run(TT);
  db.prepare(
    "INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, status, kind, public, clip_key, vertical_key, clip_start, clip_end, headline, burn_cues) VALUES (?, ?, '2026-12-16', 0, ?, 'x', 0, 'whole', 'whole', 0, 'clips/w.mp4', 'clips/w-v.mp4', 0, ?, 'The bill', ?)",
  ).run(W, TT, LEN, LEN, JSON.stringify(SAID));
  id = (await newStack(env, { title: "Answering" })).id;
  await setAnswering(env, id, {
    source: TT,
    link: LINK,
    who: "Someone",
    state: "ready",
    play: "answered",
    clip: W,
    tall: true,
  });
});
const plan = async () => planOf((await stackById(env, id)) as never);
const shape = (parts: StackPart[]) =>
  parts.map((p) =>
    p.kind === "clip"
      ? [p.from, p.to]
      : p.kind === "turn"
        ? p.id
        : p.mark?.name || (p.last ? "last" : "you"),
  );
const A2 = { first: 2, last: 2, kind: "loaded", name: "Verdict before evidence", say: "Why?" };
const A3 = { first: 3, last: 4, kind: "leap", name: "Contradicts itself", say: "Which is it?" };

describe("answering line by line", () => {
  it("puts each answer after the whole of the line it answers, in the order said", async () => {
    const r = await putAnswers(env, id, [A3, A2], { close: "That is the pattern." });
    expect(r.line).toBe("2 lines answered.");
    const p = await plan();
    expect(shape(p.parts)).toEqual([
      [4.3, 9.35],
      "Verdict before evidence",
      [9.3, 22.35],
      "Contradicts itself",
      "last",
    ]);
    const you = p.parts[1] as YouPart;
    expect(you.mark?.quote).toBe("It is a disaster for this country.");
  });

  it("takes only lines there are, and says which were not", () => {
    const r = readAnswers([{ first: 4, last: 9 }, { first: 0, last: 1 }, A2], SAID, LEN);
    expect(r.answers).toHaveLength(1);
    expect(r.wrong[0]).toContain("no line 4 to 9");
  });

  it("plays all of it with him between, and back, with nothing said twice", async () => {
    await putAnswers(env, id, [A2, A3]);
    const before = await plan();
    await setPlay(env, id, "all");
    const all = shape((await plan()).parts);
    expect(all[0]).toEqual([0, 9.35]);
    expect(all[2]).toEqual([9.35, 22.35]);
    expect(all.at(-1)).toEqual([22.35, LEN]);
    await setPlay(env, id, "answered");
    expect(shape((await plan()).parts)).toEqual(shape(before.parts));
  });

  it("takes their line out with his answer to it, and brings both back", async () => {
    await putAnswers(env, id, [A2, A3]);
    const p = await plan();
    const you = p.parts[1] as YouPart;
    await saveStack(env, id, { parts: changeParts(p.parts, "remove", you.id) });
    expect(shape((await plan()).parts)).toEqual([[9.3, 22.35], "Contradicts itself"]);
    await undoStack(env, id);
    expect(shape((await plan()).parts)).toHaveLength(4);
  });

  it("keeps an answer in step when what plays of theirs is moved", async () => {
    await putAnswers(env, id, [A2]);
    const p = await plan();
    const clip = p.parts[0] as ClipPart;
    await saveStack(env, id, {
      parts: changeParts(p.parts, "save", clip.id, { from: 0, to: 9.4 }),
    });
    const after = await plan();
    expect((after.parts[1] as YouPart).mark).toMatchObject({ from: 0, to: 9.4 });
    expect((after.parts[1] as YouPart).mark?.name).toBe("Verdict before evidence");
  });

  it("lets him name what is wrong, and never lets a form change whose words they were", async () => {
    await putAnswers(env, id, [{ first: 2, last: 2 }]);
    const you = (await plan()).parts[1] as YouPart;
    await saveStack(env, id, {
      parts: changeParts((await plan()).parts, "save", you.id, {
        mark: "Exaggeration",
        say: "No.",
      }),
    });
    const now = (await plan()).parts[1] as YouPart;
    expect(now).toMatchObject({ say: "No.", mark: { name: "Exaggeration", quote: SAID[1]?.text } });
    expect(markField(now)).toContain('value="Exaggeration"');
  });

  it("puts misheard words right, in the answer too, and leaves the times alone", async () => {
    await putAnswers(env, id, [A2]);
    expect(await fixWords(env, id, 2, "It is a disaster for the coast.")).toBe(true);
    const you = (await plan()).parts[1] as YouPart;
    expect(you.mark).toMatchObject({ quote: "It is a disaster for the coast.", from: 4.3 });
    expect((await theirs(env, await plan()))?.said[1]).toMatchObject({ t0: 4.5, t1: 9 });
    await fixWords(env, id, 2, "");
    expect(((await plan()).parts[1] as YouPart).mark?.quote).toBe(SAID[1]?.text);
    expect(await fixWords(env, id, 40, "x")).toBe(false);
  });

  it("keeps what he has recorded, and his own answers where nothing new covers them", () => {
    const made = (n: string, from: number, to: number): YouPart => ({
      id: n,
      kind: "you",
      say: n,
      look: "pause",
      mark: { kind: "claim", name: n, quote: "", from, to },
    });
    const had = [made("said", 0, 4), made("mine", 9, 15)];
    const fresh = [made("a", 0, 4), made("b", 16, 22)];
    const ids = (p: StackPart[]) => p.map((x) => x.id);
    expect(ids(withAnswers(had, fresh, new Set(["said"]), false))).toEqual(["said", "mine", "b"]);
    expect(ids(withAnswers(had, fresh, new Set(["said"]), true))).toEqual(["said", "b"]);
  });

  it("keeps another clip he added after the answer it followed", () => {
    const you = (n: string, from: number, to: number): StackPart => ({
      id: n,
      kind: "you",
      say: "",
      look: "pause",
      mark: { kind: "claim", name: n, quote: "", from, to },
    });
    const other: ClipPart = { id: "x", kind: "clip", clip: "e".repeat(16), from: 0, to: 5 };
    const out = partsFor([you("b", 10, 15), other, you("a", 0, 4)], W, LEN, "answered");
    expect(out.map((p) => (p.kind === "clip" ? p.from : p.id))).toEqual([0, "a", 10, "b", 0]);
  });
});

describe("the same test for him", () => {
  it("points at a word that claims too much, and not inside a quotation", () => {
    expect(overreach("She never gives a number.")[0]).toContain("“never”");
    expect(overreach('She says "everyone knows" and stops.')).toEqual([]);
    expect(overreach("It had nothing to do with strikes.")).toEqual([]);
  });
  it("does not take a section's number for a figure", () => {
    const say = (s: string): YouPart => ({ id: "a", kind: "you", say: s, look: "pause" });
    expect(checksOn(say("It is section 107 of the code, in Bill C-39."), "")).toEqual([]);
    expect(checksOn(say("It costs 107 million dollars."), "")).toHaveLength(1);
  });
  it("looks for each quotation on the page it names", async () => {
    const read = (async (_e: unknown, url: string) =>
      /gone/.test(url) ? null : { title: "T", url, text: "The Act ends in five years." }) as never;
    const r = await checkRests(
      env,
      [
        { quote: "ends in five years", title: "The Act", url: "https://a.example/act" },
        { quote: "ends in two years", title: "The Act", url: "https://a.example/act" },
        { quote: "anything at all", title: "", url: "https://a.example/gone" },
        { quote: "ends in five years", title: "x", url: "javascript:alert(1)" },
      ],
      read,
    );
    expect(r.map((x) => !!x.unread)).toEqual([false, true, true]);
    expect(r[2]?.title).toBe("a.example");
  });
});

describe("getting their video", () => {
  it("takes a full TikTok or YouTube link, once", async () => {
    expect((await startAnswer(env, "https://example.com/x")).ok).toBe(false);
    const a = await startAnswer(env, LINK);
    expect(a).toMatchObject({ ok: true, id });
    db.prepare("DELETE FROM clip_commentaries").run();
    const b = await startAnswer(env, LINK);
    expect(b.ok).toBe(true);
    // Read already, so it is made ready at once.
    expect(db.prepare("SELECT kind, target FROM admin_jobs").all()).toMatchObject([
      { kind: "answer", target: b.id },
    ]);
  });

  it("moves on when the recording is read, and says why one did not come", async () => {
    const on = (await plan()).on;
    if (!on) throw new Error("no video");
    const { clip: _c, ...bare } = on;
    await setAnswering(env, id, { ...bare, state: "waiting" });
    db.prepare("UPDATE clip_sources SET cues_key = NULL, status = 'seen'").run();
    await settleFor(env, TT);
    expect(db.prepare("SELECT COUNT(*) AS n FROM admin_jobs").get()).toEqual({ n: 0 });
    db.prepare("UPDATE clip_sources SET cues_key = 'cues', status = 'read'").run();
    await settleFor(env, TT);
    expect(db.prepare("SELECT COUNT(*) AS n FROM admin_jobs").get()).toEqual({ n: 1 });
    db.prepare(
      "UPDATE clip_sources SET cues_key = NULL, status = 'skipped', note = 'It is private'",
    ).run();
    await settle(env, id);
    expect((await plan()).on).toMatchObject({ state: "failed", line: "It is private" });
  });

  it("asks which part of a long one", async () => {
    const on = (await plan()).on;
    if (!on) throw new Error("no video");
    const { clip: _c, ...bare } = on;
    await setAnswering(env, id, { ...bare, state: "waiting" });
    files.set(
      "cues",
      JSON.stringify([
        { t: 0, end: 3, text: "a" },
        { t: 4000, end: 4003, text: "b" },
      ]),
    );
    await prepare(env, id);
    expect((await plan()).on).toMatchObject({ state: "long", seconds: 4004 });
  });

  it("names whose it is", () => {
    expect(creditOf("web:Rachel Gilmore", TT)).toBe("Rachel Gilmore, TikTok");
    expect(creditOf("cbc", "yt:abcdefghijk")).toBe("cbc, YouTube");
  });

  it("is deleted with its copy of their video", async () => {
    expect((await removeStack(env, id)).ok).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM clip_moments").get()).toEqual({ n: 0 });
  });
});

describe("what is drawn", () => {
  it("shows what is wrong while he talks, and an upright video's own part of the frame", async () => {
    await putAnswers(env, id, [A2]);
    const p = await plan();
    const you = p.parts[1] as YouPart;
    const parts = renderParts(p, [{ part: you.id, rec: 0, from: 1, to: 4, set: true } as never], {
      tall: true,
      clipUrl: (c, t) => `https://x/${c}${t ? "-v" : ""}.mp4`,
      recUrl: () => "https://x/rec.mp4",
      voiceOnly: () => false,
      words: () => [{ word: "Why?", start: 1.2, end: 3.5 }],
      pool: [],
      clean: () => true,
      upright: () => true,
    });
    expect(parts[1]).toMatchObject({
      kind: "me",
      label: "Verdict before evidence",
      still: { from_tall: true, crop: { y: 370, h: 800 } },
    });
  });

  it("lays out all they said, each line one he may press, with what is answered marked", async () => {
    await putAnswers(env, id, [A3]);
    const r = await stackById(env, id);
    const html = transcript(
      r as never,
      await plan(),
      { clip: {} as never, length: LEN, said: SAID },
      { busy: false, claude: false, recorded: 0 },
    );
    expect(html.match(/data-l="/g)).toHaveLength(5);
    expect(html.match(/class="m"/g)).toHaveLength(2);
    expect(html).toContain(">Contradicts itself</a>");
    expect(html).toContain("What Someone said");
  });
});

describe("Claude goes through it", () => {
  const reply = (name: string, input: unknown) => ({
    usage: { input_tokens: 1000, output_tokens: 500 },
    content: [{ type: "tool_use", name, input }],
  });
  it("reads, looks up, then writes, and keeps only words that are in a page", async () => {
    const asked: string[] = [];
    const stream = ((req: {
      tools: Array<{ name: string }>;
      messages: Array<{ content: string }>;
    }) => ({
      finalMessage: async () => {
        const tool = req.tools[0]?.name ?? "";
        asked.push(String(req.messages[0]?.content));
        return tool === "mark_lines"
          ? reply(tool, {
              lines: [{ first: 4, last: 4, kind: "leap", wrong: "No steps between." }],
              searches: [{ fact: "What the bill says on species", search: "bill species clause" }],
            })
          : reply(tool, {
              point: "It skips the steps.",
              lines: [
                {
                  first: 4,
                  last: 4,
                  kind: "leap",
                  name: "Slippery slope",
                  say: "What has to happen first?",
                  back: "It is a warning.",
                  rests: [
                    { source: 1, quote: "a permit may be issued only if" },
                    { source: 1, quote: "words that are not there at all" },
                  ],
                },
              ],
              close: "That is how the case is made.",
            });
      },
    })) as never;
    const look = {
      search: async () => [],
      find: async () => ({ urls: ["https://laws.justice.gc.ca/act"], cents: 1 }),
      read: async (_e: unknown, url: string) => ({
        title: "The Act",
        url,
        text: "In this Act a permit may be issued only if the species is safe.",
      }),
    } as never;
    const r = await checkLines(env, id, { take: "It is overdone" }, () => {}, { stream, look });
    expect(r.ok, r.line).toBe(true);
    expect(asked[0]).toContain("4. (16 s) And these projects");
    expect(asked[0]).toContain("It is overdone");
    expect(asked[1]).toContain("[1] The Act");
    const p = await plan();
    expect(shape(p.parts)).toEqual([[15.8, 22.35], "Slippery slope", "last"]);
    expect((p.parts[1] as YouPart).rests).toHaveLength(1);
    expect(p.note?.point).toBe("It skips the steps.");
  });
});

describe("in a chat with Claude", () => {
  it("reads the lines, answers them, and leaves the paid check alone", async () => {
    const read = (await callDesk(env, "read_video", { video: id })).content[0]?.text ?? "";
    expect(read).toContain("4. (16) And these projects will wipe out whole species by spring.");
    const done = await callDesk(env, "answer_lines", { video: id, answers: [A2], close: "So." });
    expect(done.content[0]?.text).toContain("on screen: Verdict before evidence");
    expect(done.content[0]?.text).toContain("his last word): So.");
  });
});

describe("the buttons", () => {
  const press = (path: string, body: Record<string, string>) =>
    operator.request(
      `http://local${path}`,
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(body).toString(),
      },
      env,
    );
  it("begins from a link, answers a line, names it, and plays all of it", async () => {
    const begun = await press("/admin/videos/answer", { link: LINK });
    expect(begun.headers.get("location")).toBe(`/admin/videos/${id}`);
    const no = await press("/admin/videos/answer", { link: "nothing" });
    expect(no.headers.get("location")).toContain("/admin/studio?error=");
    const at = (await press(`/admin/videos/${id}/answer`, { first: "2", last: "2" })).headers.get(
      "location",
    );
    const part = /#p-(\w+)$/.exec(at ?? "")?.[1] ?? "";
    await press(`/admin/videos/${id}/part`, {
      part,
      act: "save",
      say: "Why?",
      mark: "No reason given",
    });
    expect(((await plan()).parts[1] as YouPart).mark?.name).toBe("No reason given");
    await press(`/admin/videos/${id}/play`, { play: "all" });
    expect((await plan()).on?.play).toBe("all");
    expect((await plan()).parts).toHaveLength(3);
  });
  it("opens a clip in the same editor, with a place to answer it", async () => {
    db.prepare("UPDATE clip_moments SET status = 'cut', kind = 'clip'").run();
    const to = (await press("/admin/videos/new", { clip: W })).headers.get("location") ?? "";
    const p = planOf((await stackById(env, to.split("/").at(-1) ?? "")) as never);
    expect(p.parts.map((x) => x.kind)).toEqual(["clip", "you"]);
  });
});
