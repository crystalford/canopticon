// Admin's add-ons (2026-12-25, src/addons/, step 5 of docs/admin-plan.md):
// every tool a source, a maker or an outlet with a switch. Off takes it out of
// the menus, the pages, the chat and the clipper, and deletes nothing.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import {
  ADD_ONS,
  type AddOnId,
  addOn,
  addOnOfButton,
  addOnOfPage,
  works,
} from "../src/addons/list";
import { addOnsNow } from "../src/addons/now";
import { addOnsOff, isOn, on, setAddOn, withAddOns } from "../src/addons/state";
import { work } from "../src/chat/piece";
import { chatStore } from "../src/chat/store";
import { autoQueue, postDue } from "../src/clips/queue";
import type { Env } from "../src/env";
import { searchAll } from "../src/find/all";
import operator from "../src/operator/routes";
import { renderAddOn, renderAddOnOff, renderAddOns } from "../src/site/pages/add-ons";
import { adminFrame } from "../src/site/pages/admin-frame";
import { renderChatHome } from "../src/site/pages/chat";
import { TAB_GROUPS, clipsTabs } from "../src/site/pages/clips-tabs";
import { renderFind } from "../src/site/pages/find";
import type { StreamFn } from "../src/write/agent";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const dir = join(dirname(fileURLToPath(import.meta.url)), "../../../supabase/migrations");
const migrations = readdirSync(dir)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"));

let env: Env;
// biome-ignore lint/suspicious/noExplicitAny: node:sqlite has no types here
let lite: any;
beforeEach(() => {
  lite = new DatabaseSync(":memory:");
  for (const m of migrations) lite.exec(m);
  lite.exec("PRAGMA foreign_keys=OFF");
  lite.exec("INSERT INTO users (id, email) VALUES ('u1', 'a@example.com')");
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite) } as unknown as Env;
});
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

describe("the list", () => {
  it("has the three kinds, and everything said about each one", () => {
    expect(new Set(ADD_ONS.map((a) => a.kind))).toEqual(new Set(["source", "maker", "outlet"]));
    expect(new Set(ADD_ONS.map((a) => a.id)).size).toBe(ADD_ONS.length);
    for (const a of ADD_ONS) {
      expect(a.where.length, a.id).toBeGreaterThan(0);
      expect(!!a.off || a.always, a.id).toBe(true);
      if (a.needs) expect(addOn(a.needs), a.id).toBeTruthy();
    }
  });

  it("is off when what it works from is off", () => {
    const off = new Set(["recordings"]);
    expect(works("clips", off)).toBe(false);
    expect(works("commentary", off)).toBe(false);
    expect(works("hansard", off)).toBe(true);
    expect(works("site", new Set(["site"]))).toBe(true);
  });

  it("puts every page with a tab under its add-on", () => {
    for (const t of Object.values(TAB_GROUPS).flat()) {
      // Making holds what every maker has begun, so no one add-on owns it.
      if (!t.of || t.id === "making") continue;
      const owners = addOnOfPage(t.href, () => undefined);
      expect(owners.length, t.href).toBeGreaterThan(0);
      for (const o of owners) expect(t.of, t.href).toContain(o);
    }
    // His own clip and story pages open whatever is off.
    expect(addOnOfPage("/admin/clips/0123456789abcdef", () => undefined)).toEqual([]);
    expect(addOnOfPage("/admin/stories/car-industry", () => undefined)).toEqual([]);
    expect(addOnOfPage("/admin/add-ons/clips", () => undefined)).toEqual([]);
  });
});

