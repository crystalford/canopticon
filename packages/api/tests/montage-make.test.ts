import { describe, expect, it } from "vitest";
import type { Word } from "../src/clips/align";
import {
  type MontagePlan,
  type Shot,
  checksOn,
  cleanShot,
  datePlaces,
  editShot,
  frameFrom,
  inRecording,
  laneFor,
  paceOf,
  phrases,
  requestsOf,
  saidBy,
  shotFrom,
  shotMs,
  timed,
} from "../src/clips/montage-make";
import {
  type StackPart,
  type StackPlan,
  changeParts,
  fromWatching,
  planOf,
  renderParts,
  renderStack,
  runsIn,
} from "../src/clips/stack";
import { laidOut, openMontage, turnChecks, turnFrom } from "../src/clips/turns";
import { withTurns } from "../src/clips/writer";

const shot = (over: Partial<Shot> = {}): Shot => ({
  id: "s1",
  kind: "said",
  src: "cpac:one",
  from: 100,
  to: 105,
  day: "2026-12-11",
  who: [{ t: 0, name: "Mélanie Joly", role: "Industry Minister. CPAC" }],
  caps: [{ t: 0, text: "So that’s a very important question." }],
  heard: true,
  seen: false,
  ...over,
});
const plan = (shots: Shot[], over: Partial<MontagePlan> = {}): MontagePlan => ({
  title: "How many jobs?",
  dek: "",
  story: "",
  ask: "How many jobs?",
  line: true,
  music: "steady",
  post: "",
  background: "",
  shots,
  ...over,
});
/** Each word a third of a second, from `at`. */
const say = (text: string, at = 0): Word[] =>
  text.split(" ").map((word, i) => ({ word, start: at + i * 0.33, end: at + i * 0.33 + 0.3 }));

describe("the words on screen", () => {
  it("never break inside U.S., a title or a number", () => {
    for (const x of [
      "They have used absurd pretexts to say that Cuba is a threat to U.S. security.",
      "Mr. President, you just came from your bilateral with President Erdogan.",
      "Inflation came in at 2.5 per cent.",
    ])
      expect(phrases(x)).toEqual([x]);
    expect(
      phrases(
        "Will they hand over the country? No. Not to the U.S., and not to anyone else at all, ever.",
      ),
    ).toHaveLength(2);
  });

  it("are never one long block, even with nowhere to breathe", () => {
    const got = phrases(
      "An official in Finance Minister Francois-Philippe Champagne's office said Canadian banks were only told about its advice to withdraw cash a few hours before it went public",
    );
    expect(got).toHaveLength(3);
    expect(Math.max(...got.map((x) => x.length))).toBeLessThan(70);
  });

  it("leave no line of a word or two", () => {
    expect(
      phrases(
        "Some experts have contended that the photos you shared overnight don't look that sophisticated.",
      ),
    ).toEqual([
      "Some experts have contended",
      "that the photos you shared overnight don't look that sophisticated.",
    ]);
  });

  it("are whole phrases, broken where someone would breathe", () => {
    expect(phrases("350 jobs. That’s a lot different than 2,200.")).toEqual([
      "350 jobs. That’s a lot different than 2,200.",
    ]);
    const long = phrases(
      "This industry minister had one job to do in the face of Donald Trump’s illegal tariffs, and that was to save the auto jobs in this country.",
    );
    expect(long.length).toBe(2);
    expect(long[1]).toMatch(/^and that was/);
    expect(long.join(" ")).toContain("illegal tariffs, and that was");
  });

  it("start and end on the words as heard, wherever the caption said they were", () => {
    const heard = say("um thank you So that's a very important question I think we", 3);
    const got = timed("So that’s a very important question.", heard, 91, 9);
    expect(got).not.toBeNull();
    // "So" is the fourth word, 3.99 s into sound that starts at 91 s; the word
    // before it ends at 3.96, and none of that word is let in.
    expect(got?.from).toBeCloseTo(94.96, 2);
    expect(got?.to).toBeLessThan(91 + 3 + 9 * 0.33);
    expect(got?.caps[0]?.t).toBeLessThan(0.15);
  });

  it("are left alone when they were not heard", () => {
    expect(
      timed("Nobody said any of these words", say("something else entirely here"), 0),
    ).toBeNull();
  });

  it("take the telling nearest to where it was asked for", () => {
    const heard = [...say("we want answers now", 2), ...say("we want answers now", 20)];
    expect(timed("We want answers now", heard, 0, 21)?.from).toBeGreaterThan(19);
  });
});

