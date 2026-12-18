// Finding the moments worth clipping in a transcript (2026-12-08). Plain
// rules, no model: the captions are split into turns at ">>", the Speaker's
// announcements ("The honourable member for Saskatoon West.") name the turn
// that follows, and windows inside turns (or a question with its answer in
// Question Period) are scored on what can be checked: a stated figure, a
// subject this site has covered, a subject in today's news. Every reason a
// moment was picked is kept as a line of words for the page.
//
// Party never adds or removes points. It is used once, at the end, so the
// day's three are not all one side when the next-best moment is close.

import { type Cue, type Span, frenchShare } from "./parlvu";

export interface Member {
  name: string;
  party: string;
  /** The riding as the Commons writes it. */
  riding?: string;
}

export interface Turn {
  t0: number;
  t1: number;
  text: string;
  /** Who, as named on screen or by the Speaker. */
  speaker: string | null;
  party: string | null;
  /** True for the Speaker's or Chair's own short lines. */
  chair: boolean;
  /** Sentence spans with their times. */
  sentences: Sentence[];
}

export interface Sentence {
  t0: number;
  t1: number;
  text: string;
}

export interface Term {
  term: string;
  routes: Array<{ route: string; title: string }>;
}

export interface Moment {
  start: number;
  end: number;
  speaker: string | null;
  party: string | null;
  text: string;
  quote: string;
  score: number;
  reasons: string[];
  related: Array<{ route: string; title: string }>;
  kind: "exchange" | "remarks";
  /** The sentences around it (25 seconds either side), for the daily pick. */
  around?: Array<Sentence & { speaker: string | null }>;
}

export const MIN_S = 15;
export const MAX_S = 90;
export const EXCHANGE_MAX_S = 140;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[–—-]/g, " ")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function membersFromXml(xml: string): Map<string, Member> {
  const out = new Map<string, Member>();
  for (const m of xml.matchAll(/<MemberOfParliament>([\s\S]*?)<\/MemberOfParliament>/g)) {
    const b = m[1] ?? "";
    const tag = (n: string) => new RegExp(`<${n}>([^<]*)</${n}>`).exec(b)?.[1]?.trim() ?? "";
    const riding = tag("ConstituencyName");
    if (!riding) continue;
    out.set(norm(riding), {
      name: `${tag("PersonOfficialFirstName")} ${tag("PersonOfficialLastName")}`.trim(),
      party: tag("CaucusShortName"),
      riding,
    });
  }
  return out;
}

const bigrams = (s: string) => {
  const t = s.replace(/ /g, "");
  const out = new Map<string, number>();
  for (let i = 0; i < t.length - 1; i++)
    out.set(t.slice(i, i + 2), (out.get(t.slice(i, i + 2)) ?? 0) + 1);
  return out;
};
const dice = (a: string, b: string) => {
  const x = bigrams(a);
  const y = bigrams(b);
  let both = 0;
  let total = 0;
  for (const [k, n] of x) both += Math.min(n, y.get(k) ?? 0);
  for (const n of x.values()) total += n;
  for (const n of y.values()) total += n;
  return total ? (2 * both) / total : 0;
};

/** The member for a riding as captioned. Live captions misspell ridings
 *  ("Edmonton Greece Bah" for Edmonton Griesbach), so the nearest riding name
 *  is taken when it is close enough and starts with the same word. */
export function memberFor(riding: string, members: Map<string, Member>): Member | null {
  const want = norm(riding);
  const exact = members.get(want);
  if (exact) return exact;
  let best: Member | null = null;
  let score = 0;
  for (const [name, m] of members) {
    if (name.split(" ")[0] !== want.split(" ")[0]) continue;
    const d = dice(name, want);
    if (d > score) {
      score = d;
      best = m;
    }
  }
  return score >= 0.72 ? best : null;
}

/** The ministry, from the Commons' own list (members/en/ministry/xml): each
 *  minister and secretary of state with their title. */
export function ministersFromXml(xml: string): Array<{ name: string; title: string }> {
  const out: Array<{ name: string; title: string }> = [];
  for (const m of xml.matchAll(/<Minister>([\s\S]*?)<\/Minister>/g)) {
    const b = m[1] ?? "";
    const tag = (n: string) => new RegExp(`<${n}>([^<]*)</${n}>`).exec(b)?.[1]?.trim() ?? "";
    // A minister who has left carries an end date.
    if (tag("ToDateTime")) continue;
    const name = `${tag("PersonOfficialFirstName")} ${tag("PersonOfficialLastName")}`.trim();
    if (name && tag("Title")) out.push({ name, title: tag("Title") });
  }
  return out;
}

