import { describe, expect, it } from "vitest";
import { type ClipRow, credited, roomsOf, setting } from "../src/clips/data";
import {
  finishMontage,
  montageNames,
  openSlot,
  putMontagePart,
  readMeta,
  sha256,
  slotOf,
  sourcesOfClips,
} from "../src/clips/montage";
import { renderClip } from "../src/site/pages/clips";

const KEY = "k".repeat(48);
const meta = {
  headline: "Stellantis in Brampton: how many jobs?",
  dek: "The answers from 2022 to December 2026.",
  day: "2026-12-27",
  seconds: 294.3,
  turns: [
    { speaker: "A reporter", text: "How many people will actually be working?" },
    { speaker: "Mélanie Joly, Industry Minister", text: "So that's a very important question." },
  ],
  sources: [
    {
      name: "CPAC",
      title: "Minister Joly comments",
      day: "2026-12-11",
      url: "https://www.cpac.ca/x",
    },
    { name: "CBC News", title: "Power & Politics", url: "javascript:alert(1)" },
    { name: "CPAC", title: "Unifor comments" },
  ],
};

function fake(rows: Array<Record<string, unknown>> = []) {
  const files = new Map<string, string>();
  const sql: Array<{ q: string; args: unknown[] }> = [];
  const parts: string[] = [];
  const up = (key: string) => ({
    uploadId: `u:${key}`,
    uploadPart: async (n: number) => {
      parts.push(`${key}#${n}`);
      return { partNumber: n, etag: `e${n}` };
    },
    complete: async (p: unknown[]) => ({ size: p.length * 10 }),
  });
  const env = {
    FILES: {
      put: async (k: string, v: unknown) => void files.set(k, typeof v === "string" ? v : "bytes"),
      get: async (k: string) => (files.has(k) ? { text: async () => files.get(k) } : null),
      delete: async (k: string) => void files.delete(k),
      createMultipartUpload: async (k: string) => up(k),
      resumeMultipartUpload: (k: string) => up(k),
    },
    DB: {
      prepare: (q: string) => ({
        bind: (...args: unknown[]) => ({
          first: async () => null,
          all: async () => ({ results: rows.filter((r) => args.includes(r.id)) }),
          run: async () => {
            sql.push({ q, args });
            return { meta: {} };
          },
        }),
      }),
    },
  } as never;
  return { env, files, sql, parts };
}
const row = (over: Partial<ClipRow> = {}) =>
  ({
    id: "a".repeat(16),
    source_id: "montage:x",
    source: "montage",
    source_title: meta.headline,
    day: meta.day,
    start_s: 0,
    end_s: 294,
    clip_start: 0,
    clip_end: 294,
    clip_key: "clips/a.mp4",
    public: 1,
    kind: "montage",
    headline: meta.headline,
    dek: meta.dek,
    text: "",
    related: "[]",
    reasons: "[]",
    turns: JSON.stringify(readMeta(meta)?.turns),
    segments: JSON.stringify(readMeta(meta)?.sources),
    ...over,
  }) as ClipRow;

describe("a montage off the site, read back with its key", () => {
  it("is not there without the key", async () => {
    const { default: app } = await import("../src/site/routes");
    const { env } = fake();
    const at = `https://canopticon.com/clips/in/${"a".repeat(16)}/tall`;
    expect((await app.request(at, {}, env)).status).toBe(404);
    expect((await app.request(at, { headers: { "x-key": KEY } }, env)).status).toBe(404);
  });
});

