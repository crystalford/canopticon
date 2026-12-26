import type { Env } from "../../env";
import { resolveOperatorId } from "../../public/data";
import { proposalCard } from "../../site/pages/write";
import { invalidateUploads } from "../../site/uploads";
import { type WriteEvent, anthropicStream, runTurn } from "../../write/agent";
import { d1Drafts } from "../../write/drafts";
import { DEFAULT_ENGINE, ENGINES, defaultEngine, setDefaultEngine } from "../../write/engines";
import { addEntry, d1Entries } from "../../write/entries";
import { d1Facts } from "../../write/facts";
import { guessKind, isStartKind, matchTitle } from "../../write/kind";
import { d1Notes } from "../../write/notes";
import { announce, publishDraft, takeDown } from "../../write/publish";
import { d1Reads } from "../../write/read";
import { d1Sources, deepenBrief, reportBrief } from "../../write/research";
import { listSources } from "../../write/sources";
import { operatorApp } from "./app";
import { startRead } from "./read";
import { createAndExtract } from "./upload";

const app = operatorApp();

app.post("/write/new", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect("/admin/write");
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const d = await newConversation(
    c.env,
    userId,
    form.kind === "thesis" ? "thesis" : form.kind === "research" ? "research" : "article",
    String(form.engine ?? ""),
  );
  return c.redirect(`/admin/write/${d.id}`, 303);
});

/** A new conversation: "Test a thesis" is research in thesis mode. The engine
 *  chosen stays with the conversation, and becomes the default. */
async function newConversation(
  env: Env,
  userId: string,
  kind: "article" | "research" | "thesis",
  chosen: string,
  seed?: string,
) {
  const store = d1Drafts(env, userId);
  const created = await store.create(kind === "article" ? "article" : "research");
  const engineOk = ENGINES.some((e) => e.id === chosen);
  const meta = {
    ...created.meta,
    ...(kind === "thesis" ? { mode: "thesis" as const } : {}),
    ...(engineOk ? { engine: chosen } : {}),
    ...(seed ? { seed } : {}),
  };
  if (kind === "thesis" || engineOk || seed) await store.save(created.id, { meta });
  if (engineOk) await setDefaultEngine(env.DB, userId, chosen).catch(() => {});
  return { ...created, meta };
}

// Admin's composer: one box for everything. What was typed is an article, a
// research question, a claim to test or a document to read (write/kind.ts —
// guessed in the page as you type, or here when it ran no script); files
// added with it are stored and held in Admin like any upload. The
// conversation opens with the message waiting, and the page sends it once.
app.post("/admin/start", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const back = (error: string) => `/admin?error=${encodeURIComponent(error)}`;
  if (!userId) return c.redirect(back("No operator user."), 303);
  const form = await c.req.formData().catch(() => null);
  const text = String(form?.get("text") ?? "")
    .trim()
    .slice(0, 20000);
  const files = ((form?.getAll("file") ?? []) as unknown[]).filter(
    (x): x is File => typeof x !== "string" && !!(x as File)?.size,
  );
  if (!text && !files.length) return c.redirect(back("Type what you want first."), 303);
  const asked = form?.get("kind");
  const kind = isStartKind(asked)
    ? asked
    : guessKind(
        text,
        files.map((f) => f.name),
      );
  const chosen = String(form?.get("engine") ?? "");
  const added: Array<{ id: string; title: string; duplicate: boolean }> = [];
  for (const f of files.slice(0, 10)) {
    if (/\.zip$/i.test(f.name))
      return c.redirect(back("Add the files themselves, not a zip."), 303);
    try {
      const p = await createAndExtract(c.env, userId, f.stream(), f.name, f.type, f.size, {
        hold: true,
      });
      added.push({ id: p.slug, title: p.title, duplicate: !!p.duplicate });
    } catch (err) {
      return c.redirect(back(`${f.name}: ${(err as Error).message}`), 303);
    }
  }
  if (added.length) invalidateUploads();
  if (kind === "read") {
    const doc = added[0]?.id ?? matchTitle(text, await listSources(c.env))?.id;
    if (!doc)
      return c.redirect(
        back("Which document? Add the file, or give its title exactly as it is in the record."),
        303,
      );
    const to = await startRead(
      c.env,
      userId,
      doc,
      ENGINES.some((e) => e.id === chosen) ? chosen : undefined,
    );
    return c.redirect(
      to ??
        back(
          "That document is held private, so Claude does not read it. Publish it, or read another.",
        ),
      303,
    );
  }
  const named = added.length
    ? `I've added these to the record (waiting in Admin):\n${added.map((a) => `- ${a.title} (id: ${a.id})`).join("\n")}\n\n`
    : "";
  const d = await newConversation(c.env, userId, kind, chosen, `${named}${text || "Read them."}`);
  return c.redirect(`/admin/write/${d.id}?start=1`, 303);
});

