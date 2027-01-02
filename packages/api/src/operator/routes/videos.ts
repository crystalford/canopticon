import { enqueue } from "../../clips/jobs";
import { type Shot, cleanOver, editShot, rolesIn, shotFrom } from "../../clips/montage-make";
import {
  LOOKS,
  type Look,
  changeParts,
  finishStackFile,
  newStack,
  planOf,
  removeStack,
  saveStack,
  setTake,
  stackById,
  startFromStory,
  undoStack,
} from "../../clips/stack";
import { cardBefore, makeVideo, setVoices, turnId, turnsMade } from "../../clips/turns";
import { LENGTHS, TONES, type WriteArgs, begin, queueWrite, writeLine } from "../../clips/writer";
import { operatorApp } from "./app";

const app = operatorApp();

const page = (id: string, q = "") => `/admin/videos/${id}${q}`;
const say = (kind: "done" | "error", msg: string) =>
  `${kind}=${encodeURIComponent(msg.slice(0, 400))}`;

app.post("/admin/videos/new", async (c) => {
  const b = await c.req.parseBody();
  const story = String(b.story ?? "").trim();
  // From a clip's page: that clip, and a place to answer it.
  const clip = /^[a-f0-9]{16}$/.test(String(b.clip ?? "")) ? String(b.clip) : "";
  const r = story
    ? await startFromStory(c.env, story)
    : await newStack(c.env, clip ? { parts: [{ kind: "clip", clip }, { kind: "you" }] } : {});
  return c.redirect(page(r.id), 303);
});

// Many voices on one question (clips/turns.ts): an empty video that follows it,
// with the search for who said what already run.
app.post("/admin/videos/voices", async (c) => {
  const ask = String((await c.req.parseBody()).ask ?? "")
    .trim()
    .slice(0, 60);
  const r = await newStack(c.env, {
    title: ask,
    more: { mt: { ask, line: true, music: "steady" } },
  });
  const q = ask.replace(/[?]/g, "").trim();
  return c.redirect(page(r.id, q ? `?q=${encodeURIComponent(q)}#more` : "#more"), 303);
});
// What runs all the way through its turns.
app.post("/admin/videos/:id{[a-f0-9]{16}}/voices", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const ok = await setVoices(c.env, id, {
    ...b,
    ...(b.has_line ? { line: b.line === "1" } : {}),
    ...(b.has_film ? { film: b.film === "1" } : {}),
  });
  if (/json/.test(c.req.header("accept") ?? "")) return c.json({ ok }, ok ? 200 : 404);
  return c.redirect(page(id), 303);
});

// Somebody else's video, to answer (clips/answer.ts).
app.post("/admin/videos/answer", async (c) => {
  const { startAnswer } = await import("../../clips/answer");
  const r = await startAnswer(c.env, String((await c.req.parseBody()).link ?? ""));
  return r.ok && r.id
    ? c.redirect(page(r.id), 303)
    : c.redirect(`/admin/studio?${say("error", r.line)}#answer`, 303);
});
app.post("/admin/videos/:id{[a-f0-9]{16}}/answer", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const { putAnswers } = await import("../../clips/answer");
  const r = await putAnswers(c.env, id, [{ first: Number(b.first), last: Number(b.last) }]);
  const made = r.made[0];
  return c.redirect(page(id, made ? `#p-${made}` : `?${say("error", r.wrong[0] ?? r.line)}`), 303);
});
app.post("/admin/videos/:id{[a-f0-9]{16}}/words", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const { fixWords } = await import("../../clips/answer");
  const ok = await fixWords(c.env, id, Number(b.first), String(b.words ?? ""));
  return c.redirect(
    page(id, ok ? "#said" : `?${say("error", "Those words could not be changed.")}`),
    303,
  );
});
app.post("/admin/videos/:id{[a-f0-9]{16}}/play", async (c) => {
  const id = c.req.param("id");
  const { setPlay } = await import("../../clips/answer");
  await setPlay(c.env, id, (await c.req.parseBody()).play === "all" ? "all" : "answered");
  return c.redirect(page(id), 303);
});
/** "4:05", "1:02:03" or "245" as seconds. */
const clock = (v: unknown) =>
  String(v ?? "")
    .trim()
    .split(":")
    .reduce((n, x) => n * 60 + Number(x || Number.NaN), 0);
