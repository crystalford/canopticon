// The daily pick (2026-12-08). The plain rules in moments.ts narrow a day of
// Parliament and CPAC to a short list; one Claude call reads that list with
// its context and chooses the one clip most likely to be watched and shared
// that also stands on its own without misleading anyone. It sets the clip's
// first and last sentence, and writes the post. Nothing it writes is posted
// without the author pressing a button, and the clip's words are always the
// captions' own.
//
// What the rubric rests on, so it can be checked:
//  - high-arousal emotion (anger, awe, anxiety) drives sharing: Berger and
//    Milkman, "What makes online content viral?", J. Marketing Research, 2012;
//  - each moral-emotional word raised retweets about 20%: Brady et al., PNAS 2017;
//  - each word about the political out-group raised the odds of a share
//    about 67%: Rathje, Van Bavel and van der Linden, PNAS 2021;
//  - novelty helped false news spread: Vosoughi, Roy and Aral, Science 2018;
//  - clip practice: the first three seconds decide whether people stay,
//    15 to 45 seconds on X, captions because most watch muted, native upload.
// Party never decides the pick: the instructions say so, and the page shows
// the week's picks by party so a drift can be seen.

import type { Env } from "../env";
import { anthropicKey, claudeRoute } from "../write/agent";
import { OPUS_PRICE } from "../write/engines";
import { OPUS } from "../write/models";

export const JUDGE_MODEL = OPUS;

export interface Candidate {
  id: string;
  source: string;
  sourceTitle: string;
  day: string;
  speaker: string | null;
  party: string | null;
  reasons: string[];
  /** Sentences of the moment, numbered, with seconds from the moment's start. */
  sentences: Array<{ n: number; at: number; text: string }>;
  before: string;
  after: string;
  related: Array<{ route: string; title: string }>;
}

export interface PastClip {
  day: string;
  speaker: string | null;
  quote: string;
  views: number | null;
  reposts: number | null;
  replies: number | null;
  likes: number | null;
}

export interface Pick {
  id: string;
  first: number;
  last: number;
  speaker: string;
  post: string;
  why: string;
  risk: string;
  context: string;
  /** The clip's page: a headline naming the subject, a dek, background. */
  headline: string;
  dek: string;
  background: string;
  /** The related pieces truly about what the clip says: the clip shows on
   *  their pages. Chosen from the candidate's list; none rather than a
   *  piece that only shares a word. */
  related: Array<{ route: string; title: string }>;
  ranking: Array<{ id: string; score: number; note: string }>;
}

export const RUBRIC = `Score each candidate from 0 to 10 on how likely a short clip of it is to be watched to the end and shared on X today, then pick one. Weigh:
1. The hook: its first sentence works on its own in the first three seconds, with no set-up needed.
2. Heat: confrontation, a sharp question, a pointed answer or a dodge, the room reacting (applause, interjections, the Speaker calling for order). High-arousal moments (anger, alarm, awe) spread; calm explanation does not.
3. Surprise: a figure or a fact people will not have heard, or a reversal.
4. Stakes and timing: it touches what people are talking about today, or what this site has covered.
5. It stands alone: a viewer who sees only this clip understands who is speaking and what about.
6. Honesty: the clip, cut where you cut it, does not misrepresent what the speaker said or meant. A moment that needs the surrounding exchange to be fair either includes it or is not picked.
7. Their own voice: the clip must be heard in the speaker's own voice. Anything spoken in French reaches the English video only through the interpreter, flat and a few seconds behind; never pick a moment whose sentences carry "Voice of Interpreter" or "[Speaking French]", or that you can tell was spoken in French.
8. Who: a party leader, a minister or an MP people know draws more viewers than one they don't. Weigh it, but a sharp moment from anyone beats a dull one from a leader.
A calm answer about process, jurisdiction or what a bill technically does scores low however important the bill is.
Never prefer or avoid a moment because of the speaker's party. Over time the picks should show every party's best and worst moments alike.`;

const SYSTEM = `You choose one clip a day from Canada's House of Commons, its committees and CPAC's coverage for Canopticon, an independent research publication. The clip is posted on X and on canopticon.com with captions taken word for word from the official closed captions.

${RUBRIC}

Then set the clip: pick the first and last sentence (by number) so it runs about 20 to 90 seconds, near a minute where the moment allows (longer for a question and its full answer), opens on the hook, and ends on a complete thought: never mid-sentence or before the point lands.

Write the post in plain words, the way a person would say it: who is speaking, in what setting, and the point of the moment in one or two short sentences. No hashtags, no emoji, no adjectives that judge, no "watch", "must-see" or questions asked only to draw replies. Quote the speaker only with their exact words from the sentences given. Under 240 characters.

If the clip makes or rests on a factual claim and one of the related pieces bears on it, put one line in "context" saying what the record shows, plainly; otherwise leave it empty. Never state a fact that is not in the material given to you.

Then write the clip's page:
- "headline": under 70 characters, naming who and the subject, the way a person would say it ("Poilievre asks about a man on release in Verdun", "Joly on what Stellantis owes"). It names the subject and never carries a verdict or a finding; no colon, no quotation.
- "dek": one or two plain sentences saying who asked whom about what, and what the answer said, from the sentences given.
- "background": two or three sentences a viewer needs to follow it (the bill, the deal, the event being argued about), drawn only from the sentences just before and after, today's headlines and the related pieces' titles. Leave it empty when that material gives nothing solid.`;