// Stop: marks the draft; the running turn (and its researchers and
// reviewers) ends at its next step, keeping everything written and noted.
app.post("/write/:id/stop", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? d1Drafts(c.env, userId) : null;
  const d = store ? await store.get(id).catch(() => null) : null;
  if (!store || !d) return c.json({ ok: false }, 404);
  await store.save(id, { meta: { ...d.meta, stopAt: new Date().toISOString() } });
  return (c.req.header("accept") ?? "").includes("application/json")
    ? c.json({ ok: true })
    : c.redirect(`/admin/write/${id}`, 303);
});

app.post("/write/:id/turn", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? d1Drafts(c.env, userId) : null;
  const draft = store ? await store.get(id) : null;
  const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
  const text = String((form as Record<string, unknown>).text ?? "")
    .trim()
    .slice(0, 20000);
  const sse = (c.req.header("accept") ?? "").includes("text/event-stream");
  // Claude's stream, when Claude is connected; a conversation on Workers AI
  // runs without it (runTurn says so if a Claude conversation has none).
  const stream = await anthropicStream(c.env);
  const defaultEngineId = userId ? await defaultEngine(c.env.DB, userId) : undefined;

  if (!store || !draft || !text) {
    const message = !draft ? "That draft does not exist." : "Say something first.";
    if (!sse) return c.redirect(back, 303);
    return new Response(
      `data: ${JSON.stringify({ type: "error", message })}\n\ndata: {"type":"done"}\n\n`,
      {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }

  const entries = userId ? d1Entries(c.env, userId) : undefined;
  const sources = userId ? d1Sources(c.env, userId) : undefined;
  const notes = userId ? d1Notes(c.env, userId) : undefined;
  const facts = userId ? d1Facts(c.env, userId) : undefined;
  const reads = userId ? d1Reads(c.env, userId) : undefined;
  if (!sse) {
    await runTurn({
      stream,
      env: c.env,
      store,
      entries,
      sources,
      notes,
      facts,
      reads,
      draftId: id,
      text,
      ...(defaultEngineId ? { defaultEngine: defaultEngineId } : {}),
      emit: () => {},
    });
    return c.redirect(back, 303);
  }

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  // Every step is saved as it happens, so a closed tab keeps what was done;
  // but the Worker is stopped about 30 seconds after the tab goes, so the
  // page asks for the tab to stay open until Claude finishes.
  const emit = (e: WriteEvent) => {
    const out = e.type === "proposal" ? { ...e, html: proposalCard(e.entry, id) } : e;
    writer.write(enc.encode(`data: ${JSON.stringify(out)}\n\n`)).catch(() => {});
  };
  // A comment line every 15 seconds keeps proxies and the browser from
  // closing a stream that is quiet while Claude thinks.
  const beat = setInterval(() => {
    writer.write(enc.encode(": still working\n\n")).catch(() => {});
  }, 15_000);
  const job = runTurn({
    stream,
    env: c.env,
    store,
    entries,
    sources,
    notes,
    facts,
    reads,
    draftId: id,
    text,
    ...(defaultEngineId ? { defaultEngine: defaultEngineId } : {}),
    emit,
  })
    .catch((err: Error) => emit({ type: "error", message: err.message }))
    .finally(() => {
      clearInterval(beat);
      writer.close().catch(() => {});
    });
  try {
    c.executionCtx.waitUntil(job);
  } catch {
    // No execution context (tests): the job is already running.
  }
  return new Response(readable, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" },
  });
});

