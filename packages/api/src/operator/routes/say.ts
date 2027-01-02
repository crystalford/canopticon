// Read it out (clips/spoken.ts, site/pages/say.ts).

import { stopMaking } from "../../clips/jobs";
import { beginSpoken, keepLine, openOn, shortFrom } from "../../clips/spoken";
import { pickTake, planOf, removeStack, stackById, stackTakes, writePlan } from "../../clips/stack";
import { makeVideo } from "../../clips/turns";
import { TONES, queueWrite } from "../../clips/writer";
import { operatorApp } from "./app";

const app = operatorApp();

app.post("/admin/say/new", async (c) => {
  const b = await c.req.parseBody();
  const pick = String(b.pick ?? "");
  const minutes = Number(b.minutes);
  const r = await beginSpoken(c.env, {
    ...(pick.startsWith("story:") ? { story: pick.slice(6) } : {}),
    ...(/^clip:[a-f0-9]{16}$/.test(pick) ? { clip: pick.slice(5) } : {}),
    take: String(b.take ?? ""),
    tone: TONES.find((t) => t === b.tone) ?? "edge",
    minutes: [1, 2, 5, 10].includes(minutes) ? minutes : 2,
  });
  return c.redirect(
    r.id ? `/admin/say/${r.id}` : `/admin/studio?error=${encodeURIComponent(r.line)}`,
    303,
  );
});

app.post("/admin/say/:id{[a-f0-9]{16}}/write", async (c) => {
  const id = c.req.param("id");
  if (await stackById(c.env, id)) await queueWrite(c.env, id, {});
  return c.redirect(`/admin/say/${id}`, 303);
});

app.post("/admin/say/:id{[a-f0-9]{16}}/line/:part{[a-z0-9]{4,16}}", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > 90_000_000)
    return c.json({ ok: false, line: "That recording is too long for one line." });
  const r = await keepLine(
    c.env,
    c.req.param("id"),
    c.req.param("part"),
    await c.req.arrayBuffer(),
    c.req.header("content-type") ?? "",
    Number(c.req.query("s")),
    {
      wave: c.req.query("w") ?? "",
      flaw: c.req.query("n") ?? "",
      use: c.req.query("use") !== "0",
    },
  );
  return c.json(r);
});

app.post("/admin/say/:id{[a-f0-9]{16}}/take/:part{[a-z0-9]{4,16}}/:rec{[0-9]{1,3}}", async (c) =>
  c.json(await pickTake(c.env, c.req.param("id"), c.req.param("part"), Number(c.req.param("rec")))),
);

// A line of his before the first clip.
app.post("/admin/say/:id{[a-f0-9]{16}}/open", async (c) =>
  c.json(await openOn(c.env, c.req.param("id"))),
);

// He has downloaded it, so the Studio stops offering it first.
app.post("/admin/say/:id{[a-f0-9]{16}}/got", async (c) => {
  const r = await stackById(c.env, c.req.param("id"));
  if (r?.out_id && !planOf(r).got) await writePlan(c.env, r.id, { ...planOf(r), got: true });
  return c.json({ ok: true });
});

app.post("/admin/say/:id{[a-f0-9]{16}}/make", async (c) => {
  const r = await stackById(c.env, c.req.param("id"));
  if (!r || !planOf(r).parts.length) return c.json({ ok: false, line: "That video is gone." });
  if (!stackTakes(r).length) return c.json({ ok: false, line: "Read a line first." });
  const { got: _g, ...plan } = planOf(r);
  if (_g) await writePlan(c.env, r.id, plan);
  await makeVideo(c.env, r.id);
  return c.json({ ok: true });
});

app.post("/admin/say/:id{[a-f0-9]{16}}/stop", async (c) => {
  await stopMaking(c.env, c.req.param("id"));
  return c.json({ ok: true });
});

// One being made is stopped first, so there is nothing to wait for (2027-01-01,
// the author: "there needs to be cancel and delete").
app.post("/admin/say/:id{[a-f0-9]{16}}/delete", async (c) => {
  await stopMaking(c.env, c.req.param("id"));
  return c.json(await removeStack(c.env, c.req.param("id")));
});

app.post("/admin/say/:id{[a-f0-9]{16}}/short/:part{[a-z0-9]{4,16}}", async (c) =>
  c.json(await shortFrom(c.env, c.req.param("id"), c.req.param("part"))),
);

export default app;
