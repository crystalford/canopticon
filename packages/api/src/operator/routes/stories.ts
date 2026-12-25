// A story's page in Admin (2026-12-25): keep something found, let it go, and
// change the names it looks for. Each goes back to the list it was pressed on.

import { resolveOperatorId } from "../../public/data";
import { KEEPS, storyStore } from "../../story/store";
import { followed } from "../../story/view";
import { operatorApp } from "./app";

const app = operatorApp();

app.post("/stories/:slug{[a-z0-9-]+}/keep", async (c) => {
  const story = followed(c.req.param("slug"));
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!story || !userId) return c.redirect("/admin/clips/stories", 303);
  const b = await c.req.parseBody();
  const kind = KEEPS.find((k) => k === b.kind);
  const ref = String(b.ref ?? "").slice(0, 200);
  const from = ["kept", "money", "house", "video"].find((p) => p === b.from) ?? "kept";
  const name = String(b.name ?? "").slice(0, 80);
  const page = `/admin/stories/${story.slug}/${from}`;
  const q = name ? `?name=${encodeURIComponent(name)}` : "";
  if (!kind || !ref) return c.redirect(`${page}${q}`, 303);
  const store = storyStore(c.env, userId, story);
  if (b.drop) await store.letGo(kind, ref);
  else if (!(await store.keep(kind, ref)))
    return c.redirect(
      `${page}${q || "?"}${q ? "&" : ""}error=${encodeURIComponent("That is no longer in the record, so it was not kept.")}`,
      303,
    );
  return c.redirect(`${page}${q}#k-${encodeURIComponent(`${kind}-${ref}`)}`, 303);
});

app.post("/stories/:slug{[a-z0-9-]+}/names", async (c) => {
  const story = followed(c.req.param("slug"));
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!story || !userId) return c.redirect("/admin/clips/stories", 303);
  const b = await c.req.parseBody();
  const name = String(b.name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  const store = storyStore(c.env, userId, story);
  // At least two letters in a row, or it would match nearly everything.
  if (/[\p{L}\p{N}]{2}/u.test(name)) await (b.drop ? store.dropName(name) : store.addName(name));
  return c.redirect(`/admin/stories/${story.slug}#names`, 303);
});

export default app;
