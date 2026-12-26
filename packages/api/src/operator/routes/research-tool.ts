// The research tool's own actions (2026-12-26): start a question with what he
// chose, work out what a finished report could say, and write from the points
// he picked. Each only begins the work and hands over to its chat, which runs
// it, shows it and finishes it if the page is closed (chat/piece.ts).

import { on } from "../../addons/state";
import { chatStore } from "../../chat/store";
import { resolveOperatorId } from "../../public/data";
import { d1Drafts } from "../../write/drafts";
import { ENGINES, defaultEngine } from "../../write/engines";
import { keepReport } from "../../write/keep";
import { pointStore, pointsBrief } from "../../write/points";
import { operatorApp } from "./app";
import { isJson, messageOf } from "./chat";

const app = operatorApp();

/** Added to what he asked, in his chat, so what it was told is what he sees. */
const SHORT = "Make it a short report, about 1,000 words.";

app.post("/research/start", async (c) => {
  const back = (error: string) =>
    c.redirect(`/admin/research?error=${encodeURIComponent(error)}`, 303);
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect("/admin", 303);
  if (!on("research")) return back("Web research is switched off in Settings.");
  const form = await c.req.raw
    .clone()
    .formData()
    .catch(() => null);
  let text = "";
  let story: string | null = null;
  try {
    ({ text, story } = await messageOf(c.env, userId, c.req));
  } catch (e) {
    return back((e as Error).message);
  }
  if (!text) return back("Type what you want to know first.");
  const claim = form?.get("what") === "claim";
  const asked = `${claim ? "Test this claim: " : ""}${text}${form?.get("length") === "short" ? `\n\n${SHORT}` : ""}`;
  const store = chatStore(c.env, userId);
  const drafts = d1Drafts(c.env, userId);
  const claude = form?.get("who") === "claude" ? ENGINES.find((e) => e.advisor)?.id : undefined;
  const chat = await store.create(asked, story);
  const d = await drafts.create("research");
  await drafts.save(d.id, {
    meta: {
      ...d.meta,
      engine: claude ?? (await defaultEngine(c.env.DB, userId)),
      ...(claim ? { mode: "thesis" as const } : {}),
    },
  });
  await store.write(chat, d.id, 0);
  return c.redirect(`/admin/chat/${chat}?start=1`, 303);
});

const CHAT = "/chat/:id{[a-f0-9]{16}}/points";

// Look for points again, or have one of his own argued against.
app.post(CHAT, async (c) => {
  const id = c.req.param("id");
  const json = isJson(c.req);
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const chat = userId ? await chatStore(c.env, userId).get(id) : null;
  const d = userId && chat?.draftId ? await d1Drafts(c.env, userId).get(chat.draftId) : null;
  if (!userId || !chat || d?.kind !== "research") return c.redirect("/admin", 303);
  const back = `/admin/chat/${id}?at=points`;
  if (chat.working)
    return json
      ? c.json({ ok: false }, 409)
      : c.redirect(
          `${back}&error=${encodeURIComponent("It is still working on your last message.")}`,
          303,
        );
  const own = json
    ? ""
    : String((await c.req.parseBody().catch(() => ({}) as Record<string, unknown>)).own ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 600);
  await pointStore(c.env, userId).want(d.id, own || null);
  return json ? c.json({ ok: true }) : c.redirect(`${back}&start=1`, 303);
});

// A piece from the points he picked. The report is kept first (private, in his
// uploads), since the writer quotes it from there.
app.post(`${CHAT}/write`, async (c) => {
  const id = c.req.param("id");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const chat = store ? await store.get(id) : null;
  if (!userId || !store || !chat?.draftId) return c.redirect("/admin", 303);
  const drafts = d1Drafts(c.env, userId);
  const points = pointStore(c.env, userId);
  const [report, row] = await Promise.all([drafts.get(chat.draftId), points.get(chat.draftId)]);
  const json = isJson(c.req);
  const back = (error: string) =>
    json
      ? c.json({ error }, 409)
      : c.redirect(`/admin/chat/${id}?at=points&error=${encodeURIComponent(error)}`, 303);
  if (!report || !row) return back("There are no points to write from yet.");
  if (!on("pieces")) return back("Writing pieces is switched off in Settings.");
  const asked: unknown = json
    ? ((await c.req.json().catch(() => ({}))) as { p?: unknown }).p
    : (await c.req.formData().catch(() => null))?.getAll("p");
  const ns = new Set((Array.isArray(asked) ? asked : []).map(Number));
  const picked = row.points.filter((p) => ns.has(p.n));
  if (!picked.length) return back("Pick a point first.");
  if (picked.some((p) => p.verdict === "fails"))
    return back("One of those did not hold up. Go deeper on it first.");
  if (picked.length > 3) return back("Pick three at most. A piece holds two or three points.");
  let slug = report.meta.savedAs;
  const kept = await keepReport(c.env, userId, report.id);
  if (kept?.ok) slug = kept.slug;
  else if (!slug)
    return back(`The report cannot be kept yet: ${kept?.problems.join(" ") ?? "it is not there."}`);
  const title = report.meta.title || "Untitled";
  const first = await store.create(pointsBrief(title, slug, picked), chat.story);
  const d = await drafts.create("article");
  await drafts.save(d.id, {
    meta: {
      ...d.meta,
      engine: await defaultEngine(c.env.DB, userId),
      based_on: [slug],
      fromChat: id,
    },
  });
  await store.write(first, d.id, 0);
  await points.wrote(report.id, first);
  // JSON is the live check, which commits its answer: an id and nothing more.
  return json ? c.json({ id: first }) : c.redirect(`/admin/chat/${first}?start=1`, 303);
});

export default app;
