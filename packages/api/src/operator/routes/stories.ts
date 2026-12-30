// A story's page in Admin (2026-12-25): start one, name it, close it, put it
// on the site, keep something found and let it go, and change the names it
// looks for. Each goes back to the page it was pressed on. JSON gets JSON
// back, so the whole path can be run through the probe.

import type { Env } from "../../env";
import { resolveOperatorId } from "../../public/data";
import { invalidateUploads } from "../../site/uploads";
import {
  type MyStory,
  closeStory,
  followed,
  namesTyped,
  renameStory,
  showStory,
  startStory,
  touchStory,
} from "../../story/own";
import {
  fileReport,
  followChats,
  moveReport,
  setTakesNew,
  unfileReport,
} from "../../story/research";
import { KEEPS, storyStore } from "../../story/store";
import { operatorApp } from "./app";

const app = operatorApp();

interface Asked {
  req: {
    header: (n: string) => string | undefined;
    json: () => Promise<unknown>;
    parseBody: () => Promise<Record<string, unknown>>;
  };
  json: (x: { to: string }) => Response;
  redirect: (to: string, status: 303) => Response;
}
const isJson = (c: Asked) => (c.req.header("content-type") ?? "").includes("json");
const bodyOf = async (c: Asked): Promise<Record<string, unknown>> =>
  isJson(c)
    ? (((await c.req.json().catch(() => null)) as Record<string, unknown> | null) ?? {})
    : c.req.parseBody();
const go = (c: Asked, to: string) => (isJson(c) ? c.json({ to }) : c.redirect(to, 303));

const LIST = "/admin/clips/stories";
const say = (path: string, kind: "done" | "error", text: string, at = "") => {
  const [p, q = ""] = path.split("?");
  const query = new URLSearchParams(q);
  query.set(kind, text);
  return `${p}?${query}${at ? `#${at}` : ""}`;
};

interface Ctx {
  env: Env;
  req: { param: (k: string) => string | undefined };
}
/** The story in the address and whose it is, or null. */
async function storyIn(c: Ctx): Promise<{ story: MyStory; userId: string } | null> {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const story = userId ? await followed(c.env, userId, c.req.param("slug") ?? "") : null;
  return story && userId ? { story, userId } : null;
}

type Body = Record<string, unknown>;
const text = (b: Body, k: string, max = 200) => String(b[k] ?? "").slice(0, max);
const thing = (b: Body) => {
  const kind = KEEPS.find((k) => k === b.kind);
  const ref = text(b, "ref");
  return kind && ref ? { kind, ref } : null;
};
/** The search something was found with, still keeping for a story. */
const searchPage = (b: Body, slug: string) =>
  `/admin/search?${new URLSearchParams({
    ...(text(b, "q") ? { q: text(b, "q") } : {}),
    ...(["money", "house", "video"].includes(text(b, "in")) ? { in: text(b, "in") } : {}),
    ...(slug ? { for: slug } : {}),
  })}`;
const GONE = "That is no longer in the record, so it was not kept.";

// Started from nothing, from a search, from something found or from the clips.
app.post("/stories/start", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return go(c, LIST);
  const b = await bodyOf(c);
  const slug = await startStory(c.env, userId, {
    title: text(b, "title"),
    dek: text(b, "dek", 400),
    clips: text(b, "clip") ? [text(b, "clip")] : [],
  });
  if (!slug) {
    const back = new URLSearchParams(
      ["names", "dek", "clip", "kind", "ref", "q", "in"].flatMap(
        (k): Array<[string, string]> => (text(b, k, 400) ? [[k, text(b, k, 400)]] : []),
      ),
    );
    return go(c, say(`/admin/stories/new?${back}`, "error", "Give the project a name."));
  }
  const story = await followed(c.env, userId, slug);
  if (!story) return go(c, LIST);
  const store = storyStore(c.env, userId, story);
  for (const name of namesTyped(text(b, "names", 900))) await store.addName(name);
  const found = thing(b);
  if (!found) return go(c, say(`/admin/stories/${slug}`, "done", "Started. Only you can see it."));
  const kept = await store.keep(found.kind, found.ref);
  return go(
    c,
    say(
      searchPage(b, slug),
      kept ? "done" : "error",
      kept ? "Project started, and that was kept for it." : GONE,
    ),
  );
});

/** What filing says when the report is gone from Admin. */
const NO_REPORT = "That report is no longer in Admin.";

// A report from the "Not in a project" page, to the project picked beside it.
app.post("/stories/file", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return go(c, LIST);
  const b = await bodyOf(c);
  const page = "/admin/stories/unfiled";
  const to = await followed(c.env, userId, text(b, "to", 80));
  if (!to) return go(c, say(page, "error", "Choose a project."));
  if (!(await fileReport(c.env, userId, to.slug, { ref: text(b, "ref") })))
    return go(c, say(page, "error", NO_REPORT));
  await touchStory(c.env, userId, to.slug);
  invalidateUploads();
  return go(c, say(page, "done", `Filed in ${to.title}.`));
});

