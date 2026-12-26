// Stories, Making: everything begun and not finished (src/story/making.ts).
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { AddOnId } from "../src/addons/list";
import { withAddOns } from "../src/addons/state";
import type { Env } from "../src/env";
import { beginWith } from "../src/site/pages/chat";
import { renderMaking } from "../src/site/pages/making";
import { type Making, making } from "../src/story/making";
import { d1Drafts } from "../src/write/drafts";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const me = "u1";
let env: Env;
let db: InstanceType<typeof DatabaseSync>;

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec("PRAGMA foreign_keys = OFF");
  env = { DB: sqliteD1(db) } as unknown as Env;
});

const record = (id: string, status: string, kind: string, clip = "c".repeat(16)) =>
  db
    .prepare(
      "INSERT INTO clip_commentaries (id, clip_id, status, token, kind, plan) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, clip, status, id, kind, JSON.stringify({ title: `The ${kind}` }));

describe("what is being made", () => {
  it("lists each kind with where it stands, and leaves out what is finished", async () => {
    const drafts = d1Drafts(env, me);
    const piece = await drafts.create("article");
    await drafts.save(piece.id, {
      meta: { ...piece.meta, title: "A notice" },
      body: "Words. ".repeat(100),
    });
    const kept = await drafts.create("research");
    await drafts.save(kept.id, { meta: { ...kept.meta, title: "Kept", savedAs: "kept" } });
    const empty = await drafts.create("article"); // never used: no title, nothing spent
    db.exec(
      "INSERT INTO video_productions (id, slug, title) VALUES ('v1', 'tax', 'Where your tax goes')",
    );
    db.exec(
      "INSERT INTO production_shots (id, production_id, n, voice_s) VALUES ('s1', 'v1', 1, 4)",
    );
    db.exec("INSERT INTO production_shots (id, production_id, n) VALUES ('s2', 'v1', 2)");
    record("a".repeat(16), "draft", "commentary");
    record("b".repeat(16), "done", "commentary");
    record("d".repeat(16), "rendering", "essay", "piece:x");
    record("e".repeat(16), "draft", "practice", "practice:x");
    const list = await making(env, me);
    const of = (t: string) => list.find((m) => m.title === t);
    expect(list).toHaveLength(4);
    expect(of("A notice")).toMatchObject({ state: "draft ready to read", yours: true });
    expect(of("Where your tax goes")?.state).toBe("1 of 2 shots recorded");
    expect(of("The commentary")?.href).toBe(
      `/admin/clips/${"c".repeat(16)}/record/${"a".repeat(16)}`,
    );
    expect(of("The essay")).toMatchObject({ state: "being made", yours: false });
    expect(list.some((m) => m.href.endsWith(empty.id))).toBe(false);
  });

  it("leaves out a kind whose add-on is off", async () => {
    record("a".repeat(16), "draft", "commentary");
    const off = new Set<AddOnId>(["commentary"]);
    expect(await withAddOns(off, () => making(env, me))).toHaveLength(0);
  });
});

describe("the page", () => {
  const one = (title: string, at: string, yours = true): Making => ({
    href: "/admin/write/x",
    title,
    kind: "Piece",
    state: "draft ready to read",
    yours,
    at,
  });
  it("puts what waits on him first and folds what he has left", () => {
    const html = renderMaking({
      list: [
        one("Begun", "2026-12-24T10:00:00Z", false),
        one("Ready", "2026-12-23T10:00:00Z"),
        one("Long ago", "2026-10-01T10:00:00Z"),
      ],
      ideas: 3,
      practised: null,
      flash: {},
      now: new Date("2026-12-25T10:00:00Z"),
    });
    expect(html.indexOf("Ready for you")).toBeLessThan(html.indexOf("Under way"));
    expect(html).toContain("Not touched in three weeks (1)");
    expect(html).toContain("3 from what is already on the site");
    expect(html).toContain('href="/admin?begin=piece"');
  });
  it("begins the box with a piece, and with nothing it does not know", () => {
    expect(beginWith("piece")).toBe("Write a piece about ");
    expect(beginWith("anything else")).toBe("");
  });
});
