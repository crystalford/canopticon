// Admin's chat: start one, get an answer, decide on a change, and publish a
// piece written in it (src/chat/). An answer costs money, so one runs only
// when the author sends a message. Each handler takes a form or JSON; JSON
// gets JSON back, so the whole path can be run through the probe.

import { type WorkEvent, pieceState, work } from "../../chat/piece";
import { chatStore } from "../../chat/store";
import type { Env } from "../../env";
import { resolveOperatorId } from "../../public/data";
import { invalidateUploads, refreshUploads } from "../../site/uploads";
import { followed } from "../../story/own";
import { d1Drafts } from "../../write/drafts";
import { wordCount } from "../../write/progress";
import { announce, publishDraft, takeDown } from "../../write/publish";
import { operatorApp } from "./app";
import { createAndExtract } from "./upload";

const app = operatorApp();

type Req = {
  header: (n: string) => string | undefined;
  json: () => Promise<unknown>;
  formData: () => Promise<FormData>;
};
export const isJson = (req: Req) => (req.header("content-type") ?? "").includes("json");

/** What was typed, with any files added stored and named to Claude. Files wait
 *  in Admin like every upload. Throws with a reason in plain words. */
export async function messageOf(
  env: Env,
  userId: string,
  req: Req,
): Promise<{ text: string; story: string | null }> {
  if (isJson(req)) {
    const b = (await req.json().catch(() => ({}))) as { text?: unknown; story?: unknown };
    return {
      text: typeof b?.text === "string" ? b.text.trim().slice(0, 20_000) : "",
      story: (await followed(env, userId, String(b?.story ?? "")))?.slug ?? null,
    };
  }
  const form = await req.formData().catch(() => null);
  const text = String(form?.get("text") ?? "")
    .trim()
    .slice(0, 20_000);
  // Begun from a story's page, the chat stays with that story.
  const story = (await followed(env, userId, String(form?.get("story") ?? "")))?.slug ?? null;
  const files = ((form?.getAll("file") ?? []) as unknown[]).filter(
    (x): x is File => typeof x !== "string" && !!(x as File)?.size,
  );
  if (!files.length) return { text, story };
  const added: string[] = [];
  for (const f of files.slice(0, 10)) {
    if (/\.zip$/i.test(f.name)) throw new Error("Add the files themselves, not a zip.");
    const p = await createAndExtract(env, userId, f.stream(), f.name, f.type, f.size, {
      hold: true,
    }).catch((e: Error) => {
      throw new Error(`${f.name}: ${e.message}`);
    });
    added.push(`- ${p.title} (id: ${p.slug})`);
  }
  invalidateUploads();
  const said = `${text || "Read this, and give me the points for a piece."}\n\nI added ${added.length === 1 ? "this" : "these"} to the record:\n${added.join("\n")}`;
  return { text: said, story };
}

app.post("/chat/start", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect("/admin", 303);
  let text = "";
  let story: string | null = null;
  try {
    ({ text, story } = await messageOf(c.env, userId, c.req));
  } catch (e) {
    return c.redirect(`/admin?error=${encodeURIComponent((e as Error).message)}`, 303);
  }
  if (!text) return c.redirect("/admin", 303);
  const id = await chatStore(c.env, userId).create(text, story);
  return isJson(c.req) ? c.json({ id }) : c.redirect(`/admin/chat/${id}?start=1`, 303);
});

