// The clipper's buttons (2026-12-08, /admin/clips). Every action is a plain
// form POST that redirects back with what happened.

import { bufferChannels, isShort } from "../../clips/buffer";
import {
  beginUpload,
  commentaryById,
  finishFile,
  finishUpload,
  forgetTakes,
  putPart,
  saveNotes,
  saveStyle,
  startCommentary,
  styleOf,
  writeNotes,
} from "../../clips/commentary";
import { barShare, enqueue, jobView, jobsNow } from "../../clips/jobs";
import { finishPackage, saveScript, startPackage } from "../../clips/package";
import {
  autoQueue,
  holdX,
  postToX,
  queueForX,
  sendShorts,
  setAutopilot,
  setPostingLimits,
} from "../../clips/queue";
import { ottawaDay, setPage } from "../../clips/watch";
import { authorizeUrl, pkce, tokenRequest, whoAmI } from "../../clips/x";
import type { Env } from "../../env";
import { one, run } from "../../lib/d1";
import { resolveOperatorId } from "../../public/data";
import { d1Drafts } from "../../write/drafts";
import { dropSecret, getSecret, putSecret } from "../../write/stored-key";
import { operatorApp } from "./app";

const app = operatorApp();

/** Back to the desk, or, for an action on one clip (anchor "c-<id>"), to that
 *  clip's own page, where its buttons now live. */
const back = (kind: "done" | "error", msg: string, anchor = "") => {
  const q = `${kind}=${encodeURIComponent(msg.slice(0, 400))}`;
  const one = /^c-([a-f0-9]{16})$/.exec(anchor)?.[1];
  return one ? `/admin/clips/${one}?${q}` : `/admin/clips?${q}${anchor ? `#${anchor}` : ""}`;
};

/** Back to Posting, where the schedule and the clipper's own buttons are. */
const toPosting = (kind: "done" | "error", msg: string, anchor = "") =>
  `/admin/clips/posting?${kind}=${encodeURIComponent(msg.slice(0, 400))}${anchor ? `#${anchor}` : ""}`;

/** After posting: back to the list at the row when the form came from the
 *  list (2026-12-10), else to the clip's page. */
const after = (body: Record<string, unknown>, id: string, kind: "done" | "error", msg: string) =>
  String(body.from ?? "") === "list"
    ? `/admin/clips?${listAt(body)}${kind}=${encodeURIComponent(msg.slice(0, 400))}#c-${id}`
    : back(kind, msg, `c-${id}`);

/** The list as he had it, searched and filtered, when he pressed. */
const listAt = (body: Record<string, unknown>): string => {
  const at = String(body.at ?? "");
  return at && at.length < 600 && /^[\w=&%.,+~-]+$/.test(at) ? `${at}&` : "";
};

/** Where a form asked to go back to: a clip's page or the desk. */
const backTo = (body: Record<string, unknown>, kind: "done" | "error", msg: string) => {
  const to = String(body.back ?? "");
  const q = `${kind}=${encodeURIComponent(msg.slice(0, 400))}`;
  return /^\/admin\/clips\/(?:[a-f0-9]{16}|posting)$/.test(to) ? `${to}?${q}` : `/admin/clips?${q}`;
};

/** Keys are pasted on Settings (2026-12-08) and go back there. */
const toSettings = (kind: "done" | "error", msg: string) =>
  `/admin/settings?${kind}=${encodeURIComponent(msg.slice(0, 400))}`;

const idOf = async (c: { req: { parseBody(): Promise<Record<string, unknown>> } }) => {
  const b = await c.req.parseBody();
  const id = String(b.id ?? "");
  return { id: /^[a-f0-9]{16}$/.test(id) ? id : "", body: b };
};

// Commentary (2026-12-09): notes, the recording in parts, the video.
const recPage = (clip: string, cid: string, kind: "done" | "error", msg: string) =>
  `/admin/clips/${clip}/record/${cid}?${kind}=${encodeURIComponent(msg.slice(0, 400))}`;
/** Said after a job is filed. */
const LEAVE = " You can leave this page; it shows here when it is done.";

const cidOk = (v: unknown) => (/^[a-f0-9]{16}$/.test(String(v ?? "")) ? String(v) : "");

app.post("/admin/clips/commentary/new", async (c) => {
  const { id } = await idOf(c);
  if (!id) return c.redirect(back("error", "No clip."), 303);
  const r = await startCommentary(c.env, id);
  if (!r.ok) return c.redirect(back("error", r.line, `c-${id}`), 303);
  return c.redirect(recPage(id, r.id, "done", r.line), 303);
});

app.post("/admin/clips/commentary/notes", async (c) => {
  const b = await c.req.parseBody({ all: true });
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  const list = (v: unknown) => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map(String);
  const ats = list(b.at);
  const says = list(b.say);
  await saveNotes(
    c.env,
    cid,
    says.map((say, i) => ({ at: Number.parseFloat(ats[i] ?? ""), say })),
  );
  return c.redirect(recPage(r.clip_id, cid, "done", "Notes saved."), 303);
});

app.post("/admin/clips/commentary/rewrite", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  // "Write it this way": one of the other angles the last notes offered.
  const pick = /^(issue|coverage|conversation)\|(.+)$/s.exec(String(b.pick ?? ""));
  const w = await writeNotes(
    c.env,
    cid,
    fetch,
    pick ? (pick[2] ?? "") : String(b.take ?? ""),
    pick ? (pick[1] ?? "") : String(b.angle ?? ""),
    String(b.tone ?? ""),
  );
  return c.redirect(recPage(r.clip_id, cid, w.ok ? "done" : "error", w.line), 303);
});

// The research report the notes writer recommended (2026-12-13): a research
// conversation seeded with its question and the clip; pressed again, it
// opens that one. Once written, writing the notes again reads it.
app.post("/admin/clips/commentary/research", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  const { notesMetaOfRow, notesResearchBrief, attachResearch } = await import(
    "../../clips/commentary"
  );
  const meta = notesMetaOfRow(r);
  if (!meta?.research)
    return c.redirect(recPage(r.clip_id, cid, "error", "No research was recommended."), 303);
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect(recPage(r.clip_id, cid, "error", "Sign in again."), 303);
  const drafts = d1Drafts(c.env, userId);
  if (meta.research.draftId && (await drafts.get(meta.research.draftId).catch(() => null)))
    return c.redirect(`/admin/write/${meta.research.draftId}`, 303);
  const clip = await (await import("../../clips/data")).clipById(c.env, r.clip_id);
  if (!clip) return c.redirect(recPage(r.clip_id, cid, "error", "Its clip is gone."), 303);
  const draft = await drafts.create("research");
  await drafts.save(draft.id, {
    meta: {
      ...draft.meta,
      seed: notesResearchBrief(clip, meta.research.question, meta.research.why),
    },
  });
  await attachResearch(c.env, cid, draft.id);
  return c.redirect(`/admin/write/${draft.id}?start=1`, 303);
});

app.post("/admin/clips/commentary/render", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  await enqueue(c.env, "commentary", cid, "Making the commentary video", {
    page: `/admin/clips/${r.clip_id}/record/${cid}`,
  });
  return c.redirect(recPage(r.clip_id, cid, "done", `Making the video.${LEAVE}`), 303);
});

// One recording read straight through and uploaded (2026-12-13): its lines
// are found in it when the video is made. "Find the lines again" drops the
// takes found before (after the notes were changed) and makes it again.
app.post("/admin/clips/commentary/:cid{[a-f0-9]{16}}/uploaded", async (c) => {
  const cid = c.req.param("cid");
  const b = (await c.req.json().catch(() => ({}))) as { seconds?: unknown; style?: unknown };
  const f = await finishFile(c.env, cid, b.seconds, b.style);
  if (!f.ok) return c.json(f);
  const r = await commentaryById(c.env, cid);
  await enqueue(c.env, "commentary", cid, "Finding your lines and making the video", {
    page: r ? `/admin/clips/${r.clip_id}/record/${cid}` : undefined,
  });
  return c.json({
    ok: true,
    line: `${f.line} Your lines are being found in it and the video made, a few minutes. You can close this page.`,
  });
});

app.post("/admin/clips/commentary/find-again", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  await forgetTakes(c.env, cid);
  await enqueue(c.env, "commentary", cid, "Finding your lines and making the video", {
    page: `/admin/clips/${r.clip_id}/record/${cid}`,
  });
  return c.redirect(
    recPage(r.clip_id, cid, "done", `Finding your lines again and making the video.${LEAVE}`),
    303,
  );
});

// The layout: kept for the next time; "Make it again" makes the video again
// in it from the same recording.
app.post("/admin/clips/commentary/style", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r) return c.redirect(back("error", "No such commentary."), 303);
  await saveStyle(c.env, cid, styleOf({ play: b.play, talk: b.talk }));
  if (String(b.again ?? "") !== "1" || !["done", "failed"].includes(r.status))
    return c.redirect(recPage(r.clip_id, cid, "done", "Layout kept."), 303);
  await enqueue(c.env, "commentary", cid, "Making the commentary video again", {
    page: `/admin/clips/${r.clip_id}/record/${cid}`,
  });
  return c.redirect(recPage(r.clip_id, cid, "done", `Making it again this way.${LEAVE}`), 303);
});

app.post("/admin/clips/commentary/:cid{[a-f0-9]{16}}/begin", async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { mime?: string };
  return c.json(await beginUpload(c.env, c.req.param("cid"), String(b.mime ?? "")));
});

