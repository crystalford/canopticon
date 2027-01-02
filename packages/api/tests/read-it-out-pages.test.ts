import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { buildSessionCookie, signSession } from "../src/auth/session";
// Read it out on a real database, signed in: the Studio's top, the page, what
// it asks for while it waits, and a line sent up.
import { stopped } from "../src/clips/jobs";
import { openOn, sayToday, shortFrom } from "../src/clips/spoken";
import { newStack, planOf, stackById, stackTakes, youParts } from "../src/clips/stack";
import type { Env } from "../src/env";
import app from "../src/index";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
let env: Env;
let db: InstanceType<typeof Sqlite>;
const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as never;
const go = async (path: string, init: RequestInit = {}) =>
  app.fetch(
    new Request(`https://canopticon.com${path}`, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string>),
        cookie: buildSessionCookie(
          await signSession(
            { uid: "op1", exp: Math.floor(Date.now() / 1000) + 3600 },
            "s".repeat(40),
          ),
        ).split(";")[0] as string,
      },
    }),
    env,
    ctx,
  );

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  const day = new Date().toISOString().slice(0, 10);
  db.exec(
    `INSERT INTO clip_sources (id, day, title, source, media_url) VALUES ('cpac:one', '${day}', 'News', 'cpac', 'https://x/a.mp4');
     INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, reasons, related, around, status, public, clip_key, clip_start, clip_end, headline, story)
     VALUES ('${"a".repeat(16)}', 'cpac:one', '${day}', 0, 60, '', 1, '[]', '[]', '[]', 'cut', 1, 'clips/a.mp4', 0, 60, 'The premier on break-ins', 'Break-ins')`,
  );
  const u = db.prepare("PRAGMA table_info(users)").all() as Array<{
    name: string;
    notnull: number;
    dflt_value: unknown;
  }>;
  const need = u.filter((c) => c.name === "id" || (c.notnull && c.dflt_value === null));
  db.prepare(
    `INSERT INTO users (${need.map((c) => c.name).join(", ")}) VALUES (${need.map(() => "?").join(", ")})`,
  ).run(...need.map((c) => (c.name === "id" ? "op1" : "operator")));
  const files = new Map<string, unknown>();
  env = {
    DB: sqliteD1(db),
    SESSION_SECRET: "s".repeat(40),
    LOG_LEVEL: "error",
    FILES: {
      put: async (k: string, v: unknown) => void files.set(k, v),
      get: async () => null,
      head: async () => null,
      list: async () => ({ objects: [], truncated: false }),
      delete: async () => {},
    },
  } as unknown as Env;
});
const one = () =>
  newStack(env, {
    title: "Break-ins",
    parts: [
      {
        kind: "turn",
        shot: {
          kind: "said",
          src: "cpac:one",
          from: 10,
          to: 16,
          who: [{ t: 0, name: "The premier", role: "" }],
          caps: [{ t: 0, text: "They have doubled." }],
        },
      },
      { kind: "you", say: "Doubled since when?", look: "pause" },
    ],
    more: { spoken: true },
  });

