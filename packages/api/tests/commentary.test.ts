import { describe, expect, it } from "vitest";
import {
  camAt,
  cleanPlays,
  cleanTakes,
  parseBeats,
  partsFor,
  styleOf,
  wordCues,
} from "../src/clips/commentary";
import { RECORD_JS, renderRecord } from "../src/site/pages/commentary";

const cues = [
  { t0: 0, t1: 3, text: "One." },
  { t0: 3, t1: 6.5, text: "Two." },
  { t0: 6.5, t1: 10, text: "Three." },
];

describe("commentary notes", () => {
  it("places each beat just after its caption line, before the clip, or after it", () => {
    const beats = parseBeats(
      {
        beats: [
          { after: "2", say: "After two." },
          { after: "0", say: "Before." },
          { after: "end", say: "After it ends." },
          { after: "9", say: "No such line." },
          { after: "2", say: "Same place again." },
        ],
      },
      cues,
      10,
    );
    expect(beats.map((b) => b.at)).toEqual([0, 6.65, 10]);
    expect(beats[1]?.say).toBe("After two.");
  });
});

describe("the recording", () => {
  it("keeps takes that are real, in order, inside the clip", () => {
    const t = cleanTakes(
      [
        { clip_at: 5, from: 20, to: 30 },
        { clip_at: 0, from: 0, to: 4 },
        { clip_at: 7, from: 40, to: 40.3 },
        { clip_at: 99, from: 50, to: 55 },
      ],
      10,
    );
    expect(t.map((x) => x.from)).toEqual([0, 20, 50]);
    expect(t[2]?.clip_at).toBe(10);
  });

  it("cuts the clip at each take and puts the takes between", () => {
    const parts = partsFor(
      [
        { clip_at: 0, from: 1, to: 5 },
        { clip_at: 6, from: 10, to: 14 },
        { clip_at: 10, from: 20, to: 22 },
      ],
      10,
      "https://c/wide.mp4",
      "https://c/rec.mp4",
      (i) => (i === 1 ? [{ t0: 0, t1: 1, text: "Hi" }] : []),
    );
    expect(parts.map((p) => `${p.kind} ${p.from}-${p.to}`)).toEqual([
      "me 1-5",
      "clip 0-6",
      "me 10-14",
      "clip 6-10",
      "me 20-22",
    ]);
    expect(parts[2]?.cues?.[0]?.text).toBe("Hi");
  });

  it("makes caption lines from his words, ending at pauses and sentences", () => {
    const w = (word: string, start: number) => ({ word, start, end: start + 0.3 });
    const c = wordCues([
      w("The", 0),
      w("accounts", 0.3),
      w("show", 0.6),
      w("this.", 0.9),
      w("Then", 2.5),
      w("more", 2.8),
    ]);
    expect(c.map((x) => x.text)).toEqual(["The accounts show this.", "Then more"]);
  });
});

