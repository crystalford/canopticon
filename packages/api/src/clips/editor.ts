// The daily editor (2026-12-08, the author's ask: no cap of one clip a day;
// work through each day "to find, sort, amend, combine", string together
// everything said on one subject, and cut longer pieces "documentary
// assembly style"). After a Question Period is read, one Claude call reads
// the whole session as numbered sentences and plans every cut worth making:
//
//  - a clip: one stretch, about a minute (20 to 120 seconds), for shorts;
//  - an exchange: a whole back-and-forth, the question, the answer and the
//    supplementaries, up to about four minutes;
//  - a thread: every stretch on one subject across the session (Stellantis,
//    say), in the order that tells it, up to ten minutes, for a longer video
//    or to sit under an essay.
//
// This file is the plain part: the transcript the model reads, its
// instructions and tool, and the checks on what it hands back. Nothing here
// calls a model or the network; watch.ts does (planSession, cutPlanned).
// Every cut is the captions' own words, starts on a sentence, and ends only
// after a sentence the speaker finished.

import { RUBRIC } from "./judge";
import { GOVERNMENT_ROLE, type Turn, stripMarks } from "./moments";
import { type Span, frenchShare } from "./parlvu";
import { quoteTitleOf } from "./title-test";

export type CutKind = "clip" | "exchange" | "thread";

export const KIND_LIMITS: Record<CutKind, { min: number; max: number; segments: number }> = {
  clip: { min: 12, max: 150, segments: 1 },
  exchange: { min: 20, max: 300, segments: 6 },
  thread: { min: 30, max: 720, segments: 14 },
};

/** At most this many cuts a session: the plan is the day's work, not a list
 *  of everything said. */
export const MAX_ITEMS = 8;
/** Nothing is cut that scores under this, in the House or anywhere
 *  (2026-12-12, the author: "raise the bar across the board for finding
 *  stories and clipping"; autopilot posts 8 and up, the second YouTube
 *  channel 6 and 7, so a cut under 6 went nowhere and cost the cutting).
 *  7 since 2026-12-16 (the author: a 6 was cut and then posted nowhere,
 *  "what's the point of clipping and scoring it", and "increase the overall
 *  quality of the clips"): whatever is cut is posted somewhere, so the bar
 *  to cut is the catch-all networks' bar to post. Back to 6 on 2026-12-18
 *  with those networks' bars (the author, after a quiet day gave one cut:
 *  the rules went back to 16 December's). 7 again on 2026-12-19 (the author,
 *  after Winger's 6 from a CTV interview went to the second YouTube channel:
 *  "then why are we clipping it in the first place"): nothing is cut that
 *  no network would post, anywhere, on a wave or not. */
export const PLAN_MIN = 7;
/** Outside the House's Question Period the editor plans at most this many
 *  cuts, and none it scores under OUTSIDE_PLAN_MIN (2026-12-09, the author:
 *  a very high bar for the Senate and the other sources, and no resources
 *  spent cutting what will not be posted). */
export const OUTSIDE_MAX_ITEMS = 2;
export const OUTSIDE_PLAN_MIN = 7;
/** A cut on one of the stories everyone is on right now is planned from this
 *  score (2026-12-13, the author: the India deal ran for days and nothing was
 *  posted; "we have to treat it like surfing these waves, as they come"). */
export const WAVE_PLAN_MIN = 7;
/** A story leading the national news: carried by at least this many outlets
 *  (the India deal had 39; a quiet Saturday's third story had 3). A session on
 *  it, or on an event on the radar, is harvested: no cap of OUTSIDE_MAX_ITEMS,
 *  every moment that clears the bar, up to MAX_ITEMS (2026-12-19, the author:
 *  the G20's plenaries gave nothing while a slow day's small stories were cut). */
export const TOP_STORY_OUTLETS = 10;
export const TOP_STORY_FIRST_OUTLETS = 3;

/** The stories every outlet is on, for the editor. */
export function waveText(
  waves: Array<{ title: string; outlets: string[]; event?: { when: string; watch: string[] } }>,
): string {
  if (!waves.length) return "";
  const events = waves.filter((w) => w.event);
  const news = waves.filter((w) => !w.event);
  const eventText = events.length
    ? `
AN EVENT ON NOW (from the event radar: the kind of day this site prepares for, so harvest it):
${events.map((w) => `- ${w.title}, ${w.event?.when}. Look for: ${(w.event?.watch ?? []).join("; ")}.`).join("\n")}
A session from this event is worth more than an ordinary one: plan every moment in it that a viewer would stop for (a leader's charged line, a clash at the table, an admission, a figure, a sharp answer at a press conference), long exchanges included, each on its own merits, and score them honestly. A cut on it is planned from ${WAVE_PLAN_MIN}.
`
    : "";
  if (!news.length) return eventText;
  return `${eventText}
THE STORIES EVERYONE IS ON RIGHT NOW (from Google News and the politics feeds; outlets carrying each):
${news.map((w) => `- ${w.title} (${w.outlets.length} outlets)`).join("\n")}
People are searching for these stories now and the platforms serve more of them for a day or two, then the wave passes. If this session has someone people know speaking on one of them in their own words (the clearest statement of what happened, a reaction with an edge, a figure, a hard answer), plan the best one or two such moments even though the story has been covered, and even if a cut on it was made today from another recording, as long as this one is a different voice or says something new. A cut on one of these stories is planned from ${WAVE_PLAN_MIN}. Score it honestly for the moment itself; the wave is added to its posting score separately. Still never plan the anchor or a reporter reading the news, a moment with nothing in it, or the same words again.
`;
}
/** Said instead of the outside bar when the session is on an event on the
 *  radar or the story leading the national news. */
