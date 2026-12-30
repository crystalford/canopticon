// Projects (2026-12-30, src/story/research.ts): the author's research kept by
// what it is for. Reports are filed in a project, moved and taken out; new ones
// follow the chat they came from; and the page readers open shows what is
// published and nothing else.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";
import site from "../src/index";
import routes from "../src/operator/routes/stories";
import { projectReports, setProjectReports, setStartedStories } from "../src/site/content/store";
import { renderUnfiled } from "../src/site/pages/project-admin";
import { pick, subjectsOf } from "../src/site/pages/project-parts";
import { renderStoryPage, storyDoors } from "../src/site/pages/story-admin";
import { allProjects, projectOf } from "../src/site/projects";
import { allStories } from "../src/site/stories";
import { followed, myStories, publicStories } from "../src/story/own";
import {
  fileArrived,
  filedIn,
  keepChat,
  publicReports,
  reportCounts,
  takesNew,
  unfiled,
} from "../src/story/research";
import { storyStore } from "../src/story/store";
import { storyAbout, storyBriefing, storyDesk, storyThin } from "../src/story/view";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const dir = join(dirname(fileURLToPath(import.meta.url)), "../../../supabase/migrations");
const migrations = readdirSync(dir)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"));

const ME = "u1";
const FILM = "chat-film";
const MIXED = "chat-mixed";
let env: Env;
let lite: {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...v: string[]) => unknown;
    get: () => { s: string };
    all: () => unknown[];
  };
};

/** Fills a table's required columns with "x" where a value is not given. */
const insert = (table: string, given: Record<string, string>) => {
  const cols = (
    lite.prepare(`PRAGMA table_info(${table})`).all() as Array<{
      name: string;
      notnull: number;
      dflt_value: string | null;
    }>
  ).filter((c) => c.name in given || (c.notnull && c.dflt_value === null));
  lite
    .prepare(
      `INSERT INTO ${table} (${cols.map((c) => c.name).join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    )
    .run(...cols.map((c) => given[c.name] ?? "x"));
};
const report = (
  id: string,
  title: string,
  o: { chat?: string; day?: string; live?: boolean; status?: string; as?: string } = {},
) => {
  const day = o.day ?? "2026-12-29";
  insert("pieces", {
    id,
    user_id: ME,
    slug: `s-${id}`,
    kind: "research-report",
    title,
    body_md: `# ${title}\n\nWhat was found.`,
    publication_status: o.live === false ? "working-material" : "published",
    ...(o.live === false ? {} : { published_at: day }),
    created_at: "2026-12-30T18:00:00Z",
    metadata: JSON.stringify({
      ingested_from: "claude-report",
      artifact_id: `a-${id}`,
      chat: o.chat ?? FILM,
      report_date: day,
      sorted_as: o.as ?? "research",
      admin_status: o.status ?? (o.live === false ? "waiting" : "published"),
    }),
  });
};

beforeEach(() => {
  lite = new DatabaseSync(":memory:");
  for (const m of migrations) lite.exec(m);
  lite.exec("PRAGMA foreign_keys=OFF");
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite as never) } as unknown as Env;
  insert("users", { id: ME });
  report("china", "FACTORY RESET: the car thread", { day: "2026-12-28" });
  report("canada", "FACTORY RESET: four gaps", { day: "2026-12-30" });
  report("waits", "FACTORY RESET: not read yet", { live: false, day: "2026-12-31" });
  report("fluoride", "Fluoridation", { chat: MIXED });
});
afterEach(() => {
  setStartedStories([], new Map());
  setProjectReports(new Map());
});

const post = async (path: string, body: Record<string, unknown>) => {
  const res = await routes.request(
    path,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
    env,
  );
  return (await res.json()) as {
    to?: string;
    ok?: boolean;
    filed?: number;
    missing?: string[];
    chats?: number;
  };
};
const said = (to = "") => decodeURIComponent(to.replace(/\+/g, " "));

