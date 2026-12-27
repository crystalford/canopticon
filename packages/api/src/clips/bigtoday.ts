// Big today (2026-12-13, the author: the clipper surfs its sources and
// discovers, but "when I open up the globe and mail … I can instantly see what
// is the big topics of the day", and this weekend's was the Canada-India trade
// deal; the system had cut seven clips on it and none reached the story desk,
// the essay ideas or a commentary). This reads the news the way a reader
// scans front pages, with no model: Google News' Canadian top stories (each
// item already a story, with up to five articles from different outlets) and
// its Canada section, then the politics feeds of the Globe and Mail, CBC and
// Global and Google's "Canada politics" search. A story is ranked by how many
// outlets carry it, how many politics headlines it holds and its place in
// Google's top stories; only stories in at least one politics feed count, so a
// sports final or a blast abroad never leads. Each check keeps a snapshot.
//
// What uses it: the clipper's hunting (videos and press conferences on a big
// story are read first), the posting score (a clip on a big story gets at
// least one timing point), the story desk (a big story's clips show even below
// its usual bar), the essay ideas, and the Big today card on Overview.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { type ClipEvent, liveEvents, whenWords } from "./events";

type Fetch = typeof fetch;

export interface NewsArticle {
  title: string;
  outlet: string;
}

export interface BigStory {
  /** Its lead headline, without the outlet. */
  title: string;
  /** A link to the lead article (Google News' link where that is the source). */
  link: string | null;
  outlets: string[];
  articles: NewsArticle[];
  /** The words its headlines share most, most telling first. */
  terms: string[];
  /** The words that tell it from every other story today: a clip or video
   *  matches it when its words include one of these. */
  keys: string[];
  /** Headlines from the politics feeds that are on it. */
  politics: number;
  /** Its place in Google News' Canadian top stories, 1 first; null if absent. */
  top: number | null;
  score: number;
  /** Set when this is an event on the radar (events.ts), not a news story. */
  event?: { id: string; when: string; where: string; why: string; watch: string[] };
}

const UA = { "user-agent": "Mozilla/5.0" };
const GOOGLE = "hl=en-CA&gl=CA&ceid=CA:en";
export const TOP_FEED = `https://news.google.com/rss?${GOOGLE}`;
export const NATION_FEED = `https://news.google.com/rss/headlines/section/topic/NATION?${GOOGLE}`;
export const POLITICS_FEEDS: Array<{ url: string; outlet: string | null }> = [
  { url: `https://news.google.com/rss/search?q=Canada+politics+when:1d&${GOOGLE}`, outlet: null },
  {
    url: "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/politics/",
    outlet: "The Globe and Mail",
  },
  { url: "https://www.cbc.ca/webfeed/rss/rss-politics", outlet: "CBC" },
  { url: "https://globalnews.ca/politics/feed/", outlet: "Global News" },
];

/** The outlets' own front pages, read when Google's top stories come back
 *  empty (2026-12-13: Google answered the Worker 503 from mid-morning). CBC's
 *  top stories are in its editors' order, so their place stands in for
 *  Google's; the others list their Canadian news newest first and only add
 *  outlets to a story. */
export const FRONT_FEEDS: Array<{ url: string; outlet: string; ordered: boolean; take: number }> = [
  {
    url: "https://www.cbc.ca/webfeed/rss/rss-topstories",
    outlet: "CBC",
    ordered: true,
    take: 15,
  },
  {
    url: "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/canada/",
    outlet: "The Globe and Mail",
    ordered: false,
    take: 30,
  },
  { url: "https://globalnews.ca/canada/feed/", outlet: "Global News", ordered: false, take: 10 },
  {
    url: "https://www.thestar.com/search/?f=rss&t=article&c=news/canada*&l=50&s=start_time&sd=desc",
    outlet: "Toronto Star",
    ordered: false,
    take: 30,
  },
  { url: "https://toronto.citynews.ca/feed/", outlet: "CityNews", ordered: false, take: 15 },
];

/** How many stories the card shows, and how far down a story still counts as
 *  big for the posting score and the desk. */
export const BIG_SHOWN = 6;
export const BIG_COUNTS = 5;
/** What a video on a big story adds to its rank before downloading
 *  (`newsRank` in ytsrc.ts): enough to clear NEWS_READ_MIN_RANK and
 *  TOP_STORY_RANK with a leader named. */