/** News of the day (2026-12-22, the author: "if there's a story of the day,
 *  then we should cover the story of the day, even if it's not a banger … if
 *  Carney spoke yesterday about something, we should probably clip it"; on 21
 *  December five recordings were read and nothing was cut). Outside the
 *  House, a session on one of the day's stories, or in which someone in
 *  office or leading a party speaks, gives its best one or two moments from
 *  NEWS_PLAN_MIN, marked `news`; the bar for everything else is unchanged.
 *  Autopilot's posting bars do not move: these are cut for him to choose. */
export const NEWS_PLAN_MIN = 5;
export const NEWS_MAX_ITEMS = 2;
/** Kept in a cut's reasons: cut as the news of the day. */
export const NEWS_MARK = "News of the day: cut on the lower bar";
export const NEWS_BAR = `The news of the day is always covered. If a prime minister, president, party leader, minister, premier, ambassador or central bank governor speaks in this session in their own words, or someone directly involved speaks to one of the day's biggest stories, plan their one best moment (two if they said two different new things) even when it is solid news and not a great clip: what did they say today that was not known yesterday? Mark it "news": true, and still score it honestly; a 5 or 6 is fine for it. This overrides "plan none". Never mark a cut news for an anchor, a reporter, a panel guest or an expert commenting, a ceremony or a holiday greeting, or a point already cut today.`;

export const HARVEST_BAR = `This session is on the day's top story (an event on the radar or the story leading the national news), so harvest it: plan every moment in it a viewer would stop for, each on its own merits, up to ${MAX_ITEMS} cuts (a leader's charged line, a clash at the table, an admission, a figure, a sharp answer to a hard question, long exchanges included). The bar is not lower: a cut scored under ${OUTSIDE_PLAN_MIN} will not be cut, so do not plan one. Take the people's own words, never an anchor or a reporter reading the news.`;

/** Said to the editor for every session outside the House. */
export const OUTSIDE_BAR = `This session is not the House of Commons' Question Period, so hold it to a much higher bar than a Question Period: plan at most ${OUTSIDE_MAX_ITEMS} cuts, and only moments that would stand beside the best of a day's House exchanges (real stakes, a figure people have not heard, an admission, a sharp clash). Most of these sessions give one or two such moments, and many give none: then plan none. Score as you would score Question Period; a cut scored under ${OUTSIDE_PLAN_MIN} will not be cut.`;

/** The day the House of Commons sits again after its winter break. */
export const HOUSE_AWAY_UNTIL = "2027-01-25";

/** Said instead while the House is away (2026-12-11, the author found a
 *  whole day of news programmes and press conferences gave almost no clips:
 *  the "many give none" bar made sense beside Question Period, and with the
 *  House away until 25 January these sources carry the day). */
export const OUTSIDE_RECESS_BAR = `The House of Commons is away until 25 January, so sources like this one are where the day's news is said on camera. Plan at most ${OUTSIDE_MAX_ITEMS} cuts, and only a moment where someone people know (a minister, a premier, a party leader or critic, a union or business leader, a head of state) says something with stakes in their own words that a viewer who does not follow politics would stop scrolling for: a figure people have not heard, a charge, a promise, an admission, a sharp answer to a hard question. In a news programme, take the people's own soundbites and interviews, never the anchor or a reporter reading the news. A calm explanation, a panel guest restating a known position, a little-known speaker, or a point already cut today is not such a moment. Most videos give none: then plan none. Score honestly, as you would score Question Period; a cut scored under ${OUTSIDE_PLAN_MIN} will not be cut.`;

export interface ScriptLine {
  n: number;
  /** Caption times, in seconds into the recording. */
  t0: number;
  t1: number;
  speaker: string | null;
  party: string | null;
  text: string;
  /** Mostly heard through the interpreter. */
  french: boolean;
  /** Index of its turn, so a cut can be extended within one speaker. */
  turn: number;
  /** Said in Statements by Members, before Question Period. */
  statement?: boolean;
}

/** The session as the editor reads it: every sentence spoken outside the
 *  Chair's own lines, numbered in order. `nameOf` turns a role the captions
 *  give ("Minister of Industry") into a name. */
export function sessionScript(
  turns: Turn[],
  interpreted: Span[],
  window: { from: number; to: number } | null = null,
  nameOf: (speaker: string) => string | null = () => null,
  statementsBefore: number | null = null,
): ScriptLine[] {
  const out: ScriptLine[] = [];
  turns.forEach((t, ti) => {
    if (t.chair) return;
    if (window && (t.t1 < window.from || t.t0 > window.to)) return;
    const who = t.speaker ? (nameOf(t.speaker) ?? t.speaker) : null;
    const party =
      t.party ?? (t.speaker && GOVERNMENT_ROLE.test(t.speaker) ? "Liberal" : null) ?? null;
    for (const s of t.sentences) {
      const text = stripMarks(s.text)
        .replace(/^[:;,.\s]+/, "")
        .trim();
      if (!text) continue;
      out.push({
        n: out.length + 1,
        t0: s.t0,
        t1: s.t1,
        speaker: who,
        party,
        text,
        french: frenchShare(interpreted, s.t0, s.t1) > 0.5,
        turn: ti,
        ...(statementsBefore !== null && t.t0 < statementsBefore ? { statement: true } : {}),
      });
    }
  });
  return out;
}

const clock = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The transcript as text: a line for each turn (time from the start, who),
 *  then its sentences by number; a sentence heard through the interpreter
 *  carries [FR]. */