describe("a switch", () => {
  it("starts on, goes off and comes back, for the one who pressed it", async () => {
    expect((await addOnsOff(env, "u1")).size).toBe(0);
    const res = await press("/add-ons/practice", { on: "0", back: "list" });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain(
      "Switched%20off%3A%20Practice.%20Nothing%20was%20deleted.",
    );
    expect(await addOnsOff(env, "u1")).toEqual(new Set(["practice"]));
    expect((await addOnsOff(env, "u2")).size).toBe(0);
    const back = await press("/add-ons/practice", { on: "1", to: "/admin/practice" });
    expect(back.headers.get("location")).toBe("/admin/practice");
    expect((await addOnsOff(env, "u1")).size).toBe(0);
    // It sends him to a page of Admin's and nowhere else.
    const away = await press("/add-ons/practice", { on: "1", to: "//elsewhere.example" });
    expect(away.headers.get("location")).toMatch(/^\/admin\/add-ons/);
  });

  it("cannot take the site down, or be made up", async () => {
    await press("/add-ons/site", { on: "0" });
    await press("/add-ons/nothing", { on: "0" });
    expect((await addOnsOff(env, "u1")).size).toBe(0);
  });
});

describe("while it is off", () => {
  const without = (ids: AddOnId[], fn: () => string) => withAddOns(new Set(ids), fn);

  it("leaves the menus, and a place opens on what is left", () => {
    expect(clipsTabs("stories")).toContain("Coming up");
    expect(without(["events"], () => clipsTabs("stories"))).not.toContain("Coming up");
    // Making stays while anything can be made, and goes when nothing can.
    expect(without(["practice", "videos"], () => clipsTabs("stories"))).toContain("Making");
    expect(
      without(["pieces", "research", "videos", "commentary", "practice"], () =>
        clipsTabs("stories"),
      ),
    ).not.toContain("Making");
    const frame = without(["recordings", "social"], () => adminFrame("home", ""));
    expect(frame).toContain('href="/admin/published"');
    // What was said holds two add-ons, and opens on the one that is on.
    expect(without(["recordings"], () => clipsTabs("search"))).toContain(
      'href="/admin/clips/library?in=hansard"',
    );
    expect(without(["recordings", "hansard"], () => clipsTabs("search"))).not.toContain(
      "What was said",
    );
  });

  it("leaves Home and Search", async () => {
    const home = () => renderChatHome({ chats: [], waiting: [], monthCents: 0, route: "gateway" });
    expect(home()).toContain("Research a question");
    const less = without(["research", "files"], home);
    expect(less).not.toContain("Research a question");
    expect(less).not.toContain("Test a claim");
    expect(less).toContain("Write a piece");
    expect(less).toContain('<label class="ac-file" hidden>');
    const size = { payments: 5, answers: 5, since: "2016-01-01", recordings: 5 };
    const find = () => renderFind({ found: null, size });
    expect(find()).toContain("federal grants and contributions");
    expect(without(["payments"], find)).not.toContain("federal grants and contributions");
    const f = await withAddOns(new Set(["hansard"]), () => searchAll(env, "u1", "NextStar"));
    expect(without(["hansard"], () => renderFind({ found: f, size }))).not.toContain(
      "In the House",
    );
  });

  it("does nothing when an old button is pressed", async () => {
    expect(addOnOfButton("/op/admin/clips/shorts-now")).toBe("social");
    expect(addOnOfButton("/op/admin/clips/package/new")).toBe("commentary");
    expect(addOnOfButton("/op/admin/clips/essay/new")).toBe("videos");
    expect(addOnOfButton("/op/admin/clips/save")).toBeNull();
    await setAddOn(env, "u1", "email", false);
    const mounted = new (await import("hono")).Hono().route("/op", operator);
    const res = await mounted.request("http://local/op/admin/digest/send", { method: "POST" }, env);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain(
      "/admin/add-ons/email?error=Nothing%20was%20done",
    );
    expect(lite.prepare("SELECT COUNT(*) AS n FROM digest_sends").get().n).toBe(0);
  });

  it("posts nothing by itself with social accounts off, or when that cannot be read", async () => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(
      new Date(),
    );
    lite.exec(
      `INSERT INTO clip_sources (id, source, title, day) VALUES ('s', 'parlvu', 't', '${day}');
       INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, public, x_queue_at) VALUES ('c', 's', '${day}', 0, 9, 'w', 5, 1, '2026-01-01T00:00:00Z')`,
    );
    expect(await postDue(env)).toContain("X is not connected");
    await setAddOn(env, "u1", "social", false);
    expect(await postDue(env)).toContain("switched off; it waits");
    expect(await autoQueue(env)).toEqual([]);
    // It still waits for him: nothing was taken off the list.
    expect(lite.prepare("SELECT x_queue_at AS q FROM clip_moments").get().q).toBeTruthy();
    lite.exec("DROP TABLE addons_off");
    expect(await isOn(env, "social", false)).toBe(false);
    expect(await postDue(env)).toContain("switched off");
  });

  it("is not offered or tried by the chat, on a page or finished without one", async () => {
    await setAddOn(env, "u1", "research", false);
    const calls: Array<{ system: string; messages: unknown[] }> = [];
    const script: unknown[] = [
      [{ type: "tool_use", id: "1", name: "start", input: { what: "research", who: "usual" } }],
      [{ type: "text", text: "Web research is off." }],
    ];
    const fake = ((q: (typeof calls)[number]) => {
      calls.push(q);
      return {
        on() {
          return this;
        },
        finalMessage: async () => ({ content: script.shift(), usage: {} }),
      };
    }) as unknown as StreamFn;
    const S = chatStore(env, "u1");
    const id = await S.create("Research this: who owns Roshel");
    await S.begin(id);
    await work(env, "u1", id, "", () => {}, fake);
    expect(calls[0]?.system).toContain("SWITCHED OFF BY HIM\n- Web research");
    expect(JSON.stringify(calls[1]?.messages)).toContain("Switched off by him: Web research");
    expect((await S.get(id))?.draftId).toBeNull();
    expect(lite.prepare("SELECT COUNT(*) AS n FROM drafts").get().n).toBe(0);
  });

  it("keeps two people's switches apart while both are being answered", async () => {
    const seen = await Promise.all([
      withAddOns(new Set(["clips"]), async () => {
        await new Promise((r) => setTimeout(r, 5));
        return on("clips");
      }),
      withAddOns(new Set<string>(), async () => on("clips")),
    ]);
    expect(seen).toEqual([false, true]);
    expect(on("clips")).toBe(true);
  });
});

