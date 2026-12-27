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
  makeMontage,
  metaOf,
  phrases,
  planOf,
  putAfter,
  requestsOf,
  shotFrom,
  timed,
} from "../src/clips/montage-make";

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
  it("puts a new one after the one asked for, first, or last", () => {
    const xs = [shot({ id: "s1" }), shot({ id: "s2" })];
    expect(putAfter(xs, "s1", [{ id: "n" }]).map((x) => x.id)).toEqual(["s1", "n", "s2"]);
    expect(putAfter(xs, "start", [{ id: "n" }]).map((x) => x.id)).toEqual(["n", "s1", "s2"]);
    expect(putAfter(xs, "", [{ id: "n" }]).map((x) => x.id)).toEqual(["s1", "s2", "n"]);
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

describe("the page it leaves behind", () => {
  it("has each turn by the person who said it, an answer inside a shot included", () => {
    const m = metaOf(
      plan([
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
      ]),
    );
    expect(m.turns.map((t) => t.speaker)).toEqual([
      "A reporter (To Mélanie Joly)",
      "Mélanie Joly (Industry Minister)",
    ]);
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
      plan: JSON.stringify(plan(shots)),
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
              if (/SET status = \?/.test(q)) {
                row.status = args[0] as string;
                row.error = args[1] as string | null;
              }
              if (/SET plan = \?/.test(q)) row.plan = args[0] as string;
              if (/SET out_id = \?/.test(q)) row.out_id = args[0] as string;
              if (/INTO clip_moments/.test(q)) kept.push(args);
              return { meta: {} };
            },
          }),
        }),
      },
    };
    return { env: env as never, row, files, calls, kept };
  }

  it("draws every shot in both shapes once, joins them, and keeps it off the site", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", from: 200, to: 204 })]);
    const r = await makeMontage(w.env, w.row.id);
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
    const last = p.shots[1] as Shot;
    w.row.plan = JSON.stringify({ ...p, shots: [p.shots[0], { ...last, to: 203.5 }] });
    expect((await makeMontage(w.env, w.row.id)).out).toBe(r.out);
    expect(w.calls.filter((c) => c.endsWith("/shot"))).toHaveLength(2);
    expect([...w.files.keys()].filter((k) => k.startsWith("montages/"))).toHaveLength(4);
  });

  it("stops where its time runs out and carries on from there", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", from: 200, to: 204 })]);
    expect(await makeMontage(w.env, w.row.id, undefined, undefined, 0)).toMatchObject({
      ok: true,
      more: true,
    });
    expect((await makeMontage(w.env, w.row.id)).more).toBeUndefined();
  });

  it("says which shot has lost its recording", async () => {
    const w = world([shot({ id: "s1" }), shot({ id: "s2", src: "yt:gone" })]);
    const r = await makeMontage(w.env, w.row.id);
    expect(r.ok).toBe(false);
    expect(r.line).toMatch(/Shot 2: its recording has no video any more/);
    expect(w.row.error).toBe(r.line);
  });
});
