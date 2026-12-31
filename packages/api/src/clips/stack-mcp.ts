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
import { ANSWER_HOW, checkRests, fixWords, putAnswers, startAnswer, theirs } from "./answer";
import { clipCues, clipLength } from "./commentary";
import { clipById, clipHeadline } from "./data";
import { searchFootage } from "./library";
import { MUSIC, dateOf, outletOf } from "./montage-make";
import { type Show, showWords } from "./shows";
import {
  MARK_KINDS,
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

import { makeVideo, setVoices, turnChecks } from "./turns";
import { turnWords } from "./writer";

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

/** What a line shows, in words. */
const shown = (s: Show): string =>
  s.kind === "chart"
    ? `a chart, "${s.title}": ${s.items.map((i) => `${i.label} ${i.text}`).join(", ")}`
    : s.kind === "quote"
      ? `the words "${s.quote}", ${s.who}`
      : s.kind !== "picture"
        ? showWords(s)
        : `a picture${s.about ? `: ${s.about.slice(0, 120)}` : ""}`;

const PARTS_SCHEMA = {
  type: "array",
  description:
    "Every part, in order. A clip: {kind:'clip', clip:<clip id>, from, to} (seconds into the clip; leave both out for all of it). A short turn, a few seconds of somebody straight from any recording: {kind:'turn', src, from, to, who, words}, all from find_words; many in a row are a montage, with music. A date over footage between turns: {kind:'turn', src, from, to, card:{big, small}}, about 3.3 seconds. Chris: {kind:'you', say, look}. Keep the id of a part already there, so what he recorded for it stays with it; a turn already there needs only its id, kind and what changes.",
  items: {
    type: "object",
    properties: {
      id: {
        type: "string",
        description: "The part's id from read_video; leave out for a new one.",
      },
      kind: { type: "string", enum: ["clip", "turn", "you"] },
      clip: { type: "string" },
      from: { type: "number" },
      to: { type: "number" },
      src: { type: "string", description: "For a turn: the recording, from find_words." },
      who: {
        type: "array",
        description:
          'For a turn: who is talking and what they are, with the source ("Industry Minister. CPAC"). A second person answering inside it has t, the seconds in.',
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            role: { type: "string" },
            t: { type: "number" },
          },
          required: ["name"],
        },
      },
      words: {
        type: "string",
        description:
          "For a turn: exactly what is said, from its first word to its last. It is found in the sound, which sets where the turn starts and stops.",
      },
      when: {
        type: "string",
        description: "For a turn: the date on screen, when it is not the recording's own.",
      },
      card: {
        type: "object",
        properties: {
          big: { type: "string" },
          small: { type: "string" },
          black: { type: "boolean", description: "On black, with no footage behind it." },
        },
        required: ["big"],
      },
      over: {
        type: "array",
        description:
          "For a turn: pictures from other recordings while this voice goes on, showing what is being talked about. t is the second of the turn it comes in, s how long it stays (2 to 4 is usual), src and from the recording and its second.",
        items: {
          type: "object",
          properties: {
            t: { type: "number" },
            s: { type: "number" },
            src: { type: "string" },
            from: { type: "number" },
            tag: {
              type: "string",
              description:
                'What stands beside it on screen in place of the outlet\'s name. Give the year of any picture older than the story: "Stellantis, 2018".',
            },
          },
          required: ["t", "s", "src", "from"],
        },
      },
      peak: {
        type: "boolean",
        description: "For one turn in the video: the moment everything before it builds to.",
      },
      scene: {
        type: "boolean",
        description: "For a turn with nobody talking: a place and its own sound.",
      },
      figure: {
        type: "object",
        description:
          "For a turn, when the video follows a question: the answer changes here ({value:'2,000', label:'at least. Roshel’s plan'}).",
        properties: { value: { type: "string" }, label: { type: "string" } },
        required: ["value"],
      },
      say: {
        type: "string",
        description:
          "What Chris says there, in his words: he is answering the clip just played, so no scene-setting. Empty if he will just talk.",
      },
      look: {
        type: "string",
        enum: ["pause", "full", "over", "show"],
        description:
          "What is seen while he talks. pause (the usual): the clip stopped, with him above or beside it. full: him alone. over: other footage under his voice. show: a chart or somebody's words, given in `show`.",
      },
      show: {
        type: "object",
        description:
          "For show. A chart: {kind:'chart', title, items:[{label, value, text}], source}, up to six bars, text being the figure as it should read (\"$4.1 billion\"). Words: {kind:'quote', quote, who}, exactly as they were said or written, never put together or shortened, with who said them and when. A picture is put in by Chris on the line's own page and stays with the line.",
        properties: {
          kind: { type: "string", enum: ["chart", "quote"] },
          title: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                value: { type: "number" },
                text: { type: "string" },
              },
              required: ["label", "value", "text"],
            },
          },
          source: { type: "string" },
          quote: { type: "string" },
          who: { type: "string" },
        },
        required: ["kind"],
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
    "find_words",
    "Find words in any recording",
    'Find who said something, in every recording the site has heard, with the recording and the seconds, to use as short turns. A few plain words; a "phrase in quotes" must be exact.',
    { query: { type: "string" } },
    ["query"],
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
    "One video: its parts in order, what each says, what Chris has recorded and what he actually said. For one that answers somebody else's video, everything they say as numbered lines.",
    { video: ID },
    ["video"],
    read,
  ),
  tool(
    "start_video",
    "Start a video",
    "Start a new video: from parts you give, from a story's best clips, or, given a link, one that answers somebody else's TikTok or YouTube video. A linked video takes a few minutes to arrive; read_video says when it is ready.",
    {
      title: { type: "string" },
      story: { type: "string" },
      link: { type: "string", description: "The full address of a TikTok or YouTube video." },
      parts: PARTS_SCHEMA,
    },
    [],
    change,
  ),
  tool(
    "change_video",
    "Change a video",
    "Change a video's title, its parts, or what runs all the way through its turns. Parts replaces the whole list, so send every part, in order.",
    {
      video: ID,
      title: { type: "string" },
      parts: PARTS_SCHEMA,
      turns: {
        type: "object",
        description: "What runs through the turns.",
        properties: {
          ask: { type: "string", description: "The question they follow, kept in the corner." },
          line: {
            type: "boolean",
            description: "A line across the top that moves through the dates.",
          },
          music: {
            type: "string",
            enum: [...MUSIC],
            description:
              "dark climbs from almost nothing to the turn marked peak, stops just before it, and lands on it.",
          },
          film: {
            type: "boolean",
            description:
              "Made like a film: wide bars, film colour, grain, plain cuts, and each new voice heard before it is seen.",
          },
          zero: {
            type: "object",
            description:
              'Counts down to a day in the corner: {day:"2026-12-28", what:"the strike"} reads "10 days before the strike".',
            properties: { day: { type: "string" }, what: { type: "string" } },
            required: ["day"],
          },
        },
      },
    },
    ["video"],
    change,
  ),
  tool(
    "answer_lines",
    "Answer someone's video line by line",
    "In a video that answers somebody else's: what is wrong with each line worth stopping on, and what Chris says back. Read every numbered line first (read_video), then look up what the answers turn on, at the original source. Each answer names the lines that must play for it to be fair to the speaker. An answer on lines he has already answered replaces it, unless he has recorded that one.",
    {
      video: ID,
      answers: {
        type: "array",
        items: {
          type: "object",
          properties: {
            first: { type: "integer", description: "The first line that plays." },
            last: { type: "integer", description: "The last line that plays." },
            kind: {
              type: "string",
              enum: [...MARK_KINDS],
              description:
                "claim: checkable, and wrong or not shown. leap: the steps between are missing. fallacy: a known error in reasoning. loaded: exaggeration, a guess as a certainty, a verdict before evidence, an insult, a frame.",
            },
            name: {
              type: "string",
              description:
                "What is wrong, in one to four ordinary words; it stands on the screen while he talks. Slippery slope, Contradicts herself.",
            },
            say: { type: "string", description: "What Chris says back, 40 to 120 words." },
            back: {
              type: "string",
              description: "The strongest reply the speaker could make, for Chris alone.",
            },
            rests: {
              type: "array",
              description: "What it rests on. Each quotation is looked for on its page.",
              items: {
                type: "object",
                properties: {
                  quote: { type: "string", description: "The words on the page, exactly." },
                  title: { type: "string" },
                  url: { type: "string" },
                },
                required: ["quote", "title", "url"],
              },
            },
          },
          required: ["first", "last", "kind", "name", "say", "back"],
        },
      },
      close: { type: "string", description: "What he says at the end, 60 to 130 words." },
      words: {
        type: "array",
        description:
          "Lines the machine plainly misheard (a name, a bill's number), put right. Never reword what they said.",
        items: {
          type: "object",
          properties: { line: { type: "integer" }, text: { type: "string" } },
          required: ["line", "text"],
        },
      },
      point: { type: "string", description: "The one thing his video shows about theirs." },
      play: {
        type: "string",
        enum: ["answered", "all"],
        description: "Play only the lines he answers (the usual), or the whole video.",
      },
      afresh: {
        type: "boolean",
        description: "True to replace every answer he has not recorded.",
      },
    },
    ["video", "answers"],
    change,
  ),
  tool(
    "make_short",
    "Make the Short version",
    "For a finished video over three minutes made of short turns: its Short, about 2:30, as a video of its own, for YouTube Shorts. Give the turns to keep, by their part ids from read_video: what opens it, the turn it builds to, how it ends, and what the point needs in between. Never keep an answer without what it answers. Left out, they are picked by rule. Doing it again changes the Short there is.",
    { video: ID, keep: { type: "array", items: { type: "string" } } },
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
  "You are helping Chris Telford edit a video on Canopticon: clips of politicians and broadcasts, with him answering between them. Read a clip before you use it. Put the clips in the order that tells the story, cut each to the part that matters, and stop it where a point lands. Write his lines as he talks: plain, direct, answering what was just said, with no scene-setting, no hooks, no slogans and no 'it's not X, it's Y'. Use only facts from read_clip or that you have checked, hold every side to the same test, and show him the order and his lines before you have the video made. For many voices on one question, use find_words and short turns: change speaker every turn, cut each before it is explained (under 10 seconds), never one person twice in a row or the same point twice, keep what each person meant, and put a date card where the time jumps. To make it move like a film, turn film on with the dark music, mark one turn as the peak, let turns differ in length and get shorter on the way to it, put pictures of what is being talked about over the longer ones, and leave something quiet after it. Open on somebody talking: no title card, and never a question on one. Whoever is talking should be seen, so put footage over the wide view of a room. The ends of every turn are checked against the sound when the video is made, and the line that comes back says which turn may still lose a word: look at that turn before you tell him it is done. He records everything in one go from the video's page and does not need to read word for word. You cannot post or publish, and should not offer to. When he wants to answer somebody else's video, start_video with its link, and use answer_lines.";
const HOW = `${INSTRUCTIONS}\n\n${ANSWER_HOW}`;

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
  if (plan.on) {
    const { settle } = await import("./answer");
    await settle(env, id);
    const on = planOf((await stackById(env, id)) ?? r).on ?? plan.on;
    const t = await theirs(env, plan);
    lines.push(
      `It answers a video by ${on.who || "someone else"}: ${on.link}`,
      t
        ? `\nWHAT THEY SAY (number, second, words)\n${t.said.map((s, i) => `${i + 1}. (${s.t0.toFixed(0)}) ${s.text}`).join("\n")}\n\nTHE VIDEO AS IT STANDS`
        : on.state === "failed"
          ? `Their video could not be made ready: ${on.line ?? "it did not come"}.`
          : on.state === "long"
            ? "Their video is over 20 minutes. Chris chooses the part to answer on its page."
            : "Their video is still being fetched and written down. Look again in a few minutes.",
    );
  }
  const looks = turnChecks(plan);
  if (plan.mt)
    lines.push(
      `Through the turns: ${plan.mt.ask ? `the question "${plan.mt.ask}"` : "no question"}, music ${plan.mt.music}, ${plan.mt.line ? "with" : "without"} the date line${plan.mt.film ? ", film look" : ""}${plan.mt.zero ? `, counting down to ${plan.mt.zero.day} (${plan.mt.zero.what})` : ""}.`,
    );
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
    if (p.kind === "turn") {
      const s = p.shot;
      lines.push(
        `\n${i + 1}. TURN (part ${p.id}, ${dateOf(s) || "no date"}, ${(s.to - s.from).toFixed(1)} s, recording ${s.src} ${s.from} to ${s.to}${s.peak ? ", the peak" : ""}${s.scene ? ", a place" : ""}${s.over?.length ? `, ${s.over.length} pictures over it` : ""}): ${turnWords(p)}${looks
          .filter((c) => c.shot === p.id)
          .map((c) => `\n   LOOK: ${c.line}`)
          .join("")}`,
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
      `\n${i + 1}. CHRIS (part ${p.id}, look ${p.look}${p.look === "show" ? ` (${p.show ? shown(p.show) : "nothing chosen yet"})` : ""}${p.mark ? `, on screen: ${p.mark.name || "nothing yet"}` : p.last ? ", his last word" : ""}): ${p.say || "(he will just talk)"}\n   ${t ? `Recorded. He said: "${heard}"` : "Not recorded yet."}`,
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
  if (name === "find_words") {
    const hits = await searchFootage(env, String(a.query ?? ""), 30);
    return text(
      hits
        .map(
          (h) =>
            `- ${h.speaker || "Someone"} (${outletOf(h.source)}, ${h.day}): "${h.text}"\n  src ${h.source_id}, from ${h.t}, to ${h.t_end}`,
        )
        .join("\n") || "Nobody was heard saying those words. Try fewer of them.",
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
    if (typeof a.link === "string" && a.link.trim()) {
      const s = await startAnswer(env, a.link);
      if (!s.ok || !s.id) return text(s.line, true);
      return text(`${s.line}\n\n${await videoText(env, s.id)}`);
    }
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
    if (a.turns && typeof a.turns === "object")
      await setVoices(env, id, a.turns as Record<string, unknown>);
    return text(
      `${s.wrong.length ? `${s.wrong.join(" ")}\n\n` : ""}${(await videoText(env, id)) ?? ""}`,
    );
  }
  if (name === "answer_lines") {
    const raw = (Array.isArray(a.answers) ? a.answers : []).slice(0, 16) as Array<
      Record<string, unknown>
    >;
    for (const w of (Array.isArray(a.words) ? a.words : []).slice(0, 20) as Array<
      Record<string, unknown>
    >)
      await fixWords(env, id, Number(w.line), String(w.text ?? ""));
    const answers = await Promise.all(
      raw.map(async (x) => ({
        ...x,
        first: Number(x.first),
        last: Number(x.last),
        rests: await checkRests(env, x.rests),
      })),
    );
    const p = await putAnswers(env, id, answers, {
      afresh: a.afresh === true,
      ...(a.play === "all" || a.play === "answered" ? { play: a.play } : {}),
      ...(typeof a.close === "string" ? { close: a.close } : {}),
      ...(typeof a.point === "string" ? { point: a.point } : {}),
    });
    if (!p.ok) return text(p.line, true);
    const lost = answers.flatMap((x) => x.rests.filter((q) => q.unread).map((q) => q.url));
    return text(
      `${p.line}${p.wrong.length ? ` ${p.wrong.join(" ")}` : ""}${lost.length ? ` These pages do not have the words quoted, so check them: ${lost.join(", ")}.` : ""}\n\n${await videoText(env, id)}`,
    );
  }
  if (name === "make_short") {
    const { makeShort } = await import("./short-version");
    const m = await makeShort(env, id, Array.isArray(a.keep) ? a.keep.map(String) : undefined);
    return m.ok ? text(`${m.line}\n\n${await videoText(env, m.id ?? "")}`) : text(m.line, true);
  }
  if (name === "make_video") {
    if (!(await stackById(env, id))) return text("No such video.", true);
    const j = await makeVideo(env, id);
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
      instructions: HOW,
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