app.post("/admin/videos/:id{[a-f0-9]{16}}/stretch", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const { chooseStretch } = await import("../../clips/answer");
  const ok = await chooseStretch(c.env, id, clock(b.from), clock(b.to));
  return c.redirect(
    page(id, ok ? "" : `?${say("error", "Give a start and an end, 20 minutes apart at most.")}`),
    303,
  );
});
app.post("/admin/videos/:id{[a-f0-9]{16}}/again", async (c) => {
  const id = c.req.param("id");
  const { tryAgain } = await import("../../clips/answer");
  const r = await tryAgain(c.env, id);
  return c.redirect(page(id, r.ok ? "" : `?${say("error", r.line)}`), 303);
});

/** What he asked the writer for, from a form. */
function asked(b: Record<string, unknown>): WriteArgs {
  const minutes = LENGTHS.find((m) => String(m) === String(b.minutes ?? ""));
  const tone = TONES.find((t) => t === b.tone);
  const text = (v: unknown) =>
    String(v ?? "")
      .trim()
      .slice(0, 1200);
  return {
    ...(b.take !== undefined ? { take: text(b.take) } : {}),
    ...(minutes !== undefined ? { minutes } : {}),
    ...(tone ? { tone } : {}),
    ...(text(b.change) ? { change: text(b.change) } : {}),
    ...(b.web ? { web: true } : {}),
  };
}

// Claude writes a whole video (clips/writer.ts).
app.post("/admin/videos/write", async (c) => {
  const b = await c.req.parseBody();
  const r = await begin(c.env, {
    ...asked(b),
    story: String(b.story ?? ""),
    clip: String(b.clip ?? ""),
  });
  return r.id
    ? c.redirect(page(r.id), 303)
    : c.redirect(`/admin/studio?${say("error", r.line)}`, 303);
});
app.post("/admin/videos/:id{[a-f0-9]{16}}/write", async (c) => {
  const id = c.req.param("id");
  if (!(await stackById(c.env, id)))
    return c.redirect(`/admin/studio?${say("error", "No such video.")}`, 303);
  await queueWrite(c.env, id, asked(await c.req.parseBody()));
  return c.redirect(page(id), 303);
});
// One line, said another way or as he asks: a few seconds, waited for.
app.post("/admin/videos/:id{[a-f0-9]{16}}/line", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const r = await writeLine(c.env, id, String(b.part ?? ""), String(b.change ?? "")).catch(
    (e: Error) => ({ ok: false, line: `That did not work: ${e.message.slice(0, 200)}`, part: "" }),
  );
  if (/json/.test(c.req.header("accept") ?? "")) return c.json(r, r.ok ? 200 : 400);
  return c.redirect(page(id, r.ok ? `#p-${r.part}` : `?${say("error", r.line)}`), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/title", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const r = await saveStack(c.env, id, { title: String(b.title ?? "") });
  if (/json/.test(c.req.header("accept") ?? "")) return c.json(r, r.ok ? 200 : 404);
  return c.redirect(page(id), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/part", async (c) => {
  const id = c.req.param("id");
  const r = await stackById(c.env, id);
  if (!r) return c.redirect(`/admin/studio?${say("error", "No such video.")}`, 303);
  const b = await c.req.parseBody();
  const act = String(b.act ?? "");
  const part = String(b.part ?? "");
  const num = (v: unknown) =>
    v === undefined || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v);
  const before = planOf(r).parts;
  const from = num(b.from);
  const to = num(b.to);
  const here = before.find((p) => p.id === part);
  const g = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
  let shot: Shot | undefined;
  if (here?.kind === "turn" && act === "save")
    shot = editShot(
      here.shot,
      Object.fromEntries(
        Object.entries(b).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])),
      ),
    );
  else if (here?.kind === "turn" && act === "card") shot = cardBefore(here.shot);
  else if (here?.kind === "turn" && act === "over") {
    // The picture of something found, shown over this turn's voice; or one
    // taken off again.
    const off = num(b.off);
    const len = here.shot.to - here.shot.from;
    const had = here.shot.over ?? [];
    const t = had.length ? Math.max(...had.map((o) => o.t + o.s)) : Math.min(1.2, len / 3);
    const over =
      off !== undefined
        ? had.filter((_, i) => i !== off)
        : cleanOver([...had, { t, s: 3, src: g("src"), from: Number(g("t")) }], len);
    shot = { ...here.shot, over: over.length ? over : undefined };
  } else if (act === "add-turn")
    // Something said, from the footage library.
    shot = {
      id: turnId(),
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
        rolesIn(await turnsMade(c.env)),
      ),
    } as Shot;
  const after = changeParts(before, act, part, {
    ...(shot ? { shot } : {}),
    ...(typeof b.say === "string" ? { say: b.say } : {}),
    ...(typeof b.mark === "string" ? { mark: b.mark } : {}),
    ...(LOOKS.includes(b.look as Look) ? { look: b.look as Look } : {}),
    ...(typeof b.clip === "string" ? { clip: b.clip } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  });
  const s = await saveStack(c.env, id, { parts: after });
  if (/json/.test(c.req.header("accept") ?? "")) return c.json(s, s.ok ? 200 : 404);
  // On to the part just added, or stay by the one moved.
  const had = new Set(before.map((p) => p.id));
  const made = after.find((p) => !had.has(p.id));
  if (s.wrong.length) return c.redirect(page(id, `?${say("error", s.wrong.join(" "))}`), 303);
  if (act === "remove") {
    const at = before.findIndex((p) => p.id === part);
    const near = before[at + 1] ?? before[at - 1];
    return c.redirect(page(id, near ? `#p-${near.id}` : ""), 303);
  }
  // Found by a search: the next one is often in the same list.
  if (act === "add-turn" && made)
    return c.redirect(
      page(id, `?${g("q") ? `q=${encodeURIComponent(g("q"))}&` : ""}after=${made.id}#more`),
      303,
    );
  return c.redirect(page(id, `#p-${made?.id ?? part}`), 303);
});