describe("the pages", () => {
  it("show every one with its switch and what it has", async () => {
    const now = await addOnsNow(env, "u1");
    expect(now.practice?.line).toBe("No takes yet");
    expect(now.email?.setup?.label).toBe("See what is missing");
    expect(Object.keys(now).sort()).toEqual(ADD_ONS.map((a) => a.id).sort());
    expect(Object.keys(await addOnsNow(env, "u1", new Date(), "cards"))).toEqual(["cards"]);
    const html = renderAddOns({ off: new Set(["recordings"]), now, flash: {} });
    for (const a of ADD_ONS) expect(html).toContain(`href="/admin/add-ons/${a.id}"`);
    expect(html.match(/role="switch"/g)?.length).toBe(ADD_ONS.filter((a) => !a.always).length);
    expect(html).toContain('aria-checked="false" aria-label="Recordings"');
    // Clips is still switched on; it waits for Recordings.
    expect(html).toContain('aria-checked="true" aria-label="Clips"');
    expect(html).toContain('Needs <a href="/admin/add-ons/recordings"');
  });

  it("say what each is for, and what an off one had", () => {
    const clips = addOn("clips");
    if (!clips) throw new Error("no clips");
    const page = renderAddOn(clips, { off: new Set(), flash: {} });
    expect(page).toContain("When it is off");
    expect(page).toContain('href="/admin/clips/sources"');
    expect(renderAddOn(clips, { off: new Set(["clips"]), flash: {} })).not.toContain(
      '<a href="/admin/clips/sources" class="ulink">Which',
    );
    const gone = renderAddOnOff(clips, new Set(["recordings"]), "/admin/clips");
    expect(gone).toContain("belongs to Clips, which needs it");
    expect(gone).toContain('action="/op/add-ons/recordings"');
    expect(gone).toContain('name="to" value="/admin/clips"');
  });
});
