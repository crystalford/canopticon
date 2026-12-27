// Claude at the editing desk (2026-12-26, the author: "I want this to be like
// an AI editor. So we can connect via MCP or connect via here, like a Claude
// session"). A private MCP server at /mcp/desk/<token>, added to Claude as a
// custom connector, for the videos he is putting together (stack.ts): it finds
// clips, reads what is said in them, puts clips and his lines in order, and has
// the video made. It has no tool that posts, publishes or deletes, and none
// that reaches anything else in Admin. The address is the key: made on Make a
// video, kept encrypted, and turned off there.

import type { Env } from "../env";
import { MCP_VERSIONS } from "../site/mcp";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { clipCues, clipLength } from "./commentary";
import { clipById, clipHeadline } from "./data";
import { enqueue } from "./jobs";
import {
  clipsIn,
  clipsToAdd,
  factsFor,
  heardWords,
  newStack,
  planOf,
  saveStack,
  stackById,
  stackTakes,
  stacks,
  startFromStory,
  storiesToMake,
} from "./stack";

const SITE = "https://canopticon.com";
const KEY = "desk_token";

export async function newDeskToken(env: Env): Promise<string> {
  const token = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const saved = await putSecret(env, KEY, token, `…${token.slice(-4)}`);
  if (!saved.ok) throw new Error(saved.reason);
  return token;
}
export const dropDeskToken = (env: Env) => dropSecret(env, KEY);
export async function deskAddress(env: Env): Promise<string | null> {
  const t = (await getSecret(env, KEY).catch(() => null))?.value;
  return t ? `${SITE}/mcp/desk/${t}` : null;
}