describe("the picture", () => {
  const box = (xmin: number, xmax: number, ymin = 40, ymax = 540) => ({
    label: "person",
    score: 0.95,
    box: { xmin, xmax, ymin, ymax },
  });
  it("is cropped to the largest person", () => {
    expect(frameFrom([box(600, 900), box(20, 60, 300, 500)], 960, 540)).toMatchObject({
      cx: 0.78,
    });
  });
  it("is kept whole when two people of a size stand apart", () => {
    expect(frameFrom([box(50, 350), box(620, 920)], 960, 540).whole).toBe(true);
  });
  it("stays in the middle when nobody is found", () => {
    expect(frameFrom([], 960, 540)).toEqual({ cx: 0.5 });
    // One who sits low in the picture: the wide crop goes down to his chin.
    const at = (ymin: number) => ({
      label: "person",
      score: 0.9,
      box: { xmin: 200, xmax: 700, ymin, ymax: 540 },
    });
    expect(frameFrom([at(135)], 960, 540).cy).toBeCloseTo(0.82, 2);
    expect(frameFrom([at(30)], 960, 540).cy).toBeUndefined();
  });
});

describe("what is sent to be drawn", () => {
  const shots = [
    shot({ id: "s1", day: "2026-12-11" }),
    shot({
      id: "s2",
      day: "2022-05-02",
      figure: [{ t: 1, value: "Thousands", label: "secured, Ottawa says" }],
    }),
    shot({ id: "s3", day: "2025-10-30", when: "October 2025", wide: { cx: 0.2 } }),
  ];
  it("moves the date line in order of time and keeps the last answer up", () => {
    expect([...datePlaces(shots).keys()]).toEqual(["2022-05-02", "2025-10-30", "2026-12-11"]);
    const r = requestsOf(plan(shots), "vertical");
    expect(r.map((x) => [x.line?.from, x.line?.to])).toEqual([
      [1, 1],
      [1, 0],
      [0, 0.5],
    ]);
    expect(r.map((x) => x.date)).toEqual(["11 December 2026", "2 May 2022", "October 2025"]);
    expect(r[1]?.track?.now).toBeUndefined();
    expect(r[2]?.track?.now).toEqual({ value: "Thousands", label: "secured, Ottawa says" });
    expect(r[0]?.first).toBe(true);
    expect(r[2]?.last).toBe(true);
  });
  it("frames the wide one its own way where the shot says so", () => {
    expect(requestsOf(plan(shots), "wide")[2]?.frame.cx).toBe(0.2);
    expect(requestsOf(plan(shots), "vertical")[2]?.frame.cx).toBeUndefined();
  });
});

describe("made like a film", () => {
  const a = shot({ id: "s00000001", src: "yt:a", from: 10, to: 16, day: "2026-12-18" });
  const b = shot({ id: "s00000002", src: "yt:b", from: 40, to: 44, day: "2026-12-27" });
  const over = [{ t: 1, s: 2, src: "yt:c", from: 5 }];
  const film = { film: true, zero: { day: "2026-12-28", what: "the strike" } };

  it("hears the next person over the picture before them", () => {
    const [first, second] = requestsOf(plan([a, b], film), "wide");
    expect(first?.over).toBeUndefined();
    expect(second?.over?.[0]).toMatchObject({
      t: 0,
      s: 0.35,
      src: "yt:a",
      from: 16,
      hold: true,
      on: 6,
    });
    expect(second?.who[0]?.t).toBe(0.35);
    // Without the look, nothing about a turn already drawn changes.
    expect(requestsOf(plan([a, b]), "wide")[1]).not.toHaveProperty("over");
  });
  it("counts down, and says so when the day changes", () => {
    const r = requestsOf(plan([a, a, b, { ...b, day: "2026-12-28" }], film), "vertical");
    expect(r.map((x) => x.count)).toEqual([
      { text: "10 days before the strike", new: true },
      { text: "10 days before the strike" },
      { text: "1 day before the strike", new: true },
      undefined,
    ]);
    expect(r[0]?.date).toBe("18 December");
  });
  it("keeps the pictures over a voice inside the turn, and with it", () => {
    const s = cleanShot({ ...a, over: [...over, { t: 5, s: 9, src: "yt:c", from: 1 }] }) as Shot;
    expect(s.over?.map((o) => [o.t, o.s])).toEqual([
      [1, 2],
      [5, 1],
    ]);
    expect(editShot(s, { from: "10.5", to: "16" }).over?.[0]?.t).toBe(0.5);
    expect(
      cleanShot({ ...a, over: [{ t: 0, s: 2, src: "https://x", from: 1 }] }),
    ).not.toHaveProperty("over");
  });
  it("says when the lengths do nothing, or run long toward the moment", () => {
    const many = (len: (i: number) => number, peak = -1) =>
      Array.from({ length: 10 }, (_, i) =>
        shot({ id: `s0000001${i}`, from: 0, to: len(i), ...(i === peak ? { peak: true } : {}) }),
      );
    const lines = (s: Shot[]) =>
      paceOf({ shots: s })
        .map((x) => x.line)
        .join(" ");
    expect(lines(many(() => 5))).toMatch(/same length.*builds to/);
    expect(lines(many((i) => 2 + i, 9))).toMatch(/Shorten the ones just before/);
    expect(lines(many((i) => 12 - i, 9))).toBe("");
  });
});

