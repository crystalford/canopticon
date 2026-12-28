// The Montage maker's buttons and forms (clips/montage-make.ts,
// site/pages/montage-make.ts).

import { enqueue } from "../../clips/jobs";
import {
  type Shot,
  editShot,
  montageById,
  montages,
  newMontage,
  planOf,
  putAfter,
  removeMontage,
  rolesIn,
  saveMontage,
  shotFrom,
  undoMontage,
} from "../../clips/montage-make";
import { operatorApp } from "./app";

const app = operatorApp();

const page = (id: string, q = "") => `/admin/montages/${id}${q}`;
const say = (kind: "done" | "error", msg: string) =>
  `${kind}=${encodeURIComponent(msg.slice(0, 400))}`;
const none = `/admin/studio?${say("error", "No such montage.")}`;
const text = (v: unknown) => (typeof v === "string" ? v : undefined);

app.post("/admin/montages/new", async (c) => {
  const b = await c.req.parseBody();
  const ask = (text(b.ask) ?? "").trim();
  const title = (text(b.title) ?? "").trim() || ask;
  const r = await newMontage(c.env, { ask, ...(title ? { title } : {}) });
  return c.redirect(
    page(r.id, ask ? `?q=${encodeURIComponent(ask.replace(/[?]/g, ""))}#more` : ""),
    303,
  );
});

app.post("/admin/montages/:id{[a-f0-9]{16}}/set", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const r = await saveMontage(c.env, id, {
    ...Object.fromEntries(
      ["title", "dek", "story", "ask", "music", "post", "background"].flatMap((k) =>
        typeof b[k] === "string" ? [[k, b[k]]] : [],
      ),
    ),
    ...(b.has_line ? { line: b.line === "1" } : {}),
  });
  if ((c.req.header("accept") ?? "").includes("json")) return c.json(r, r.ok ? 200 : 404);
  return c.redirect(r.ok ? page(id) : none, 303);
});

app.post("/admin/montages/:id{[a-f0-9]{16}}/shot", async (c) => {
  const r = await montageById(c.env, c.req.param("id"));
  if (!r) return c.redirect(none, 303);
  const b = await c.req.parseBody();
  const plan = planOf(r);
  const i = plan.shots.findIndex((s) => s.id === b.shot);
  const here = plan.shots[i];
  if (!here) return c.redirect(page(r.id, `?${say("error", "That shot is gone.")}`), 303);
  const shots: Array<Shot | Record<string, unknown>> = [...plan.shots];
  let spot = here.id;
  if (b.act === "up" && i > 0) shots.splice(i - 1, 2, here, plan.shots[i - 1] as Shot);
  else if (b.act === "down" && i < shots.length - 1)
    shots.splice(i, 2, plan.shots[i + 1] as Shot, here);
  else if (b.act === "remove") {
    shots.splice(i, 1);
    spot = plan.shots[i + 1]?.id ?? plan.shots[i - 1]?.id ?? "";
  } else if (b.act === "card") {
    // A date over the start of the footage it introduces.
    const id = `s${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
    shots.splice(i, 0, {
      id,
      kind: "card",
      src: here.src,
      from: Math.max(0, here.from - 4),
      to: Math.max(0, here.from - 4) + 3.3,
      day: here.day,
      card: { big: here.when || here.day.slice(0, 4), small: "" },
    });
    spot = id;
  } else if (b.act === "save") {
    const f = Object.fromEntries(
      Object.entries(b).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])),
    );
    shots[i] = editShot(here, f);
  }
  const done = await saveMontage(c.env, r.id, { shots }, b.act === "save");
  if ((c.req.header("accept") ?? "").includes("json")) return c.json(done);
  return c.redirect(page(r.id, spot ? `#p-${spot}` : ""), 303);
});

// Something said, from the footage library.
app.post("/admin/montages/:id{[a-f0-9]{16}}/add", async (c) => {
  const r = await montageById(c.env, c.req.param("id"));
  if (!r) return c.redirect(none, 303);
  const b = await c.req.parseBody();
  const g = (k: string) => text(b[k]) ?? "";
  const plan = planOf(r);
  const id = `s${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const shot = {
    id,
    ...shotFrom(
      {
        src: g("src"),
        t: Number(g("t")),
        t_end: Number(g("t_end")),
        text: g("text"),
        speaker: g("speaker"),
        day: g("day"),
        source: g("source"),
      },
      rolesIn([plan, ...(await montages(c.env)).map(planOf)]),
    ),
  };
  const done = await saveMontage(c.env, r.id, { shots: putAfter(plan.shots, g("after"), [shot]) });
  const q = g("q") ? `?q=${encodeURIComponent(g("q"))}&after=${id}` : "?";
  return c.redirect(
    page(r.id, done.wrong.length ? `${q}&${say("error", done.wrong[0] ?? "")}` : `${q}#more`),
    303,
  );
});

app.post("/admin/montages/:id{[a-f0-9]{16}}/undo", async (c) => {
  await undoMontage(c.env, c.req.param("id"));
  return c.redirect(page(c.req.param("id")), 303);
});

app.post("/admin/montages/:id{[a-f0-9]{16}}/make", async (c) => {
  const r = await montageById(c.env, c.req.param("id"));
  if (!r) return c.redirect(none, 303);
  if (!planOf(r).shots.length)
    return c.redirect(page(r.id, `?${say("error", "Add something to it first.")}`), 303);
  await enqueue(c.env, "montage", r.id, "Making the montage", { page: page(r.id) });
  return c.redirect(page(r.id), 303);
});

app.post("/admin/montages/:id{[a-f0-9]{16}}/delete", async (c) => {
  const ok = await removeMontage(c.env, c.req.param("id"));
  return c.redirect(
    ok
      ? `/admin/studio?${say("done", "Deleted. A video already made from it stays in Videos.")}`
      : none,
    303,
  );
});

export default app;