describe("the recording page", () => {
  it("shows the notes to edit and the recorder, with no inline script", () => {
    const html = renderRecord(
      {
        id: "a1dc64e112d04d48",
        headline: "Joly on Stellantis",
        clip_start: 100,
        clip_end: 160,
        clip_key: "clips/a.mp4",
      } as never,
      {
        id: "0123456789abcdef",
        clip_id: "a1dc64e112d04d48",
        status: "draft",
        beats: JSON.stringify([{ at: 0, say: "It's the plant's deal." }]),
      } as never,
      {},
    );
    expect(html).toContain("What to say");
    expect(html).toContain("It&#39;s the plant&#39;s deal.");
    expect(html).toContain('<script defer src="/record.js"></script>');
    expect(RECORD_JS).toContain("MediaRecorder");
    expect(html).toContain('name="play" value="clip" checked');
    expect(html).toContain('name="talk" value="full" checked');
    expect(html).not.toContain("Make it again this way");
    // The recorder is valid script.
    expect(() => new Function(RECORD_JS)).not.toThrow();
  });

  it("dresses the pieces for a layout: the camera beside the clip, the clip frozen beside him", () => {
    expect(styleOf(null)).toEqual({ play: "clip", talk: "full" });
    expect(styleOf('{"play":"corner","talk":"split"}')).toEqual({ play: "corner", talk: "split" });
    expect(styleOf({ play: "x" })).toEqual({ play: "clip", talk: "full" });
    const plays = cleanPlays(
      [
        { clip_at: 0, from: 6 },
        { clip_at: 20, from: 40 },
        { clip_at: "x", from: 1 },
      ],
      60,
    );
    expect(plays).toEqual([
      { clip_at: 0, from: 6 },
      { clip_at: 20, from: 40 },
    ]);
    expect(camAt(plays, 0)).toBe(6);
    expect(camAt(plays, 20)).toBe(40);
    expect(camAt(plays, 30)).toBe(50);
    expect(camAt([], 3)).toBeNull();
    const takes = [
      { clip_at: 0, from: 1, to: 5 },
      { clip_at: 20, from: 26, to: 39 },
    ];
    const parts = partsFor(takes, 60, "https://c/w.mp4", "https://c/r.mp4", () => [], {
      style: { play: "corner", talk: "split" },
      plays,
      hide: [
        [0, 3.8],
        [45, 52],
      ],
      stillUrl: "https://c/w.mp4",
    });
    expect(parts.map((p) => p.kind)).toEqual(["me", "clip", "me", "clip"]);
    expect(parts[0]?.still).toEqual({ url: "https://c/w.mp4", at: 0 });
    expect(parts[1]?.cam).toEqual({ url: "https://c/r.mp4", from: 6 });
    expect(parts[1]?.hide).toEqual([[0, 3.8]]);
    expect(parts[2]?.still?.at).toBeCloseTo(19.95);
    expect(parts[3]?.cam).toEqual({ url: "https://c/r.mp4", from: 40 });
    expect(parts[3]?.hide).toEqual([[45, 52]]);
    // The default layout dresses nothing.
    const plain = partsFor(takes, 60, "w", "r", () => [], {
      style: { play: "clip", talk: "full" },
      plays,
      hide: [],
      stillUrl: "w",
    });
    expect(plain.some((p) => p.cam || p.still)).toBe(false);
  });
});