app.put("/admin/clips/commentary/:cid{[a-f0-9]{16}}/part/:n{[0-9]{1,4}}", async (c) => {
  const body = await c.req.arrayBuffer();
  if (!body.byteLength) return c.json({ ok: false, line: "An empty part." });
  return c.json(await putPart(c.env, c.req.param("cid"), Number(c.req.param("n")), body));
});

app.post("/admin/clips/commentary/:cid{[a-f0-9]{16}}/finish", async (c) => {
  const cid = c.req.param("cid");
  const b = (await c.req.json().catch(() => ({}))) as {
    takes?: unknown;
    plays?: unknown;
    style?: unknown;
  };
  const f = await finishUpload(c.env, cid, b.takes, b.plays, b.style);
  if (!f.ok) return c.json(f);
  const r = await commentaryById(c.env, cid);
  await enqueue(c.env, "commentary", cid, "Making the commentary video", {
    page: r ? `/admin/clips/${r.clip_id}/record/${cid}` : undefined,
  });
  return c.json({
    ok: true,
    line: `${f.line} The video is being made now, a few minutes. You can close this page; it shows on the clip's Admin page when it is done.`,
  });
});

// The news package (2026-12-09): start one around a clip (Claude writes the
// script), save his edits, and finish the recording (the video is made in
// the background, as a commentary's is).
app.post("/admin/clips/package/new", async (c) => {
  const { id } = await idOf(c);
  if (!id) return c.redirect(back("error", "No clip."), 303);
  const r = await startPackage(c.env, id);
  if (!r.ok) return c.redirect(back("error", r.line, `c-${id}`), 303);
  return c.redirect(`/admin/clips/${id}/package/${r.id}?done=${encodeURIComponent(r.line)}`, 303);
});

/** A package's or video essay's own page. */
const studioPath = (r: { kind?: string | null; clip_id: string }, cid: string) =>
  r.kind === "essay" ? `/admin/clips/essays/${cid}` : `/admin/clips/${r.clip_id}/package/${cid}`;

// The video essay (2026-12-10): a package that starts from a piece, its top
// as the script (essay.ts).
app.post("/admin/clips/essay/new", async (c) => {
  const b = await c.req.parseBody();
  const slug = String(b.slug ?? "");
  const { startEssay } = await import("../../clips/essay");
  const r = /^[a-z0-9-]{3,120}$/.test(slug)
    ? await startEssay(c.env, slug)
    : { ok: false as const, line: "No such piece." };
  if (!r.ok) return c.redirect(`/admin/clips/essays?error=${encodeURIComponent(r.line)}`, 303);
  return c.redirect(`/admin/clips/essays/${r.id}?done=${encodeURIComponent(r.line)}`, 303);
});

// Video essay ideas (2026-12-13): proposed from across the site, in the
// background; made into an essay by writing a script from what each draws on.
app.post("/admin/clips/essay/ideas", async (c) => {
  const { enqueue } = await import("../../clips/jobs");
  const j = await enqueue(c.env, "ideas", "ideas", "Finding video essay ideas", {
    page: "/admin/clips/essays",
  });
  return c.redirect(
    `/admin/clips/essays?done=${encodeURIComponent(j.already ? "Already looking for ideas; they show here when ready." : "Looking for ideas across the site, about a minute and a half. They show here when ready; you can leave the page.")}`,
    303,
  );
});

app.post("/admin/clips/essay/from-idea", async (c) => {
  const b = await c.req.parseBody();
  const id = String(b.id ?? "");
  const { startIdeaEssay } = await import("../../clips/essay-ideas");
  const r = /^[a-f0-9]{16}$/.test(id)
    ? await startIdeaEssay(c.env, id)
    : { ok: false as const, line: "No such idea." };
  if (!r.ok) return c.redirect(`/admin/clips/essays?error=${encodeURIComponent(r.line)}`, 303);
  return c.redirect(`/admin/clips/essays/${r.id}?done=${encodeURIComponent(r.line)}`, 303);
});

app.post("/admin/clips/essay/idea-status", async (c) => {
  const b = await c.req.parseBody();
  const id = String(b.id ?? "");
  const to = String(b.to ?? "");
  if (/^[a-f0-9]{16}$/.test(id) && ["new", "kept", "dismissed"].includes(to)) {
    const { setIdeaStatus } = await import("../../clips/essay-ideas");
    await setIdeaStatus(c.env, id, to as "new" | "kept" | "dismissed");
  }
  return c.redirect(`/admin/clips/essays#idea-${id}`, 303);
});

app.post("/admin/clips/package/script", async (c) => {
  const b = await c.req.parseBody();
  const cid = cidOk(b.cid);
  const r = cid ? await commentaryById(c.env, cid) : null;
  if (!r || (r.kind !== "package" && r.kind !== "essay"))
    return c.redirect(back("error", "No such package."), 303);
  await saveScript(c.env, cid, String(b.script ?? ""), String(b.title ?? ""));
  return c.redirect(`${studioPath(r, cid)}?done=${encodeURIComponent("Script saved.")}`, 303);
});

app.post("/admin/clips/package/:cid{[a-f0-9]{16}}/finish", async (c) => {
  const cid = c.req.param("cid");
  const b = (await c.req.json().catch(() => ({}))) as { seconds?: number };
  const f = await finishPackage(c.env, cid, Number(b.seconds));
  if (!f.ok) return c.json(f);
  const r = await commentaryById(c.env, cid);
  const essay = r?.kind === "essay";
  await enqueue(
    c.env,
    "commentary",
    cid,
    essay ? "Making the video essay" : "Making the news package",
    { page: r ? studioPath(r, cid) : undefined },
  );
  return c.json({
    ok: true,
    line: `${f.line} The ${essay ? "video essay" : "package"} is being made now, a few minutes. You can close this page; it shows here when it is done.`,
  });
});

// Speaking practice (2026-12-10, practice/practice.ts): a take starts as a
// row the recorder uploads into through the commentary's addresses; once
// finished it is heard and measured in the background.
app.post("/admin/practice/new", async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as {
    slug?: string;
    step?: number;
    clip?: string;
  };
  const slug = String(b.slug ?? "");
  if (!/^[a-z0-9-]{3,120}$/.test(slug)) return c.json({ ok: false, line: "No such piece." });
  const { startTake } = await import("../../practice/practice");
  return c.json(await startTake(c.env, slug, Number(b.step), b.clip ? String(b.clip) : null));
});

app.post("/admin/practice/:cid{[a-f0-9]{16}}/finish", async (c) => {
  const cid = c.req.param("cid");
  const b = (await c.req.json().catch(() => ({}))) as { seconds?: number };
  const { finishTake } = await import("../../practice/practice");
  const r = await commentaryById(c.env, cid);
  if (r?.kind !== "practice") return c.json({ ok: false, line: "No such take." });
  const f = await finishTake(c.env, cid, Number(b.seconds));
  if (!f.ok) return c.json(f);
  const slug = r.clip_id.replace(/^practice:/, "");
  await enqueue(c.env, "practice", cid, "Listening to a practice take", {
    page: `/admin/practice/${slug}`,
  });
  return c.json({ ok: true, line: `${f.line} Listening to it now, about a minute.` });
});

/** Where a button pressed on a list goes back to: the one search, or one of a
 *  story's lists ("story:car-industry:house"). Ends ready for "&done=". */
const STORY_LIST = /^story:([a-z0-9-]+):(house|video|kept|search)$/;
function listBack(back: unknown, q: string, or: string): string {
  const s = STORY_LIST.exec(String(back ?? ""));
  if (s)
    return s[2] === "search"
      ? `/admin/search?q=${encodeURIComponent(q)}&for=${s[1]}`
      : `/admin/stories/${s[1]}/${s[2]}?name=${encodeURIComponent(q)}`;
  return back === "search" ? `/admin/search?q=${encodeURIComponent(q)}` : or;
}

/** The story a cut was asked for from, when it is one of his. */
async function storyAsking(
  env: Env,
  back: unknown,
): Promise<{ slug: string; title: string; user: string } | null> {
  const slug = STORY_LIST.exec(String(back ?? ""))?.[1];
  const user = slug ? await resolveOperatorId(env.DB).catch(() => null) : null;
  if (!slug || !user) return null;
  const { followed } = await import("../../story/own");
  const s = await followed(env, user, slug).catch(() => null);
  return s ? { slug: s.slug, title: s.title, user } : null;
}

// A stretch found in the footage library, cut as a clip of its own.
app.post("/admin/clips/library/cut", async (c) => {
  const b = await c.req.parseBody();
  const source = String(b.source ?? "");
  const from = Number(b.from);
  const to = Number(b.to);
  const q = String(b.q ?? "").slice(0, 200);
  const page = listBack(b.back, q, `/admin/clips/library?q=${encodeURIComponent(q)}`);
  if (!/^[a-z0-9]+:[\w:.-]+$/.test(source) || !(to > from) || to - from > 300)
    return c.redirect(`${page}&error=${encodeURIComponent("That stretch cannot be cut.")}`, 303);
  const story = await storyAsking(c.env, b.back);
  const j = await enqueue(
    c.env,
    "stretch",
    `${source}@${Math.round(from)}`,
    "Cutting a stretch from the library",
    {
      args: { source, from, to, ...(story ? { story } : {}) },
      page: story ? `/admin/stories/${story.slug}?show=made` : "/admin/clips",
    },
  );
  return c.redirect(
    `${page}&done=${encodeURIComponent(j.already ? "That stretch is already being cut." : story ? "Cutting it. It shows under Made in this story when it is done, in a few minutes." : "Cutting it. It shows on the Clip desk when it is done.")}`,
    303,
  );
});