export const BIG_RANK = 4;

const STOP = new Set(
  "thousand hundred dozen the and for are but not you all can had her his its our out was has who how why now one two off may per via yet set new big top key ten six win wins won lose lost amid near says about after again against also among amid announces announce asks before being between could during every from have into just like more most much over said says should since some still than that their them then there these they this those through today under until very what when where which while will with would year years week weeks minister ministers premier leader government ottawa canada canadian canadians federal province provincial house tells told press presses pressed news conference speaks remarks update live watch video podcast here how why who new first last back down make makes made gets get take takes calls call says say could amid plan plans report reports says inside opinion analysis column editorial letters".split(
    " ",
  ),
);

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8216;|&lsquo;/g, "‘")
    .replace(/&#8220;|&ldquo;/g, "“")
    .replace(/&#8221;|&rdquo;/g, "”")
    .replace(/&#8212;|&mdash;/g, "—")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .trim();

/** "Canada, India clinch trade deal - Reuters" → its title and outlet. */
export function splitOutlet(raw: string): NewsArticle {
  const t = decode(raw);
  const m = /^(.*\S)\s+-\s+([^-]{2,60})$/.exec(t);
  return m ? { title: (m[1] ?? "").trim(), outlet: (m[2] ?? "").trim() } : { title: t, outlet: "" };
}

const items = (xml: string) =>
  [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1] ?? "");
const tag = (it: string, name: string) =>
  new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(it)?.[1] ?? "";

export interface GoogleCluster {
  lead: NewsArticle;
  link: string | null;
  articles: NewsArticle[];
  position: number;
}

/** A Google News section: each item is a story, its description an ordered
 *  list of up to five articles with their outlets. */
export function parseGoogle(xml: string): GoogleCluster[] {
  return items(xml).map((it, i) => {
    const lead = splitOutlet(tag(it, "title"));
    const desc = decode(tag(it, "description"));
    const articles: NewsArticle[] = [];
    for (const m of desc.matchAll(/<a[^>]*>([^<]*)<\/a>\s*<font[^>]*>([^<]*)<\/font>/g))
      articles.push({ title: decode(m[1] ?? ""), outlet: decode(m[2] ?? "") });
    if (!articles.length) articles.push(lead);
    const link = decode(tag(it, "link")) || null;
    return { lead, link, articles, position: i + 1 };
  });
}

/** A plain feed's headlines, each with its outlet: the feed's own, else the
 *  one Google names. */
export function parseHeadlines(xml: string, outlet: string | null): NewsArticle[] {
  return items(xml)
    .map((it) => {
      const raw = tag(it, "title");
      if (outlet) return { title: decode(raw), outlet };
      const src = decode(tag(it, "source"));
      const a = splitOutlet(raw);
      return { title: a.title, outlet: src || a.outlet };
    })
    .filter((a) => a.title.length > 12);
}

/** The words of a headline that can say what it is about: lower case, plural
 *  s dropped, common words left out. */
export function wordsOf(text: string): string[] {
  const out: string[] = [];
  // "Canada-India" is two words; "C-39" stays one.
  const lower = text.toLowerCase().replace(/([a-zà-ÿ]{3,})-(?=[a-zà-ÿ]{3,})/g, "$1 ");
  for (const raw of lower.match(/[a-zà-ÿ][a-zà-ÿ0-9'’.-]*[a-zà-ÿ0-9]/g) ?? []) {
    const w = stem(raw.replace(/['’]s$/, "").replace(/\./g, ""));
    if (w.length < 3 || STOP.has(w) || out.includes(w)) continue;
    out.push(w);
  }
  return out;
}

// A people's name counts as its country ("Indian PM Modi" and "Canada-India
// trade" are one story; 2026-12-13, the front pages split them).
const COUNTRY: Record<string, string> = {
  indian: "india",
  chinese: "china",
  ukrainian: "ukraine",
  israeli: "israel",
  russian: "russia",
  mexican: "mexico",
  palestinian: "palestine",
  iranian: "iran",
};
const stem = (w: string) => COUNTRY[w] ?? (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);

/** Words many different stories share (the leaders, the parties, the usual
 *  nouns of politics): a shared one counts half when a headline is matched to
 *  a story, and none of them is ever a story's key. */
const COMMON = new Set(
  "carney poilievre trump ford eby smith legault singh freeland champagne anand joly liberal conservative ndp bloc tory tories party parties mp mps mpp election vote voter poll trade deal talk tariff tax taxe bill law court budget cost money billion million job worker economy economic price prices canada-u us u.s american america national public official officials pm prime president country nation world global state states city cities ontario quebec alberta british columbia b.c toronto vancouver".split(
    " ",
  ),
);

interface Unit {
  articles: NewsArticle[];
  lead: NewsArticle;
  link: string | null;
  top: number | null;
  politics: boolean;
}

interface Group {
  lead: NewsArticle;
  link: string | null;
  articles: NewsArticle[];
  politics: NewsArticle[];
  top: number | null;
}

const share = (a: string[], b: string[]) => a.filter((w) => b.includes(w)).length;
const weight = (a: string[], b: string[]) =>
  a.filter((w) => b.includes(w)).reduce((n, w) => n + (COMMON.has(w) ? 0.5 : 1), 0);

/** The words a story's headlines mostly share: in at least a third of them
 *  (all of them while it has one or two). */
function coreOf(g: Group): string[] {
  const titles = [...g.articles, ...g.politics].map((a) => wordsOf(a.title));
  const count = new Map<string, number>();
  for (const t of titles) for (const w of t) count.set(w, (count.get(w) ?? 0) + 1);
  const need = titles.length <= 2 ? 1 : Math.ceil(titles.length / 3);
  return [...count].filter(([, n]) => n >= need).map(([w]) => w);
}

/** Groups the sections and the politics headlines into stories and ranks
 *  them. Each Google story, then each politics headline, joins the story
 *  whose core words it shares most (a weight of one and a half, a common word
 *  counting half, at least one shared word not common), else starts its own. Pure, for the tests. */
export function rankBig(
  top: GoogleCluster[],
  nation: GoogleCluster[],
  politics: NewsArticle[],
): BigStory[] {
  const units: Unit[] = [
    ...top.map((c) => ({
      articles: c.articles,
      lead: c.lead,
      link: c.link,
      top: c.position,
      politics: false,
    })),
    ...nation.map((c) => ({
      articles: c.articles,
      lead: c.lead,
      link: c.link,
      top: null,
      politics: false,
    })),
    ...politics.map((h) => ({ articles: [h], lead: h, link: null, top: null, politics: true })),
  ];
  const groups: Group[] = [];
  const cores: string[][] = [];
  for (const u of units) {
    const w = wordsOf(u.articles.map((a) => a.title).join(" "));
    let best = -1;
    let bestW = 0;
    for (const [i, core] of cores.entries()) {
      const n = weight(w, core);
      const telling = w.some((x) => !COMMON.has(x) && core.includes(x));
      // The first politics headline to join a story needs the stronger match
      // (2026-12-13: one shared word put a Commons vote under an MLS final).
      // Two of Google's own stories join only on the stronger match too
      // (2026-12-13: a vigil for a chef, "thousands rally in Toronto", joined
      // the India deal's rally).
      const g_ = groups[i] as Group;
      const need =
        (u.politics && !g_.politics.length) || (u.top !== null && g_.top !== null) ? 2 : 1.5;
      if (n >= need && telling && n > bestW) {
        best = i;
        bestW = n;
      }
    }
    const g: Group =
      best >= 0
        ? (groups[best] as Group)
        : { lead: u.lead, link: u.link, articles: [], politics: [], top: u.top };
    if (best < 0) {
      groups.push(g);
      cores.push([]);
    }
    if (u.politics) {
      if (!g.politics.some((a) => a.title === u.lead.title)) g.politics.push(u.lead);
    } else {
      for (const a of u.articles)
        if (!g.articles.some((b) => b.title === a.title)) g.articles.push(a);
      if (u.top !== null && (g.top === null || u.top < g.top)) g.top = u.top;
    }
    cores[best >= 0 ? best : groups.length - 1] = coreOf(g);
  }

  const termsOf = (g: Group) => {
    const titles = [...g.articles, ...g.politics].map((a) => wordsOf(a.title));
    const count = new Map<string, number>();
    for (const t of titles) for (const w of t) count.set(w, (count.get(w) ?? 0) + 1);
    return [...count].filter(([, n]) => n >= 2 || titles.length === 1).sort((a, b) => b[1] - a[1]);
  };
  // Angles of one story join it (2026-12-13: the deal, the tariffs, the
  // rally and Punjab's politics were six stories, all on Modi's visit): two
  // stories where one's three main words and the other's four share one that is not
  // common are one.
  const size = (g: Group) => g.articles.length + g.politics.length;
  let merged = true;
  while (merged) {
    merged = false;
    groups.sort((a, b) => size(b) - size(a));
    outer: for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i] as Group;
        const b = groups[j] as Group;
        // Only stories the politics feeds carry are joined (a sports final
        // shares "final" with a Commons vote).
        if (!a.politics.length || !b.politics.length) continue;
        const ta = termsOf(a).map(([w]) => w);
        const tb = termsOf(b).map(([w]) => w);
        // A story of one or two headlines offers all its words.
        const lead = (g: Group, t: string[]) => (size(g) <= 2 ? t : t.slice(0, 3));
        const joins = (x: string[], y: string[]) =>
          x.some((w) => !COMMON.has(w) && y.slice(0, 4).includes(w));
        if (!joins(lead(a, ta), tb) && !joins(lead(b, tb), ta)) continue;
        for (const x of b.articles)
          if (!a.articles.some((y) => y.title === x.title)) a.articles.push(x);
        for (const x of b.politics)
          if (!a.politics.some((y) => y.title === x.title)) a.politics.push(x);
        if (b.top !== null && (a.top === null || b.top < a.top)) {
          a.top = b.top;
          a.lead = b.lead;
          a.link = b.link;
        }
        groups.splice(j, 1);
        merged = true;
        break outer;
      }
  }
  // A story counts only once a politics feed carries it.
  const kept = groups.filter((g) => g.politics.length > 0);
  const scored = kept.map((g) => {
    const outlets = [
      ...new Set([...g.articles, ...g.politics].map((a) => a.outlet).filter(Boolean)),
    ];
    const topBonus = g.top === null ? 0 : g.top === 1 ? 3 : g.top <= 3 ? 2 : g.top <= 10 ? 1 : 0;
    return { g, outlets, terms: termsOf(g), score: outlets.length + g.politics.length + topBonus };
  });
  scored.sort((a, b) => b.score - a.score || (a.g.top ?? 99) - (b.g.top ?? 99));
  // A key tells a story from the other big ones: in two of its headlines
  // (or its only one), in no other leading story's core, never a common word.
  // (Stories carried by one outlet do not count: an angle left on its own
  // would otherwise take its story's own words from it.)
  const leading = scored.filter((x) => x.outlets.length >= 2).slice(0, 12);
  const out = scored.map((x): BigStory => {
    const others = leading.filter((o) => o !== x).map((o) => coreOf(o.g));
    const keys = x.terms
      .filter(
        ([w, n]) =>
          !COMMON.has(w) && (n >= 2 || x.terms.length < 3) && !others.some((c) => c.includes(w)),
      )
      .map(([w]) => w)
      .slice(0, 5);
    const all_ = [...x.g.articles, ...x.g.politics];
    // Google's lead where Google grouped it; else the headline sharing most
    // of the story's main words.
    const main = x.terms.slice(0, 6).map(([w]) => w);
    const title =
      x.g.top !== null
        ? x.g.lead.title
        : ([...all_].sort(
            (p, q) => share(wordsOf(q.title), main) - share(wordsOf(p.title), main),
          )[0]?.title ?? x.g.lead.title);
    return {
      title,
      link: x.g.link,
      outlets: x.outlets,
      articles: all_.slice(0, 12),
      terms: x.terms.map(([w]) => w).slice(0, 8),
      keys,
      politics: x.g.politics.length,
      top: x.g.top,
      score: x.score,
    };
  });
  return out.filter((s) => s.outlets.length >= 2 && s.keys.length);
}

/** Whether a text (a clip's story and headline, a video's title) is on a
 *  story: it carries one of the story's three strongest keys, or two of
 *  them. */
export function onStory(text: string, s: Pick<BigStory, "keys" | "terms">): boolean {
  const w = wordsOf(text);
  return s.keys.slice(0, 3).some((k) => w.includes(k)) || share(s.keys, w) >= 2;
}

/** The first of the stories (biggest first) a text is on. */
export function storyFor<T extends Pick<BigStory, "keys" | "terms">>(
  text: string,
  stories: T[],
): T | null {
  return stories.find((s) => onStory(text, s)) ?? null;
}

/** The front pages as Google-like stories of one headline each: the ordered
 *  ones as top stories at their place, the rest as section stories. Pure,
 *  for the tests. */
export function frontClusters(
  xmls: string[],
  feeds = FRONT_FEEDS,
): { top: GoogleCluster[]; nation: GoogleCluster[] } {
  const top: GoogleCluster[] = [];
  const nation: GoogleCluster[] = [];
  for (const [i, feed] of feeds.entries())
    for (const [j, a] of parseHeadlines(xmls[i] ?? "", feed.outlet)
      .slice(0, feed.take)
      .entries()) {
      const c = { lead: a, link: null, articles: [a], position: j + 1 };
      (feed.ordered ? top : nation).push(c);
    }
  return { top, nation };
}

/** Reads the feeds and ranks today's stories. */
export async function readBig(
  f: Fetch = fetch,
  report?: { feeds: Record<string, string> },
): Promise<BigStory[]> {
  const get = async (u: string) => {
    const name = u === TOP_FEED ? "google-top" : u === NATION_FEED ? "google-canada" : u;
    try {
      const res = await f(u, { headers: UA });
      if (report) report.feeds[name] = String(res.status);
      return res.ok ? await res.text() : "";
    } catch (e) {
      if (report) report.feeds[name] = (e as Error).message.slice(0, 80);
      return "";
    }
  };
  const [top, nation, ...rest] = await Promise.all([
    get(TOP_FEED),
    get(NATION_FEED),
    ...POLITICS_FEEDS.map((p) => get(p.url)),
  ]);
  const politics = POLITICS_FEEDS.flatMap((p, i) => parseHeadlines(rest[i] ?? "", p.outlet));
  const gTop = parseGoogle(top ?? "").slice(0, 25);
  const gNation = parseGoogle(nation ?? "").slice(0, 25);
  if (gTop.length) return rankBig(gTop, gNation, politics);
  // Google refused: the outlets' own front pages in its place.
  const fronts = frontClusters(await Promise.all(FRONT_FEEDS.map((p) => get(p.url))));
  return rankBig(fronts.top, [...gNation, ...fronts.nation], politics);
}

interface Row {
  taken_at: string;
  rank: number;
  title: string;
  link: string | null;
  outlets: string;
  articles: string;
  terms: string;
  keys: string;
  politics: number;
  top: number | null;
  score: number;
}

const json = <T>(s: string, d: T): T => {
  try {
    return JSON.parse(s) as T;
  } catch {
    return d;
  }
};

const fromRow = (r: Row): BigStory & { rank: number; taken_at: string } => ({
  rank: r.rank,
  taken_at: r.taken_at,
  title: r.title,
  link: r.link,
  outlets: json(r.outlets, []),
  articles: json(r.articles, []),
  terms: json(r.terms, []),
  keys: json(r.keys, []),
  politics: r.politics,
  top: r.top,
  score: r.score,
});

/** A snapshot without Google is not kept while a full one this recent is
 *  (Google answers the Worker 503 at times). */
export const FULL_KEEP_H = 12;

/** How often the news is read again: at most once in this many minutes. */
export const BIG_EVERY_MIN = 25;

/** Reads the news and keeps a snapshot, unless one was kept in the last
 *  BIG_EVERY_MIN minutes; returns the latest either way. */
export async function refreshBig(
  env: Env,
  f: Fetch = fetch,
  now = new Date(),
): Promise<Array<BigStory & { rank: number }>> {
  const snap = await latestSnapshot(env).catch(() => []);
  const last = withEvents(snap, now);
  const at = snap[0]?.taken_at;
  if (at && now.getTime() - Date.parse(at) < BIG_EVERY_MIN * 60_000) return last;
  const stories = (await readBig(f)).slice(0, 12);
  if (!stories.length) return last;
  // Without Google's top stories the ranking is only the three politics
  // feeds, so a story every outlet carries counts three (2026-12-13: Google
  // stopped answering the Worker mid-morning and the India deal, 38 outlets
  // at 9:30, fell to a 3-outlet item). Keep the last full snapshot instead
  // (the front pages stand in for Google when they answer, and count as full).
  if (!stories.some((s) => s.top !== null)) {
    const full = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM news_stories WHERE top IS NOT NULL AND taken_at >= ?",
      [new Date(now.getTime() - FULL_KEEP_H * 3600_000).toISOString()],
    ).catch(() => []);
    if ((full[0]?.n ?? 0) > 0) return last;
  }
  const taken = now.toISOString();
  for (const [i, s] of stories.entries())
    await run(
      env.DB,
      `INSERT OR REPLACE INTO news_stories (taken_at, rank, title, link, outlets, articles, terms, keys, politics, top, score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        taken,
        i + 1,
        s.title,
        s.link,
        JSON.stringify(s.outlets),
        JSON.stringify(s.articles),
        JSON.stringify(s.terms),
        JSON.stringify(s.keys),
        s.politics,
        s.top,
        s.score,
      ],
    );
  await run(env.DB, "DELETE FROM news_stories WHERE taken_at < ?", [
    new Date(now.getTime() - 30 * 86400_000).toISOString(),
  ]).catch(() => {});
  return withEvents(
    stories.map((s, i) => ({ ...s, rank: i + 1, taken_at: taken })),
    now,
  );
}

/** An event on the radar as a story (2026-12-16, events.ts): its strong
 *  words fill the three places a single word is enough, its pair words follow
 *  (two needed), so onStory and storyFor treat it as they treat the news. */
export function eventStory(
  e: ClipEvent,
  takenAt: string,
): BigStory & { rank: number; taken_at: string } {
  const strong = [...new Set(e.strong.flatMap((w) => wordsOf(w)))].slice(0, 3);
  // Places a word can never fill, so a pair word is never enough alone.
  while (strong.length < 3) strong.push(`\u0000${strong.length}`);
  const pairs = [...new Set(e.pairs.flatMap((w) => wordsOf(w)))].filter((w) => !strong.includes(w));
  return {
    title: `${e.name}, ${e.where}`,
    link: e.link,
    outlets: [],
    articles: [],
    terms: [...strong.filter((w) => !w.startsWith("\u0000")), ...pairs],
    keys: [...strong, ...pairs],
    politics: 0,
    top: null,
    score: 0,
    rank: 0,
    taken_at: takenAt,
    event: { id: e.id, when: whenWords(e), where: e.where, why: e.why, watch: e.watch },
  };
}

/** The live events first, then the news stories not on one of them. */
export function withEvents<T extends BigStory & { rank: number }>(
  stories: T[],
  now = new Date(),
  events = liveEvents(now),
): Array<T | (BigStory & { rank: number; taken_at: string })> {
  if (!events.length) return stories;
  const at = (stories[0] as { taken_at?: string } | undefined)?.taken_at ?? now.toISOString();
  const evs = events.map((e) => eventStory(e, at));
  const rest = stories.filter((s) => !evs.some((e) => onStory(s.title, e)));
  return [...evs, ...rest];
}

/** The latest snapshot, biggest first, with any event on now leading. */
export async function latestBig(
  env: Env,
  now = new Date(),
): Promise<Array<BigStory & { rank: number; taken_at: string }>> {
  return withEvents(await latestSnapshot(env), now) as Array<
    BigStory & { rank: number; taken_at: string }
  >;
}

/** The latest snapshot of the news alone. */
async function latestSnapshot(
  env: Env,
): Promise<Array<BigStory & { rank: number; taken_at: string }>> {
  // The latest full snapshot (with Google's top stories) of the last
  // FULL_KEEP_H hours, else the latest of any kind.
  const since = new Date(Date.now() - FULL_KEEP_H * 3600_000).toISOString();
  const rows = await all<Row>(
    env.DB,
    `SELECT * FROM news_stories WHERE taken_at = COALESCE(
       (SELECT MAX(taken_at) FROM news_stories WHERE top IS NOT NULL AND taken_at >= ?),
       (SELECT MAX(taken_at) FROM news_stories)) ORDER BY rank`,
    [since],
  );
  return rows.map(fromRow);
}

/** The stories big in the last `hours` (the latest snapshot first, then any
 *  earlier one no later story repeats), for the desk and the posting score:
 *  a story that led on Friday is still the story on Sunday. */
export async function recentBig(
  env: Env,
  hours = 36,
  now = new Date(),
): Promise<Array<BigStory & { rank: number; taken_at: string }>> {
  const rows = await all<Row>(
    env.DB,
    `SELECT * FROM news_stories WHERE taken_at >= ? AND rank <= ${BIG_COUNTS}
     ORDER BY taken_at DESC, rank`,
    [new Date(now.getTime() - hours * 3600_000).toISOString()],
  );
  // Snapshots made without Google's top stories rank by three feeds alone;
  // while a full one is in the window, they are left out.
  const full = new Set(rows.filter((r) => r.top !== null).map((r) => r.taken_at));
  const use = full.size ? rows.filter((r) => full.has(r.taken_at)) : rows;
  const out: Array<BigStory & { rank: number; taken_at: string }> = [];
  for (const r of use.map(fromRow))
    if (!out.some((o) => o.keys.some((k) => r.keys.includes(k)))) out.push(r);
  return withEvents(out, now) as Array<BigStory & { rank: number; taken_at: string }>;
}

/** One big story as the Overview's Big today card shows it: the clips on it,
 *  the site's pieces on it, and footage that mentions it from recordings no
 *  clip on it was cut from. */
export interface BigCard {
  story: BigStory & { rank: number; taken_at: string };
  clips: Array<{
    id: string;
    headline: string;
    story: string | null;
    score: number;
    day: string;
    kind: string | null;
  }>;
  /** The clip story most of its clips were filed under (for the desk). */
  deskStory: string | null;
  pieces: Array<{ route: string; title: string; type: string }>;
  footage: Array<{
    source_id: string;
    title: string;
    day: string;
    speaker: string | null;
    text: string;
    from: number;
    to: number;
  }>;
  /** The word searched for footage and Hansard. */
  search: string;
}

/** The latest big stories with what the site and the clips hold on each. */
export async function bigCards(env: Env, now = new Date()): Promise<BigCard[]> {
  const stories = (await latestBig(env)).slice(0, BIG_SHOWN);
  if (!stories.length) return [];
  const since = new Date(now.getTime() - 3 * 86400_000).toISOString().slice(0, 10);
  const cuts = await all<{
    id: string;
    headline: string | null;
    story: string | null;
    score: number;
    day: string;
    kind: string | null;
    source_id: string;
  }>(
    env.DB,
    `SELECT id, headline, story, COALESCE(post_score, 0) + COALESCE(post_timing, 0) AS score,
            day, kind, source_id
       FROM clip_moments
      WHERE day >= ? AND status = 'cut' AND public = 1
        AND COALESCE(kind, 'clip') NOT IN ('commentary', 'package', 'essay', 'practice', 'week', 'montage')
      ORDER BY score DESC LIMIT 300`,
    [since],
  ).catch(() => []);
  const { catalog } = await import("../site/catalog");
  const items = catalog().filter((i) =>
    ["essay", "brief", "theory", "report", "proposal"].includes(i.type),
  );
  const { searchFootage, stretchFor } = await import("./library");
  const out: BigCard[] = [];
  for (const s of stories) {
    const on = cuts.filter((c) => onStory(`${c.story ?? ""} ${c.headline ?? ""}`, s));
    const counts = new Map<string, number>();
    for (const c of on) if (c.story) counts.set(c.story, (counts.get(c.story) ?? 0) + 1);
    const deskStory = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const pieces = items
      .filter((i) => onStory(`${i.title} ${i.tags.join(" ")}`, s))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .map((i) => ({ route: i.route, title: i.title, type: i.type }));
    const search = s.keys[0] ?? "";
    const cutFrom = new Set(on.map((c) => c.source_id));
    const hits = search ? await searchFootage(env, search, 30).catch(() => []) : [];
    const footage = hits
      .filter((h) => h.day >= since && !cutFrom.has(h.source_id))
      .filter((h, i, a) => a.findIndex((x) => x.source_id === h.source_id) === i)
      .slice(0, 2)
      .map((h) => ({
        source_id: h.source_id,
        title: h.title,
        day: h.day,
        speaker: h.speaker,
        text: h.text,
        ...stretchFor(h),
      }));
    out.push({
      story: s,
      clips: on.slice(0, 3).map((c) => ({
        id: c.id,
        headline: c.headline ?? "",
        story: c.story,
        score: c.score,
        day: c.day,
        kind: c.kind,
      })),
      deskStory,
      pieces,
      footage,
      search,
    });
  }
  return out;
}