// A checked fact taken out, or put back (write/facts.ts). It stays with its
// report; no search or new report finds it.
app.post("/facts/:id{[a-f0-9]{16}}/:act{out|back}", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
  const back = c.req.param("act") === "back";
  const done = userId ? await d1Facts(c.env, userId).drop(id, back) : false;
  const to = new URLSearchParams({
    q: String((form as Record<string, unknown>).q ?? "").slice(0, 200),
    in: "facts",
    ...(done ? { done: back ? "It is back." : "Taken out." } : { error: "That fact is not here." }),
    ...(done && !back ? { out: id } : {}),
  });
  return c.redirect(`/admin/search?${to}`, 303);
});

// Reports dropped into the chat: each is stored, read and sorted exactly as
// an Admin upload is, and waits in Admin (nothing publishes without
// Publish). Claude can read a waiting upload; an article that quotes it
// cannot publish until it is published too. Answers JSON for the page.
app.post("/write/:id/attach", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.json({ error: "No operator user." }, 400);
  const form = await c.req.formData().catch(() => null);
  const files = (form?.getAll("file") ?? []).filter(
    (x) => typeof x !== "string",
  ) as unknown as File[];
  if (!files.length) return c.json({ error: "No file." }, 400);
  const added: Array<{
    id: string;
    title: string;
    chars: number;
    duplicate: boolean;
    error?: string;
  }> = [];
  for (const f of files.slice(0, 10)) {
    if (/\.zip$/i.test(f.name)) {
      added.push({
        id: "",
        title: f.name,
        chars: 0,
        duplicate: false,
        error: "Drop the files themselves, not a zip.",
      });
      continue;
    }
    try {
      const p = await createAndExtract(c.env, userId, f.stream(), f.name, f.type, f.size, {
        hold: true,
      });
      added.push({ id: p.slug, title: p.title, chars: p.body_md.length, duplicate: !!p.duplicate });
    } catch (err) {
      added.push({
        id: "",
        title: f.name,
        chars: 0,
        duplicate: false,
        error: (err as Error).message,
      });
    }
  }
  invalidateUploads();
  return c.json({ added });
});

// A proposal: added as written or as rewritten, or dismissed.
app.post("/write/:id/entries/:entry/:act{add|dismiss}", async (c) => {
  const id = c.req.param("id");
  const entryId = c.req.param("entry");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(back, 303);
  const entries = d1Entries(c.env, userId);
  if (c.req.param("act") === "dismiss") {
    // A card left open from before must not undo an entry already added.
    if ((await entries.get(entryId))?.status === "proposed")
      await entries.decide(entryId, { status: "dismissed" });
    return c.redirect(`${back}#entry-${entryId}`, 303);
  }
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const edits = {
    ...(typeof form.title === "string" ? { title: form.title } : {}),
    ...(typeof form.body === "string" ? { body: form.body } : {}),
  };
  const r = await addEntry(c.env, userId, entries, entryId, edits);
  if (!r.ok)
    return c.redirect(
      `${back}?error=${encodeURIComponent(r.problems.join(" "))}#entry-${entryId}`,
      303,
    );
  invalidateUploads();
  return c.redirect(
    `${back}?done=${encodeURIComponent(`Added to the record: ${r.route}`)}#entry-${entryId}`,
    303,
  );
});

// A finished research report goes to Admin as a waiting upload (write/keep.ts)
// and publishes there, on Publish.
app.post("/write/:id/save", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(back, 303);
  const { keepReport } = await import("../../write/keep");
  const r = await keepReport(c.env, userId, id);
  if (!r) return c.redirect(back, 303);
  return c.redirect(
    r.ok
      ? `${back}?done=${encodeURIComponent(r.done)}`
      : `${back}?error=${encodeURIComponent(r.problems.join(" "))}`,
    303,
  );
});

