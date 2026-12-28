// The Productions page's buttons (2026-12-21, src/productions/).

import { enqueue } from "../../clips/jobs";
import type { Env } from "../../env";
import { one } from "../../lib/d1";
import {
  choose,
  keepRef,
  keepVoice,
  ownPicture,
  picture,
  saveShot,
  shot,
} from "../../productions/productions";
import { operatorApp } from "./app";

const app = operatorApp();
const ok = (v: unknown) => (/^[a-f0-9]{16}$/.test(String(v ?? "")) ? String(v) : "");

/** Back to the shot on its video's page. */
async function to(env: Env, shotId: string, kind: "done" | "error", msg: string) {
  const r = await one<{ slug: string }>(
    env.DB,
    "SELECT p.slug FROM video_productions p JOIN production_shots s ON s.production_id = p.id WHERE s.id = ?",
    [shotId],
  );
  return `/admin/productions${r ? `/${r.slug}` : ""}?old=1&${kind}=${encodeURIComponent(msg)}${r ? `#s-${shotId}` : ""}`;
}

app.post("/admin/productions/shot", async (c) => {
  const b = await c.req.parseBody();
  const id = ok(b.id);
  const r = await saveShot(c.env, id, b);
  return c.redirect(await to(c.env, id, r.ok ? "done" : "error", r.line), 303);
});

app.post("/admin/productions/keep", async (c) => {
  const p = await picture(c.env, ok((await c.req.parseBody()).id));
  if (!p) return c.redirect("/admin/productions?error=No%20such%20picture.", 303);
  await choose(c.env, p.id);
  return c.redirect(await to(c.env, p.shot_id, "done", "Kept."), 303);
});

async function file(env: Env, id: string, args: Record<string, unknown>) {
  const s = await shot(env, id);
  if (!s) return null;
  const page = (await to(env, id, "done", "")).replace(/&done=/, "");
  return enqueue(env, "picture", id, `Pictures for shot ${s.n}`, { args, page });
}

app.post("/admin/productions/picture", async (c) => {
  const id = ok((await c.req.parseBody()).id);
  const j = await file(c.env, id, { count: 2 });
  if (!j) return c.redirect("/admin/productions?error=No%20such%20shot.", 303);
  return c.redirect(
    await to(
      c.env,
      id,
      "done",
      "Making two pictures. You can leave this page; they show here when done.",
    ),
    303,
  );
});

app.post("/admin/productions/change/:id{[a-f0-9]{16}}", async (c) => {
  const id = c.req.param("id");
  const b = (await c.req.json().catch(() => ({}))) as { what?: unknown; ref?: unknown };
  const change = String(b.what ?? "")
    .trim()
    .slice(0, 300);
  if (!change) return c.json({ ok: false, line: "Say what to change." });
  if (!(await shot(c.env, id))) return c.json({ ok: false, line: "No such shot." });
  if (!(await keepRef(c.env, id, String(b.ref ?? ""))))
    return c.json({ ok: false, line: "The picture could not be read." });
  const j = await file(c.env, id, { count: 2, change });
  return c.json(
    j?.already
      ? {
          ok: false,
          line: "Pictures for this shot are being made already. Try once they are done.",
        }
      : { ok: true, line: "Making it." },
  );
});

app.put("/admin/productions/own/:id{[a-f0-9]{16}}", async (c) =>
  c.json(await ownPicture(c.env, c.req.param("id"), new Uint8Array(await c.req.arrayBuffer()))),
);

app.put("/admin/productions/voice/:id{[a-f0-9]{16}}", async (c) =>
  c.json(
    await keepVoice(
      c.env,
      c.req.param("id"),
      await c.req.arrayBuffer(),
      c.req.header("content-type") ?? "",
      Number(c.req.query("s")),
    ),
  ),
);

export default app;