/** The film's project, its three reports filed the way the first ones were. */
const start = async () => {
  await post("/stories/start", { title: "Factory Reset", dek: "Research for the film." });
  return post("/stories/factory-reset/research", {
    reports: [
      { ref: "a-waits", title: "Not read yet" },
      { ref: "a-canada", title: "Money after the paycheque", subject: "Canada" },
      { ref: "a-china", title: "Is China taking the whole car industry?", subject: "China" },
    ],
  });
};
/** What refreshUploads hands the public pages. */
const publish = async () => {
  await post("/stories/factory-reset/show", {});
  const begun = await publicStories(env, ME);
  setStartedStories(begun.own, begun.named, begun.cut);
  setProjectReports(await publicReports(env, ME));
};
const get = async (path: string) => {
  const res = await site.fetch(new Request(`https://canopticon.com${path}`), {
    LOG_LEVEL: "error",
  } as never);
  return { status: res.status, to: res.headers.get("location"), text: await res.text() };
};
const admin = async (by = { find: "", subject: "" }) => {
  const s = await followed(env, ME, "factory-reset");
  if (!s) throw new Error("no project");
  return renderStoryPage(await storyDesk(env, ME, s), {
    connected: true,
    by,
    others: await myStories(env, ME),
  });
};

describe("filing research in a project", () => {
  it("files reports by the chat artifact they came from, newest first", async () => {
    expect(await start()).toEqual({ ok: true, filed: 3, missing: [], chats: 1 });
    const list = await filedIn(env, ME, "factory-reset");
    expect(list.map((r) => [r.id, r.title, r.subject, r.date, r.live])).toEqual([
      ["waits", "Not read yet", "", "2026-12-31", false],
      ["canada", "Money after the paycheque", "Canada", "2026-12-30", true],
      ["china", "Is China taking the whole car industry?", "China", "2026-12-28", true],
    ]);
    expect((await reportCounts(env, ME)).get("factory-reset")).toBe(3);
    // Filing it again changes what it is called, and does not list it twice.
    const again = await post("/stories/factory-reset/research", {
      reports: [{ ref: "a-china", title: "The car thread" }, { ref: "a-nothing" }],
    });
    expect(again.missing).toEqual(["a-nothing"]);
    expect((await filedIn(env, ME, "factory-reset")).map((r) => r.title)).toContain(
      "The car thread",
    );
    expect(await filedIn(env, ME, "factory-reset")).toHaveLength(3);
  });

  it("moves one to another project with its name, and takes one out", async () => {
    await start();
    await post("/stories/start", { title: "Cars" });
    const to = await post("/stories/factory-reset/move", { ref: "china", to: "cars" });
    expect(said(to.to)).toContain("Moved to Cars.");
    expect((await filedIn(env, ME, "cars")).map((r) => [r.title, r.subject])).toEqual([
      ["Is China taking the whole car industry?", "China"],
    ]);
    await post("/stories/factory-reset/move", { ref: "canada" });
    expect((await filedIn(env, ME, "factory-reset")).map((r) => r.id)).toEqual(["waits"]);
    const loose = await unfiled(env, ME);
    expect(loose.map((r) => r.id)).toEqual(["canada", "fluoride"]);
    const page = renderUnfiled(loose, await myStories(env, ME));
    expect(page).toContain("Fluoridation");
    expect(page).toContain('<option value="factory-reset">Factory Reset</option>');
    const filed = await post("/stories/file", { ref: "canada", to: "factory-reset" });
    expect(said(filed.to)).toContain("Filed in Factory Reset.");
    expect(said((await post("/stories/file", { ref: "canada", to: "nowhere" })).to)).toContain(
      "Choose a project.",
    );
  });
});