export function scriptText(lines: ScriptLine[]): string {
  const base = lines[0]?.t0 ?? 0;
  const out: string[] = [];
  let turn = -1;
  for (const l of lines) {
    if (l.turn !== turn) {
      turn = l.turn;
      out.push(
        `\n— ${clock(l.t0 - base)} ${l.speaker ?? "Speaker not named"}${l.party ? ` (${l.party})` : ""}${l.statement ? " [Members' statement]" : ""}`,
      );
    }
    out.push(`${l.n}${l.french ? " [FR]" : ""}. ${l.text}`);
  }
  return out.join("\n").trim();
}

/** How worth posting a cut is (2026-12-09: a Member's statement poem had
 *  come out above real exchanges). Used by the editor and by rescoring. */
export const POST_SCORE_RULES = `Score each cut from 1 to 10 for how worth posting it is to people who follow Canadian news, scrolling X, TikTok and YouTube Shorts (it decides what goes out and in what order: only 8 and up is posted on the main channels, 6 and 7 on a secondary one, and nothing under 6 is cut at all). Score against every clip made on every day, not against this session: most cuts are a 5 or 6, a 7 is clearly strong, an 8 is one of the two or three best moments of a whole day across every source, and a 9 or 10 comes a few times a month.
- 9 to 10: the day's top story with a real clash or admission: a party leader or minister pressed on money, a bill, a scandal or a broken promise, with an answer, a dodge or a figure people will repeat.
- 8: a known name in a sharp exchange or giving an admission on the day's top stories, that holds a viewer who does not follow politics from its first seconds.
- 7: a sharp exchange on a live issue, or a minister or official giving a figure or an admission that matters.
- 5 to 6: a solid exchange on a real issue that stands alone but is unlikely to travel far; a calm explanation, an expert or panel guest, or a little-known speaker is 6 at most unless what they say is startling.
- 3 to 4: routine back-and-forth, talking points traded, process answers, or a light moment with little at stake.
- 1 to 2: Members' statements that are tributes, jokes, poems, holiday greetings or party cheerleading; procedure; anything that needs context it does not carry.
What travels in political short video (studies of hundreds of thousands of political TikToks, and our own clips): a direct attack on the other side with something behind it, a scolding, open anger or contempt, a pointed challenge put to a known name, a line people will repeat. Calm explanations, good news, thanks, tributes and process travel least, however important. Whichever side is attacking, score it the same.
What raises a score: something real is at stake (money, a law, a public service, a scandal), a known name, a direct question met by an answer or a dodge, a figure people have not heard, and it stands alone from its first seconds. What lowers it: a point already cut today, a slow start, no claim, nothing at stake, gloating about polls or the other side with nothing behind it, a stunt. Never raise or lower a score because of the speaker's party.`;

/** The editor's instructions for one setting ("Question Period in Canada's
 *  House of Commons", a Senate sitting, a committee meeting). */
export const editorSystem = (
  setting: string,
  outside = false,
  recess = false,
  harvest = false,
) => `You are the video editor for Canopticon, an independent research publication. You have the transcript of ${setting}, sentence by sentence, from the official closed captions (a long sitting is given only around its likeliest moments, so numbers may jump in time). Plan every cut worth making from it today. There is no fixed number: a dull day may give two, a heated one ten or more. Make none that is not worth watching.

Three kinds of cut:
- "clip": one stretch, for X and for vertical shorts. Aim for 45 seconds to two minutes; let it breathe. A viewer who has not followed the story must understand it, so include the question or the line that sets it up, and the answer whole. A sharp question with the answer it got, a pointed answer, a dodge, a figure people have not heard. Never cut a 15-second fragment when the full answer is there.
- "exchange": a whole back-and-forth, so nothing is taken out of context: the question, the answer, the supplementary questions and their answers. One or more stretches in the order spoken, up to about four minutes. Long is fine: two- to four-minute exchanges do well when they hold attention, so never shorten a good exchange to make it fit a minute, and never trim out the answer. YouTube Shorts and Instagram stop at three minutes, so when an exchange can end on a finished answer by two minutes and fifty seconds without leaving out what matters, end it there; go past three minutes only when the answer needs it.
- "thread": everything said on one subject across the session, from different members (every exchange about Stellantis, say, or about a bill), 2 to 12 stretches, up to about ten minutes. Order them to tell it clearly, usually as spoken. A thread is for a longer video, or to sit under an essay on the subject; make one only when three or more exchanges in the session share a subject.
A clip may also sit inside an exchange or a thread; cut both when both are worth it. Never make the same cut twice.
In a long interview or press conference with two or three strong answers on one subject, you may join them into one exchange (each a stretch, in the order spoken), so the viewer gets the whole argument rather than one line. Look past the line every outlet will clip: an aside, an admission or an answer to a follow-up is often the moment nobody else has.

Where each stretch starts and ends (give sentence numbers):
- Start on the line that grabs: the jab, the charge, the pointed question to a known name, the figure, the admission. The first three seconds decide whether anyone stays. Never open on a greeting, a thank-you, a reporter introducing themselves, "next question", or a sentence that carries on a thought from before ("But again", "And so", "That's why"): start at the beginning of the thought instead, even if that means a later turn. Leave out "Mr. Speaker," openings only if the next sentence starts cleanly.
- End only where the speaker has finished the thought: after the point lands, at the end of an answer or a question. Never end in the middle of an answer, a list, or a sentence that sets up the next one. When the speaker says "first" or makes a list ("Secondly", "two things"), keep every point of it. If in doubt, end later. In a news report, never let a stretch run into the anchor or the reporter speaking after the answer: end on the speaker's own last sentence.
- Never include a sentence marked [FR]: it was spoken in French and the English video carries only the interpreter's voice. Leave such an exchange out rather than cut its French half.
- The Speaker's own lines are not in the transcript; a stretch from one turn to the next will carry them, and that is fine.

How to choose, for the clips:
${RUBRIC}

${POST_SCORE_RULES}

For every cut, write:
- "headline": under 70 characters, naming who and the subject, the way a person would say it ("Poilievre presses Carney on Stellantis", "Every question on the Stellantis plant, 8 December"). It names the subject and never carries a verdict or a finding; no colon, no quotation.
- "quote_title": the speaker's own sharpest line as a title: their surname, a colon, then their exact words in double quotation marks (Poilievre: "Kick them out of the country."), under 90 characters in all. Copy the words exactly from the transcript; a shortened line may drop words only at its start or end. Empty when no single line stands on its own.
- "story": the running subject it belongs to, one to four words, the way a newsroom would file it ("Stellantis", "Bail and repeat offenders", "Bill C-39", "Alto high-speed rail"). Cuts on the same subject take the same words; reuse a name from the stories already running when it fits.
- "dek": one or two plain sentences: who asked whom about what, and what the answer said, from the transcript.
- "post": the words posted with it on X, plain, the way a person would say it: who, where, the point. Quote only exact words from the transcript. No hashtags, emoji, judging adjectives, "watch" or questions asked to draw replies. Under 240 characters.
- "background": two or three sentences a viewer needs to follow it (the bill, the deal, the event being argued about), drawn only from the transcript, today's headlines and the titles of this site's pieces given below. Empty when that gives nothing solid. Never state a fact that is not in the material given.
- "why": one line, why this cut.
- "risk": what could make it unfair or misleading as cut, or "none".
- "related": numbers of this site's pieces that are about what the cut says (it will show on their pages); none rather than one that only shares a word.
- "score": the posting score, 1 to 10, by the rules above; "score_why": one short line saying what it rests on ("Leader pressing the PM on the rate hike, a direct dodge").
- "lead": true only for a moment that would lead the national news tonight (a party leader in a sharp exchange on the day's top story, a figure or admission people will talk about), never just the best of a quiet session: these are posted within minutes, and only when scored 8 or more. Most sessions have none; committees and Senate sittings rarely do.
- "shorts": true when it works as a short vertical video for TikTok and YouTube Shorts: it makes sense with no context, the first three seconds hold attention, and it runs about a minute and a half or less.

In a committee, an "exchange" is a member's round of questions to a witness with the answers; a sharp answer from an official, a figure or an admission is what counts. List the cuts best first. Never prefer or avoid a moment because of the speaker's party.${outside ? `\n\n${harvest ? HARVEST_BAR : recess ? OUTSIDE_RECESS_BAR : OUTSIDE_BAR}\n\n${NEWS_BAR}` : ""} Use the plan_cuts tool.`;