const TOOL = {
  name: "choose_clip",
  description: "Record the scores for every candidate and the one clip chosen.",
  input_schema: {
    type: "object",
    properties: {
      ranking: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            score: { type: "number" },
            note: { type: "string", description: "One short line: why this score." },
          },
          required: ["id", "score", "note"],
        },
      },
      id: { type: "string", description: "The chosen candidate's id." },
      first: { type: "integer", description: "Number of the clip's first sentence." },
      last: { type: "integer", description: "Number of the clip's last sentence." },
      speaker: {
        type: "string",
        description: "Who speaks, as the material names them; empty if unknown.",
      },
      post: { type: "string" },
      why: { type: "string", description: "Two sentences: why this one over the rest." },
      risk: {
        type: "string",
        description: "What could make this clip unfair or misleading, or 'none'.",
      },
      context: { type: "string" },
      headline: { type: "string" },
      dek: { type: "string" },
      background: { type: "string" },
      related: {
        type: "array",
        items: { type: "integer" },
        description:
          "Numbers of the chosen candidate's related pieces that are about what the clip says; the clip will show on their pages. Leave out any that only share a word with it.",
      },
    },
    required: ["ranking", "id", "first", "last", "speaker", "post", "why", "risk", "context"],
  },
} as const;

export function judgePrompt(cands: Candidate[], headlines: string[], past: PastClip[]): string {
  const list = cands
    .map(
      (c) => `<candidate id="${c.id}">
Source: ${c.sourceTitle} (${c.source}), ${c.day}
Speaker: ${c.speaker ?? "not named in the captions"}${c.party ? ` (${c.party})` : ""}
Signals found by rule: ${c.reasons.join("; ") || "none"}
Just before: ${c.before || "(start)"}
Sentences:
${c.sentences.map((s) => `${s.n}. [${s.at.toFixed(0)}s] ${s.text}`).join("\n")}
Just after: ${c.after || "(end)"}
Related pieces on this site: ${c.related.map((r, i) => `[${i + 1}] ${r.title}`).join("; ") || "none"}
</candidate>`,
    )
    .join("\n\n");
  const pastLines = past.length
    ? past
        .map(
          (p) =>
            `- ${p.day}, ${p.speaker ?? "unknown"}: "${p.quote.slice(0, 120)}", views ${p.views ?? "?"}, reposts ${p.reposts ?? "?"}, replies ${p.replies ?? "?"}, likes ${p.likes ?? "?"}`,
        )
        .join("\n")
    : "None posted yet.";
  return `Today's headlines in Canadian news:\n${
    headlines
      .slice(0, 25)
      .map((h) => `- ${h}`)
      .join("\n") || "- none found"
  }\n\nHow earlier clips did on X:\n${pastLines}\n\nThe candidates:\n\n${list}\n\nScore every candidate and choose one with the choose_clip tool.`;
}

export function parsePick(input: unknown, cands: Candidate[]): Pick | string {
  const p = input as Partial<Pick> | null;
  if (!p || typeof p.id !== "string") return "no pick";
  const c = cands.find((x) => x.id === p.id);
  if (!c) return `picked an unknown id ${p.id}`;
  const ns = c.sentences.map((s) => s.n);
  const first = Number(p.first);
  const last = Number(p.last);
  if (!ns.includes(first) || !ns.includes(last) || last < first)
    return "sentence numbers out of range";
  return {
    id: p.id,
    first,
    last,
    speaker: String(p.speaker ?? ""),
    post: String(p.post ?? "").trim(),
    why: String(p.why ?? ""),
    risk: String(p.risk ?? ""),
    context: String(p.context ?? ""),
    headline: String(p.headline ?? "")
      .trim()
      .slice(0, 120),
    dek: String(p.dek ?? "").trim(),
    background: String(p.background ?? "").trim(),
    related: (Array.isArray((p as { related?: unknown }).related)
      ? ((p as { related: unknown[] }).related as unknown[])
      : []
    )
      .map((n) => c.related[Number(n) - 1])
      .filter((r): r is { route: string; title: string } => !!r),
    ranking: Array.isArray(p.ranking) ? p.ranking.slice(0, 40) : [],
  };
}

type Fetch = typeof fetch;