describe("a new report", () => {
  it("goes to the project that follows its chat, as private as it came", async () => {
    await start();
    expect(await takesNew(env, ME, "factory-reset")).toBe(true);
    report("new", "The newest one", { live: false });
    await fileArrived(env, ME, "new", FILM);
    const filed = (await filedIn(env, ME, "factory-reset")).find((r) => r.id === "new");
    expect(filed?.live).toBe(false);
    expect(
      lite.prepare("SELECT publication_status AS s FROM pieces WHERE id = 'new'").get().s,
    ).toBe("working-material");
    await publish();
    expect(projectReports("factory-reset").map((r) => r.slug)).not.toContain("s-new");
  });

  it("waits outside every project when its chat mixes subjects", async () => {
    report("film2", "One for the film", { chat: MIXED });
    await post("/stories/start", { title: "Factory Reset" });
    const r = await post("/stories/factory-reset/research", { reports: [{ ref: "a-film2" }] });
    expect(r.chats).toBe(0);
    expect(await takesNew(env, ME, "factory-reset")).toBeNull();
    report("new", "Another", { live: false, chat: MIXED });
    await fileArrived(env, ME, "new", MIXED);
    expect((await unfiled(env, ME)).map((x) => x.id)).toContain("new");
  });

  it("is followed once a report that came without its chat says which it was", async () => {
    // The blacked-out copies of 30 December 2026 were sent with no chat.
    report("book", "Crystals", { chat: "" });
    await post("/stories/start", { title: "The book" });
    const file = () => post("/stories/the-book/research", { reports: [{ ref: "a-book" }] });
    expect((await file()).chats).toBe(0);
    await keepChat(env, ME, "book", "a-other", "chat-book");
    expect((await file()).chats).toBe(0);
    await keepChat(env, ME, "book", "a-book", "chat-book");
    expect((await file()).chats).toBe(1);
    // One that has its chat keeps it.
    await keepChat(env, ME, "china", "a-china", "chat-book");
    expect((await file()).chats).toBe(1);
    expect(
      lite
        .prepare("SELECT json_extract(metadata, '$.chat') AS s FROM pieces WHERE id = 'china'")
        .get().s,
    ).toBe(FILM);
  });

  it("is not filed while he has that off", async () => {
    await start();
    await post("/stories/factory-reset/new-reports", {});
    expect(await takesNew(env, ME, "factory-reset")).toBe(false);
    report("new", "The newest one", { live: false });
    await fileArrived(env, ME, "new", FILM);
    expect((await unfiled(env, ME)).map((x) => x.id)).toContain("new");
    await post("/stories/factory-reset/new-reports", { on: "1" });
    expect(await takesNew(env, ME, "factory-reset")).toBe(true);
  });

  it("keeps the place of the copy it corrects", async () => {
    await start();
    report("waits2", "Not read yet, corrected", { live: false });
    lite.prepare("DELETE FROM pieces WHERE id = 'waits'").run();
    await fileArrived(env, ME, "waits2", FILM, ["waits"]);
    const list = await filedIn(env, ME, "factory-reset");
    expect(list.map((r) => r.id).sort()).toEqual(["canada", "china", "waits2"]);
  });
});

describe("the page readers open", () => {
  it("lists what is published, and nothing kept, waiting or asked", async () => {
    await start();
    const s = await followed(env, ME, "factory-reset");
    if (!s) throw new Error("no project");
    await storyStore(env, ME, s).addName("A name he looks for");
    expect((await get("/projects/factory-reset")).status).toBe(404);
    await publish();
    const { status, text } = await get("/projects/factory-reset");
    expect(status).toBe(200);
    expect(text).toContain("Money after the paycheque");
    expect(text).toContain('href="/p/s-china"');
    expect(text).toContain("Research for the film.");
    expect(text).toContain("2 reports");
    for (const mine of ["Not read yet", "s-waits", "A name he looks for", "/op/stories", "chat-"])
      expect(text, mine).not.toContain(mine);
    const md = await get("/projects/factory-reset.md");
    expect(md.text).toContain("[Money after the paycheque](https://canopticon.com/p/s-canada)");
    expect(md.text).not.toContain("Not read yet");
    expect((await get("/projects")).text).toContain('href="/projects/factory-reset"');
    const map = (await get("/sitemap.xml")).text;
    expect(map).toContain("https://canopticon.com/projects/factory-reset<");
    expect(map).not.toContain("/stories/factory-reset<");
  });

  it("drops a report taken down or kept private, at once", async () => {
    await start();
    lite
      .prepare("UPDATE pieces SET publication_status = 'working-material' WHERE id = 'canada'")
      .run();
    await publish();
    expect(projectOf("factory-reset")?.reports.map((r) => r.slug)).toEqual(["s-china"]);
    await post("/stories/factory-reset/hide", {});
    const begun = await publicStories(env, ME);
    setStartedStories(begun.own, begun.named, begun.cut);
    expect(allProjects()).toEqual([]);
    expect((await get("/projects/factory-reset")).status).toBe(404);
  });

  it("cannot go up with nothing published in it", async () => {
    await post("/stories/start", { title: "Empty" });
    expect(said((await post("/stories/empty/show", {})).to)).toContain("error=");
    await post("/stories/empty/research", { reports: [{ ref: "a-waits" }] });
    expect(said((await post("/stories/empty/show", {})).to)).toContain("error=");
  });

  it("shows a published report filed in one of the eight on that story's page", async () => {
    await post("/stories/car-industry/research", {
      reports: [{ ref: "a-china" }, { ref: "a-waits" }],
    });
    await publish();
    const { text } = await get("/stories/car-industry");
    expect(text).toContain("FACTORY RESET: the car thread");
    expect(text).not.toContain("not read yet");
    expect(projectOf("car-industry")).toBeNull();
  });

  it("leaves the eight stories where they were", async () => {
    await start();
    await publish();
    expect(allStories()).toHaveLength(8);
    expect((await get("/stories/car-industry")).status).toBe(200);
    expect((await get("/stories")).text).not.toContain("Factory Reset");
    // One address for a project, whichever is asked for.
    expect((await get("/stories/factory-reset")).to).toBe("/projects/factory-reset");
  });
});