// Find this moment (2026-12-17): words he heard, and the recording's link if
// he has one; read, found and cut as one job.
app.post("/admin/clips/find", async (c) => {
  const b = await c.req.parseBody();
  const quote = String(b.quote ?? "")
    .trim()
    .slice(0, 600);
  const link = String(b.link ?? "")
    .trim()
    .slice(0, 400);
  const page = "/admin/clips/library";
  if (!quote && !link)
    return c.redirect(`${page}?error=${encodeURIComponent("Paste the words you heard.")}`, 303);
  const { linkSource } = await import("../../clips/find");
  if (link && !linkSource(link))
    return c.redirect(
      `${page}?error=${encodeURIComponent("That link is not a CPAC, YouTube or ParlVU recording.")}`,
      303,
    );
  const target = `${linkSource(link) ?? "any"}:${quote.slice(0, 40)}`;
  const j = await enqueue(c.env, "find", target, `Finding: ${quote.slice(0, 50) || link}`, {
    args: { quote, link },
    page: "/admin/clips",
    expect: link ? 300 : 90,
  });
  return c.redirect(
    `${page}?done=${encodeURIComponent(j.already ? "Already looking for that." : "Looking for it, reading the recording first if it has not been read. The clip shows on the Clip desk when it is cut.")}`,
    303,
  );
});

// A Hansard answer, cut from its video (2026-12-10).
app.post("/admin/clips/library/hansard", async (c) => {
  const b = await c.req.parseBody();
  const item = String(b.item ?? "");
  const q = String(b.q ?? "").slice(0, 200);
  const page = listBack(b.back, q, `/admin/clips/library?in=hansard&q=${encodeURIComponent(q)}`);
  if (!/^\d+$/.test(item))
    return c.redirect(`${page}&error=${encodeURIComponent("That answer cannot be found.")}`, 303);
  const story = await storyAsking(c.env, b.back);
  const j = await enqueue(c.env, "hansard", item, "Finding a Hansard answer's video", {
    args: { item, ...(story ? { story } : {}) },
    page: story ? `/admin/stories/${story.slug}?show=made` : "/admin/clips",
  });
  return c.redirect(
    `${page}&done=${encodeURIComponent(j.already ? "That one is already being found." : story ? "Finding it on ParlVU and cutting it. It shows under Made in this story when it is done." : "Finding it on ParlVU and cutting it. It shows on the Clip desk when it is done.")}`,
    303,
  );
});

// Said then, said now (2026-12-10): pairs a clip with an earlier answer.
app.post("/admin/clips/thennow", async (c) => {
  const b = await c.req.parseBody();
  const id = String(b.id ?? "");
  const page = `/admin/clips/${encodeURIComponent(id)}`;
  const j = await enqueue(c.env, "thennow", id, "Looking for what they said before", { page });
  return c.redirect(
    `${page}?done=${encodeURIComponent(j.already ? "Already looking." : "Looking in Hansard for what they said before. If one fits, the pair is cut and shows on the Clip desk.")}`,
    303,
  );
});

// The story desk (2026-12-10): a story starts a writing conversation seeded
// with what the clipper holds on it; pressed again, it opens that one.
app.post("/admin/clips/stories/write", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const story = String(form.story ?? "").trim();
  const mode = form.mode === "research" ? "research" : "article";
  const back = (m: string) =>
    c.redirect(`/admin/clips/stories?error=${encodeURIComponent(m)}`, 303);
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return back("Sign in again.");
  const { briefFor, markStory } = await import("../../clips/desk");
  const made = await briefFor(c.env, story, mode).catch(() => null);
  if (!made) return back("That story is no longer on the desk.");
  const drafts = d1Drafts(c.env, userId);
  if (made.story.draftId && (await drafts.get(made.story.draftId).catch(() => null)))
    return c.redirect(`/admin/write/${made.story.draftId}`, 303);
  const draft = await drafts.create(mode);
  await drafts.save(draft.id, { meta: { ...draft.meta, seed: made.brief } });
  await markStory(c.env, made.story.story, "drafting", draft.id);
  return c.redirect(`/admin/write/${draft.id}?start=1`, 303);
});

// An event on the radar starts its research conversation (2026-12-16);
// pressed again, it opens that one.
app.post("/admin/clips/events/prep", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const id = String(form.id ?? "");
  const back = (m: string) => c.redirect(`/admin/clips/events?error=${encodeURIComponent(m)}`, 303);
  const ev = await import("../../clips/events");
  const e = ev.EVENTS.find((x) => x.id === id);
  if (!e) return back("No such event on the radar.");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return back("Sign in again.");
  const { markStory } = await import("../../clips/desk");
  const key = `event:${e.id}`;
  const had = await c.env.DB.prepare("SELECT draft_id FROM story_desk WHERE story = ?")
    .bind(key)
    .first<{ draft_id: string | null }>()
    .catch(() => null);
  const drafts = d1Drafts(c.env, userId);
  if (had?.draft_id && (await drafts.get(had.draft_id).catch(() => null)))
    return c.redirect(`/admin/write/${had.draft_id}`, 303);
  // The site's pieces on it: those the event's words put on it.
  const { catalog } = await import("../../site/catalog");
  const { eventStory, onStory } = await import("../../clips/bigtoday");
  const story = eventStory(e, new Date().toISOString());
  const pieces = catalog()
    .filter((i) => ["essay", "brief", "theory", "report", "proposal"].includes(i.type))
    .filter((i) => onStory(i.title, story))
    .slice(0, 12)
    .map((i) => ({ route: i.route, title: i.title }));
  const draft = await drafts.create("research");
  await drafts.save(draft.id, { meta: { ...draft.meta, seed: ev.eventBrief(e, pieces) } });
  await markStory(c.env, key, "drafting", draft.id);
  return c.redirect(`/admin/write/${draft.id}?start=1`, 303);
});

app.post("/admin/clips/stories/mark", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const story = String(form.story ?? "").trim();
  const status = form.status === "aside" ? "aside" : "open";
  const { markStory } = await import("../../clips/desk");
  if (story) await markStory(c.env, story, status);
  return c.redirect(
    `/admin/clips/stories?done=${encodeURIComponent(status === "aside" ? `Set aside: ${story}.` : `Back on the desk: ${story}.`)}`,
    303,
  );
});

// A clip uploaded to YouTube by hand (2026-12-10), or not after all.
app.post("/admin/clips/uploaded", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const id = String(form.id ?? "");
  if (!/^[a-f0-9]{16}$/.test(id)) return c.redirect("/admin/clips", 303);
  const undo = form.undo === "1";
  await c.env.DB.prepare(
    `UPDATE clip_moments SET youtube_manual_at = ${undo ? "NULL" : "CURRENT_TIMESTAMP"} WHERE id = ?`,
  )
    .bind(id)
    .run();
  return c.redirect(
    back("done", undo ? "Marked as not uploaded." : "Marked as uploaded to YouTube.", `c-${id}`),
    303,
  );
});

// This week in Parliament, arranged now (2026-12-10).
app.post("/admin/clips/week", async (c) => {
  const j = await enqueue(c.env, "week", "week", "Arranging this week in Parliament", {
    page: "/admin/clips/week",
  });
  return c.redirect(
    `/admin/clips/week?done=${encodeURIComponent(j.already ? "It is already being arranged." : `Arranging the week. The video is cut after that; both show here.${LEAVE}`)}`,
    303,
  );
});

// The Sources page (2026-12-11): switch a source on or off, check one now,
// and choose when the clipper looks.
app.post("/admin/clips/edits/toggle", async (c) => {
  const f = await c.req.formData();
  const key = String(f.get("key") ?? "");
  const on = f.get("on") === "1";
  const { EDITS, setEditOn } = await import("../../clips/edits-state");
  const e = EDITS.find((x) => x.key === key);
  if (!e || !(await setEditOn(c.env, key, on)))
    return c.redirect(
      `/admin/clips/posting?error=${encodeURIComponent("No such edit.")}#edits`,
      303,
    );
  const text = on
    ? `${e.name} is on: the next check may make one.`
    : `${e.name} is off: no check starts one until you switch it on. What it already made stays.`;
  return c.redirect(`/admin/clips/posting?done=${encodeURIComponent(text)}#edits`, 303);
});
const toSources = (kind: "done" | "error", text: string, key?: string) =>
  `/admin/clips/sources?${kind}=${encodeURIComponent(text)}${key ? `#src-${key}` : ""}`;