/** The person holding a role as the Speaker announced it ("Minister of
 *  Industry"): the title itself, else the one title it begins ("Minister of
 *  Finance" for Finance and National Revenue). A role several people share
 *  ("Secretary of State") names nobody. */
export function ministerFor(
  role: string,
  ministers: ReadonlyArray<{ name: string; title: string }>,
): string | null {
  const want = norm(role);
  if (!want) return null;
  const exact = ministers.filter((m) => norm(m.title) === want);
  if (exact.length === 1) return exact[0]?.name ?? null;
  const starts = ministers.filter((m) => norm(m.title).startsWith(`${want} `));
  return starts.length === 1 ? (starts[0]?.name ?? null) : null;
}

/** One speaker's part of a clip, for its page. */
export interface ExchangeTurn {
  speaker: string | null;
  party: string | null;
  text: string;
  name?: string;
}

const HONORIFIC = /^(?:the\s+)?(?:right\s+)?(?:hon\.?|honourable)\s+/i;

/** The exchange inside a clip, turn by turn, for its page: the captions'
 *  turns between from and to, marks and the on-screen label ("Hon. Pierre
 *  Poilievre:") or the Speaker's introduction taken off the words; a member
 *  named without a riding found in the members list for riding and party; a
 *  minister the Speaker named only by role named from the ministry. */
export function exchangeOf(
  turns: Turn[],
  from: number,
  to: number,
  members: Map<string, Member>,
  ministers: ReadonlyArray<{ name: string; title: string }>,
): ExchangeTurn[] {
  const byName = new Map([...members.values()].map((m) => [norm(m.name), m]));
  const out: ExchangeTurn[] = [];
  for (const t of turns) {
    if (t.chair || t.t1 <= from || t.t0 >= to) continue;
    let text = stripMarks(
      t.sentences
        .filter((x) => x.t1 > from - 0.5 && x.t0 < to + 0.5)
        .map((x) => x.text)
        .join(" ")
        .replace(/>>\s*/g, ""),
    )
      .replace(/^(?:the\s+)?(?:right\s+)?honourable\s[^.:?!]{2,80}[.:]\s+/i, "")
      .replace(/^[\s:;,]+/, "")
      .trim();
    // The on-screen label, only where it names this speaker: "And that's
    // exactly the problem: …" is speech.
    const label = /^([^:?!]{2,60}):\s+/.exec(text)?.[1];
    const who = norm((t.speaker ?? "").replace(/\s*\([^)]*\)\s*$/, "").replace(HONORIFIC, ""));
    if (label && who && norm(label).endsWith(who)) text = text.slice(label.length + 1).trim();
    if (!text) continue;
    const prev = out[out.length - 1];
    if (prev && prev.speaker === t.speaker) {
      prev.text = `${prev.text} ${text}`;
      continue;
    }
    let speaker = t.speaker?.replace(/[\s?.!,:;]+$/, "") ?? null;
    let party = t.party;
    let name: string | null = null;
    if (speaker && !speaker.includes("(")) {
      const m = byName.get(norm(speaker.replace(HONORIFIC, "")));
      if (m) {
        speaker = m.riding ? `${m.name} (${m.riding})` : m.name;
        party = party ?? m.party;
      } else name = ministerFor(speaker, ministers);
    }
    out.push({ speaker, party, text, ...(name ? { name } : {}) });
  }
  return out;
}