// "Write an article from this": a saved report starts an article draft that
// reads it first. Pressed again for the same report, it opens that draft.
app.post("/write/:id/article", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(back, 303);
  const store = d1Drafts(c.env, userId);
  const d = await store.get(id);
  if (!d || d.kind !== "research" || !d.meta.savedAs)
    return c.redirect(
      `${back}?error=${encodeURIComponent("Save the report to Admin first; the article reads it from there.")}`,
      303,
    );
  if (d.meta.articleDraft && d.meta.articleFrom === d.meta.savedAs) {
    const open = await store.get(d.meta.articleDraft).catch(() => null);
    if (open) return c.redirect(`/admin/write/${open.id}`, 303);
  }
  const title = d.meta.savedTitle || d.meta.title || d.meta.savedAs;
  const draft = await store.create("article");
  await store.save(draft.id, {
    meta: { based_on: [d.meta.savedAs], seed: reportBrief(title, d.meta.savedAs) },
  });
  await store.save(id, {
    meta: { ...d.meta, articleDraft: draft.id, articleFrom: d.meta.savedAs },
  });
  return c.redirect(`/admin/write/${draft.id}?start=1`, 303);
});

// Deepen: a second pass over a finished report, free (the research team) or
// with Claude (Sonnet, advised by Opus). The report, its notes and every page
// it read are copied into a new conversation, so nothing is fetched twice and
// every quotation still checks; its first message lists the loose ends.
app.post("/write/:id/deepen", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(back, 303);
  const store = d1Drafts(c.env, userId);
  const d = await store.get(id);
  if (!d || d.kind !== "research" || d.body.trim().length < 400)
    return c.redirect(
      `${back}?error=${encodeURIComponent("There is no finished report here to deepen yet.")}`,
      303,
    );
  const engine = c.req.query("with") === "claude" ? "claude-sonnet-advised" : DEFAULT_ENGINE;
  const draft = await store.create("research");
  await store.save(draft.id, {
    meta: {
      ...(d.meta.title ? { title: d.meta.title } : {}),
      ...(d.meta.topic ? { topic: d.meta.topic } : {}),
      engine,
      mode: "deepen",
      deepenFrom: id,
      seed: deepenBrief(d),
    },
    body: d.body,
  });
  // The notes, in their order (their numbers and the source numbers follow).
  const notes = d1Notes(c.env, userId);
  for (const n of await notes.list(id))
    await notes.add(draft.id, { url: n.url, quote: n.quote, claim: n.claim, section: n.section });
  // The pages read, read and written in batches (never one query for all).
  const sources = d1Sources(c.env, userId);
  await sources.add(draft.id, await sources.texts(id));
  await store.save(id, { meta: { ...d.meta, deepened: [...(d.meta.deepened ?? []), draft.id] } });
  return c.redirect(`/admin/write/${draft.id}?start=1`, 303);
});

// Publish (or update) and take down. Publish runs the same gates as the
// build; a refusal comes back as the reasons, on the workspace page.
app.post("/write/:id/publish", async (c) => {
  const id = c.req.param("id");
  const back = `/admin/write/${id}`;
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(back, 303);
  const r = await publishDraft(c.env, userId, d1Drafts(c.env, userId), id);
  if (!r.ok) return c.redirect(`${back}?error=${encodeURIComponent(r.problems.join(" "))}`, 303);
  invalidateUploads();
  const ping = announce(c.env, r.slug);
  try {
    c.executionCtx.waitUntil(ping);
  } catch {
    // No execution context (tests): the ping is already running.
  }
  return c.redirect(`${back}?published=${encodeURIComponent(r.slug)}&v=${r.version}`, 303);
});

app.post("/write/:id/unpublish", async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (userId) {
    await takeDown(d1Drafts(c.env, userId), id);
    invalidateUploads();
  }
  return c.redirect(
    `/admin/write/${id}?done=${encodeURIComponent("Taken down. The address and every version are kept.")}`,
    303,
  );
});

export default app;