app.post("/admin/clips/sources/toggle", async (c) => {
  const f = await c.req.formData();
  const key = String(f.get("key") ?? "");
  const on = f.get("on") === "1";
  const { sourceSpec } = await import("../../clips/source-registry");
  const { setSourceOn } = await import("../../clips/source-state");
  const s = sourceSpec(key);
  if (!s) return c.redirect(toSources("error", "No such source."), 303);
  await setSourceOn(c.env, key, on);
  return c.redirect(
    toSources(
      "done",
      on
        ? `${s.name} is on: the next check looks at it.`
        : `${s.name} is off: no check looks at it until you switch it on. What it already found stays.`,
      key,
    ),
    303,
  );
});
app.post("/admin/clips/sources/check", async (c) => {
  const f = await c.req.formData();
  const key = String(f.get("key") ?? "");
  const { sourceSpec } = await import("../../clips/source-registry");
  const s = sourceSpec(key);
  if (!s) return c.redirect(toSources("error", "No such source."), 303);
  const j = await enqueue(c.env, "check", key, `Checking ${s.name}`, {
    page: `/admin/clips/sources#src-${key}`,
  });
  return c.redirect(
    toSources(
      "done",
      j.already
        ? `${s.name} is already being checked.`
        : `Checking ${s.name}. Anything it finds is read and planned; the cuts follow at the next check.${LEAVE}`,
      key,
    ),
    303,
  );
});
// Admin's YouTube page (2026-12-15): read watch time, the breakout radar
// and comments now, in the background; edit the channels watched.
const toYouTube = (kind: "done" | "error", text: string) =>
  `/admin/clips/youtube?${kind}=${encodeURIComponent(text)}`;
app.post("/admin/clips/youtube/insights", async (c) => {
  const j = await enqueue(c.env, "insights", null, "Reading YouTube", {
    page: "/admin/clips/youtube",
  });
  return c.redirect(
    toYouTube(
      "done",
      j.already ? "YouTube is already being read." : `Reading YouTube now.${LEAVE}`,
    ),
    303,
  );
});
// The weekly review (2026-12-16, clips/review.ts): run it now, and approve,
// turn off or dismiss a rule.
app.post("/admin/clips/review", async (c) => {
  const j = await enqueue(c.env, "review", null, "The weekly review", {
    page: "/admin/clips/youtube#review",
  });
  return c.redirect(
    toYouTube(
      "done",
      j.already
        ? "The review is already running."
        : `Claude is reading the week's numbers.${LEAVE}`,
    ),
    303,
  );
});
app.post("/admin/clips/rules", async (c) => {
  const f = await c.req.formData();
  const id = String(f.get("id") ?? "");
  const act = String(f.get("act") ?? "");
  const status =
    act === "on" ? "on" : act === "off" ? "off" : act === "dismiss" ? "dismissed" : null;
  if (!/^[a-f0-9]{16}$/.test(id) || !status)
    return c.redirect(toYouTube("error", "That rule could not be changed."), 303);
  const { setRule } = await import("../../clips/review");
  await setRule(c.env, id, status);
  const said =
    status === "on"
      ? "Approved: the editor follows it from the next plan."
      : status === "off"
        ? "Turned off: the editor no longer gets it."
        : "Dismissed.";
  return c.redirect(toYouTube("done", said), 303);
});
app.post("/admin/clips/youtube/radar", async (c) => {
  const f = await c.req.formData();
  const yi = await import("../../clips/yt-insights");
  const list = await yi.radarChannels(c.env);
  const remove = String(f.get("remove") ?? "");
  if (remove) {
    await yi.saveRadarChannels(
      c.env,
      list.filter((x) => x.q !== remove),
    );
    return c.redirect(toYouTube("done", `Stopped watching ${remove}.`), 303);
  }
  const next = yi.addChannels(list, String(f.get("add") ?? ""));
  const added = next.length - list.length;
  if (!added) return c.redirect(toYouTube("error", "Nothing new to add."), 303);
  await yi.saveRadarChannels(c.env, next);
  return c.redirect(
    toYouTube(
      "done",
      `Added ${added} channel${added === 1 ? "" : "s"}. They are looked up at the next read: press Read now to do it at once.`,
    ),
    303,
  );
});
app.post("/admin/clips/sources/limits", async (c) => {
  const f = await c.req.formData();
  const key = String(f.get("key") ?? "");
  const { sourceSpec } = await import("../../clips/source-registry");
  const { setSourceSetting } = await import("../../clips/source-state");
  const s = sourceSpec(key);
  if (!s) return c.redirect(toSources("error", "No such source."), 303);
  if (f.get("reset") === "1") {
    await setSourceSetting(c.env, key, {});
    return c.redirect(toSources("done", `${s.name} is back to its default limits.`, key), 303);
  }
  const num = (name: string) => {
    const v = String(f.get(name) ?? "").trim();
    return v === "" ? undefined : Number(v);
  };
  const perDay = s.perDay !== undefined ? num("perDay") : undefined;
  const bar = num("bar");
  if (
    (perDay !== undefined && !(perDay >= 0 && perDay <= 50)) ||
    (bar !== undefined && !(bar >= 1 && bar <= 10))
  )
    return c.redirect(
      toSources("error", "A day's limit is 0 to 50, a posting score 1 to 10.", key),
      303,
    );
  await setSourceSetting(c.env, key, {
    ...(perDay !== undefined ? { perDay } : {}),
    ...(bar !== undefined ? { bar } : {}),
  });
  return c.redirect(
    toSources(
      "done",
      `${s.name}: ${perDay !== undefined ? `reads up to ${perDay} a day, ` : ""}posts at ${bar ?? "its default"} and up. The next check uses it.`,
      key,
    ),
    303,
  );
});
app.post("/admin/clips/sources/hours", async (c) => {
  const f = await c.req.formData();
  const v = String(f.get("hours") ?? "");
  if (v !== "daytime" && v !== "afternoons")
    return c.redirect(toSources("error", "Choose one of the two."), 303);
  const { setWatchHours } = await import("../../clips/queue");
  await setWatchHours(c.env, v);
  return c.redirect(
    toSources(
      "done",
      v === "daytime"
        ? "The clipper now looks every half hour, every day, from 7 am to 11 pm."
        : "The clipper now looks every half hour on weekday afternoons, 1:30 to 8 pm.",
    ),
    303,
  );
});

app.post("/admin/clips/check", async (c) => {
  const j = await enqueue(c.env, "check", null, "Checking for new recordings", {
    page: "/admin/clips/posting",
  });
  return c.redirect(
    toPosting(
      "done",
      j.already ? "A check is already under way." : `Checking for recordings.${LEAVE}`,
    ),
    303,
  );
});

app.post("/admin/clips/pick", async (c) => {
  const today = ottawaDay();
  await run(c.env.DB, "DELETE FROM clip_days WHERE day = ? AND moment_id IS NULL", [today]);
  const exists = await one(c.env.DB, "SELECT day FROM clip_days WHERE day = ?", [today]);
  if (exists)
    return c.redirect(
      back("error", "Today's clip is already chosen. Cut another from the candidates below."),
      303,
    );
  await enqueue(c.env, "pick", today, "Choosing and cutting the day's clip", {
    page: "/admin/clips",
  });
  return c.redirect(back("done", `Choosing the day's clip.${LEAVE}`), 303);
});

// The editor, by hand: plan the newest Question Period read (again, for the
// cuts not made yet), and cut planned cuts.
app.post("/admin/clips/plan", async (c) => {
  const s = await one<{ id: string; title: string }>(
    c.env.DB,
    "SELECT id, title FROM clip_sources WHERE status = 'read' AND title LIKE 'Question Period%' ORDER BY read_at DESC LIMIT 1",
  );
  if (!s) return c.redirect(toPosting("error", "No Question Period has been read yet."), 303);
  await enqueue(c.env, "plan", s.id, `Planning ${s.title}`, { page: "/admin/clips" });
  return c.redirect(toPosting("done", `Claude is planning the cuts.${LEAVE}`), 303);
});

app.post("/admin/clips/cut-planned", async (c) => {
  const { id, body } = await idOf(c);
  if (id) {
    const r = await one<{ headline: string | null }>(
      c.env.DB,
      "SELECT headline FROM clip_moments WHERE id = ?",
      [id],
    );
    if (!r) return c.redirect(back("error", "No such clip."), 303);
    await enqueue(c.env, "cut", id, `Cutting: ${r.headline ?? "a clip"}`, {
      page: `/admin/clips/${id}`,
    });
    return c.redirect(backTo(body, "done", `Cutting it.${LEAVE}`), 303);
  }
  await enqueue(c.env, "cut-next", null, "Cutting the next three planned clips", {
    page: "/admin/clips",
  });
  return c.redirect(back("done", `Cutting the next three.${LEAVE}`), 303);
});

app.post("/admin/clips/choose", async (c) => {
  const { id } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such moment."), 303);
  await enqueue(c.env, "choose", id, "Cutting a moment found by rule", {
    page: `/admin/clips/${id}`,
  });
  return c.redirect(back("done", `Cutting it.${LEAVE}`), 303);
});

app.post("/admin/clips/save", async (c) => {
  const { id, body } = await idOf(c);
  const text = String(body.text ?? "")
    .trim()
    .slice(0, 1000);
  if (!id || !text) return c.redirect(back("error", "Nothing to save."), 303);
  await run(
    c.env.DB,
    "UPDATE clip_moments SET post = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [text, id],
  );
  return c.redirect(back("done", "Saved the post.", `c-${id}`), 303);
});