describe("a finished montage kept as a clip (2026-12-27)", () => {
  it("opens only to the key whose hash was given, and only for a while", async () => {
    const { env } = fake();
    const s = await openSlot(env, { hash: await sha256(KEY) }, 0);
    const id = s.id as string;
    expect(await slotOf(env, id, KEY, 1000)).not.toBeNull();
    expect(await slotOf(env, id, "x".repeat(48), 1000)).toBeNull();
    expect(await slotOf(env, id, undefined, 1000)).toBeNull();
    expect(await slotOf(env, id, KEY, 4 * 3600_000)).toBeNull();
    expect((await openSlot(env, { hash: "short" })).ok).toBe(false);
    // One made in the Studio opens to be read, and to nothing else.
    await env.DB.prepare(
      "INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, kind) VALUES ('cccccccccccccccc', 'x', '2026-12-27', 0, 1, 'x', 0, 'essay')",
    ).run();
    const e = await openSlot(env, { hash: await sha256(KEY), id: "c".repeat(16) }, 0);
    expect((await slotOf(env, e.id as string, KEY, 1000))?.read).toBe(true);
    expect((await openSlot(env, { hash: await sha256(KEY), id: "b".repeat(16) })).ok).toBe(false);
  });

  it("takes the parts in order, then makes the clip on the site, unscored", async () => {
    const { env, files, sql, parts } = fake();
    const id = (await openSlot(env, { hash: await sha256(KEY) })).id as string;
    const slot = async () =>
      (await slotOf(env, id, KEY)) as NonNullable<Awaited<ReturnType<typeof slotOf>>>;
    const b = new ArrayBuffer(4);
    expect((await putMontagePart(env, id, await slot(), "wide", 2, b)).ok).toBe(false);
    expect((await putMontagePart(env, id, await slot(), "wide", 1, b)).ok).toBe(true);
    expect((await putMontagePart(env, id, await slot(), "wide", 2, b)).ok).toBe(true);
    const m = readMeta(meta) as NonNullable<ReturnType<typeof readMeta>>;
    expect((await finishMontage(env, id, await slot(), m, b)).ok).toBe(false);
    await putMontagePart(env, id, await slot(), "tall", 1, b);
    expect((await finishMontage(env, id, await slot(), m, b)).ok).toBe(true);
    expect(parts).toEqual([`clips/${id}.mp4#1`, `clips/${id}.mp4#2`, `clips/${id}-v.mp4#1`]);
    expect(files.has(`clips/${id}.jpg`)).toBe(true);
    expect(files.has(`clips-in/${id}.json`)).toBe(false);
    const ins = sql.find((x) => x.q.includes("INTO clip_moments"));
    expect(ins?.q).toContain("'cut', ?, 'montage'");
    // On the site at once: handing one over is the yes.
    expect(ins?.args[6]).toBe(1);
    expect(ins?.q).not.toContain("post_score");
  });

  it("keeps only https links and refuses one with no sources", () => {
    expect(readMeta(meta)?.sources.map((s) => s.url)).toEqual([
      "https://www.cpac.ca/x",
      undefined,
      undefined,
    ]);
    expect(readMeta({ ...meta, sources: [] })).toBeNull();
    expect(readMeta({ ...meta, turns: [] })).toBeNull();
  });

  it("names every outlet, on the page and in a post", () => {
    const r = row();
    expect(montageNames(r)).toEqual(["CPAC", "CBC News"]);
    expect(credited("How many jobs?", r)).toBe("How many jobs?\n\nVideo: CPAC, CBC News");
    expect(credited("Footage: CPAC, CBC News.", r)).toBe("Footage: CPAC, CBC News.");
    expect(setting(r)).toBe("several recordings");
    expect(roomsOf(r)).toEqual(["montages"]);
    const page = renderClip(r);
    expect(page).toContain("<h2>The recordings</h2>");
    expect(page).toContain('href="https://www.cpac.ca/x"');
    expect(page).toContain("What is said");
    expect(page).not.toContain("From CPAC");
    expect(page).not.toContain("javascript:");
  });

  it("finds the recordings of the clips it was cut from, each once", async () => {
    const r = (id: string, source: string, sid: string) => ({
      id,
      source,
      source_id: sid,
      title: `T ${sid}`,
      day: "2026-12-08",
      page_url: `https://x.test/${sid}`,
    });
    const { env } = fake([
      r("a".repeat(16), "cbc", "yt:1"),
      r("b".repeat(16), "web:cpac", "yt:2"),
      r("c".repeat(16), "cbc", "yt:1"),
      r("d".repeat(16), "parlvu", "parlvu:46333"),
    ]);
    const ids = ["b", "a", "c", "d"].map((x) => x.repeat(16));
    const got = await sourcesOfClips(env, ids, { "parlvu:46333": "2026-12-11" });
    expect(got.map((s) => [s.name, s.title, s.day])).toEqual([
      ["CPAC", "T yt:2", "2026-12-08"],
      ["CBC News", "T yt:1", "2026-12-08"],
      ["House of Commons", "T parlvu:46333", "2026-12-11"],
    ]);
  });
});
