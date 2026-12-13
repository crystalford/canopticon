// The timing score (2026-12-10, the author: a cut the editor scores 6 can
// still be worth posting when "he's talking about something … the topic
// right now is buzzing" and nobody has posted it yet; the platforms' own
// rankings may pass it over the way ours did). The editor scores the moment;
// this scores its timing, in code: is its subject in today's headlines, and
// has today's news already quoted this person on it? A hot subject nobody has
// quoted adds 2 to the posting score the lanes use, a hot one few have quoted
// adds 1, anything else 0. The editor's own score is kept as it is.

type Fetch = typeof fetch;

const STOP = new Set(
  "about after again against also among announces announce asks before being between could during every from have into just like more most much over said says should since some still than that their them then there these they this those through today under until very what when where which while will with would year years week minister premier leader government ottawa canada canadian canadians federal province provincial house says tells told press presses pressed news conference speaks remarks update".split(
    " ",
  ),
);

/** The speaker's name as the news would write it: the headline's first word
 *  when it is a name ("Ford tells Toronto council…"), else the last word of
 *  the speaker's own name ("Pierre Poilievre (Battle River—Crowfoot)"). */
export function surnameOf(headline: string, speaker: string | null): string | null {
  const first = /^([A-Z][a-zA-Z'’-]{2,})\b/.exec(headline.trim())?.[1];
  if (first && !STOP.has(first.toLowerCase()) && !/^(The|Every|Who|What|Why|How)$/.test(first))
    return first.replace(/['’]s$/, "");
  const name = (speaker ?? "")
    .replace(/\(.*\)/, "")
    .replace(/^(Hon\.|Right Hon\.|Rt\. Hon\.|Mr\.|Ms\.|Mrs\.|Dr\.)\s*/i, "")
    .trim();
  if (!name || /\b(Minister|Speaker|Leader|Secretary|Chair|President|Senator)\b/i.test(name))
    return null;
  return name.split(/\s+/).pop() ?? null;
}

/** The words that say what a cut is about: its story's name, then its
 *  headline's, without the speaker's name or common words. */
export function subjectWords(
  story: string | null,
  headline: string,
  surname: string | null,
): string[] {
  const out: string[] = [];
  for (const w of `${story ?? ""} ${headline}`.toLowerCase().match(/[a-zà-ÿ][a-zà-ÿ'-]{3,}/g) ??
    []) {
    const word = w.replace(/['’]s$/, "");
    if (STOP.has(word) || word === surname?.toLowerCase() || out.includes(word)) continue;
    out.push(word);
  }
  return out.slice(0, 4);
}

/** How many of today's headlines share the cut's subject: two of its words,
 *  or one when it has only one. */
export function hotIn(words: string[], headlines: string[]): number {
  if (!words.length) return 0;
  const need = Math.min(2, words.length);
  return headlines.filter((h) => {
    const low = h.toLowerCase();
    return words.filter((w) => low.includes(w)).length >= need;
  }).length;
}

/** Today's news stories naming this person on this subject (Google News,
 *  the last day). Null when the search fails. */
export async function quotedToday(
  surname: string,
  words: string[],
  f: Fetch = fetch,
): Promise<number | null> {
  const q = encodeURIComponent(`${surname} ${words.slice(0, 2).join(" ")} when:1d`);
  try {
    const res = await f(`https://news.google.com/rss/search?q=${q}&hl=en-CA&gl=CA&ceid=CA:en`, {
      headers: { "user-agent": "Mozilla/5.0" },
    });
    if (!res.ok) return null;
    return ((await res.text()).match(/<item>/g) ?? []).length;
  } catch {
    return null;
  }
}

export interface Timing {
  points: 0 | 1 | 2;
  why: string;
}

export function timingOf(hot: number, quoted: number | null, who: string | null): Timing {
  if (!hot) return { points: 0, why: "Its subject is not in today's headlines." };
  const name = who ?? "the speaker";
  if (quoted === null) return { points: 1, why: "Its subject is in today's headlines." };
  if (quoted === 0)
    return {
      points: 2,
      why: `Its subject is in today's headlines, and no story today quotes ${name} on it.`,
    };
  if (quoted <= 2)
    return {
      points: 1,
      why: `Its subject is in today's headlines; ${quoted} ${quoted === 1 ? "story quotes" : "stories quote"} ${name} on it.`,
    };
  return {
    points: 0,
    why: `Its subject is in today's headlines, but ${quoted} stories already quote ${name} on it.`,
  };
}

/** A cut's timing, from its headline, story and speaker and today's
 *  headlines (one news search). */
export async function timingFor(
  cut: { headline: string; story: string | null; speaker: string | null },
  headlines: string[],
  f: Fetch = fetch,
): Promise<Timing> {
  const who = surnameOf(cut.headline, cut.speaker);
  const words = subjectWords(cut.story, cut.headline, who);
  const hot = hotIn(words, headlines);
  if (!hot || !who) return timingOf(hot, null, who);
  return timingOf(hot, await quotedToday(who, words, f), who);
}

/** A cut on one of the day's biggest stories (src/clips/bigtoday.ts): at
 *  least one point, with the story named. */
export function withBig(
  t: Timing | null,
  story: { title: string; outlets: string[] },
  top = false,
): Timing {
  const note = top
    ? `It is on the biggest story in the news right now (${story.outlets.length} outlets): ${story.title}.`
    : `It is on one of today's biggest stories (${story.outlets.length} outlets): ${story.title}.`;
  const least = top ? 2 : 1;
  if (!t) return { points: least, why: note };
  return { points: Math.max(t.points, least) as 1 | 2, why: `${t.why} ${note}` };
}