export const EDITOR_SYSTEM = editorSystem("Question Period in Canada's House of Commons");

export const PLAN_TOOL = {
  name: "plan_cuts",
  description: "Record every cut planned from this session, best first.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["clip", "exchange", "thread"] },
            segments: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  first: {
                    type: "integer",
                    description: "Number of the stretch's first sentence.",
                  },
                  last: { type: "integer", description: "Number of its last sentence." },
                },
                required: ["first", "last"],
              },
            },
            headline: { type: "string" },
            quote_title: { type: "string" },
            story: { type: "string" },
            dek: { type: "string" },
            post: { type: "string" },
            background: { type: "string" },
            why: { type: "string" },
            risk: { type: "string" },
            related: { type: "array", items: { type: "integer" } },
            score: {
              type: "integer",
              description: "How worth posting it is, 1 to 10, by the scoring rules.",
            },
            score_why: { type: "string", description: "One short line: what the score rests on." },
            lead: {
              type: "boolean",
              description:
                "One of the session's one or two biggest moments, posted within minutes.",
            },
            shorts: {
              type: "boolean",
              description: "Works as a short vertical video with no context, 90 seconds or less.",
            },
            relayed: {
              type: "boolean",
              description:
                "In a news outlet's video only: true when this is footage of an event the outlet is relaying (a press conference, a summit, a speech, the House, a scrum), false when it is the outlet's own interview, panel or reporting.",
            },
            news: {
              type: "boolean",
              description:
                "True for the news of the day: someone in office, leading a party or directly involved saying something new in their own words, cut even when it scores 5 or 6.",
            },
            overlays: {
              type: "array",
              description:
                "Graphics shown while a stretch is spoken, from the figures on the record only; none when nothing fits.",
              items: {
                type: "object",
                properties: {
                  stretch: { type: "integer", description: "Which stretch, 1 for the first." },
                  at: {
                    type: "string",
                    description:
                      "Three to eight words copied exactly from a sentence in that stretch, where the graphic appears.",
                  },
                  kind: { type: "string", enum: ["bars", "number"] },
                  figures: {
                    type: "array",
                    items: { type: "string" },
                    description: "Figure ids (F1, F2…): one for a number, two to four for bars.",
                  },
                  spoken: {
                    type: "string",
                    description: "The figure id the speaker is talking about, drawn in blue.",
                  },
                  title: {
                    type: "string",
                    description: "What the graphic shows, under 44 characters.",
                  },
                },
                required: ["stretch", "at", "kind", "figures", "title"],
              },
            },
          },
          required: ["kind", "segments", "headline", "dek", "post", "why", "risk", "score"],
        },
      },
    },
    required: ["items"],
  },
} as const;