/** "The honourable member for X." and its kin, read from a chair line. */
export function announced(
  text: string,
  members: Map<string, Member>,
  prev: { speaker: string | null; party: string | null } | null,
): { speaker: string | null; party: string | null } | null {
  const t = text
    .replace(/^(The Speaker|The Chair|The Acting Speaker[^:]*|The Deputy Speaker):\s*/i, "")
    .replace(/^[:\s]+/, "")
    .replace(/^the-(?=minister|member|parliamentary|secretary|leader)/i, "the honourable ");
  const m = /^(?:the )?(?:right )?hon(?:ou)?rable (.+?)[.!]?$/i.exec(t.trim());
  if (!m) return null;
  const who = (m[1] ?? "").trim();
  const forM = /^member (?:for|from) (.+)$/i.exec(who);
  if (forM) {
    const mem = memberFor(forM[1] ?? "", members);
    // A riding the captions garbled beyond matching names nobody: a wrong
    // name on a clip is worse than none.
    return mem ? { speaker: mem.name, party: mem.party } : { speaker: null, party: null };
  }
  if (/^member$/i.test(who) || /^minister$/i.test(who)) return prev;
  // A parliamentary secretary or secretary of state is often not the
  // minister who answered before: name the role, not a guess.
  if (/^(parliamentary secretary|secretary of state)$/i.test(who))
    return {
      speaker: who.charAt(0).toUpperCase() + who.slice(1).toLowerCase(),
      party: GOVERNMENT_PARTY,
    };
  const cap = who.replace(/\b(of|the|and|for)\b/gi, (w) => w.toLowerCase());
  return { speaker: cap.charAt(0).toUpperCase() + cap.slice(1), party: null };
}