// What people see while he says a line: a chart, words or a picture
// (clips/shows.ts), chosen on the line's own page.
app.post("/admin/videos/:id{[a-f0-9]{16}}/show", async (c) => {
  const id = c.req.param("id");
  const V = await import("../../clips/shows");
  const b = await c.req.parseBody();
  const part = String(b.part ?? "");
  const r = await stackById(c.env, id);
  const p = r ? planOf(r).parts.find((x) => x.id === part) : null;
  if (!r || p?.kind !== "you")
    return c.redirect(`/admin/studio?${say("error", "No such line.")}`, 303);
  const back = (q: string) => c.redirect(page(id, `/show?part=${part}&${q}`), 303);
  if (b.none) {
    await V.setShow(c.env, id, part, null);
    return c.redirect(page(id, `#p-${part}`), 303);
  }
  const what = String(b.draw ?? "")
    .trim()
    .slice(0, 600);
  if (what) {
    await enqueue(c.env, "picture", id, "Drawing a picture", {
      args: { part, what },
      page: page(id, `/show?part=${part}`),
    });
    return back(say("done", "Drawing it. Half a minute or so."));
  }
  if (b.file instanceof File) {
    const k = await V.keepPicture(c.env, id, part, new Uint8Array(await b.file.arrayBuffer()));
    return k.ok ? c.redirect(page(id, `#p-${part}`), 303) : back(say("error", k.line));
  }
  const show = b.pick
    ? V.pickable(planOf(r), p).find((x) => x.id === b.pick)?.show
    : b.chart
      ? V.chartFrom(String(b.title ?? ""), String(b.chart), String(b.source ?? ""))
      : V.cleanShow({ kind: "quote", quote: b.quote, who: b.who });
  if (!show)
    return back(
      say(
        "error",
        b.chart
          ? "Each line of a chart needs a name and a number, like “Alberta: 41”."
          : "There is nothing there to show.",
      ),
    );
  await V.setShow(c.env, id, part, show);
  return c.redirect(page(id, `#p-${part}`), 303);
});