// The clip's page: headline, dek, background, what happens next, and a name
// for each speaker the captions give only as a role ("role = name" a line).
app.post("/admin/clips/page", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such clip."), 303);
  const str = (k: string) => String(body[k] ?? "");
  const names = Object.fromEntries(
    str("names")
      .split("\n")
      .map((l) => l.split(" = "))
      .filter((x) => x.length === 2 && x[0]?.trim())
      .map(([k, v]) => [String(k).trim(), String(v).trim()]),
  );
  const r = await setPage(c.env, id, {
    headline: str("headline"),
    dek: str("dek"),
    background: str("background"),
    next: str("next"),
    names,
  });
  return c.redirect(
    back(r.ok ? "done" : "error", r.ok ? "Saved the page." : r.line, `c-${id}`),
    303,
  );
});

// The vertical version to every short-video account connected in Buffer.
app.post("/admin/clips/shorts", async (c) => {
  const { id } = await idOf(c);
  const r = await sendShorts(c.env, id, "queue");
  return c.redirect(back(r.ok ? "done" : "error", r.line, `c-${id}`), 303);
});

// A Substack Note: the clip with the top of its piece (2026-12-10).
app.post("/admin/clips/substack", async (c) => {
  const { id } = await idOf(c);
  const { sendSubstack } = await import("../../clips/substack");
  const r = await sendSubstack(c.env, id);
  return c.redirect(back(r.ok ? "done" : "error", r.line, `c-${id}`), 303);
});

app.post("/admin/clips/shorts-now", async (c) => {
  const { id, body } = await idOf(c);
  // ?to=youtube sends to that one network (2026-12-10).
  const to = c.req.query("to") ?? "";
  const r = await sendShorts(c.env, id, "now", /^[a-z]{3,12}$/.test(to) ? { only: to } : {});
  return c.redirect(after(body, id, r.ok ? "done" : "error", r.line), 303);
});

app.post("/admin/clips/post", async (c) => {
  const { id, body } = await idOf(c);
  const text = String(body.text ?? "").trim();
  const r = await postToX(c.env, id, text || undefined);
  return c.redirect(after(body, id, r.ok ? "done" : "error", r.line), 303);
});

app.post("/admin/clips/queue", async (c) => {
  const { id, body } = await idOf(c);
  const text = String(body.text ?? "").trim();
  if (id && text) await run(c.env.DB, "UPDATE clip_moments SET post = ? WHERE id = ?", [text, id]);
  const r = await queueForX(c.env, [id]);
  return c.redirect(after(body, id, r.ok ? "done" : "error", r.line), 303);
});

app.post("/admin/clips/hold", async (c) => {
  const { id, body } = await idOf(c);
  if (id) await holdX(c.env, id);
  return c.redirect(
    String(body.from ?? "") === "list"
      ? after(body, id, "done", "Held: it will not go out on X unless you queue it.")
      : backTo(body, "done", "Held: it will not go out on X unless you queue it."),
    303,
  );
});

app.post("/admin/clips/limits", async (c) => {
  const b = await c.req.parseBody();
  const l = await setPostingLimits(c.env, Number(b.x), Number(b.shorts));
  return c.redirect(
    toPosting(
      "done",
      `Limits saved: ${l.x} a day on X, ${l.shorts} a day on TikTok, Shorts and Instagram.`,
    ),
    303,
  );
});

// Each network's pace and bar (2026-12-13, the drip: clips/drip.ts).
app.post("/admin/clips/main-names", async (c) => {
  const b = await c.req.parseBody();
  const { saveMainNames } = await import("../../clips/main-channel");
  const names = await saveMainNames(c.env, String(b.names ?? ""));
  return c.redirect(
    toPosting("done", `The main YouTube channel now takes ${names.length} names.`, "main-names"),
    303,
  );
});

app.post("/admin/clips/pace", async (c) => {
  const b = await c.req.parseBody();
  const { DRIP_NETS, DRIP_NAMES, setPaces, paceWords } = await import("../../clips/drip");
  const changes: Record<string, { gapMin?: number; from?: string; until?: string; min?: number }> =
    {};
  const field = (k: string) => {
    const v = b[k];
    return v === undefined || String(v) === "" ? undefined : String(v);
  };
  for (const n of DRIP_NETS) {
    const g = field(`${n}_gap`);
    const f = field(`${n}_from`);
    const u = field(`${n}_until`);
    const m = field(`${n}_min`);
    if (g === undefined && f === undefined && u === undefined && m === undefined) continue;
    changes[n] = {
      ...(g !== undefined ? { gapMin: Number(g) } : {}),
      ...(f !== undefined ? { from: f } : {}),
      ...(u !== undefined ? { until: u } : {}),
      ...(m !== undefined ? { min: Number(m) } : {}),
    };
  }
  const now = await setPaces(c.env, changes);
  const said = Object.keys(changes)
    .map(
      (n) => `${DRIP_NAMES[n as keyof typeof DRIP_NAMES]} ${paceWords(now[n as keyof typeof now])}`,
    )
    .join("; ");
  return c.redirect(toPosting("done", `Saved: ${said}.`, "pace"), 303);
});

app.post("/admin/clips/autopilot", async (c) => {
  const b = await c.req.parseBody();
  const on = String(b.on ?? "") === "1";
  await setAutopilot(c.env, on);
  const lines = on ? await autoQueue(c.env) : [];
  return c.redirect(
    toPosting(
      "done",
      on
        ? `Autopilot is on. ${lines.join(" ") || "Nothing goes out this minute; the next check posts what is due."}`
        : "Autopilot is off. What is already queued still goes out; hold anything you want kept back.",
    ),
    303,
  );
});

app.post("/admin/clips/retry", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such clip."), 303);
  await enqueue(c.env, "cut", id, "Cutting it again", { page: `/admin/clips/${id}` });
  return c.redirect(backTo(body, "done", `Cutting it again.${LEAVE}`), 303);
});

app.post("/admin/clips/vertical", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such clip."), 303);
  await enqueue(c.env, "vertical", id, "Making the vertical version", {
    page: `/admin/clips/${id}`,
  });
  const msg = `Making the vertical version.${LEAVE}`;
  return c.redirect(
    String(body.from ?? "") === "list" ? after(body, id, "done", msg) : backTo(body, "done", msg),
    303,
  );
});

// What is running in the background, for the bar on every Admin page.
app.get("/admin/jobs", async (c) => {
  const now = Date.now();
  const jobs = (await jobsNow(c.env)).map((j) => {
    const v = jobView(j, now);
    return { ...v, share: barShare(v) };
  });
  return c.json({ jobs }, 200, { "cache-control": "no-store" });
});

for (const [path, sql, msg] of [
  ["hide", "UPDATE clip_moments SET public = 0 WHERE id = ?", "Taken off the site."],
  [
    "show",
    "UPDATE clip_moments SET public = 1 WHERE id = ? AND clip_key IS NOT NULL",
    "Put on the site.",
  ],
  [
    "dismiss",
    "UPDATE clip_moments SET status = 'dismissed', public = 0 WHERE id = ?",
    "Dismissed.",
  ],
] as const) {
  app.post(`/admin/clips/${path}`, async (c) => {
    const { id, body } = await idOf(c);
    if (id) await run(c.env.DB, sql, [id]);
    return c.redirect(
      String(body.from ?? "") === "list" && path !== "dismiss"
        ? after(body, id, "done", msg)
        : backTo(path === "dismiss" ? {} : body, "done", msg),
      303,
    );
  });
}

app.post("/admin/clips/keys/apify", async (c) => {
  const b = await c.req.parseBody();
  const token = String(b.token ?? "").trim();
  if (!token) return c.redirect(toSettings("error", "Paste the token."), 303);
  const test = await fetch(
    `https://api.apify.com/v2/users/me?token=${encodeURIComponent(token)}`,
  ).catch(() => null);
  if (!test?.ok)
    return c.redirect(
      toSettings("error", `Apify did not accept that token (${test?.status ?? "no answer"}).`),
      303,
    );
  const saved = await putSecret(c.env, "apify_token", token, token.slice(-4));
  return c.redirect(
    saved.ok ? toSettings("done", "Apify is connected.") : toSettings("error", saved.reason),
    303,
  );
});

app.post("/admin/clips/keys/x", async (c) => {
  const b = await c.req.parseBody();
  const keys = {
    apiKey: String(b.apiKey ?? "").trim(),
    apiSecret: String(b.apiSecret ?? "").trim(),
    token: String(b.token ?? "").trim(),
    tokenSecret: String(b.tokenSecret ?? "").trim(),
  };
  if (!keys.apiKey || !keys.apiSecret || !keys.token || !keys.tokenSecret)
    return c.redirect(toSettings("error", "All four keys are needed."), 303);
  const who = await whoAmI(keys);
  if (!who.ok) return c.redirect(toSettings("error", who.reason), 303);
  const saved = await putSecret(c.env, "x_keys", JSON.stringify(keys), `@${who.handle}`);
  return c.redirect(
    saved.ok
      ? toSettings("done", `X is connected as @${who.handle}.`)
      : toSettings("error", saved.reason),
    303,
  );
});

// Buffer (2026-12-08): the key is tested by listing the account's channels.
app.post("/admin/clips/keys/buffer", async (c) => {
  const b = await c.req.parseBody();
  const token = String(b.token ?? "").trim();
  if (!token) return c.redirect(toSettings("error", "Paste the key."), 303);
  const test = await bufferChannels(token);
  if (!test.ok) return c.redirect(toSettings("error", `Buffer: ${test.reason}`), 303);
  const shorts = test.channels.filter(isShort);
  const saved = await putSecret(
    c.env,
    "buffer_token",
    token,
    shorts.map((s) => `${s.service}:${s.name}`).join(", ") || token.slice(-4),
  );
  return c.redirect(
    saved.ok
      ? toSettings(
          "done",
          `Buffer is connected${shorts.length ? `: ${shorts.map((s) => s.service).join(", ")}` : ", but no TikTok, YouTube or Instagram account is connected in Buffer yet"}.`,
        )
      : toSettings("error", saved.reason),
    303,
  );
});