/** Split captions into turns at ">>", keeping each sentence's time. */
export function turnsOf(cues: Cue[], members: Map<string, Member> = new Map()): Turn[] {
  const raw: Array<{ t0: number; t1: number; parts: Cue[] }> = [];
  for (const c of cues) {
    const pieces = c.text.split(/>>/);
    pieces.forEach((p, i) => {
      const text = p.trim();
      if (i > 0 || raw.length === 0) raw.push({ t0: c.t, t1: c.end, parts: [] });
      const cur = raw[raw.length - 1];
      if (!cur) return;
      if (text) cur.parts.push({ t: c.t, end: c.end, text });
      cur.t1 = Math.max(cur.t1, c.end);
    });
  }
  const turns: Turn[] = [];
  let next: { speaker: string | null; party: string | null } | null = null;
  let lastGov: { speaker: string | null; party: string | null } | null = null;
  let lastOther: { speaker: string | null; party: string | null } | null = null;
  const join = (ss: Sentence[]) =>
    ss
      .map((s) => s.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  for (const r of raw) {
    let sentences = sentencesOf(r.parts);
    if (!sentences.length) continue;
    // The Speaker's lines often share a turn with the speech that follows
    // ("Oral questions. The honourable leader of the opposition. Mr. Speaker,
    // …"): take them off the front.
    const lead: Sentence[] = [];
    while (sentences.length && lead.length < 3) {
      const s = sentences[0];
      if (!s) break;
      const bare = s.text.replace(
        /^(The Speaker|The Chair|The Acting Speaker[^:]*|The Deputy Speaker|The Hon\. the (?:Acting )?Speaker[^:]*|The (?:Acting |Deputy )Chair):\s*/i,
        "",
      );
      type Who = { speaker: string | null; party: string | null } | null;
      const again: Who = /^the (right )?hon(ou)?rable (minister|parliamentary secretary)\.?$/i.test(
        bare,
      )
        ? lastGov
        : lastOther;
      const ann: Who = bare.split(" ").length <= 16 ? announced(bare, members, again) : null;
      const proc =
        /^(oral questions|order|questions and comments|resuming debate|the honourable member\b.*)[.,!]?\s*$/i.test(
          bare,
        );
      if (!ann && !proc) break;
      if (ann) next = ann;
      lead.push(s);
      sentences = sentences.slice(1);
    }
    if (lead.length) {
      const first = lead[0];
      const lastLead = lead[lead.length - 1];
      if (first && lastLead)
        turns.push({
          t0: first.t0,
          t1: lastLead.t1,
          text: join(lead),
          speaker: null,
          party: null,
          chair: true,
          sentences: lead,
        });
    }
    if (!sentences.length) continue;
    // A stray ">>" with a captioner's label ("Answer: …") splits one speaker
    // in two: join it back. Only on that label, since a turn whose
    // announcement the captions missed is usually someone else.
    const prev = turns[turns.length - 1];
    const first = sentences[0];
    if (
      !lead.length &&
      !next &&
      prev &&
      !prev.chair &&
      first &&
      first.t0 - prev.t1 < 4 &&
      /^(Answer|Question|Response|Reply)\s*:/i.test(first.text)
    ) {
      const extra = sentences.map((x, i) =>
        i === 0
          ? { ...x, text: x.text.replace(/^(Answer|Question|Response|Reply)\s*:\s*/i, "") }
          : x,
      );
      prev.sentences = [...prev.sentences, ...extra];
      prev.text = join(prev.sentences);
      prev.t1 = Math.max(prev.t1, r.t1);
      continue;
    }
    if (sentences[0])
      sentences[0] = { ...sentences[0], text: sentences[0].text.replace(/^[:\s]+/, "") };
    const text = join(sentences);
    const label =
      /^(The Speaker|The Chair|The Acting Speaker|The Deputy Speaker|The Hon\. the (?:Acting )?Speaker[^:]*|The (?:Acting |Deputy )Chair|Some Hon\. Senators|Hon\. Senators|An Hon\. Senator|Some Hon\. Members|An Hon\. Member)\s*:/i.test(
        text,
      );
    const words = text.split(" ").length;
    const chair = (label && words <= 30) || /^order[.,!]?\s*(order[.!]?)?$/i.test(text);
    let speaker: string | null = null;
    let party: string | null = null;
    if (!chair) {
      const named = /^([A-Z][\w.'’ -]{2,50}):\s/.exec(text);
      if (
        named &&
        !/^(The Speaker|The Chair|The Hon\. the|The (Acting|Deputy) Chair)|interpret|translat|^(answer|question|response|reply)$/i.test(
          named[1] ?? "",
        )
      )
        speaker = named[1] ?? null;
      else if (next) {
        speaker = next.speaker;
        party = next.party;
      }
      if (!party && speaker && GOVERNMENT_ROLE.test(speaker)) party = GOVERNMENT_PARTY;
      if (party === GOVERNMENT_PARTY) lastGov = { speaker, party };
      else lastOther = { speaker, party };
      next = null;
    }
    const s0 = sentences[0];
    turns.push({ t0: s0 ? s0.t0 : r.t0, t1: r.t1, text, speaker, party, chair, sentences });
  }
  return turns;
}

/** The party in government, for speakers the Speaker names by office. */
export const GOVERNMENT_PARTY = "Liberal";
export const GOVERNMENT_ROLE =
  /\b(prime minister|minister|government house leader|parliamentary secretary|secretary of state)\b/i;

/** A supercut's stretches (2026-12-08, the author's ask: everything the
 *  Opposition leader said in Question Period, with the answers he got, back
 *  to back). Each turn by the member starts a stretch, which runs through
 *  the government's answer that follows; stretches closer than 12 seconds
 *  join, so a question and its supplementary read as one exchange. */
export function exchangesFor(
  turns: Turn[],
  who: RegExp,
  window: { from: number; to: number } | null,
  maxAnswer = 75,
): Array<{ from: number; to: number }> {
  const inWindow = (t: Turn) => !window || (t.t0 >= window.from - 5 && t.t0 <= window.to);
  const live = turns.filter((t) => !t.chair && inWindow(t));
  const out: Array<{ from: number; to: number }> = [];
  for (let i = 0; i < live.length; i++) {
    const q = live[i];
    if (!q || !who.test(q.speaker ?? "")) continue;
    let to = q.t1;
    // One answer per question: the next speaker, when it is the government.
    const a = live[i + 1];
    if (
      a &&
      !who.test(a.speaker ?? "") &&
      (a.party === GOVERNMENT_PARTY || GOVERNMENT_ROLE.test(a.speaker ?? ""))
    )
      to = Math.min(a.t1, a.t0 + maxAnswer);
    const last = out[out.length - 1];
    if (last && q.t0 - last.to < 12) last.to = Math.max(last.to, to);
    else out.push({ from: q.t0, to });
  }
  return out;
}

/** Sentences with times, from the caption lines that make them. */
export function sentencesOf(parts: Cue[]): Sentence[] {
  const out: Sentence[] = [];
  let buf = "";
  let t0 = parts[0]?.t ?? 0;
  for (const p0 of parts) {
    const p = { ...p0, text: stripMarks(p0.text) };
    if (!p.text) continue;
    const bits = p.text.split(/(?<!\b(?:Mr|Mrs|Ms|Dr|St|Hon|No|Jr|Sr|Ste))(?<=[.?!])\s+/);
    for (const b of bits) {
      if (!buf) t0 = p.t;
      buf = buf ? `${buf} ${b}` : b;
      const ends = /[.?!]["”’]?$/.test(b) && !/\b(?:Mr|Mrs|Ms|Dr|St|Hon|No|Jr|Sr|Ste)\.$/.test(b);
      if (ends) {
        out.push({ t0, t1: p.end, text: buf.trim() });
        buf = "";
      }
    }
  }
  if (buf.trim()) out.push({ t0, t1: parts[parts.length - 1]?.end ?? t0, text: buf.trim() });
  return out;
}

/** Start and end of Question Period, if the Speaker called it. */
export function questionPeriod(cues: Cue[]): { from: number; to: number } | null {
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (c && /(^|>>\s*)oral questions\.?\s*$/i.test(c.text.trim()))
      return { from: c.t, to: c.t + 47 * 60 };
  }
  return null;
}

const FIGURE =
  /(\$\s?\d[\d,.]*\s*(?:million|billion|trillion|thousand|k)?|\b\d[\d,.]*\s*(?:per cent|percent|%)|\b\d[\d,.]*\s+(?:million|billion|trillion|thousand)\b|\b\d{1,3}(?:,\d{3})+\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|hundreds of|thousands of) (?:million|billion|trillion)\b)/gi;

export function figuresIn(text: string): string[] {
  return [...new Set((text.match(FIGURE) ?? []).map((f) => f.trim()))];
}

const PROCEDURE =
  /\b(point of order|unanimous consent|the question is on the motion|pursuant to standing order|i move that|petitions?|recorded division|call in the members|the yeas have it|nays have it|i would like to table|is it the pleasure)\b/i;

const wordRe = (term: string) =>
  new RegExp(`(^|[^a-z0-9])${norm(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`);

export function matchTerms(text: string, terms: Term[]): Term[] {
  const t = ` ${norm(text)} `;
  return terms.filter((x) => wordRe(x.term).test(t));
}

export interface ScoreContext {
  record: Term[];
  news: string[];
  qp: { from: number; to: number } | null;
  /** The recording's captions, for the room's reactions around a moment. */
  cues?: Cue[];
  /** Where the floor spoke French (heard through the interpreter). */
  french?: Span[];
}

/** A moment more than this share spoken in French is heard in the
 *  interpreter's voice, not the speaker's: it is never a candidate. */
export const MAX_FRENCH_SHARE = 0.2;

/** Words that carry moral emotion (after Brady et al. 2017, whose dictionary
 *  found each such word raised retweets by about a fifth). A short list of
 *  the ones politicians use. */
export const MORAL_EMOTION =
  /\b(shame|shameful|disgrace|disgraceful|betray(?:ed|al)?|lie|lies|lying|liar|corrupt(?:ion)?|scandal|outrage(?:ous)?|disgusting|cruel(?:ty)?|greed(?:y)?|fraud|cheat(?:ing)?|steal(?:ing)?|stole|stolen|hypocri(?:sy|te|tical)|coward(?:ly)?|contempt|insult(?:ing)?|abuse|reckless|incompetent|incompetence|arrogan(?:t|ce)|unacceptable|ashamed|fake|victims?|suffer(?:ing)?|died|dying|killed|desperate|chaos|crisis|broken|failed|failure|cover-?up|rigged|unfair|injustice)\b/gi;

/** Naming the other side (after Rathje et al. 2021: each out-group word
 *  raised the odds of a share by about two-thirds). */
export const OUT_GROUP =
  /\b(liberals?|conservatives?|tories|tory|the bloc|new democrats|ndp|this government|the prime minister|the leader of the opposition|poilievre|carney|the minister)\b/gi;

/** The room reacting: applause, laughter, interjections, the Speaker calling
 *  for order. Taken from the captions a little before and after a moment. */
export function heatAround(cues: Cue[] | undefined, start: number, end: number): string[] {
  if (!cues) return [];
  const out = new Set<string>();
  for (const c of cues) {
    if (c.t < start - 5 || c.t > end + 12) continue;
    const t = c.text.toLowerCase();
    if (/\[\s*(some )?applause\s*\]/.test(t)) out.add("applause");
    if (/\[\s*(some )?laughter\s*\]/.test(t)) out.add("laughter");
    if (/\[\s*interjections?\s*\]/.test(t)) out.add("interjections");
    if (/\border[.!,]\s*(order)?/.test(t) && /speaker|chair|^>>\s*order|^order/.test(t))
      out.add("the Speaker calling for order");
  }
  return [...out];
}

/** Captions marks that are not speech: [ applause ], (voice of interpreter)… */
export const stripMarks = (s: string) =>
  s
    .replace(/[\[(][^\])]{2,40}[\])]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function scoreWindow(
  text: string,
  start: number,
  end: number,
  ctx: ScoreContext,
): { score: number; reasons: string[]; related: Array<{ route: string; title: string }> } {
  const reasons: string[] = [];
  let score = 0;
  const figs = figuresIn(text);
  if (figs.length) {
    score += 2 * Math.min(3, figs.length);
    reasons.push(
      `States ${figs.length === 1 ? "a figure" : `${figs.length} figures`}: ${figs.slice(0, 3).join(", ")}`,
    );
  }
  const hits = matchTerms(text, ctx.record);
  const related = new Map<string, string>();
  for (const h of hits) for (const r of h.routes) related.set(r.route, r.title);
  if (hits.length) {
    score += 3 * Math.min(3, hits.length);
    reasons.push(
      `Covered on this site: ${hits
        .slice(0, 4)
        .map((h) => h.term)
        .join(", ")}`,
    );
  }
  const t = ` ${norm(text)} `;
  const news = ctx.news.filter((n) => wordRe(n).test(t));
  if (news.length) {
    score += 2 * Math.min(3, news.length);
    reasons.push(`In today's news: ${news.slice(0, 4).join(", ")}`);
  }
  if (ctx.qp && start >= ctx.qp.from && start <= ctx.qp.to) {
    score += 3;
    reasons.push("Question Period");
  }
  if (/\?/.test(text)) score += 1;
  const moral = [...new Set((text.match(MORAL_EMOTION) ?? []).map((w) => w.toLowerCase()))];
  if (moral.length) {
    score += 1.5 * Math.min(4, moral.length);
    reasons.push(`Moral and emotional words: ${moral.slice(0, 4).join(", ")}`);
  }
  const other = (text.match(OUT_GROUP) ?? []).length;
  if (other) {
    // Capped low: an opposition question names the government by habit, so
    // counting every mention would favour whoever is asking.
    score += Math.min(2, other);
    reasons.push(`Names the other side ${other === 1 ? "once" : `${other} times`}`);
  }
  const heat = heatAround(ctx.cues, start, end);
  if (heat.length) {
    score += 2.5 * heat.length;
    reasons.push(`The room reacts: ${heat.join(", ")}`);
  }
  if (PROCEDURE.test(text)) {
    score -= 5;
    reasons.push("Mostly procedure");
  }
  const dur = end - start;
  if (dur < MIN_S) score -= 3;
  if (dur > 60) score -= (dur - 60) / 15;
  return {
    score,
    reasons,
    related: [...related].slice(0, 3).map(([route, title]) => ({ route, title })),
  };
}

/** The sentence to quote in the post: the one carrying a figure or a covered
 *  subject, else the first full sentence of 6 to 30 words. */
export function quoteOf(sentences: Sentence[], ctx: ScoreContext): string {
  const fits = (s: Sentence) => {
    const n = s.text.split(" ").length;
    return n >= 6 && n <= 32;
  };
  const strong = sentences.find(
    (s) => fits(s) && (figuresIn(s.text).length > 0 || matchTerms(s.text, ctx.record).length > 0),
  );
  return (
    (strong ?? sentences.find(fits) ?? sentences[0])?.text.replace(/^Mr\.? Speaker,\s*/i, "") ?? ""
  );
}

/** The best window of whole sentences inside one turn. */
function bestWindow(turn: Turn, ctx: ScoreContext): Moment | null {
  const ss = turn.sentences;
  let best: Moment | null = null;
  for (let i = 0; i < ss.length; i++) {
    for (let j = i; j < ss.length; j++) {
      const a = ss[i];
      const b = ss[j];
      if (!a || !b) continue;
      const dur = b.t1 - a.t0;
      if (dur > MAX_S) break;
      if (dur < MIN_S && j < ss.length - 1) continue;
      const span = ss.slice(i, j + 1);
      const text = span.map((s) => s.text).join(" ");
      const s = scoreWindow(text, a.t0, b.t1, ctx);
      // A little credit for length up to a minute, so a full thought wins
      // over a fragment with the same signals.
      const score = s.score + Math.min(dur, 60) / 30;
      if (!best || score > best.score)
        best = {
          start: a.t0,
          end: b.t1,
          speaker: turn.speaker,
          party: turn.party,
          text,
          quote: quoteOf(span, ctx),
          score,
          reasons: s.reasons,
          related: s.related,
          kind: "remarks",
        };
    }
  }
  return best;
}

/** Every moment worth considering in one recording, best first. */
export function findMoments(
  cues: Cue[],
  ctx: Omit<ScoreContext, "qp">,
  members?: Map<string, Member>,
  limit = 20,
): Moment[] {
  const qp = questionPeriod(cues);
  const full: ScoreContext = { ...ctx, qp, cues };
  const turns = turnsOf(cues, members);
  const out: Moment[] = [];
  const speaking = turns.filter((t) => !t.chair && t.text.split(" ").length >= 12);
  for (let k = 0; k < speaking.length; k++) {
    const turn = speaking[k];
    if (!turn) continue;
    const inQp = qp && turn.t0 >= qp.from && turn.t0 <= qp.to;
    const answer = speaking[k + 1];
    const asks = !GOVERNMENT_ROLE.test(turn.speaker ?? "") && turn.party !== GOVERNMENT_PARTY;
    const answers =
      !!answer && (GOVERNMENT_ROLE.test(answer.speaker ?? "") || answer.party === GOVERNMENT_PARTY);
    if (inQp && answer && asks && answers && answer.t0 - turn.t1 < 20) {
      const dur = answer.t1 - turn.t0;
      if (dur <= EXCHANGE_MAX_S && dur >= MIN_S) {
        const text = `${turn.text} ${answer.text}`;
        const s = scoreWindow(text, turn.t0, answer.t1, full);
        out.push({
          start: turn.t0,
          end: answer.t1,
          speaker: [turn.speaker, answer.speaker].filter(Boolean).join(" and ") || null,
          party: turn.party,
          text,
          quote: quoteOf([...turn.sentences, ...answer.sentences], full),
          score: s.score + 2,
          reasons: [...s.reasons, "A question and its answer"],
          related: s.related,
          kind: "exchange",
        });
      }
    }
    const w = bestWindow(turn, full);
    if (w) out.push(w);
  }
  const all = turns.flatMap((t) =>
    t.sentences.map((s) => ({ ...s, speaker: t.chair ? "The Speaker" : t.speaker })),
  );
  return out
    .filter((m) => m.score > 0 && frenchShare(ctx.french ?? [], m.start, m.end) <= MAX_FRENCH_SHARE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((m) => ({
      ...m,
      around: all.filter((s) => s.t1 >= m.start - 25 && s.t0 <= m.end + 25).slice(0, 40),
    }));
}

/** The day's picks: best first, a little weight off a party or a recording
 *  already picked, and no two moments that overlap. */
export function pickDay<
  T extends { score: number; party: string | null; source: string; start: number; end: number },
>(moments: T[], n = 3): T[] {
  const chosen: T[] = [];
  const pool = [...moments];
  while (chosen.length < n && pool.length) {
    let bestI = -1;
    let bestV = Number.NEGATIVE_INFINITY;
    pool.forEach((m, i) => {
      if (chosen.some((c) => c.source === m.source && m.start < c.end && c.start < m.end)) return;
      let v = m.score;
      if (m.party && chosen.some((c) => c.party === m.party)) v *= 0.75;
      v *= 0.85 ** chosen.filter((c) => c.source === m.source).length;
      if (v > bestV) {
        bestV = v;
        bestI = i;
      }
    });
    if (bestI < 0) break;
    const [m] = pool.splice(bestI, 1);
    if (m) chosen.push(m);
  }
  return chosen;
}

const STOP = new Set(
  "why how what when who where will about after again against also among another because before being between both canada canadas canadian canadians could does down each even every from have into last like made make many more most much must news only other over said same should some such than that their them then there these they this those through under until very what when where which while will with would year years your 2025 2026 2027 first second third update updates live watch video says said report reports new news ottawa federal government minister ministers province provinces week weeks today liberal liberals conservative conservatives tory tories bloc ndp carney poilievre pierre mark prime leader parliament house commons".split(
    " ",
  ),
);

/** Words worth matching from a set of headlines: capitalised names, bill
 *  numbers and acronyms that appear in at least `min` headlines. */
export function headlineTerms(titles: string[], min = 2): string[] {
  const count = new Map<string, number>();
  for (const title of titles) {
    const seen = new Set<string>();
    const words = title.replace(/[“”"’']/g, "'").split(/[\s,:;()|]+/);
    for (let i = 0; i < words.length; i++) {
      const w = (words[i] ?? "").replace(/^'+|'+$|'s$/g, "").replace(/[.!?]+$/, "");
      if (!w) continue;
      const bill = /^[CS]-\d{1,3}$/.test(w);
      const acro = /^[A-Z]{3,6}$/.test(w);
      const proper = /^[A-Z][a-zÀ-ÿ]{3,}$/.test(w);
      if (!bill && !acro && !proper) continue;
      const k = w.toLowerCase();
      if (STOP.has(k) || seen.has(k)) continue;
      seen.add(k);
      count.set(w, (count.get(w) ?? 0) + 1);
    }
  }
  return [...count].filter(([, n]) => n >= min).map(([w]) => w);
}

/** Months and days: capitalised wherever they are written, never a subject. */
const CALENDAR = new Set(
  "january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday".split(
    " ",
  ),
);

/** Every word written in lowercase somewhere in these texts: a capitalised
 *  title word found here is an ordinary word ("Less", "Morning",
 *  "Influencer"), one never written in lowercase is a name ("Roshel",
 *  "Stellantis", "Brampton"). */
export function lowercaseWords(texts: string[]): Set<string> {
  const out = new Set<string>();
  for (const t of texts) {
    // Addresses, paths and file names are left out: "stellantis.com",
    // "/articles/roshel-and-the-brampton-plant" and "ontario.ca" write names
    // in lowercase.
    const prose = t.replace(
      /\S*[/@]\S*|\S+\.(?:com|ca|org|gov|net|edu|io|uk|int|pdf|html?|md)\b\S*|`[^`]*`/gi,
      " ",
    );
    for (const m of prose.matchAll(/(?<![\w.-])[a-zà-ÿ][a-zà-ÿ']{2,}(?![\w.-])/g)) out.add(m[0]);
  }
  return out;
}

/** The names in one title: bills and acronyms always, and a capitalised
 *  word of four letters or more that is never written in lowercase in the
 *  site's own text (`lower`: its pieces' titles, summaries and bodies). Until 2026-12-18 every capital
 *  counted, and Title Case report titles ("Choosing Less to Keep a Small
 *  Sum") filled the list with "Less", "Terms", "Coverage", "Morning" and
 *  "Influencer", so CTV's profile of a beauty influencer and two UN clips
 *  read as on this site's subjects. */
export function titleNames(title: string, lower: Set<string>): string[] {
  const out: string[] = [];
  for (const raw of title.replace(/[“”"’']/g, "'").split(/[\s,:;()|/—–]+/)) {
    const w = raw
      .replace(/^['"]+|['"]+$/g, "")
      .replace(/'s$/, "")
      .replace(/[.!?]+$/, "");
    if (/^[CS]-\d{1,3}$/.test(w) || /^[A-Z]{3,6}$/.test(w)) out.push(w);
    else if (/^[A-Z][a-zà-ÿ]{3,}$/.test(w)) {
      const k = w.toLowerCase();
      if (!lower.has(k) && !STOP.has(k) && !CALENDAR.has(k)) out.push(w);
    }
  }
  return [...new Set(out)];
}

/** Terms from this site's own pieces: the names, bills and acronyms in their
 *  titles (`titleNames`) and tags, each pointing back to the pieces that use
 *  it. A term used by more than five pieces is too general to mean anything. */
export function recordTerms(
  pieces: Array<{ route: string; title: string; dek?: string; tags?: string[] }>,
  lower: Set<string> = lowercaseWords(pieces.flatMap((p) => [p.title, p.dek ?? ""])),
): Term[] {
  const map = new Map<string, Array<{ route: string; title: string }>>();
  for (const p of pieces) {
    const terms = new Set([
      ...titleNames(p.title, lower),
      ...(p.tags ?? []).filter((t) => /[A-Z0-9]/.test(t)),
    ]);
    for (const t of terms) {
      if (t.length < 4 && !/^[CS]-\d/.test(t)) continue;
      const k = t.toLowerCase();
      if (STOP.has(k)) continue;
      const list = map.get(t) ?? [];
      list.push({ route: p.route, title: p.title });
      map.set(t, list);
    }
  }
  return [...map]
    .filter(([, routes]) => routes.length <= 5)
    .map(([term, routes]) => ({ term, routes: routes.slice(0, 3) }));
}