// A script of his own, cut into lines, for a video with nothing in it yet.
app.post("/admin/videos/:id{[a-f0-9]{16}}/script", async (c) => {
  const id = c.req.param("id");
  const { linesOf } = await import("../../clips/older");
  const lines = linesOf(String((await c.req.parseBody()).script ?? "").slice(0, 20_000));
  const r = await stackById(c.env, id);
  if (!r || planOf(r).parts.length || !lines.length)
    return c.redirect(page(id, `?${say("error", "There is nothing to make lines of.")}`), 303);
  const s = await saveStack(c.env, id, {
    parts: lines.map((x) => ({ kind: "you", say: x, look: "full" })),
  });
  return c.redirect(page(id, s.ok ? "" : `?${say("error", s.wrong.join(" "))}`), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/undo", async (c) => {
  const id = c.req.param("id");
  const ok = await undoStack(c.env, id);
  return c.redirect(
    page(id, `?${ok ? say("done", "Undone.") : say("error", "Nothing to undo.")}`),
    303,
  );
});

// Where one of his parts starts and stops in what he recorded.
app.post("/admin/videos/:id{[a-f0-9]{16}}/take", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.parseBody();
  const ok = await setTake(c.env, id, String(b.part ?? ""), Number(b.from), Number(b.to));
  if (/json/.test(c.req.header("accept") ?? "")) return c.json({ ok }, ok ? 200 : 400);
  return c.redirect(page(id, `#p-${encodeURIComponent(String(b.part ?? ""))}`), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/make", async (c) => {
  const id = c.req.param("id");
  const r = await stackById(c.env, id);
  if (!r) return c.redirect(`/admin/studio?${say("error", "No such video.")}`, 303);
  await makeVideo(c.env, id);
  return c.redirect(
    page(id, `?${say("done", "Making it now, a few minutes. You can leave this page.")}#video`),
    303,
  );
});

// Its sound by itself, to be heard before the pictures are drawn.
app.post("/admin/videos/:id{[a-f0-9]{16}}/sound", async (c) => {
  const id = c.req.param("id");
  const { enqueue } = await import("../../clips/jobs");
  await enqueue(c.env, "sound", id, "Making its sound", { page: `/admin/videos/${id}` });
  return c.redirect(page(id, `?${say("done", "Making the sound now, a minute or two.")}`), 303);
});

// The Short of a longer video (clips/short-version.ts).
app.post("/admin/videos/:id{[a-f0-9]{16}}/short", async (c) => {
  const id = c.req.param("id");
  const { makeShort } = await import("../../clips/short-version");
  const m = await makeShort(c.env, id);
  return m.ok && m.id
    ? c.redirect(page(m.id, `?${say("done", m.line)}#video`), 303)
    : c.redirect(page(id, `?${say("error", m.line)}`), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/delete", async (c) => {
  const id = c.req.param("id");
  const { stopMaking } = await import("../../clips/jobs");
  await stopMaking(c.env, id);
  const r = await removeStack(c.env, id);
  return r.ok
    ? c.redirect(`/admin/studio?${say("done", r.line)}`, 303)
    : c.redirect(page(id, `?${say("error", r.line)}`), 303);
});

app.post("/admin/videos/:id{[a-f0-9]{16}}/finish", async (c) => {
  const id = c.req.param("id");
  const b = (await c.req.json().catch(() => ({}))) as { seconds?: unknown; watched?: unknown };
  const f = await finishStackFile(c.env, id, b.seconds, b.watched);
  if (!f.ok) return c.json(f);
  await makeVideo(c.env, id, "Finding your parts and making the video");
  return c.json({ ok: true, line: "Uploaded. Your parts are being found and the video made." });
});

// The private address Claude edits through (clips/stack-mcp.ts).
app.post("/admin/videos/desk/:act{on|off}", async (c) => {
  const { dropDeskToken, newDeskToken } = await import("../../clips/stack-mcp");
  if (c.req.param("act") === "on") await newDeskToken(c.env);
  else await dropDeskToken(c.env);
  return c.redirect("/admin/studio#claude", 303);
});

export default app;