export function editorPrompt(
  title: string,
  day: string,
  lines: ScriptLine[],
  headlines: string[],
  pieces: Array<{ route: string; title: string }>,
  stories: string[] = [],
  figures: EditorFigure[] = [],
  lessons: string[] = [],
  cutToday: string[] = [],
  waves: Array<{
    title: string;
    outlets: string[];
    event?: { when: string; watch: string[] };
  }> = [],
  insights: {
    retention: string[];
    breakouts: string[];
    demand?: string[];
    searches?: string[];
  } = {
    retention: [],
    breakouts: [],
  },
  rules: string[] = [],
): string {
  const figs = figures.length
    ? `\n\nFigures on the record, for graphics (id, story, figure, what it is):
${figures.map((f) => `${f.id} [${f.story}] ${f.figure}: ${f.what}`).join("\n")}

Graphics: only where a speaker says one of these figures out loud, its digits in the stretch's words, you may add an overlay to that cut: "number" shows that one figure, or "bars" set it ("spoken") beside one to three others of the same kind (dollars with dollars) for comparison. Place it at the words where it is said ("at", copied exactly). A figure the speaker does not say is never shown, however related; nor is a figure about another deal, another place or another period than the one being discussed. Use only these figures, at most two a cut, and none rather than one that does not fit. The figures in one graphic come from one story file (F) or one piece's chart (C), never a mix. The title says exactly what the figures count, with the place, the deal or the years where they matter ("Ottawa's payments to Stellantis, 2022 agreement"), never a label that could be read as something else.`
    : "";
  return `Today's headlines in Canadian news:
${
  headlines
    .slice(0, 25)
    .map((h) => `- ${h}`)
    .join("\n") || "- none found"
}

${waveText(waves)}
This site's pieces that share words with the session (number, title):
${pieces.map((p, i) => `[${i + 1}] ${p.title}`).join("\n") || "none"}

Stories already running (reuse a name when a cut is on the same subject):
${stories.join("; ") || "none yet"}
${
  cutToday.length
    ? `
Already cut today from other recordings (story: headline). Do not cut the same point again unless this session says it plainly better, and score a repeat lower:
${cutToday.join("\n")}
`
    : ""
}${
  lessons.length
    ? `
How recent clips did as Shorts on YouTube and on TikTok (views, likes, on TikTok the seconds watched on average, the posting score each was given, length, where, headline). TikTok is where most of the audience is. Views take a day or two to settle. Let this shape your posting scores: score a cut by how like the most watched it is, and mark down what resembles the least watched, whatever its subject's importance:
${lessons.join("\n")}
`
    : ""
}${
  insights.retention.length
    ? `
How long people stayed (YouTube Analytics: the average share of each clip watched, and how many were still watching three seconds in, with its first words). The first seconds decide whether anyone stays: open each cut where the clips that held viewers opened (straight into a charged line, a number, a direct question), and never on a greeting, a thank-you or a run-up. Score a cut lower when its opening is like those that lost viewers fastest:
${insights.retention.join("\n")}
`
    : ""
}${
  insights.breakouts.length
    ? `
Breaking out on other Canadian politics and news channels this week (views against the channel's usual). This is what people are watching now: a cut on the same subject or with the same kind of moment scores higher. Never copy a title:
${insights.breakouts.join("\n")}
`
    : ""
}${
  insights.demand?.length
    ? `
What people are watching now, by story: the views an hour that videos on each story are drawing on YouTube in Canada, measured in the last few hours. This is the demand for a story. Look hardest for moments on the stories at the top, and when two moments are equally good, cut the one on the story more people are watching. A strong moment on a story nobody is watching still counts; score the moment itself, not the story:
${insights.demand.join("\n")}
`
    : ""
}${
  insights.searches?.length
    ? `
What Canadians are searching on Google today (Google Trends' top and rising searches for Canada; most are sport, shows and weather, so most will have nothing to do with this material). When a speaker here speaks to one of them, that moment has people looking for it: say the searched words plainly in its headline. Score the moment itself:
${insights.searches.join("\n")}
`
    : ""
}${
  rules.length
    ? `
Rules from the weekly review of how the clips did, approved by the author. Follow them when you choose, cut, title, write the post and score:
${rules.join("\n")}
`
    : ""
}
The session: ${title}, ${day}. Times are minutes and seconds from the first sentence.${
    lines.some((l) => l.statement)
      ? "\nTurns marked [Members' statement] come before Question Period: one-minute statements members read with no answer, often tributes, jokes, poems or party set pieces. Score them low unless one says something with real stakes."
      : ""
  }

${scriptText(lines)}${figs}

Plan the cuts with the plan_cuts tool.`;
}

/** The longest gap between two sentences a stretch may run across. */
export const READ_GAP_S = 25;

/** A stretch's sentences split where time was not read (a gap over
 *  READ_GAP_S); runs under three seconds are left out unless nothing else
 *  is left. */
export function runsOf(span: ScriptLine[]): ScriptLine[][] {
  const runs: ScriptLine[][] = [];
  for (const l of span) {
    const cur = runs[runs.length - 1];
    const prev = cur?.[cur.length - 1];
    if (cur && prev && l.t0 - prev.t1 <= READ_GAP_S) cur.push(l);
    else runs.push([l]);
  }
  const long = runs.filter(
    (r) => (r[r.length - 1] as ScriptLine).t1 - (r[0] as ScriptLine).t0 >= 3,
  );
  return long.length ? long : runs;
}

/** A graphic on screen while a stretch is spoken (2026-12-09): figures from
 *  the story files only, resolved at planning, timed at the cut to the words
 *  in `at`. */
export interface SegmentOverlay {
  at: string;
  kind: "bars" | "number";
  title: string;
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source: string;
}

/** A figure the editor may put on screen: from a story file, or a bar of a
 *  published piece's chart (2026-12-09), both checked at build against the
 *  piece's text. Figures in one graphic come from one `group` (a file or a
 *  chart); `source` is the page it is credited to. */
export interface EditorFigure {
  id: string;
  file: string;
  story: string;
  figure: string;
  label: string;
  what: string;
  group?: string;
  source?: string;
}

/** "$529 million" → 529e6 in dollars, shown "$529M"; "$1.2 billion" →
 *  "$1.2B"; "$100"; "4,475" (a count); "12.5%"; "122 GW" and "8.9×" (a count
 *  of that unit, compared only with the same unit). Null when it is not a
 *  figure. */
export function figureValue(fig: string): { value: number; unit: string; text: string } | null {
  const m =
    /^\s*(\$)?\s*([\d,]+(?:\.\d+)?)\s*(million|billion|thousand|%|×)?\s*([A-Za-z][A-Za-z/]{0,11})?\s*$/i.exec(
      fig,
    );
  if (!m) return null;
  const n = Number((m[2] ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const scale = (m[3] ?? "").toLowerCase();
  const word = m[4] ?? "";
  if (scale === "%" || scale === "×")
    return word ? null : { value: n, unit: scale, text: `${m[2]}${scale}` };
  const mult =
    scale === "billion" ? 1e9 : scale === "million" ? 1e6 : scale === "thousand" ? 1e3 : 1;
  const suffix =
    scale === "billion" ? "B" : scale === "million" ? "M" : scale === "thousand" ? "K" : "";
  if (m[1]) return word ? null : { value: n * mult, unit: "$", text: `$${m[2]}${suffix}` };
  return word
    ? { value: n * mult, unit: word.toLowerCase(), text: `${m[2]}${suffix} ${word}` }
    : { value: n * mult, unit: "n", text: `${m[2]}${suffix}` };
}

export interface PlannedSegment {
  /** Graphics shown while it is spoken. */
  overlays?: SegmentOverlay[];
  /** Caption times of its first and last sentence. */
  from: number;
  to: number;
  first: number;
  last: number;
  /** The first and last sentence, for finding them in the speech. */
  firstText: string;
  lastText: string;
  speaker: string | null;
  party: string | null;
}

export interface PlannedCut {
  kind: CutKind;
  segments: PlannedSegment[];
  headline: string;
  /** The speaker's own line as a title, checked against the words
   *  (title-test.ts); null when none. */
  titleQuote?: string | null;
  /** The running subject, for grouping on the Videos page. */
  story: string;
  dek: string;
  post: string;
  background: string;
  why: string;
  risk: string;
  related: Array<{ route: string; title: string }>;
  /** The words of every stretch, in order. */
  text: string;
  seconds: number;
  /** One of the session's one or two biggest moments: posted first. */
  lead: boolean;
  /** Fit for short vertical video. */
  shorts: boolean;
  /** A news outlet relaying an event: cut from the original when we have it
   *  (original.ts). */
  relayed?: boolean;
  /** The news of the day, cut from NEWS_PLAN_MIN. */
  news?: boolean;
  /** How worth posting it is, 1 to 10 (null when the editor gave none). */
  score: number | null;
  scoreWhy: string;
}

/** Most lead cuts a session may have. */
export const MAX_LEADS = 2;
/** Longest cut marked fit for shorts. */
export const SHORTS_MAX_S = 100;

const ENDS = /[.?!…]["”’)]?$/;

/** A story's name as given: trimmed, one line, at most 40 characters. */
export function storyName(v: unknown): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .replace(/[.:;]+$/, "")
    .trim()
    .slice(0, 40);
}

/** Checks the plan against the transcript: sentence numbers that exist, in
 *  order, no French, each kind within its length, a stretch that ends on a
 *  finished sentence (extended within its turn when the captions cut one
 *  short), and no cut made twice. What is dropped is said, a line each. */
/** A line that only warms up: a greeting, thanks, a self-introduction,
 *  "next question", the chair's name alone. Never a line with a claim. */
export function isRunUp(text: string): boolean {
  const t = text
    .replace(/^>>\s*/, "")
    .replace(/^[A-Z][\w.' -]{1,40}:\s+/, "")
    .trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  if (!t) return true;
  if (
    /^(thank you|thanks|merci)( (very|so) much)?( (sir|madam|minister|prime minister|everyone|all|for (that|the question|having me)))?[.!,]*$/i.test(
      t,
    )
  )
    return true;
  if (
    /^(next question|okay|ok|all right|alright|yes|yeah|go ahead|please go ahead|over to you|sure|right)[.!,]*$/i.test(
      t,
    )
  )
    return true;
  if (/^(mr\.?|madam) (speaker|chair)[.!,]*$/i.test(t)) return true;
  if (
    /^(good (morning|afternoon|evening)|hi|hello|bonjour)\b/i.test(t) &&
    (words <= 6 || (words <= 12 && / (from|with) /i.test(t)))
  )
    return true;
  if (words <= 14 && /^(my name is|i'?m [a-z]+( [a-z]+)? (from|with) )/i.test(t)) return true;
  return false;
}

/** A line that opens the next point of a list the speaker is making. */
export function isNextPoint(text: string): boolean {
  const t = text
    .replace(/^>>\s*/, "")
    .replace(/^[A-Z][\w.' -]{1,40}:\s+/, "")
    .trim();
  return /^(and |but |now,? )?(secondly|second(?=,)|thirdly|third(?=,)|lastly|finally,|number (two|three)|the (second|third|other) (thing|point))\b/i.test(
    t,
  );
}

export function parsePlan(
  input: unknown,
  lines: ScriptLine[],
  pieces: Array<{ route: string; title: string }>,
  figures: EditorFigure[] = [],
  outside = false,
  planMin: number = OUTSIDE_PLAN_MIN,
  harvest = false,
): { items: PlannedCut[]; dropped: string[] } {
  const cap = outside && !harvest ? OUTSIDE_MAX_ITEMS : MAX_ITEMS;
  const raw = (input as { items?: unknown } | null)?.items;
  const items: PlannedCut[] = [];
  const dropped: string[] = [];
  const byN = new Map(lines.map((l) => [l.n, l]));
  const seen = new Set<string>();
  for (const r0 of Array.isArray(raw) ? raw : []) {
    const r = r0 as Record<string, unknown>;
    const news = outside && r.news === true && items.filter((i) => i.news).length < NEWS_MAX_ITEMS;
    if (items.length >= cap && !news) continue;
    let kind = (["clip", "exchange", "thread"] as const).find((k) => k === r.kind);
    const headline = String(r.headline ?? "")
      .trim()
      .slice(0, 120);
    const name = headline || "a cut";
    if (!kind) {
      dropped.push(`${name}: no kind`);
      continue;
    }
    let lim = KIND_LIMITS[kind];
    const segs: PlannedSegment[] = [];
    let bad = "";
    for (const s0 of Array.isArray(r.segments) ? r.segments : []) {
      const s = s0 as { first?: unknown; last?: unknown };
      let first = Number(s.first);
      let last = Number(s.last);
      const a = byN.get(first);
      let b = byN.get(last);
      if (!a || !b || last < first) {
        bad = "sentence numbers out of range";
        break;
      }
      // A stretch ends on a finished sentence: when the captions cut the
      // last one short, carry on to the end of it within the same turn.
      for (let k = 0; k < 3 && b && !ENDS.test(b.text); k++) {
        const nx = byN.get(last + 1);
        if (!nx || nx.turn !== b.turn) break;
        last += 1;
        b = nx;
      }
      if (!b) break;
      // A point the speaker has announced is part of the thought: when the
      // stretch stops just before "Secondly" in the same turn, carry on to
      // the end of that point (2026-12-17: the IRGC clip ended on "Kick them
      // out." and the next words were "Secondly, anyone who's committed an
      // offense should immediately be arrested").
      for (let k = 0; k < 3; k++) {
        const nx = byN.get(last + 1);
        if (!nx || nx.turn !== b.turn || !isNextPoint(nx.text) || nx.t1 - nx.t0 > 30) break;
        last += 1;
        b = nx;
      }
      // The opening decides whether anyone stays (2026-12-16: the clips that
      // fell flat opened on greetings, introductions and run-ups): the cut's
      // first stretch skips up to three such lines.
      for (let k = 0; segs.length === 0 && k < 3 && first < last; k++) {
        if (!isRunUp(byN.get(first)?.text ?? "")) break;
        first += 1;
      }
      const span = lines.slice(first - 1, last);
      if (span.some((l) => l.french)) {
        bad = "it includes French heard through the interpreter";
        break;
      }
      // A stretch may not run across time the editor did not read: a window
      // of a long sitting, or speech in another language left out of a
      // transcription made in English only. It is cut as its runs, back to
      // back, leaving the gaps out (2026-12-12: Carney announcing the
      // Canada-India free trade deal beside Modi, the day's top story, was
      // set aside whole because his French and Modi's Hindi left gaps).
      for (const run of runsOf(span)) {
        const ra = run[0] as ScriptLine;
        const rb = run[run.length - 1] as ScriptLine;
        segs.push({
          from: ra.t0,
          to: rb.t1,
          first: ra.n,
          last: rb.n,
          firstText: ra.text,
          lastText: rb.text,
          speaker: ra.speaker,
          party: ra.party,
        });
      }
    }
    if (bad || !segs.length) {
      dropped.push(`${name}: ${bad || "no stretches"}`);
      continue;
    }
    // Split by its gaps, a clip becomes an exchange, an exchange a thread.
    if (kind === "clip" && segs.length > 1) {
      kind = "exchange";
      lim = KIND_LIMITS.exchange;
    }
    if (kind === "exchange" && segs.length > lim.segments) {
      kind = "thread";
      lim = KIND_LIMITS.thread;
    }
    if (segs.length > lim.segments) {
      dropped.push(`${name}: ${segs.length} stretches, more than a ${kind} holds`);
      continue;
    }
    for (let i = 1; i < segs.length; i++) {
      const p = segs[i - 1] as PlannedSegment;
      const q = segs[i] as PlannedSegment;
      if (q.first <= p.last && q.last >= p.first) bad = "stretches overlap";
    }
    if (bad) {
      dropped.push(`${name}: ${bad}`);
      continue;
    }
    const seconds = segs.reduce((n, s) => n + (s.to - s.from), 0);
    // A clip that runs past a clip's length but fits an exchange is filed as
    // an exchange, not thrown away (2026-12-10: Ford's answer on Toronto's
    // taxes, 159 s, was the one cut the editor wanted from his news
    // conference, and the 150 s limit dropped it).
    if (kind === "clip" && seconds > lim.max && seconds <= KIND_LIMITS.exchange.max) {
      kind = "exchange";
      lim = KIND_LIMITS.exchange;
    }
    if (seconds < lim.min || seconds > lim.max) {
      dropped.push(
        `${name}: ${Math.round(seconds)} s, outside ${lim.min} to ${lim.max} s for a ${kind}`,
      );
      continue;
    }
    const key = segs.map((s) => `${s.first}-${s.last}`).join(",");
    if (seen.has(key)) {
      dropped.push(`${name}: the same cut as another`);
      continue;
    }
    seen.add(key);
    const text = segs
      .map((s) =>
        lines
          .slice(s.first - 1, s.last)
          .map((l) => l.text)
          .join(" "),
      )
      .join(" … ");
    for (const o of Array.isArray(r.overlays) ? r.overlays.slice(0, 2) : []) {
      const ov = overlayOf(o, segs, lines, figures);
      if (typeof ov === "string") dropped.push(`${name}: graphic left out: ${ov}`);
      else {
        const seg = segs[ov.index] as PlannedSegment;
        seg.overlays = [...(seg.overlays ?? []), ov.overlay];
      }
    }
    const related = (Array.isArray(r.related) ? r.related : [])
      .map((n) => pieces[Number(n) - 1])
      .filter((p): p is { route: string; title: string } => Boolean(p));
    const min = news ? Math.min(planMin, NEWS_PLAN_MIN) : planMin;
    if (outside && (postScore(r.score) ?? 0) < min) {
      dropped.push(`${name}: scored under ${min}, so not cut`);
      continue;
    }
    const sc = postScore(r.score);
    if (!outside && sc !== null && sc < PLAN_MIN) {
      dropped.push(`${name}: scored under ${PLAN_MIN}, so not cut`);
      continue;
    }
    items.push({
      kind,
      segments: segs,
      headline,
      titleQuote: quoteTitleOf(r.quote_title, text),
      story: storyName(r.story),
      dek: String(r.dek ?? "").trim(),
      post: String(r.post ?? "").trim(),
      background: String(r.background ?? "").trim(),
      why: String(r.why ?? "").trim(),
      risk: String(r.risk ?? "").trim(),
      related: [...new Map(related.map((p) => [p.route, p])).values()],
      text,
      seconds,
      lead: r.lead === true && items.filter((i) => i.lead).length < MAX_LEADS && kind !== "thread",
      shorts: r.shorts === true && kind !== "thread" && seconds <= SHORTS_MAX_S,
      ...(r.relayed === true ? { relayed: true } : {}),
      ...(news ? { news: true } : {}),
      score: postScore(r.score),
      scoreWhy: String(r.score_why ?? "")
        .trim()
        .slice(0, 200),
    });
  }
  return { items, dropped };
}

/** A posting score as given: a whole number from 1 to 10, else null. */
export function postScore(v: unknown): number | null {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null;
}

const words = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9$.%' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The numbers in a text, digits only ("4,475" → "4475", "$222.4 million"
 *  → "222.4"). */
export function numbersIn(text: string): string[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ""));
}

/** One graphic the editor asked for, checked: a real stretch, words found
 *  in it, known figures of one kind, and a figure the speaker says aloud
 *  (2026-12-11: a 4,475-jobs card, the Canada-wide floor of the replaced
 *  2022 agreement, appeared over Joly asked about Brampton's jobs; the
 *  author asked that graphics show only facts that fit what is said). */
export function overlayOf(
  o: unknown,
  segs: PlannedSegment[],
  lines: ScriptLine[],
  figures: EditorFigure[],
): { index: number; overlay: SegmentOverlay } | string {
  const x = (o ?? {}) as Record<string, unknown>;
  const index = Number(x.stretch) - 1;
  const seg = segs[index];
  if (!seg) return "no such stretch";
  const said = lines
    .slice(seg.first - 1, seg.last)
    .map((l) => words(l.text))
    .join(" ");
  const at = String(x.at ?? "").trim();
  if (at.split(/\s+/).length < 2 || !said.includes(words(at)))
    return "its words are not in the stretch";
  const kind = x.kind === "number" ? "number" : "bars";
  const ids = (Array.isArray(x.figures) ? x.figures : []).map(String);
  const picked = ids.map((id) => figures.find((f) => f.id === id));
  if (!picked.length || picked.some((f) => !f)) return "a figure is not on the record";
  const vals = (picked as EditorFigure[]).map((f) => ({ f, v: figureValue(f.figure) }));
  if (vals.some((y) => !y.v)) return "a figure has no value to draw";
  if (kind === "bars" && (vals.length < 2 || vals.length > 4))
    return "bars need two to four figures";
  if (kind === "number" && vals.length !== 1) return "a number shows one figure";
  if (new Set(vals.map((y) => y.v?.unit)).size > 1) return "the figures are not of one kind";
  if (new Set(vals.map((y) => y.f.group ?? y.f.file)).size > 1)
    return "the figures come from more than one file or chart";
  const heard = new Set(lines.slice(seg.first - 1, seg.last).flatMap((l) => numbersIn(l.text)));
  const said1 = (f: EditorFigure) => {
    const n = numbersIn(f.figure)[0];
    return !!n && heard.has(n);
  };
  const spoken = kind === "number" ? (picked[0] as EditorFigure).id : String(x.spoken ?? "");
  const lit = (picked as EditorFigure[]).find((f) => f.id === spoken);
  if (!lit || !said1(lit)) return "its figure is not said in the stretch";
  const sources = [...new Set(vals.map((y) => y.f.source ?? `files/${y.f.file}`))];
  const items = vals
    .map((y) => ({
      label: y.f.label,
      value: y.v?.value ?? 0,
      text: y.v?.text ?? y.f.figure,
      ...(y.f.id === spoken ? { hot: true } : {}),
    }))
    .sort((a, b) => a.value - b.value);
  return {
    index,
    overlay: {
      at,
      kind,
      title: String(x.title ?? "")
        .trim()
        .slice(0, 44),
      items,
      source: `Source: ${sources.map((f) => `canopticon.com/${f}`).join(", ")}`,
    },
  };
}

/** A cut kind in words, for Admin and the page. */
export const KIND_WORDS: Record<string, string> = {
  clip: "Clip",
  exchange: "Exchange",
  thread: "Thread",
  supercut: "Supercut",
  week: "The week",
  pair: "Then and now",
  package: "News package",
  essay: "Video essay",
  montage: "Montage",
};