describe("reading it out, page by page", () => {
  it("offers the news, then what is waiting to be read", async () => {
    expect((await sayToday(env)).stories.map((s) => s.story)).toEqual(["Break-ins"]);
    const empty = await (await go("/admin/studio")).text();
    expect(empty).toContain("Write my script");
    expect(empty).toContain("Break-ins");
    await one();
    const page = await (await go("/admin/studio")).text();
    expect(page).toContain("1 line to read");
    expect(page).toContain("Start reading");
  });
  it("opens the page, says how far it is, and keeps a line", async () => {
    const { id } = await one();
    const page = await go(`/admin/say/${id}`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Doubled since when?");
    expect(await (await go(`/admin/say/${id}/state`)).json()).toMatchObject({ panel: "read" });
    const part = youParts(planOf((await stackById(env, id)) as never))[0]?.id;
    const sent = await go(`/op/admin/say/${id}/line/${part}?s=3.2`, {
      method: "POST",
      headers: { "content-type": "audio/webm;codecs=opus", origin: "https://canopticon.com" },
      body: new Uint8Array(4000),
    });
    expect(await sent.json()).toEqual({ ok: true, line: "Kept.", rec: 0 });
    const r = await stackById(env, id);
    expect(stackTakes(r as never)).toMatchObject([{ part, rec: 0, to: 3.2 }]);
    const short = await shortFrom(env, id, part as string);
    expect(short.ok).toBe(true);
    const made = await go(`/op/admin/say/${id}/make`, {
      method: "POST",
      headers: { origin: "https://canopticon.com" },
    });
    expect(await made.json()).toEqual({ ok: true });
    expect(await (await go(`/admin/say/${id}/state`)).json()).toMatchObject({ panel: "make" });
    // Pressed by accident: it stops, and he is back with his lines.
    const stop = await go(`/op/admin/say/${id}/stop`, {
      method: "POST",
      headers: { origin: "https://canopticon.com" },
    });
    expect(await stop.json()).toEqual({ ok: true });
    expect(await (await go(`/admin/say/${id}/state`)).json()).toMatchObject({ panel: "read" });
    expect(await stopped(env, id)).toBe(true);
  });
  it("deletes one, even while it is being made", async () => {
    const { id } = await one();
    expect(await (await go(`/admin/say/${id}`)).text()).toContain("Delete this video?");
    expect(await (await go("/admin/studio")).text()).toContain(`/op/admin/videos/${id}/delete`);
    db.exec(
      `UPDATE clip_commentaries SET status = 'rendering' WHERE id = '${id}';
       INSERT INTO admin_jobs (id, kind, target, label, status, expect_s) VALUES ('j1', 'montage', '${id}', 'Making it', 'running', 60)`,
    );
    const r = await go(`/op/admin/say/${id}/delete`, {
      method: "POST",
      headers: { origin: "https://canopticon.com", accept: "application/json" },
    });
    expect(await r.json()).toMatchObject({ ok: true });
    expect(await stackById(env, id)).toBeNull();
    expect(await stopped(env, id)).toBe(true);
  });
  it("puts a line of his before the first clip, with ways to say it", async () => {
    const { id } = await one();
    const r = await openOn(env, id, { say: "He says it doubled.", alts: ["I do not buy this."] });
    expect(r.ok).toBe(true);
    const page = await (await go(`/admin/say/${id}`)).text();
    expect(page).toContain("I do not buy this.");
    const parts = planOf((await stackById(env, id)) as never).parts;
    expect(parts.map((p) => p.kind)).toEqual(["you", "turn", "you"]);
    // Asked twice, it is still one opening.
    expect((await openOn(env, id)).part).toBe(r.part);
  });
  it("keeps every take, and puts in the one he picks", async () => {
    const { id } = await one();
    const part = youParts(planOf((await stackById(env, id)) as never))[0]?.id;
    const post = (path: string, body?: Uint8Array) =>
      go(`/op/admin/say/${id}/${path}`, {
        method: "POST",
        headers: { "content-type": "audio/webm", origin: "https://canopticon.com" },
        ...(body ? { body } : {}),
      }).then((r) => r.json());
    const used = async () => stackTakes((await stackById(env, id)) as never).map((t) => t.rec);
    const sound = new Uint8Array(4000);
    await post(`line/${part}?s=3&w=0123456789`, sound);
    await post(`line/${part}?s=4&w=9876543210&n=too+loud&use=0`, sound);
    expect(await used()).toEqual([0]);
    await post(`line/${part}?s=5`, sound);
    expect(await used()).toEqual([2]);
    expect(await post(`take/${part}/1`)).toMatchObject({ ok: true });
    expect(await used()).toEqual([1]);
    expect(await post(`take/${part}/9`)).toMatchObject({ ok: false });
    const page = await (await go(`/admin/say/${id}`)).text();
    expect(page).toContain("9876543210");
    expect(page).toContain("too loud");
    // Only the take in the video is listened to when it is made.
    const { findParts } = await import("../src/clips/stack");
    const heard: string[] = [];
    await findParts(
      env,
      (await stackById(env, id)) as never,
      (async (u: string) => {
        heard.push(String(u));
        return new Response("", { status: 404 });
      }) as never,
    ).catch(() => null);
    expect(new Set(heard).size).toBeLessThanOrEqual(1);
  });
  it("stops offering a finished one once he has downloaded it", async () => {
    const { id } = await one();
    db.prepare("UPDATE clip_commentaries SET status = 'done', out_id = ? WHERE id = ?").run(
      "c".repeat(16),
      id,
    );
    expect((await sayToday(env)).waiting.map((w) => w.at)).toEqual(["ready"]);
    await go(`/op/admin/say/${id}/got`, {
      method: "POST",
      headers: { origin: "https://canopticon.com" },
    });
    expect((await sayToday(env)).waiting).toEqual([]);
  });
  it("shows a stranger nothing", async () => {
    const { id } = await one();
    const r = await app.fetch(new Request(`https://canopticon.com/admin/say/${id}`), env, ctx);
    expect(r.status).not.toBe(200);
  });
});