describe("finding one in a project", () => {
  const list = [
    { slug: "a", title: "Canada's 2% inflation target", date: "2026-12-29", subject: "Money" },
    { slug: "b", title: "Électricité and AI", date: "2026-12-28", subject: "Power" },
    { slug: "c", title: "Inflation elsewhere", date: "2026-12-27", subject: "Money" },
  ];
  it("needs every word, whatever its case or accent, in the subject chosen", () => {
    const of = (find: string, subject = "") => pick(list, { find, subject }).map((r) => r.slug);
    expect(of("INFLATION")).toEqual(["a", "c"]);
    expect(of("inflation canada")).toEqual(["a"]);
    expect(of("electricite")).toEqual(["b"]);
    expect(of("inflation", "Power")).toEqual([]);
    expect(subjectsOf(list)).toEqual([
      ["Money", 2],
      ["Power", 1],
    ]);
  });
});

describe("a project in Admin", () => {
  it("shows its research with the one still waiting marked, and where to move each", async () => {
    await start();
    await post("/stories/start", { title: "Cars" });
    const html = await admin();
    expect(html).toContain("3 reports. 1 only you can see");
    expect(html).toContain('href="/admin/review/waits"');
    expect(html).toContain('href="/p/s-canada"');
    expect(html).toContain('<option value="cars">Cars</option>');
    expect(html).toContain("are filed here each evening");
    expect(html).toContain("Only you can see this");
    expect(await admin({ find: "", subject: "China" })).not.toContain("Money after the paycheque");
    await publish();
    expect(await admin()).toContain('href="/projects/factory-reset" class="btn"');
  });

  it("is a row on the list with its reports, beside the ones in no project", async () => {
    await start();
    const html = storyDoors(await myStories(env, ME), new Map(), await reportCounts(env, ME), 1);
    expect(html).toContain("3 reports");
    expect(html).toContain('href="/admin/stories/unfiled"');
    expect(html).toContain("1 report to file");
  });

  it("gives its chat and the writer the research, and never a private one", async () => {
    await start();
    report("own", "About me", { live: false, as: "personal" });
    await post("/stories/factory-reset/research", { reports: [{ ref: "a-own" }] });
    const s = await followed(env, ME, "factory-reset");
    if (!s) throw new Error("no project");
    const about = await storyAbout(env, ME, s);
    expect(about).toContain("- s-canada: Money after the paycheque (2026-12-30)");
    expect(about).toContain("Not read yet");
    expect(about).not.toContain("About me");
    expect(await storyBriefing(env, ME, s)).toContain("- s-china:");
    expect(await storyThin(env, ME, s)).toBe("");
  });
});