app.post("/chat/:id{[a-f0-9]{16}}/send", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const chat = store ? await store.get(id) : null;
  if (!userId || !store || !chat) return c.text("No such chat.", 404);
  const live = (c.req.header("accept") ?? "").includes("ndjson");
  const lines = (list: WorkEvent[]) =>
    new Response(list.map((e) => `${JSON.stringify(e)}\n`).join(""), {
      headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
    });
  const refuse = (message: string) =>
    live
      ? lines([{ type: "error", message }])
      : isJson(c.req)
        ? c.json({ events: [{ type: "error", message }] }, 409)
        : c.redirect(`/admin/chat/${id}?error=${encodeURIComponent(message)}`, 303);
  let text = "";
  try {
    ({ text } = await messageOf(c.env, userId, c.req));
  } catch (e) {
    return refuse((e as Error).message);
  }
  if (!(await store.begin(id))) return refuse("It is still working on your last message.");
  // A message about the site is kept with the chat; one to the writer is kept
  // with the piece (runTurn).
  if (text && !chat.draftId)
    await store.say(id, { role: "user", text, did: [], changeId: null, cents: 0 });
  if (live) {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const w = writable.getWriter();
    const enc = new TextEncoder();
    const put = (s: string) => void w.write(enc.encode(s)).catch(() => {});
    // An empty line now and then keeps a quiet connection open.
    const quiet = setInterval(() => put("\n"), 15_000);
    // Closing the page does not lose it: the every-minute check goes on with
    // what was cut off (finishCutOff).
    const job = work(c.env, userId, id, text, (e) => put(`${JSON.stringify(e)}\n`))
      .catch((e: Error) => put(`${JSON.stringify({ type: "error", message: e.message })}\n`))
      .finally(() => {
        clearInterval(quiet);
        w.close().catch(() => {});
      });
    try {
      c.executionCtx.waitUntil(job);
    } catch {
      // No execution context (tests): it is already running.
    }
    return new Response(readable, {
      headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
    });
  }
  const events: WorkEvent[] = [];
  await work(c.env, userId, id, text, (e) => events.push(e));
  if (!isJson(c.req)) return c.redirect(`/admin/chat/${id}`, 303);
  // Asked by the live check, whose answer is committed to a public repository:
  // numbers only, never what was said or written.
  const [now, changes] = await Promise.all([store.get(id), store.changes(id)]);
  const piece = now ? await pieceState(c.env, userId, now) : null;
  const asked = piece?.draft.meta.length;
  return c.json({
    steps: events.filter((e) => e.type === "did").length,
    errors: events.filter((e) => e.type === "error").length,
    changes: changes.length,
    piece: piece && {
      id: piece.draft.id,
      words: wordCount(piece.draft.body),
      asked: asked ? { min: asked.min ?? null, max: asked.max ?? null } : null,
      cents: piece.draft.usage.cents,
      stopped: piece.stopped,
      problems: piece.problems.length,
      ...(piece.research
        ? {
            pages: piece.research.pages,
            looked: piece.research.looked,
            citedOwn: piece.research.cited,
            known: piece.research.known,
            differs: piece.research.differs.length,
            sections: (piece.draft.body.match(/^### /gm) ?? []).length,
            sources: (piece.draft.body.split("\n## Sources")[1]?.match(/^\d+\. /gm) ?? []).length,
            flags: piece.draft.meta.review?.length ?? null,
            points: piece.research.points && {
              status: piece.research.points.status,
              cents: Math.round(piece.research.points.cents * 10) / 10,
              proposed: Math.max(0, ...piece.research.points.points.map((x) => x.of ?? 0)),
              verdicts: piece.research.points.points.map((x) => x.verdict),
              facts: piece.research.points.points.map((x) => x.carries.length),
              against: piece.research.points.points.map((x) => x.counters.length),
              loose: piece.research.points.points.reduce((n, x) => n + x.loose.length, 0),
            },
          }
        : {}),
    },
  });
});

// Stop: the writer and its researchers end at their next step, keeping what
// is written.
app.post("/chat/:id{[a-f0-9]{16}}/stop", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const chat = userId ? await chatStore(c.env, userId).get(id) : null;
  if (!userId || !chat) return c.json({ ok: false }, 404);
  const drafts = d1Drafts(c.env, userId);
  const d = chat.draftId ? await drafts.get(chat.draftId) : null;
  if (d) await drafts.save(d.id, { meta: { ...d.meta, stopAt: new Date().toISOString() } });
  return c.json({ ok: !!d });
});

app.post("/chat/change/:id{[a-f0-9]{16}}/:act{publish|undo|drop}", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const id = c.req.param("id");
  const change = store ? await store.change(id) : null;
  if (!store || !change) return c.redirect("/admin", 303);
  await store.decide(id, c.req.param("act") as "publish" | "undo" | "drop");
  await refreshUploads(c.env, true).catch(() => {});
  if (isJson(c.req)) return c.json({ change: await store.change(id) });
  return c.redirect(`/admin/chat/${change.chatId}#c-${id}`, 303);
});

// The piece this chat wrote: publish it (or its newer version), or take it
// down. The same gates as the writing workspace.
app.post("/chat/:id{[a-f0-9]{16}}/piece/:act{publish|down}", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/chat/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const chat = userId ? await chatStore(c.env, userId).get(id) : null;
  if (!userId || !chat?.draftId) return c.redirect("/admin", 303);
  const drafts = d1Drafts(c.env, userId);
  if (c.req.param("act") === "down") {
    await takeDown(drafts, chat.draftId);
    invalidateUploads();
    return c.redirect(`${back}#piece`, 303);
  }
  const r = await publishDraft(c.env, userId, drafts, chat.draftId);
  if (!r.ok) return c.redirect(`${back}?error=${encodeURIComponent(r.problems.join(" "))}`, 303);
  invalidateUploads();
  try {
    c.executionCtx.waitUntil(announce(c.env, r.slug));
  } catch {
    // No execution context (tests): search engines are not told.
  }
  return c.redirect(`${back}#piece`, 303);
});

export default app;
