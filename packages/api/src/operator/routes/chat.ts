// Admin's chat: start one, get an answer, and decide on a change
// (src/chat/). An answer costs money, so one runs only when the author sends
// a message. Each handler takes a form or JSON; JSON gets JSON back, so the
// whole path can be run through the probe.

import { chatStore } from "../../chat/store";
import { type TurnEvent, runChat } from "../../chat/turn";
import { resolveOperatorId } from "../../public/data";
import { twinPath } from "../../site/mcp";
import { refreshUploads } from "../../site/uploads";
import { anthropicStream } from "../../write/agent";
import { operatorApp } from "./app";

const app = operatorApp();

type Ctx = {
  req: {
    header: (n: string) => string | undefined;
    json: () => Promise<unknown>;
    parseBody: () => Promise<unknown>;
  };
};
const isJson = (c: Ctx) => (c.req.header("content-type") ?? "").includes("json");
async function textOf(c: Ctx): Promise<string> {
  const b = (await (isJson(c) ? c.req.json() : c.req.parseBody()).catch(() => ({}))) as {
    text?: unknown;
  };
  return typeof b?.text === "string" ? b.text.trim().slice(0, 4000) : "";
}

app.post("/chat/start", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const text = await textOf(c);
  if (!userId || !text) return c.redirect("/admin/chat", 303);
  const id = await chatStore(c.env, userId).create(text);
  return isJson(c) ? c.json({ id }) : c.redirect(`/admin/chat/${id}?start=1`, 303);
});

app.post("/chat/:id{[a-f0-9]{16}}/send", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  if (!store || !(await store.get(id))) return c.text("No such chat.", 404);
  const text = await textOf(c);
  if (text) await store.say(id, { role: "user", text, did: [], changeId: null, cents: 0 });
  const stream = await anthropicStream(c.env);
  await refreshUploads(c.env).catch(() => {});
  const { default: site } = await import("../../site/routes");
  // A piece's text is its Markdown twin, the same page a reader can open.
  const read = async (route: string) => {
    const path = twinPath(route);
    if (!path) return null;
    const res = await site.request(path, {}, c.env);
    return res.ok ? await res.text() : null;
  };
  const work = async (emit: (e: TurnEvent) => void) => {
    if (!stream)
      emit({ type: "error", message: "Claude is not connected. Add a key in Settings." });
    else await runChat({ stream, store, chatId: id, read, emit });
  };
  if ((c.req.header("accept") ?? "").includes("ndjson")) {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const w = writable.getWriter();
    const enc = new TextEncoder();
    const put = (o: unknown) => void w.write(enc.encode(`${JSON.stringify(o)}\n`)).catch(() => {});
    // The answer is kept even if the page is closed while it is being made.
    const job = work(put)
      .catch((e: Error) => put({ type: "error", message: e.message }))
      .finally(() => w.close().catch(() => {}));
    try {
      c.executionCtx.waitUntil(job);
    } catch {
      // No execution context (tests): it is already running.
    }
    return new Response(readable, {
      headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
    });
  }
  const events: TurnEvent[] = [];
  await work((e) => events.push(e));
  if (!isJson(c)) return c.redirect(`/admin/chat/${id}`, 303);
  const [messages, changes] = await Promise.all([store.messages(id), store.changes(id)]);
  return c.json({ events, last: messages[messages.length - 1] ?? null, changes });
});

app.post("/chat/change/:id{[a-f0-9]{16}}/:act{publish|undo|drop}", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const id = c.req.param("id");
  const change = store ? await store.change(id) : null;
  if (!store || !change) return c.redirect("/admin/chat", 303);
  await store.decide(id, c.req.param("act") as "publish" | "undo" | "drop");
  await refreshUploads(c.env, true).catch(() => {});
  if (isJson(c)) return c.json({ change: await store.change(id) });
  return c.redirect(`/admin/chat/${change.chatId}#c-${id}`, 303);
});

export default app;