describe("what to look at before it is made", () => {
  it("finds a turn that runs on, one voice twice, a repeat and a jump in time", () => {
    const lines = checksOn(
      plan([
        shot({ id: "s1", caps: [{ t: 0, text: "Minister, how many jobs will there be?" }] }),
        shot({
          id: "s2",
          caps: [{ t: 0, text: "Minister, how many jobs will there actually be?" }],
        }),
        shot({
          id: "s3",
          day: "2022-05-02",
          to: 118,
          who: [{ t: 0, name: "Doug Ford", role: "Premier of Ontario. CPAC" }],
          caps: [{ t: 0, text: "Steady work." }],
        }),
        shot({ id: "s4", who: [] }),
      ]),
    ).map((c) => `${c.shot} ${c.line}`);
    expect(lines.join("\n")).toMatch(/s2 Mélanie Joly twice in a row/);
    expect(lines.join("\n")).toMatch(/s2 Says nearly the same words/);
    expect(lines.join("\n")).toMatch(/s3 One person for 18 seconds/);
    expect(lines.join("\n")).toMatch(/s3 Jumps from 11 December 2026 to 2 May 2022/);
    expect(lines.join("\n")).toMatch(/s4 No name on screen/);
  });
  it("has nothing to say about a tidy one", () => {
    expect(
      checksOn(
        plan([
          shot(),
          shot({
            id: "s2",
            who: [{ t: 0, name: "Lana Payne", role: "Unifor" }],
            caps: [{ t: 0, text: "350 is, in my view, the floor." }],
          }),
        ]),
      ),
    ).toEqual([]);
  });
});

describe("changing a shot", () => {
  it("moves its words with its start and keeps their count", () => {
    const s = shot({
      caps: [
        { t: 0, text: "One." },
        { t: 3, text: "Two." },
      ],
    });
    const e = editShot(s, { from: "101", to: "105", words: "One!\nTwo." });
    expect([e.from, e.to]).toEqual([101, 105]);
    expect(e.caps).toEqual([
      { t: 0, text: "One!" },
      { t: 2, text: "Two." },
    ]);
    expect(e.heard).toBe(true);
  });
  it("times the words again when they are broken into other lines", () => {
    expect(editShot(shot(), { words: "So that’s\na very important question." }).heard).toBe(false);
  });
  it("does nothing when the form comes back as it was", () => {
    const s = shot({ from: 100.123, frame: { cx: 0.47 } });
    const e = editShot(s, {
      from: "100.12",
      to: "105.00",
      words: "So that’s a very important question.",
      name0: "Mélanie Joly",
      role0: "Industry Minister. CPAC",
      when: "11 December 2026",
      cx: "47",
      shape: "one",
      value: "",
      label: "",
      has_join: "1",
    });
    expect(JSON.parse(JSON.stringify(e))).toEqual(JSON.parse(JSON.stringify(s)));
  });
});