/** Where X sends the author back after he approves: registered as the
 *  app's callback address in X's developer console. */
export const X_CALLBACK = "https://canopticon.com/op/admin/clips/x/callback";

// Connect X by OAuth 2.0: keep the app's Client ID and Secret with a one-time
// state and PKCE verifier, then send the author to X to approve.
app.post("/admin/clips/x/start", async (c) => {
  const b = await c.req.parseBody();
  const clientId = String(b.clientId ?? "").trim();
  const clientSecret = String(b.clientSecret ?? "").trim();
  if (!clientId || !clientSecret)
    return c.redirect(
      toSettings("error", "Both the Client ID and the Client Secret are needed."),
      303,
    );
  const { verifier, challenge } = await pkce();
  const state = crypto.randomUUID().replace(/-/g, "");
  const saved = await putSecret(
    c.env,
    "x_oauth_pending",
    JSON.stringify({ clientId, clientSecret, verifier, state, at: Date.now() }),
    "pending",
  );
  if (!saved.ok) return c.redirect(toSettings("error", saved.reason), 303);
  return c.redirect(authorizeUrl({ clientId, redirect: X_CALLBACK, state, challenge }), 303);
});

app.get("/admin/clips/x/callback", async (c) => {
  const pending = (await getSecret(c.env, "x_oauth_pending")).value;
  if (c.req.query("error"))
    return c.redirect(
      toSettings("error", `X said: ${c.req.query("error_description") ?? c.req.query("error")}`),
      303,
    );
  if (!pending) return c.redirect(toSettings("error", "Start again from Connect X."), 303);
  const p = JSON.parse(pending) as {
    clientId: string;
    clientSecret: string;
    verifier: string;
    state: string;
    at: number;
  };
  if (c.req.query("state") !== p.state || Date.now() - p.at > 15 * 60_000)
    return c.redirect(
      toSettings("error", "That approval does not match or is too old. Start again."),
      303,
    );
  const t = await tokenRequest(p, {
    grant_type: "authorization_code",
    code: c.req.query("code") ?? "",
    redirect_uri: X_CALLBACK,
    code_verifier: p.verifier,
  });
  await dropSecret(c.env, "x_oauth_pending");
  if (!t.ok) return c.redirect(toSettings("error", `X: ${t.reason}`), 303);
  const who = await whoAmI({ bearer: t.access });
  const handle = who.ok ? `@${who.handle}` : "connected";
  const saved = await putSecret(
    c.env,
    "x_oauth2",
    JSON.stringify({
      clientId: p.clientId,
      clientSecret: p.clientSecret,
      access: t.access,
      refresh: t.refresh,
      expires: t.expires,
    }),
    handle,
  );
  if (saved.ok) await dropSecret(c.env, "x_keys");
  return c.redirect(
    saved.ok
      ? toSettings("done", `X is connected${who.ok ? ` as @${who.handle}` : ""}.`)
      : toSettings("error", saved.reason),
    303,
  );
});

// Google Analytics (2026-12-17, site/traffic.ts): approve read-only
// Analytics access with the Google app kept for YouTube, through the same
// callback (the one address registered on the app), then choose the property.
const toTraffic = (kind: "done" | "error", msg: string) =>
  `/admin/settings?${kind}=${encodeURIComponent(msg)}#traffic`;
app.post("/admin/ga/start", async (c) => {
  const kept = (await getSecret(c.env, "youtube_oauth")).value;
  if (!kept)
    return c.redirect(
      toTraffic("error", "Connect YouTube first: Analytics uses the same Google app."),
      303,
    );
  const m = JSON.parse(kept) as { clientId: string; clientSecret: string };
  const state = crypto.randomUUID().replace(/-/g, "");
  const saved = await putSecret(
    c.env,
    "youtube_oauth_pending",
    JSON.stringify({
      clientId: m.clientId,
      clientSecret: m.clientSecret,
      state,
      at: Date.now(),
      slot: "ga",
    }),
    "pending",
  );
  if (!saved.ok) return c.redirect(toTraffic("error", saved.reason), 303);
  const { gaAuthorizeUrl } = await import("../../site/traffic");
  const { YT_CALLBACK } = await import("../../clips/youtube");
  return c.redirect(gaAuthorizeUrl({ clientId: m.clientId, state, callback: YT_CALLBACK }), 303);
});

/** Finishes an Analytics approval; the address to send the author to. */
async function gaCallback(
  env: Env,
  query: (k: string) => string | undefined,
  p: { clientId: string; clientSecret: string; state: string; at: number },
): Promise<string> {
  const tr = await import("../../site/traffic");
  const yt = await import("../../clips/youtube");
  if (query("state") !== p.state || Date.now() - p.at > 15 * 60_000)
    return toTraffic("error", "That approval does not match or is too old. Start again.");
  const t = await yt.tokenRequest(p, {
    grant_type: "authorization_code",
    code: query("code") ?? "",
    redirect_uri: yt.YT_CALLBACK,
  });
  await dropSecret(env, "youtube_oauth_pending");
  if (!t.ok) return toTraffic("error", `Google Analytics: ${t.reason}`);
  if (!t.refresh)
    return toTraffic(
      "error",
      "Google gave no refresh token. Remove the app's access in your Google account (Security, Third-party access) and connect again.",
    );
  if (t.scope && !t.scope.includes("analytics.readonly"))
    return toTraffic(
      "error",
      "Google did not grant Analytics access. Tick the box on Google's screen.",
    );
  const listed = await tr.listProperties(t.access);
  const properties = listed.ok ? listed.properties : [];
  const pick = tr.pickProperty(properties);
  const sc = await import("../../site/search-console");
  const sites = t.scope?.includes("auth/webmasters") ? await sc.listSites(t.access) : null;
  const scSite = sites?.ok ? sc.pickSite(sites.sites) : null;
  const saved = await tr.saveGaKey(env, {
    clientId: p.clientId,
    clientSecret: p.clientSecret,
    access: t.access,
    refresh: t.refresh,
    expires: t.expires,
    properties,
    ...(t.scope ? { scope: t.scope } : {}),
    ...(pick ? { property: pick.id, propertyName: pick.name } : {}),
    ...(listed.ok ? {} : { listError: listed.reason }),
    ...(scSite ? { scSite: scSite.url } : {}),
    ...(sites && !sites.ok
      ? { scError: sites.reason }
      : sites?.ok && !scSite
        ? {
            scError:
              "That Google account sees no verified Search Console property for canopticon.com.",
          }
        : {}),
  });
  if (!saved.ok) return toTraffic("error", saved.reason ?? "Not saved.");
  if (!listed.ok) return toTraffic("error", listed.reason);
  if (!properties.length)
    return toTraffic(
      "error",
      "That Google account can read no Analytics property. Connect again and pick the account that owns canopticon.com's.",
    );
  return pick
    ? `/admin/traffic?done=${encodeURIComponent(`Google Analytics is connected: ${pick.name}.`)}`
    : toTraffic("done", "Connected. Choose which property is canopticon.com's.");
}

// Look for the account's properties again (2026-12-17: the author connected
// before switching on the Admin API, and the list came back empty).
app.post("/admin/ga/look", async (c) => {
  const tr = await import("../../site/traffic");
  const a = await tr.gaAccess(c.env);
  if (!a.ok) return c.redirect(toTraffic("error", a.reason), 303);
  const listed = await tr.listProperties(a.access);
  const fresh = (await tr.gaKey(c.env)) ?? a.key;
  if (!listed.ok) {
    await tr.saveGaKey(c.env, { ...fresh, listError: listed.reason });
    return c.redirect(toTraffic("error", listed.reason), 303);
  }
  const pick = tr.pickProperty(listed.properties);
  const { listError: _e, ...rest } = fresh;
  await tr.saveGaKey(c.env, {
    ...rest,
    properties: listed.properties,
    ...(pick && !fresh.property ? { property: pick.id, propertyName: pick.name } : {}),
  });
  if (!listed.properties.length)
    return c.redirect(
      toTraffic(
        "error",
        "Google answered, and this account can read no Analytics property. Connect with the account that owns canopticon.com's.",
      ),
      303,
    );
  return c.redirect(
    pick
      ? `/admin/traffic?done=${encodeURIComponent(`Reading ${pick.name}.`)}`
      : toTraffic("done", "Found them. Choose which property is canopticon.com's."),
    303,
  );
});

app.post("/admin/ga/property", async (c) => {
  const tr = await import("../../site/traffic");
  const b = await c.req.parseBody();
  const want = String(b.property ?? "");
  const k = await tr.gaKey(c.env);
  if (!k) return c.redirect(toTraffic("error", "Connect Google Analytics first."), 303);
  const a = await tr.gaAccess(c.env);
  const listed = a.ok ? await tr.listProperties(a.access) : null;
  const properties = listed?.ok ? listed.properties : (k.properties ?? []);
  const p = properties.find((x) => x.id === want);
  if (!p) return c.redirect(toTraffic("error", "That property is not on the list."), 303);
  const fresh = (await tr.gaKey(c.env)) ?? k;
  await tr.saveGaKey(c.env, { ...fresh, properties, property: p.id, propertyName: p.name });
  return c.redirect(`/admin/traffic?done=${encodeURIComponent(`Reading ${p.name}.`)}`, 303);
});