// Several at once, each with what the project calls it and its subject: how a
// project is filled the first time, through the probe. New reports from the
// chats they came from are then filed here too, where the whole chat is in it.
app.post("/stories/:slug{[a-z0-9-]+}/research", async (c) => {
  const at = await storyIn(c);
  if (!at) return c.json({ ok: false, error: "No such project." }, 404);
  const b = await bodyOf(c);
  const list = (Array.isArray(b.reports) ? b.reports : []) as Body[];
  if (!list.length || list.length > 100)
    return c.json({ ok: false, error: "Name 1 to 100 reports." }, 400);
  const missing: string[] = [];
  let filed = 0;
  // The first named is the newest: it is filed last, and listed first.
  for (const r of [...list].reverse()) {
    const ref = text(r, "ref");
    const report = { ref, title: text(r, "title"), subject: text(r, "subject", 40) };
    if (await fileReport(c.env, at.userId, at.story.slug, report)) filed++;
    else missing.push(ref);
  }
  const chats = await followChats(c.env, at.userId, at.story.slug);
  await touchStory(c.env, at.userId, at.story.slug);
  invalidateUploads();
  return c.json({ ok: missing.length === 0, filed, missing, chats });
});

// One report to another project, or out of this one.
app.post("/stories/:slug{[a-z0-9-]+}/move", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const b = await bodyOf(c);
  const page = `/admin/stories/${at.story.slug}`;
  const ref = text(b, "ref");
  if (!text(b, "to")) {
    await unfileReport(c.env, at.userId, at.story.slug, ref);
    invalidateUploads();
    return go(c, say(page, "done", "Taken out. It is under Not in a project."));
  }
  const to = await followed(c.env, at.userId, text(b, "to", 80));
  if (!to) return go(c, say(page, "error", "Choose a project."));
  if (!(await moveReport(c.env, at.userId, at.story.slug, to.slug, ref)))
    return go(c, say(page, "error", NO_REPORT));
  await touchStory(c.env, at.userId, to.slug);
  invalidateUploads();
  return go(c, say(page, "done", `Moved to ${to.title}.`));
});

// Whether new reports from its chats are filed here as they arrive.
app.post("/stories/:slug{[a-z0-9-]+}/new-reports", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const on = !!text(await bodyOf(c), "on");
  await setTakesNew(c.env, at.userId, at.story.slug, on);
  return go(
    c,
    say(
      `/admin/stories/${at.story.slug}`,
      "done",
      on
        ? "New reports are filed here again."
        : "New reports wait under Not in a project from now on.",
    ),
  );
});

app.post("/stories/:slug{[a-z0-9-]+}/keep", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const { story, userId } = at;
  const b = await bodyOf(c);
  const found = thing(b);
  const store = storyStore(c.env, userId, story);
  if (text(b, "from") === "search") {
    const page = searchPage(b, story.slug);
    if (!found) return go(c, page);
    const spot = `k-${encodeURIComponent(`${found.kind}-${found.ref}`)}`;
    if (b.drop) await store.letGo(found.kind, found.ref);
    else if (!(await store.keep(found.kind, found.ref))) return go(c, say(page, "error", GONE));
    await touchStory(c.env, userId, story.slug);
    return go(c, `${page}#${spot}`);
  }
  const from = ["kept", "money", "house", "video"].find((p) => p === b.from) ?? "kept";
  const name = text(b, "name", 80);
  const page = `/admin/stories/${story.slug}/${from}${name ? `?name=${encodeURIComponent(name)}` : ""}`;
  if (!found) return go(c, page);
  if (b.drop) await store.letGo(found.kind, found.ref);
  else if (!(await store.keep(found.kind, found.ref))) return go(c, say(page, "error", GONE));
  await touchStory(c.env, userId, story.slug);
  return go(c, `${page}#k-${encodeURIComponent(`${found.kind}-${found.ref}`)}`);
});

app.post("/stories/:slug{[a-z0-9-]+}/names", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const { story, userId } = at;
  const b = await bodyOf(c);
  const store = storyStore(c.env, userId, story);
  if (b.drop) await store.dropName(text(b, "name", 80));
  else for (const name of namesTyped(text(b, "name", 900))) await store.addName(name);
  await touchStory(c.env, userId, story.slug);
  return go(
    c,
    text(b, "from") === "search" ? searchPage(b, story.slug) : `/admin/stories/${story.slug}#names`,
  );
});

app.post("/stories/:slug{[a-z0-9-]+}/edit", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const b = await bodyOf(c);
  const page = `/admin/stories/${at.story.slug}`;
  const ok = await renameStory(c.env, at.userId, at.story, {
    title: text(b, "title"),
    dek: text(b, "dek", 400),
  });
  invalidateUploads();
  return go(c, ok ? say(page, "done", "Saved.") : say(page, "error", "Give the project a name."));
});

app.post("/stories/:slug{[a-z0-9-]+}/:to{close|open|show|hide}", async (c) => {
  const at = await storyIn(c);
  if (!at) return go(c, LIST);
  const { story, userId } = at;
  const page = `/admin/stories/${story.slug}`;
  const to = c.req.param("to");
  if (to === "close" || to === "open") {
    await closeStory(c.env, userId, story, to === "close");
    return go(
      c,
      to === "close"
        ? say(
            LIST,
            "done",
            `“${story.title}” is closed. It is under Closed, with everything in it.`,
          )
        : say(page, "done", "Open again."),
    );
  }
  const ok = await showStory(c.env, userId, story, to === "show");
  invalidateUploads();
  return go(
    c,
    ok
      ? say(page, "done", to === "show" ? "It is on the site." : "It is off the site.")
      : say(page, "error", "It can go on the site once a report or a piece in it is published."),
  );
});

export default app;