describe("where a shot comes from", () => {
  it("is refused without a recording or an order", () => {
    expect(cleanShot({ src: "nowhere", from: 0, to: 4 })).toMatch(/no recording/);
    expect(cleanShot({ src: "cpac:x", from: 4, to: 4 })).toMatch(/not after/);
    expect(cleanShot({ src: "cpac:x", from: 0, to: 400 })).toMatch(/runs past/);
  });
  it("is found in the recording from a clip's own seconds", () => {
    const c = { source_id: "cpac:x", clip_start: 40.5, segments: null };
    expect(inRecording(c, 10)).toEqual({ src: "cpac:x", t: 50.5 });
    const joined = {
      ...c,
      segments: JSON.stringify([
        { from: 100, to: 110 },
        { from: 200, to: 230, source: "yt:y" },
      ]),
    };
    expect(inRecording(joined, 4)).toEqual({ src: "cpac:x", t: 104 });
    expect(inRecording(joined, 15)).toEqual({ src: "yt:y", t: 205 });
  });
  it("keeps who someone is from an earlier montage", () => {
    const s = shotFrom(
      {
        src: "yt:a",
        t: 10,
        t_end: 13,
        text: "350 is, in my view, the floor.",
        speaker: "Lana Payne",
        day: "2026-12-11",
        source: "ctv",
      },
      new Map([["lana payne", "President of Unifor, the union"]]),
    );
    expect((s.who as Array<{ role: string }>)[0]?.role).toMatch(
      /^President of Unifor, the union\. CTV/,
    );
  });
});

describe("what was said in a turn", () => {
  it("is each person's own, an answer inside it included", () => {
    expect(
      saidBy(
        shot({
          who: [
            { t: 0, name: "A reporter", role: "To Mélanie Joly" },
            { t: 3, name: "Mélanie Joly", role: "Industry Minister" },
          ],
          caps: [
            { t: 0, text: "How many?" },
            { t: 3.1, text: "Good question." },
          ],
        }),
      ).map((t) => t.speaker),
    ).toEqual(["A reporter (To Mélanie Joly)", "Mélanie Joly (Industry Minister)"]);
  });
});

const turn = (id: string, over: Partial<Shot> = {}): StackPart => ({
  id,
  kind: "turn",
  shot: shot({ id, ...over }),
});
const you = (id: string, say = "My answer."): StackPart => ({
  id,
  kind: "you",
  say,
  look: "pause",
});
const video = (parts: StackPart[], over: Partial<StackPlan> = {}): StackPlan => ({
  title: "How many jobs?",
  story: "",
  parts,
  recs: [],
  mt: { ask: "How many jobs?", line: true, music: "steady" },
  ...over,
});

describe("turns with him between them", () => {
  const plan1 = video([turn("s00000001"), turn("s00000002"), you("me01"), turn("s00000003")]);
  it("are films of their own, one for each run", () => {
    expect([...runsIn(plan1.parts)]).toEqual([
      [0, "s00000001,s00000002"],
      [3, "s00000003"],
    ]);
    const l = laidOut(plan1);
    const r = requestsOf(l.plan, "wide", l.starts, l.end);
    expect(r.map((x) => [!!x.first, !!x.last])).toEqual([
      [true, false],
      [false, false],
      [true, true],
    ]);
    // Ending on him, no run's last picture is held.
    const m = laidOut(video([turn("s00000001"), you("me01")]));
    expect(requestsOf(m.plan, "wide", m.starts, m.end)[0]?.last).toBeUndefined();
  });
  it("go in among his lines, and he talks over the last of them stopped", () => {
    const got = renderParts(plan1, [{ part: "me01", rec: 0, from: 1, to: 6 }], {
      tall: true,
      clipUrl: (id) => `clip/${id}`,
      recUrl: (n) => `rec/${n}`,
      voiceOnly: () => false,
      words: () => [],
      pool: [],
      film: (t) => ({ wide: `w:${t}`, tall: `t:${t}`, seconds: t.includes(",") ? 400 : 5 }),
    });
    expect(got.filter((p) => p.kind === "clip").map((p) => [p.url, p.from, p.to])).toEqual([
      // The renderer takes no stretch over 300 seconds.
      ["t:s00000001,s00000002", 0, 200],
      ["t:s00000001,s00000002", 200, 400],
      ["t:s00000003", 0, 5],
    ]);
    expect(got[2]?.still).toMatchObject({
      url: "t:s00000001,s00000002",
      at: 399.9,
      from_tall: true,
    });
  });
  it("are looked at run by run", () => {
    expect(turnChecks(video([turn("s00000001"), turn("s00000002")])).map((c) => c.line)).toContain(
      "Mélanie Joly twice in a row.",
    );
    expect(turnChecks(video([turn("s00000001"), you("me01"), turn("s00000002")]))).toEqual([]);
  });
  it("stay where they are when he records while watching", () => {
    const got = fromWatching(
      plan1.parts,
      [
        { kind: "clip", part: "s00000001", from: 0, to: 5, t: 1 },
        { kind: "clip", part: "s00000002", from: 0, to: 2, t: 6 },
        { kind: "you", part: null, from: 8, to: 12 },
      ],
      0,
    );
    expect(got.parts.map((p) => p.kind)).toEqual(["turn", "turn", "you", "you", "turn"]);
  });
  it("go back in when a script comes back without them", () => {
    expect(
      withTurns(
        [turn("s00000001"), you("me01"), turn("s00000002")],
        [you("me01"), you("me02")],
      ).map((p) => p.id),
    ).toEqual(["s00000001", "me01", "s00000002", "me02"]);
  });
  it("are added, dated and changed like any other part", () => {
    const s = shot({ id: "s00000009" });
    const a = changeParts(plan1.parts, "add-turn", "s00000001", { shot: s });
    expect(a[1]?.id).toBe("s00000009");
    const b = changeParts(plan1.parts, "card", "s00000003", { shot: { ...s, kind: "card" } });
    expect(b.map((p) => p.id).slice(2)).toEqual(["me01", "s00000009", "s00000003"]);
  });
  it("keep what Claude does not send", () => {
    const had = shot({ frame: { cx: 0.3 } });
    expect(turnFrom({ id: "s1", kind: "turn" }, had)).toMatchObject({
      from: 100,
      frame: { cx: 0.3 },
      heard: true,
    });
    // Other words are listened for again.
    expect(
      turnFrom({ id: "s1", words: "One thing. And another thing altogether." }, had),
    ).toMatchObject({ heard: false });
    expect(
      turnFrom({ src: "cpac:one", from: 1, to: 4, words: "Good question.", who: [{ name: "A" }] }),
    ).toMatchObject({
      src: "cpac:one",
      caps: [{ text: "Good question." }],
      who: [{ t: 0, name: "A" }],
    });
  });
});