// Fact-checks (2026-12-17, clips/factcheck.ts): the key, looking a clip up
// again, and showing or dismissing one check.
app.post("/admin/factcheck/key", async (c) => {
  const b = await c.req.parseBody();
  const key = String(b.key ?? "").trim();
  const back = (kind: "done" | "error", msg: string) =>
    `/admin/settings?${kind}=${encodeURIComponent(msg)}#set-factcheck`;
  if (!key) return c.redirect(back("error", "Paste the key."), 303);
  const fc = await import("../../clips/factcheck");
  const t = await fc.testKey(key);
  if (!t.ok) return c.redirect(back("error", t.reason), 303);
  const saved = await putSecret(c.env, fc.FC_SECRET, key, `…${key.slice(-4)}`);
  return c.redirect(
    saved.ok
      ? back("done", "Fact-checks are connected. New clips are looked up at the next check.")
      : back("error", saved.reason),
    303,
  );
});
// What is behind a clip (2026-12-26, clips/record.ts): look it up, put it on
// the clip's page, take it off.
app.post("/admin/clips/record/:act{make|show|hide|leave}", async (c) => {
  const { id, body } = await idOf(c);
  const act = c.req.param("act");
  if (!id) return c.redirect("/admin/clips?error=No%20clip.", 303);
  let msg = "Looking it up in the background.";
  if (act === "make")
    await enqueue(c.env, "record", id, "Looking up what is behind a clip", {
      page: `/admin/clips/${id}`,
    });
  else if (act === "leave") {
    await (await import("../../clips/record")).leaveRecord(c.env, id);
    msg = "Left off the clip's page.";
  } else {
    await (await import("../../clips/record")).showRecord(c.env, id, act === "show");
    msg = act === "show" ? "It is on the clip's page." : "Taken off the clip's page.";
  }
  // Read and put up from its own page: on to the next one to read.
  const then = String(body.then ?? "");
  if (act === "show" && /^[a-f0-9]{16}$/.test(then))
    return c.redirect(
      `/admin/clips/${then}/preview?done=${encodeURIComponent("The last one is on the site.")}`,
      303,
    );
  return c.redirect(`/admin/clips/${id}?done=${encodeURIComponent(msg)}#record`, 303);
});
app.post("/admin/factcheck/look", async (c) => {
  const { id } = await idOf(c);
  const r = id ? await (await import("../../clips/data")).clipById(c.env, id) : null;
  if (!r) return c.redirect("/admin/clips?error=No%20clip.", 303);
  const fc = await import("../../clips/factcheck");
  const res = await fc.lookClip(c.env, {
    id: r.id,
    speaker: r.speaker,
    text: r.text,
    headline: r.headline ?? null,
    dek: r.dek ?? null,
    story: r.story ?? null,
  });
  const msg = res.ok
    ? res.found
      ? `Found ${res.found} published fact-check${res.found === 1 ? "" : "s"} to look at.`
      : "No published fact-check matches this clip."
    : res.reason;
  return c.redirect(
    `/admin/clips/${r.id}?${res.ok ? "done" : "error"}=${encodeURIComponent(msg)}#fc`,
    303,
  );
});
app.post("/admin/factcheck/set", async (c) => {
  const { id, body } = await idOf(c);
  const url = String(body.url ?? "");
  const to = String(body.to ?? "");
  if (!id || !url || !["shown", "found", "dismissed"].includes(to))
    return c.redirect("/admin/clips?error=Nothing%20to%20change.", 303);
  const fc = await import("../../clips/factcheck");
  await fc.setStatus(c.env, id, url, to as "shown" | "found" | "dismissed");
  const msg =
    to === "shown"
      ? "Shown on the clip's page."
      : to === "dismissed"
        ? "Dismissed."
        : "Taken off the clip's page.";
  return c.redirect(`/admin/clips/${id}?done=${encodeURIComponent(msg)}#fc`, 303);
});

// Search Console (2026-12-17, site/search-console.ts): look for the
// property again, send a sitemap, check one page.
const toSearch = (kind: "done" | "error", msg: string) =>
  `/admin/traffic?${kind}=${encodeURIComponent(msg)}#search`;
app.post("/admin/sc/look", async (c) => {
  const sc = await import("../../site/search-console");
  const r = await sc.findSite(c.env);
  const back = c.req.query("back") === "settings" ? toTraffic : toSearch;
  if (!r.ok) return c.redirect(back("error", r.reason), 303);
  return c.redirect(
    r.site
      ? back("done", `Search Console: reading ${r.site.url}.`)
      : back(
          "error",
          r.sites.length
            ? "That account sees Search Console properties, but none for canopticon.com it has verified."
            : "That Google account has no Search Console property. Add canopticon.com in Search Console with it, then look again.",
        ),
    303,
  );
});
// Google Trends (2026-12-18, clips/trends.ts): read Canada's searches now.
app.post("/admin/trends/read", async (c) => {
  const t = await import("../../clips/trends");
  const lines = await t.readTrends(c.env, fetch, { force: true });
  const line = lines[0] ?? "Google Trends is not approved yet: press Reconnect Google.";
  const bad = !lines.length || /^Google Trends: (?!\d)/.test(line);
  const to = (k: "done" | "error", m: string) =>
    c.req.query("back") === "youtube"
      ? `/admin/clips/youtube?${k}=${encodeURIComponent(m)}#searches`
      : toTraffic(k, m);
  return c.redirect(to(bad ? "error" : "done", line), 303);
});
app.post("/admin/sc/sitemap", async (c) => {
  const sc = await import("../../site/search-console");
  const b = await c.req.parseBody();
  const name = String(b.name ?? "");
  const r = await sc.submitSitemap(c.env, name);
  return c.redirect(
    r.ok ? toSearch("done", `Sent ${name} to Google.`) : toSearch("error", r.reason),
    303,
  );
});
app.post("/admin/sc/inspect", async (c) => {
  const sc = await import("../../site/search-console");
  const b = await c.req.parseBody();
  const url = sc.inspectUrlOf(String(b.url ?? ""));
  if (!url) return c.redirect(toSearch("error", "Type a canopticon.com address or path."), 303);
  const r = await sc.inspectUrl(c.env, url);
  return c.redirect(
    r.ok ? toSearch("done", sc.inspectionWords(r.result)) : toSearch("error", r.reason),
    303,
  );
});

// Direct YouTube uploads (2026-12-11, clips/youtube.ts): keep the Google
// OAuth client with a one-time state, send the author to Google to approve,
// keep the tokens.
app.post("/admin/clips/youtube/start", async (c) => {
  const b = await c.req.parseBody();
  // A second channel (2026-12-12) uses the main channel's Google app: no
  // keys to paste, only the channel to pick at Google.
  // Reconnect (2026-12-15): approve again with the Google app already kept,
  // so a key can take a new permission (YouTube Analytics) without pasting.
  const again = String(b.reconnect ?? "");
  // The Kino Casino channel (2026-12-20, kino.ts): a third, the same way.
  const slot =
    String(b.kino ?? "") === "1" || again === "3"
      ? 3
      : String(b.second ?? "") === "1" || again === "2"
        ? 2
        : 1;
  let clientId = String(b.clientId ?? "").trim();
  let clientSecret = String(b.clientSecret ?? "").trim();
  if (again === "1" || again === "2" || again === "3") {
    const kept = (await getSecret(c.env, "youtube_oauth")).value;
    if (!kept) return c.redirect(toSettings("error", "Connect YouTube first."), 303);
    const m = JSON.parse(kept) as { clientId: string; clientSecret: string };
    clientId = m.clientId;
    clientSecret = m.clientSecret;
  } else if (slot === 2 || slot === 3) {
    const main = (await getSecret(c.env, "youtube_oauth")).value;
    if (!main)
      return c.redirect(toSettings("error", "Connect the main YouTube channel first."), 303);
    const m = JSON.parse(main) as { clientId: string; clientSecret: string };
    clientId = m.clientId;
    clientSecret = m.clientSecret;
  }
  if (!clientId || !clientSecret)
    return c.redirect(
      toSettings("error", "Both the Client ID and the Client secret are needed."),
      303,
    );
  const state = crypto.randomUUID().replace(/-/g, "");
  const saved = await putSecret(
    c.env,
    "youtube_oauth_pending",
    JSON.stringify({ clientId, clientSecret, state, at: Date.now(), slot }),
    "pending",
  );
  if (!saved.ok) return c.redirect(toSettings("error", saved.reason), 303);
  const { authorizeUrl: ytAuthorize } = await import("../../clips/youtube");
  return c.redirect(ytAuthorize({ clientId, state }), 303);
});