describe("one recording read straight through (2026-12-13)", () => {
  // Whisper's words for a recording: a false start on line two, a word heard
  // wrong in line three, and talk between the lines.
  const said = (text: string, from: number) =>
    text.split(" ").map((w, i) => ({ word: w, start: from + i * 0.4, end: from + i * 0.4 + 0.3 }));
  const beats = [
    { at: 0, say: "This is the deal Ottawa signed in 2022." },
    { at: 12, say: "Joly says the money is protected, but the contract says otherwise." },
    { at: 30, say: "That is the part nobody has asked her about." },
    { at: 45, say: "And this line was never read at all." },
  ];
  const words = [
    ...said("okay rolling", 0),
    ...said("This is the deal Ottawa signed in 2022.", 2),
    ...said("Joly says the money, sorry,", 8),
    ...said("Joly says the money is protected, but the contract says otherwise.", 12),
    ...said("um", 17),
    ...said("That is the part nobody has ask her about.", 19),
    ...said("cut", 24),
  ];

  it("finds each line, takes the last start of a line said twice, and names what is missing", async () => {
    const { placeBeats, missingWords } = await import("../src/clips/commentary");
    const { takes, missing } = placeBeats(beats, words);
    expect(missing).toEqual([4]);
    expect(takes.map((t) => t.clip_at)).toEqual([0, 12, 30]);
    // Line one: from its first word (2 s, less a little) to its last.
    expect(takes[0]?.from).toBeCloseTo(1.8, 1);
    expect(takes[0]?.to).toBeGreaterThan(4.8);
    expect(takes[0]?.to).toBeLessThan(8);
    // Line two starts at the second try, not the false start at 8 s.
    expect(takes[1]?.from).toBeCloseTo(11.8, 1);
    expect(takes[1]?.to).toBeGreaterThan(16.6);
    expect(takes[1]?.to).toBeLessThanOrEqual(17);
    // Line three, with "ask" for "asked".
    expect(takes[2]?.from).toBeCloseTo(18.8, 1);
    expect(takes[2]?.to).toBeGreaterThan(22.4);
    expect(takes[2]?.to).toBeLessThanOrEqual(24);
    expect(missingWords([4])).toBe("Line 4 was not found in what you said, so it is left out.");
    expect(missingWords([1, 3])).toMatch(/^Lines 1 and 3 were/);
  });

  it("leaves more quiet after a line that ends the video, and none of the next word", async () => {
    const { placeBeats } = await import("../src/clips/commentary");
    const line = [{ at: 30, say: "That is the part nobody has asked her about." }] as typeof beats;
    const spoken = said("That is the part nobody has asked her about.", 1);
    const end = spoken.at(-1)?.end ?? 0;
    const to = (w: typeof spoken, n: number) => placeBeats(line, w, n).takes[0]?.to ?? 0;
    expect(to(spoken, 30)).toBeCloseTo(end + 1.2);
    // The clip goes on after it.
    expect(to(spoken, 60)).toBeCloseTo(end + 0.4);
    expect(to([...spoken, ...said("cut", end + 0.6)], 30)).toBeLessThan(end + 0.6);
  });

  it("puts a voice-only take over the clip frozen where it stopped", async () => {
    const { partsFor, recordingType, isVoiceOnly } = await import("../src/clips/commentary");
    expect(recordingType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(recordingType("video/quicktime")).toBe("video/quicktime");
    expect(recordingType("audio/x-m4a")).toBe("audio/x-m4a");
    expect(recordingType("application/zip")).toBe("video/mp4");
    expect(isVoiceOnly({ rec_mime: "audio/mp4" })).toBe(true);
    expect(isVoiceOnly({ rec_mime: "video/mp4" })).toBe(false);
    const parts = partsFor(
      [{ clip_at: 10, from: 2, to: 6 }],
      30,
      "https://c/wide.mp4",
      "https://c/rec.webm",
      () => [],
      {
        style: { play: "corner", talk: "full" },
        plays: [{ clip_at: 0, from: 0 }],
        hide: [],
        stillUrl: "https://c/wide.mp4",
        voiceOnly: true,
      },
    );
    expect(parts.map((p) => p.kind)).toEqual(["clip", "me", "clip"]);
    expect(parts[1]).toMatchObject({ audio_only: true, still: { url: "https://c/wide.mp4" } });
    // No camera box: there is no camera.
    expect(parts[0]?.cam).toBeUndefined();
  });

  it("offers three ways to record, and a plain page of lines to read", async () => {
    const { renderReadLines } = await import("../src/site/pages/commentary");
    const clip = {
      id: "a1dc64e112d04d48",
      headline: "Joly on Stellantis",
      clip_start: 100,
      clip_end: 160,
      clip_key: "clips/a.mp4",
    } as never;
    const row = {
      id: "0123456789abcdef",
      clip_id: "a1dc64e112d04d48",
      status: "done",
      out_id: "b1dc64e112d04d48",
      token: "x".repeat(48),
      plan: JSON.stringify({ source: "file", found: 1, missing: [2] }),
      beats: JSON.stringify([
        { at: 0, say: "First line." },
        { at: 60, say: "Last line." },
      ]),
    } as never;
    const html = renderRecord(clip, row, {});
    expect(html).toContain('data-way="file"');
    expect(html).toContain('data-way="voice"');
    expect(html).toContain('data-way="here"');
    expect(html).toContain('accept="video/*,audio/*"');
    expect(html).toContain("/admin/clips/a1dc64e112d04d48/record/0123456789abcdef/read");
    expect(html).toContain("1 of 2 lines found. Line 2 was not found");
    expect(html).toContain("Find the lines again");
    const read = renderReadLines(clip, row);
    expect(read).toContain("First line.");
    expect(read).toContain("After the clip");
  });
});

describe("notes that answer the clip (2026-12-14)", () => {
  it("reacts to the words just heard and never sets the scene", async () => {
    const { NOTES_SYSTEM } = await import("../src/clips/commentary");
    expect(NOTES_SYSTEM).toMatch(/the clip is the context/);
    expect(NOTES_SYSTEM).toMatch(/Never describe the setting or retell what was said/);
    expect(NOTES_SYSTEM).toMatch(/Leave out a beat at "0"/);
    expect(NOTES_SYSTEM).not.toMatch(/sets up what the viewer is about to see/);
  });
});

describe("notes that argue (2026-12-13)", () => {
  it("asks for one point argued with the material, and builds on his take", async () => {
    const { NOTES_SYSTEM, NOTES_TOOL, notesPrompt } = await import("../src/clips/commentary");
    expect(NOTES_SYSTEM).toMatch(/an argument, not a report/i);
    expect(NOTES_SYSTEM).toMatch(/other side's strongest reply once/);
    expect(NOTES_SYSTEM).toMatch(/Never invent one/);
    expect(NOTES_SYSTEM).not.toMatch(/Do not give him opinions he has not stated/);
    expect(NOTES_SYSTEM).toMatch(/The coverage: dissect the broadcast itself/);
    expect(NOTES_SYSTEM).toMatch(/deadpan irony gets read by each side as its own/);
    expect(NOTES_SYSTEM).toMatch(/the claim \(said once, never repeated\)/);
    expect(Object.keys(NOTES_TOOL.input_schema.properties)).toContain("point");
    const clip = {
      headline: "Payne on Brampton",
      clip_start: 0,
      clip_end: 60,
      turns: null,
      related: null,
      story: null,
    } as never;
    const p = notesPrompt(
      clip,
      [{ t0: 0, t1: 3, text: "Three hundred and fifty is the floor." }],
      "350 jobs is a retreat from 4,475.",
    );
    expect(p).toMatch(/^HIS TAKE \(build the argument on this\): 350 jobs is a retreat/);
    expect(notesPrompt(clip, [])).not.toContain("HIS TAKE");
  });

  it("shows both shapes in the layout choices, and a field for his take", () => {
    const html = renderRecord(
      {
        id: "a1dc64e112d04d48",
        headline: "x",
        clip_start: 0,
        clip_end: 60,
        clip_key: "clips/a.mp4",
        vertical_key: "clips/a-v.mp4",
      } as never,
      {
        id: "0123456789abcdef",
        clip_id: "a1dc64e112d04d48",
        status: "draft",
        token: "x".repeat(48),
        beats: "[]",
      } as never,
      {},
    );
    expect(html).toContain("Every layout is made in both shapes");
    expect(html).toContain('class="tall" viewBox="0 0 24 40"');
    expect(html).toContain("the clip above you");
    expect(html).toContain('name="take"');
  });
});

describe("notes with the web behind them (2026-12-13)", () => {
  it("keeps only sources the search really returned", async () => {
    const { notesMetaOf, angleWords } = await import("../src/clips/commentary");
    const m = notesMetaOf(
      {
        point: "The floor is Stellantis's own.",
        angle: "coverage",
        sources: [
          { url: "https://a.gc.ca/x", used: "the 2022 jobs floor" },
          { url: "https://made.up/y", used: "invented" },
          { url: "https://a.gc.ca/x", used: "again" },
        ],
      },
      [{ url: "https://a.gc.ca/x", title: "ISED release" }],
      2,
    );
    expect(m).toEqual({
      point: "The floor is Stellantis's own.",
      angle: "coverage",
      sources: [{ url: "https://a.gc.ca/x", title: "ISED release", used: "the 2022 jobs floor" }],
      searches: 2,
    });
    expect(angleWords("issue")).toMatch(/^the issue/);
    expect(angleWords("")).toMatch(/^decide/);
  });

  it("resumes a paused search turn and books a cent a search", async () => {
    const { callClaude } = await import("../src/clips/judge");
    const bodies = [
      {
        stop_reason: "pause_turn",
        content: [
          {
            type: "web_search_tool_result",
            content: [{ type: "web_search_result", url: "https://u/1", title: "One" }],
          },
        ],
        usage: {
          input_tokens: 1000,
          output_tokens: 0,
          server_tool_use: { web_search_requests: 2 },
        },
      },
      {
        stop_reason: "tool_use",
        content: [{ type: "tool_use", input: { point: "p" } }],
        usage: { input_tokens: 0, output_tokens: 0 },
      },
    ];
    const sent: unknown[] = [];
    const f = (async (_u: string, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify(bodies.shift()), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await callClaude(
      { ANTHROPIC_API_KEY: "k" } as never,
      { system: "s", tool: { name: "t" }, user: "u", maxTokens: 10, webSearch: { maxUses: 3 } },
      f,
    );
    if ("error" in r) throw new Error(r.error);
    expect(r.input).toEqual({ point: "p" });
    expect(r.searches).toBe(2);
    expect(r.searched).toEqual([{ url: "https://u/1", title: "One" }]);
    expect(r.cents).toBeCloseTo(2.4, 5);
    const second = sent[1] as {
      messages: Array<{ role: string }>;
      tools: Array<{ type?: string }>;
    };
    expect(second.messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(second.tools.some((t) => t.type === "web_search_20260318")).toBe(true);
  });

  it("offers the angles and shows the point and the pages used", () => {
    const html = renderRecord(
      {
        id: "a1dc64e112d04d48",
        headline: "x",
        clip_start: 0,
        clip_end: 60,
        clip_key: "clips/a.mp4",
      } as never,
      {
        id: "0123456789abcdef",
        clip_id: "a1dc64e112d04d48",
        status: "draft",
        token: "x".repeat(48),
        beats: "[]",
        notes_meta: JSON.stringify({
          point: "The floor is Stellantis's own.",
          angle: "coverage",
          sources: [{ url: "https://a.gc.ca/x", title: "ISED release", used: "the floor" }],
          searches: 1,
        }),
      } as never,
      {},
    );
    expect(html).toContain("What to go after");
    expect(html).toContain('name="angle" value="coverage"');
    expect(html).toContain("<b>The point:</b> The floor is Stellantis&#39;s own.");
    expect(html).toContain("Looked up on the web: 1 page");
  });
});

describe("angles, tone and a research report (2026-12-13)", () => {
  it("offers the conversation angle, three tones, other ways in and research", async () => {
    const { NOTES_SYSTEM, notesMetaOf, toneOf, angleWords, notesResearchBrief, notesPrompt } =
      await import("../src/clips/commentary");
    expect(NOTES_SYSTEM).toMatch(/The conversation: the tactics between the people/);
    expect(NOTES_SYSTEM).toMatch(/roast: comedy/);
    expect(NOTES_SYSTEM).toMatch(/never at their looks, identity, family or health/);
    expect(toneOf("roast")).toBe("roast");
    expect(toneOf("")).toBe("edge");
    expect(angleWords("conversation")).toMatch(/dodges and slip-ups/);
    const m = notesMetaOf(
      {
        point: "p",
        angle: "conversation",
        other_angles: [
          { angle: "coverage", point: "The anchor never asked about the 4,475." },
          { angle: "x", point: "" },
        ],
        research: {
          needed: true,
          question: "What did the 2022 deal require?",
          why: "The floor needs a baseline.",
        },
      },
      [],
    );
    expect(m.angle).toBe("conversation");
    expect(m.others).toEqual([
      { angle: "coverage", point: "The anchor never asked about the 4,475." },
    ]);
    expect(m.research).toEqual({
      needed: true,
      question: "What did the 2022 deal require?",
      why: "The floor needs a baseline.",
    });
    expect(
      notesMetaOf({ point: "p", research: { needed: false, question: "q" } }, []).research,
    ).toBeUndefined();
    const clip = {
      headline: "Payne on Brampton",
      dek: "Unifor's president.",
      clip_start: 0,
      clip_end: 60,
      burn_cues: null,
    } as never;
    expect(notesResearchBrief(clip, "What did the 2022 deal require?", "baseline")).toMatch(
      /^Research this for a video commentary: What did the 2022 deal require\?/,
    );
    const prompt = notesPrompt(
      clip,
      [],
      "",
      "conversation",
      "roast",
      "## TL;DR\nThe 2022 deal required 4,475 jobs.",
    );
    expect(prompt).toContain("TONE: roast");
    expect(prompt).toContain("RESEARCH REPORT (written for this commentary):\n## TL;DR");
  });

  it("shows the other ways in, the tone and the research button", () => {
    const html = renderRecord(
      {
        id: "a1dc64e112d04d48",
        headline: "x",
        clip_start: 0,
        clip_end: 60,
        clip_key: "clips/a.mp4",
      } as never,
      {
        id: "0123456789abcdef",
        clip_id: "a1dc64e112d04d48",
        status: "draft",
        token: "x".repeat(48),
        beats: "[]",
        notes_meta: JSON.stringify({
          point: "p",
          angle: "issue",
          tone: "roast",
          sources: [],
          searches: 0,
          others: [{ angle: "conversation", point: "Payne dodged the 2029 date." }],
          research: { needed: true, question: "What did the 2022 deal require?", why: "w" },
        }),
      } as never,
      {},
    );
    expect(html).toContain('name="tone" value="roast" checked');
    expect(html).toContain('name="angle" value="conversation"');
    expect(html).toContain('name="pick" value="conversation|Payne dodged the 2029 date."');
    expect(html).toContain("Start the research report");
    expect(html).toContain('formaction="/op/admin/clips/commentary/research"');
  });
});