/** One Messages API call, through the AI Gateway when it is set up, else
 *  with the Anthropic key: the tool's input and the cost in cents. Shared by
 *  the daily pick and the editor (editor.ts). */
/** A page the web search returned: what the model may cite. */
export interface Searched {
  url: string;
  title: string;
}

/** One Claude call with one tool to answer through. With `webSearch`, Claude
 *  may also search the web first (2026-12-13: the commentary notes, when the
 *  site has little on a subject); a long run of searches pauses the turn and
 *  is resumed, and every page the searches returned is handed back, so what
 *  the model cites can be checked against it. A search costs a cent. */
export async function callClaude(
  env: Env,
  args: {
    system: string;
    tool: unknown;
    user: string;
    maxTokens: number;
    webSearch?: { maxUses: number };
  },
  f: Fetch = fetch,
): Promise<
  { input: unknown; cents: number; searched: Searched[]; searches: number } | { error: string }
> {
  const route = claudeRoute(env);
  if (!route) return { error: "Claude is not connected (no gateway and no Anthropic key)" };
  const url =
    route === "gateway"
      ? `https://gateway.ai.cloudflare.com/v1/${env.CLOUDFLARE_ACCOUNT_ID}/${env.AI_GATEWAY_ID}/anthropic/v1/messages`
      : "https://api.anthropic.com/v1/messages";
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "anthropic-version": "2023-06-01",
  };
  if (route === "gateway") headers["cf-aig-authorization"] = `Bearer ${env.CF_AIG_TOKEN}`;
  else headers["x-api-key"] = anthropicKey(env) ?? "";
  const tools: unknown[] = [args.tool];
  if (args.webSearch)
    tools.push({
      type: "web_search_20260318",
      name: "web_search",
      max_uses: args.webSearch.maxUses,
    });
  const messages: Array<{ role: string; content: unknown }> = [
    { role: "user", content: args.user },
  ];
  let cents = 0;
  let searches = 0;
  let asked = false;
  const searched: Searched[] = [];
  for (let round = 0; round < 4; round++) {
    const res = await f(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: JUDGE_MODEL,
        max_tokens: args.maxTokens,
        // Said outright: the default fell from high to medium with 5.6, and
        // medium is what Anthropic says to start from.
        output_config: { effort: "medium" },
        system: args.system,
        tools,
        // This model takes no forced tool choice; the prompt asks for the tool.
        tool_choice: { type: "auto" },
        messages,
      }),
    });
    if (!res.ok)
      return { error: `Claude answered ${res.status}: ${(await res.text()).slice(0, 300)}` };
    const body = (await res.json()) as {
      content?: Array<{ type: string; input?: unknown; content?: unknown }>;
      stop_reason?: string;
      usage?: {
        input_tokens?: number;
        output_tokens?: number;
        server_tool_use?: { web_search_requests?: number };
      };
    };
    const n = body.usage?.server_tool_use?.web_search_requests ?? 0;
    searches += n;
    cents +=
      ((body.usage?.input_tokens ?? 0) * OPUS_PRICE.input +
        (body.usage?.output_tokens ?? 0) * OPUS_PRICE.output) /
        10_000 +
      n;
    for (const b of body.content ?? [])
      if (b.type === "web_search_tool_result" && Array.isArray(b.content))
        for (const r of b.content as Array<{ type?: string; url?: string; title?: string }>)
          if (r?.url && !searched.some((x) => x.url === r.url))
            searched.push({ url: r.url, title: r.title ?? r.url });
    const use = body.content?.find((b) => b.type === "tool_use");
    if (use) return { input: use.input, cents, searched, searches };
    if (body.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: body.content ?? [] });
      continue;
    }
    // Answered in words: asked once more for the tool (2026-12-22: the full
    // Hoekstra interview was read, answered in words, and never tried again).
    if (asked || body.stop_reason === "refusal") break;
    asked = true;
    const said = body.content?.filter((b) => b.type !== "thinking") ?? [];
    if (said.length) messages.push({ role: "assistant", content: said });
    messages.push({
      role: "user",
      content: `Record your answer with the ${(args.tool as { name?: string }).name ?? "given"} tool now. An empty list is a valid answer when nothing fits.`,
    });
  }
  return { error: "Claude answered without using the tool" };
}

export async function judge(
  env: Env,
  cands: Candidate[],
  headlines: string[],
  past: PastClip[],
  f: Fetch = fetch,
): Promise<{ pick: Pick; cents: number } | { error: string }> {
  const r = await callClaude(
    env,
    { system: SYSTEM, tool: TOOL, user: judgePrompt(cands, headlines, past), maxTokens: 6000 },
    f,
  );
  if ("error" in r) return r;
  const pick = parsePick(r.input, cands);
  if (typeof pick === "string") return { error: pick };
  return { pick, cents: r.cents };
}