app.get("/admin/clips/youtube/callback", async (c) => {
  const yt = await import("../../clips/youtube");
  if (c.req.query("error"))
    return c.redirect(toSettings("error", `Google said: ${c.req.query("error")}`), 303);
  const pending = (await getSecret(c.env, "youtube_oauth_pending")).value;
  if (!pending) return c.redirect(toSettings("error", "Start again from Connect YouTube."), 303);
  const p = JSON.parse(pending) as {
    clientId: string;
    clientSecret: string;
    state: string;
    at: number;
    slot?: number | string;
  };
  if (p.slot === "ga") return c.redirect(await gaCallback(c.env, (k) => c.req.query(k), p), 303);
  const slot: 1 | 2 | 3 = p.slot === 3 ? 3 : p.slot === 2 ? 2 : 1;
  if (c.req.query("state") !== p.state || Date.now() - p.at > 15 * 60_000)
    return c.redirect(
      toSettings("error", "That approval does not match or is too old. Start again."),
      303,
    );
  const t = await yt.tokenRequest(p, {
    grant_type: "authorization_code",
    code: c.req.query("code") ?? "",
    redirect_uri: yt.YT_CALLBACK,
  });
  await dropSecret(c.env, "youtube_oauth_pending");
  if (!t.ok) return c.redirect(toSettings("error", `YouTube: ${t.reason}`), 303);
  if (!t.refresh)
    return c.redirect(
      toSettings(
        "error",
        "Google gave no refresh token. Remove the app's access in your Google account (Security, Third-party access) and connect again.",
      ),
      303,
    );
  const info = await yt.channelInfo(t.access);
  const name = info?.title ?? "connected";
  // Each key belongs to the one channel picked at Google; they must differ.
  for (const o of ([1, 2, 3] as const).filter((x) => x !== slot)) {
    const other = await yt.youtubeAccess(c.env, fetch, o);
    if (info && other.ok && (await yt.channelInfo(other.access))?.id === info.id)
      return c.redirect(
        toSettings(
          "error",
          `That is ${name}, already connected as the ${o === 1 ? "main" : o === 2 ? "second" : "Kino Casino"} channel. Press Connect again and pick the other channel on Google's screen.`,
        ),
        303,
      );
  }
  const saved = await putSecret(
    c.env,
    yt.secretOf(slot),
    JSON.stringify({
      clientId: p.clientId,
      clientSecret: p.clientSecret,
      access: t.access,
      refresh: t.refresh,
      expires: t.expires,
      channel: name,
      ...(info ? { channelId: info.id } : {}),
      ...(t.scope ? { scopes: t.scope, analytics: t.scope.includes("yt-analytics") } : {}),
    }),
    name,
  );
  return c.redirect(
    saved.ok
      ? toSettings(
          "done",
          slot === 3
            ? `The Kino Casino channel is connected: ${name}. Kino Casino's clips go there, and nothing else.`
            : slot === 2
              ? `The second YouTube channel is connected: ${name}. Clips scored 5 or 6 go there.`
              : `YouTube is connected: ${name}.`,
        )
      : toSettings("error", saved.reason),
    303,
  );
});

// Upload one clip to YouTube in the background. form=short|video, or chosen
// by the clip (a vertical of three minutes or less is a Short).
app.post("/admin/clips/youtube/send", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect("/admin/clips?error=No%20clip.", 303);
  const form = String(body.form ?? c.req.query("form") ?? "");
  const channel =
    String(body.channel ?? "") === "3" ? 3 : String(body.channel ?? "") === "2" ? 2 : 1;
  const { youtubeConnected } = await import("../../clips/youtube");
  if (!(await youtubeConnected(c.env, channel)))
    return c.redirect(toSettings("error", "Connect YouTube first."), 303);
  // A hand upload is never held by the channel's pace or day (2026-12-17,
  // the author: a button pressed by hand overrides autopilot's limits). It
  // still counts, so autopilot waits after it.
  const what = form === "short" ? "the vertical" : form === "video" ? "the horizontal" : "a clip";
  await enqueue(
    c.env,
    "youtube",
    id,
    channel === 3
      ? `Uploading ${what} to the Kino Casino channel`
      : channel === 2
        ? `Uploading ${what} to the second YouTube channel`
        : `Uploading ${what} to YouTube`,
    {
      args: { channel, ...(form === "short" || form === "video" ? { form } : {}) },
      page: `/admin/clips/${id}`,
    },
  );
  const msg =
    channel === 3
      ? `Uploading ${what} to the Kino Casino channel in the background.`
      : channel === 2
        ? `Uploading ${what} to the second YouTube channel in the background.`
        : `Uploading ${what} to YouTube in the background.`;
  return c.redirect(after(body, id, "done", msg), 303);
});

// The home downloader (2026-12-11): make its key, then Settings shows the
// install line once.
app.post("/admin/fetcher/setup", async (c) => {
  const { newFetcherToken } = await import("../../clips/homefetch");
  await newFetcherToken(c.env);
  return c.redirect("/admin/settings?setup=1#set-fetcher", 303);
});

// More networks (2026-12-11, clips/social.ts): connect one by OAuth (its
// app's ID and secret kept with a one-time state), switch autopilot on or
// off for it, post one clip to it in the background.
app.post("/admin/social/:net/start", async (c) => {
  const s = await import("../../clips/social");
  const net = c.req.param("net");
  if (!s.isNetwork(net) || s.networkInfo(net).connect !== "oauth")
    return c.redirect(toSettings("error", "No such network."), 303);
  const b = await c.req.parseBody();
  const clientId = String(b.clientId ?? "").trim();
  const clientSecret = String(b.clientSecret ?? "").trim();
  if (!clientId || !clientSecret)
    return c.redirect(toSettings("error", "Both the app ID and the secret are needed."), 303);
  const state = crypto.randomUUID().replace(/-/g, "");
  const saved = await putSecret(
    c.env,
    `social_pending_${net}`,
    JSON.stringify({ clientId, clientSecret, state, at: Date.now() }),
    "pending",
  );
  if (!saved.ok) return c.redirect(toSettings("error", saved.reason), 303);
  return c.redirect(s.authorizeUrl(net, clientId, state), 303);
});

app.get("/admin/social/:net/callback", async (c) => {
  const s = await import("../../clips/social");
  const net = c.req.param("net");
  if (!s.isNetwork(net)) return c.redirect(toSettings("error", "No such network."), 303);
  const name = s.networkInfo(net).name;
  if (c.req.query("error"))
    return c.redirect(
      toSettings(
        "error",
        `${name} said: ${c.req.query("error_description") ?? c.req.query("error_reason") ?? c.req.query("error")}`,
      ),
      303,
    );
  const pending = (await getSecret(c.env, `social_pending_${net}`)).value;
  if (!pending) return c.redirect(toSettings("error", `Start again from Connect ${name}.`), 303);
  const p = JSON.parse(pending) as {
    clientId: string;
    clientSecret: string;
    state: string;
    at: number;
  };
  if (c.req.query("state") !== p.state || Date.now() - p.at > 15 * 60_000)
    return c.redirect(
      toSettings("error", "That approval does not match or is too old. Start again."),
      303,
    );
  const done = await s.finishConnect(net, p, (c.req.query("code") ?? "").replace(/#_$/, ""));
  await dropSecret(c.env, `social_pending_${net}`);
  if (!done.ok) return c.redirect(toSettings("error", done.reason), 303);
  const saved = await s.saveSocial(c.env, net, done.keys);
  return c.redirect(
    saved.ok
      ? toSettings("done", `${name} is connected: ${done.keys.name}.`)
      : toSettings("error", saved.reason),
    303,
  );
});

app.post("/admin/social/:net/auto", async (c) => {
  const s = await import("../../clips/social");
  const net = c.req.param("net");
  if (!s.isNetwork(net)) return c.redirect(toSettings("error", "No such network."), 303);
  const body = await c.req.parseBody();
  const on = String(body.on ?? "") === "1";
  await s.setAuto(c.env, net, on);
  const msg = `${s.networkInfo(net).name}: autopilot ${on ? "posts here too" : "leaves it to you"}.`;
  // From the Clips page's network tiles (2026-12-12), back there.
  if (String(body.back ?? "") === "clips")
    return c.redirect(`/admin/clips/posting?done=${encodeURIComponent(msg)}#nets`, 303);
  return c.redirect(toSettings("done", msg), 303);
});

app.post("/admin/social/:net/drop", async (c) => {
  const s = await import("../../clips/social");
  const net = c.req.param("net");
  if (s.isNetwork(net)) await dropSecret(c.env, `social_${net}`);
  return c.redirect(toSettings("done", "Removed."), 303);
});

app.post("/admin/clips/social/send", async (c) => {
  const { id, body } = await idOf(c);
  const s = await import("../../clips/social");
  const net = String(body.net ?? "");
  if (!id || !s.isNetwork(net)) return c.redirect("/admin/clips?error=No%20such%20network.", 303);
  await enqueue(c.env, "social", `${id}:${net}`, `Posting a clip to ${s.networkInfo(net).name}`, {
    page: `/admin/clips/${id}`,
  });
  return c.redirect(
    after(body, id, "done", `Posting to ${s.networkInfo(net).name} in the background.`),
    303,
  );
});

app.post("/admin/clips/keys/drop", async (c) => {
  const b = await c.req.parseBody();
  const name = String(b.name ?? "");
  if (name === "x_keys") {
    // Disconnecting X drops both ways in.
    await dropSecret(c.env, "x_keys");
    await dropSecret(c.env, "x_oauth2");
  } else if (
    name === "apify_token" ||
    name === "buffer_token" ||
    name === "youtube_oauth" ||
    name === "youtube2_oauth" ||
    name === "ga_oauth" ||
    name === "factcheck_key"
  )
    await dropSecret(c.env, name);
  return c.redirect(toSettings("done", "Removed."), 303);
});

export default app;