/** Whether an address carries the token. Constant time over equal lengths. */
export async function deskAuthed(env: Env, got: string): Promise<boolean> {
  const want = (await getSecret(env, KEY).catch(() => null))?.value;
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

const PARTS_SCHEMA = {
  type: "array",
  description:
    "Every part, in order. A clip: {kind:'clip', clip:<clip id>, from, to} (seconds into the clip; leave both out for all of it). Chris: {kind:'you', say, look}. Keep the id of a part already there, so what he recorded for it stays with it.",
  items: {
    type: "object",
    properties: {
      id: {
        type: "string",
        description: "The part's id from read_video; leave out for a new one.",
      },
      kind: { type: "string", enum: ["clip", "you"] },
      clip: { type: "string" },
      from: { type: "number" },
      to: { type: "number" },
      say: {
        type: "string",
        description:
          "What Chris says there, in his words: he is answering the clip just played, so no scene-setting. Empty if he will just talk.",
      },
      look: {
        type: "string",
        enum: ["pause", "full", "over"],
        description:
          "What is seen while he talks. pause (the usual): the clip stopped, with him above or beside it. full: him alone. over: other footage under his voice.",
      },
      shots: {
        type: "array",
        description:
          "For over: the footage, in order. Left out, other clips of the story are used.",
        items: {
          type: "object",
          properties: { clip: { type: "string" }, at: { type: "number" } },
          required: ["clip"],
        },
      },
    },
    required: ["kind"],
  },
} as const;

const read = { readOnlyHint: true, openWorldHint: false };
const change = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const tool = (
  name: string,
  title: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[],
  annotations: Record<string, boolean>,
) => ({
  name,
  title,
  description,
  inputSchema: { type: "object", properties, required },
  annotations,
});
const ID = { type: "string", description: "The video's id." };

export const DESK_TOOLS = [
  tool(
    "list_videos",
    "List the videos being made",
    "Chris's videos being put together, newest first, and the stories with clips to start one from.",
    {},
    [],
    read,
  ),
  tool(
    "find_clips",
    "Find clips",
    "Find cut clips by words said in them, or list a story's clips. Give query or story.",
    { query: { type: "string" }, story: { type: "string" } },
    [],
    read,
  ),
  tool(
    "read_clip",
    "Read a clip",
    "Everything said in a clip, with the second each line starts, and the facts looked up behind it with their sources. Read a clip before cutting it or writing an answer to it.",
    { clip: { type: "string", description: "The clip's id." } },
    ["clip"],
    read,
  ),
  tool(
    "read_video",
    "Read a video",
    "One video: its parts in order, what each says, what Chris has recorded and what he actually said.",
    { video: ID },
    ["video"],
    read,
  ),
  tool(
    "start_video",
    "Start a video",
    "Start a new video, from parts you give or from a story's best clips.",
    { title: { type: "string" }, story: { type: "string" }, parts: PARTS_SCHEMA },
    [],
    change,
  ),
  tool(
    "change_video",
    "Change a video",
    "Change a video's title or its parts. Parts replaces the whole list, so send every part, in order.",
    { video: ID, title: { type: "string" }, parts: PARTS_SCHEMA },
    ["video"],
    change,
  ),
  tool(
    "make_video",
    "Make the video",
    "Put the video together as it stands, wide and tall. Parts he has not recorded are left out. It takes a few minutes and stays private; Chris puts it on the site or posts it himself.",
    { video: ID },
    ["video"],
    change,
  ),
];

const INSTRUCTIONS =
  "You are helping Chris Telford edit a video on Canopticon: clips of politicians and broadcasts, with him answering between them. Read a clip before you use it. Put the clips in the order that tells the story, cut each to the part that matters, and stop it where a point lands. Write his lines as he talks: plain, direct, answering what was just said, with no scene-setting, no hooks, no slogans and no 'it's not X, it's Y'. Use only facts from read_clip or that you have checked, hold every side to the same test, and show him the order and his lines before you have the video made. He records everything in one go from the video's page and does not need to read word for word. You cannot post or publish, and should not offer to.";

type Args = Record<string, unknown>;
const text = (t: string, isError = false) => ({
  content: [{ type: "text", text: t }],
  ...(isError ? { isError: true } : {}),
});
const recordAt = (id: string) => `${SITE}/admin/videos/${id}/record`;

async function videoText(env: Env, id: string): Promise<string | null> {
  const r = await stackById(env, id);
  if (!r) return null;
  const plan = planOf(r);
  const takes = stackTakes(r);
  const clips = await clipsIn(env, plan);
  const lines: string[] = [
    `# ${plan.title}`,
    `Video ${r.id}. Story: ${plan.story || "none"}. ${r.status === "done" ? "Made." : r.status === "failed" ? `Could not be made: ${r.error}` : r.status === "draft" ? "Not made yet." : "Being made."}`,
    `Page: ${SITE}/admin/videos/${r.id}. Where he records: ${recordAt(r.id)}`,
  ];
  for (const [i, p] of plan.parts.entries()) {
    if (p.kind === "clip") {
      const c = clips.get(p.clip);
      const said = c
        ? clipCues(c)
            .filter((q) => q.t1 > p.from && q.t0 < p.to)
            .map((q) => q.text.trim())
            .join(" ")
        : "";
      lines.push(
        `\n${i + 1}. CLIP (part ${p.id}, clip ${p.clip}, ${p.from} to ${p.to} s): ${c ? clipHeadline(c) : "gone"}\n   "${said}"`,
      );
      continue;
    }
    const t = takes.find((x) => x.part === p.id);
    const heard = t
      ? (await heardWords(env, r.id, t.rec))
          .filter((w) => w.start >= t.from - 0.02 && w.end <= t.to + 0.02)
          .map((w) => w.word.trim())
          .join(" ")
      : "";
    lines.push(
      `\n${i + 1}. CHRIS (part ${p.id}, look ${p.look}): ${p.say || "(he will just talk)"}\n   ${t ? `Recorded. He said: "${heard}"` : "Not recorded yet."}`,
    );
  }
  return lines.join("\n");
}

export async function callDesk(env: Env, name: string, a: Args) {
  const id = String(a.video ?? "");
  if (name === "list_videos") {
    const [rows, stories] = [await stacks(env), await storiesToMake(env)];
    return text(
      `Videos:\n${rows.map((r) => `- ${r.id}: ${planOf(r).title} (${r.status}, ${planOf(r).parts.length} parts)`).join("\n") || "none yet"}\n\nStories with clips:\n${stories.map((s) => `- ${s.story} (${s.n})`).join("\n") || "none"}`,
    );
  }
  if (name === "find_clips") {
    const q = String(a.query ?? "").trim();
    const story = String(a.story ?? "").trim();
    if (!q && !story) return text("Give words to look for, or a story.", true);
    const rows = await clipsToAdd(env, { title: "", story, parts: [], recs: [] }, q);
    return text(
      rows
        .map(
          (c) =>
            `- ${c.id}: ${clipHeadline(c)} (${c.day}, ${Math.round(clipLength(c))} s${c.story ? `, story: ${c.story}` : ""})`,
        )
        .join("\n") || "No clips.",
    );
  }
  if (name === "read_clip") {
    const c = await clipById(env, String(a.clip ?? ""));
    if (!c?.clip_key) return text("No such clip.", true);
    const facts = await factsFor(env, {
      id: "",
      kind: "clip",
      clip: c.id,
      from: 0,
      to: clipLength(c),
    });
    return text(
      `# ${clipHeadline(c)}\n${c.day}, ${clipLength(c).toFixed(1)} seconds. ${SITE}/clips/${c.id}\n\n${clipCues(
        c,
      )
        .map((q) => `${q.t0.toFixed(1)}  ${q.text.trim()}`)
        .join(
          "\n",
        )}${facts.length ? `\n\nLooked up:\n${facts.map((f) => `- ${f.text} (${f.source}${f.url ? `, ${f.url}` : ""})`).join("\n")}` : ""}`,
    );
  }
  if (name === "read_video") {
    const t = await videoText(env, id);
    return t ? text(t) : text("No such video.", true);
  }
  if (name === "start_video") {
    const story = String(a.story ?? "").trim();
    const made =
      story && !Array.isArray(a.parts)
        ? { ...(await startFromStory(env, story)), wrong: [] as string[] }
        : await newStack(env, { title: String(a.title ?? ""), story, parts: a.parts ?? [] });
    if (typeof a.title === "string" && a.title.trim())
      await saveStack(env, made.id, { title: a.title });
    return text(
      `${made.wrong.length ? `${made.wrong.join(" ")}\n\n` : ""}${await videoText(env, made.id)}`,
    );
  }
  if (name === "change_video") {
    const s = await saveStack(env, id, {
      ...(a.title !== undefined ? { title: a.title } : {}),
      ...(Array.isArray(a.parts) ? { parts: a.parts } : {}),
    });
    if (!s.ok) return text(s.wrong.join(" "), true);
    return text(
      `${s.wrong.length ? `${s.wrong.join(" ")}\n\n` : ""}${(await videoText(env, id)) ?? ""}`,
    );
  }
  if (name === "make_video") {
    if (!(await stackById(env, id))) return text("No such video.", true);
    const j = await enqueue(env, "commentary", id, "Making the video", {
      page: `/admin/videos/${id}`,
    });
    return text(
      `${j.already ? "It is being made already." : "Being made now, a few minutes."} It shows at ${SITE}/admin/videos/${id}, and stays private.`,
    );
  }
  return text(`Unknown tool ${name}.`, true);
}

interface Rpc {
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

/** One JSON-RPC message in, its answer out (null for a notification). */
export async function deskAnswer(env: Env, msg: Rpc): Promise<Record<string, unknown> | null> {
  const id = msg?.id ?? null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string) => ({
    jsonrpc: "2.0",
    id,
    error: { code, message },
  });
  if (!msg || typeof msg.method !== "string") return fail(-32600, "Invalid request");
  if (msg.id === undefined) return null;
  if (msg.method === "initialize") {
    const asked = String(msg.params?.protocolVersion ?? "");
    return ok({
      protocolVersion: MCP_VERSIONS.includes(asked) ? asked : MCP_VERSIONS[1],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "canopticon-desk", title: "Canopticon video desk", version: "1.0.0" },
      instructions: INSTRUCTIONS,
    });
  }
  if (msg.method === "ping") return ok({});
  if (msg.method === "tools/list") return ok({ tools: DESK_TOOLS });
  if (msg.method === "tools/call") {
    try {
      return ok(
        await callDesk(env, String(msg.params?.name ?? ""), (msg.params?.arguments ?? {}) as Args),
      );
    } catch (e) {
      return ok(text(`That did not work: ${(e as Error).message}`, true));
    }
  }
  return fail(-32601, `Method not found: ${msg.method}`);
}