describe("making it", () => {
  function world(shots: Shot[]) {
    const files = new Map<string, number>();
    const row = {
      id: "ab".repeat(8),
      status: "draft",
      token: "c".repeat(48),
      error: null as string | null,
      out_id: null as string | null,
      kind: "stack",
      clip_id: "stack:x",
      takes: null as string | null,
      plan: JSON.stringify(video(shots.map((x) => ({ id: x.id, kind: "turn", shot: x })))),
      updated_at: null,
    };
    const calls: string[] = [];
    const kept: unknown[][] = [];
    const env = {
      VIDEO_INTERNAL_TOKEN: "t",
      VIDEO: {
        fetch: async (req: Request) => {
          const path = new URL(req.url).pathname;
          calls.push(path);
          return new Response(new Uint8Array(2000), { headers: { "x-bytes": "2000" } });
        },
      },
      FILES: {
        list: async ({ prefix }: { prefix: string }) => ({
          objects: [...files.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
          truncated: false,
        }),
        put: async (k: string, v: ArrayBuffer) => void files.set(k, v.byteLength),
        get: async () => null,
        delete: async (ks: string[]) => {
          for (const k of ks) files.delete(k);
        },
        createMultipartUpload: async (k: string) => ({
          uploadPart: async (n: number, b: Uint8Array) => {
            files.set(k, (files.get(k) ?? 0) + b.length);
            return { partNumber: n, etag: "e" };
          },
          complete: async () => ({}),
          abort: async () => {},
        }),
      },
      DB: {
        prepare: (q: string) => ({
          bind: (...args: unknown[]) => ({
            first: async () => (/FROM clip_commentaries/.test(q) ? { ...row } : null),
            all: async () => ({
              results: /FROM clip_sources/.test(q)
                ? [
                    {
                      id: "cpac:one",
                      source: "cpac",
                      title: "Minister Joly comments",
                      day: "2026-12-11",
                      page_url: "https://www.cpac.ca/x",
                      media_url: "https://example.org/a.m3u8",
                    },
                  ]
                : [],
            }),
            run: async () => {
              const status = /UPDATE clip_commentaries SET status = '(\w+)'/.exec(q)?.[1];
              if (status) row.status = status;
              if (/error = \?/.test(q)) row.error = args[0] as string;
              if (/SET plan = \?/.test(q)) row.plan = args[0] as string;
              if (/SET kind = 'stack'/.test(q)) {
                row.kind = "stack";
                row.plan = args[1] as string;
              }
              if (/out_id = \?/.test(q)) row.out_id = args[0] as string;
              if (/INTO clip_moments/.test(q)) kept.push(args);
              return { meta: { changes: 1 } };
            },
          }),
        }),
      },
    };
    return { env: env as never, row, files, calls, kept };
  }

  it("draws every shot in both shapes once, joins them, and keeps it off the site", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", from: 200, to: 204 })]);
    const r = await renderStack(w.env, w.row.id);
    expect(r).toMatchObject({ ok: true });
    expect(w.calls.filter((c) => c.endsWith("/shot"))).toHaveLength(4);
    expect(w.calls.filter((c) => c.endsWith("/join"))).toHaveLength(2);
    expect(w.row.status).toBe("done");
    expect(w.files.get(`clips/${r.out}.mp4`)).toBe(2000);
    // The clip row's "on the site" is 0.
    expect(w.kept[0]).toContain(0);

    // One shot changed: that one is drawn again, twice, and nothing else.
    w.calls.length = 0;
    const p = planOf(w.row);
    const last = p.parts[1] as Extract<StackPart, { kind: "turn" }>;
    w.row.plan = JSON.stringify({
      ...p,
      parts: [p.parts[0], { ...last, shot: { ...last.shot, to: 203.5 } }],
    });
    expect((await renderStack(w.env, w.row.id)).out).toBe(r.out);
    expect(w.calls.filter((c) => c.endsWith("/shot"))).toHaveLength(2);
    expect([...w.files.keys()].filter((k) => k.startsWith("montages/"))).toHaveLength(4);
  });

  it("draws the rest in one container when there is no room for another", async () => {
    const w = world([1, 2, 3].map((n) => shot({ id: `s${n}`, from: n * 100, to: n * 100 + 4 })));
    const lanes: string[] = [];
    const inner = (w.env as never as { VIDEO: { fetch: (r: Request) => Promise<Response> } }).VIDEO;
    const was = inner.fetch;
    inner.fetch = async (r: Request) => {
      const lane = r.headers.get("x-lane") ?? "0";
      if (r.url.endsWith("/shot")) lanes.push(lane);
      return lane === "0" ? was(r) : new Response("Maximum number of containers", { status: 500 });
    };
    expect(await renderStack(w.env, w.row.id)).toMatchObject({ ok: true });
    expect(new Set(lanes)).toEqual(new Set(["0", "1", "2"]));
  });

  it("stops where its time runs out and carries on from there", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", from: 200, to: 204 })]);
    expect(await renderStack(w.env, w.row.id, undefined, undefined, 0)).toMatchObject({
      ok: true,
      more: true,
    });
    expect((await renderStack(w.env, w.row.id)).more).toBeUndefined();
  });

  it("says which shot has lost its recording", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", src: "yt:gone" })]);
    const r = await renderStack(w.env, w.row.id);
    expect(r.ok).toBe(false);
    expect(r.line).toMatch(/The recording behind Mélanie Joly has no video any more/);
    expect(w.row.error).toBe(r.line);
  });

  it("opens a montage from before where it stands, and draws nothing again", async () => {
    const shots = [shot({ id: "s00000001" }), shot({ id: "s00000002", from: 200, to: 204 })];
    const w = world(shots);
    const now = w.row.plan;
    await renderStack(w.env, w.row.id);
    w.row.kind = "montage";
    w.row.plan = JSON.stringify({ ...plan(shots), was: [[shots[0]], []] });
    expect(await openMontage(w.env, w.row.id)).toBe(true);
    const p = planOf(w.row);
    expect(p.parts).toEqual(JSON.parse(now as string).parts);
    expect(p.was?.map((x) => x.length)).toEqual([0, 1]);
    w.calls.length = 0;
    await renderStack(w.env, w.row.id);
    expect(w.calls.filter((c) => c.endsWith("/shot"))).toHaveLength(0);
  });
});

describe("a long line of his", () => {
  it("is drawn in two containers, one a shape, and a short turn in one", () => {
    const busy = [0, 0, 0];
    const homes = new Map<number, number>();
    const put = (i: number, frames: number) => {
      const lane = laneFor(busy, homes, { i, frames });
      busy[lane] = (busy[lane] ?? 0) + frames;
      return lane;
    };
    expect([put(0, 1350), put(0, 1350), put(1, 200), put(1, 200)]).toEqual([0, 1, 2, 2]);
  });
  it("is given longer before it is given up", () => {
    expect(shotMs(60)).toBeLessThan(200_000);
    expect(shotMs(1350)).toBeGreaterThan(7 * 60_000);
  });
});
