// The clipper's day (2026-12-08). Called by the schedule a few times a day and
// by Admin's "Check now":
//   1. read any new ParlVU recording that has finished, and the day's new
//      English CPAC uploads, and keep the best moments in each (plain rules);
//   2. once a day, ask Claude to choose the one clip (judge.ts);
//   3. cut it: measure the caption lag with Whisper, cut with the official
//      captions burned in, keep the MP4 in R2 and show it on /clips;
//   4. read back how posted clips did on X, for the next day's pick.
// Every paid call is recorded in clip_spend; Apify stops for the day at a cap.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { catalog } from "../site/catalog";
import { allArticles, allFiles, allTheories, article, publicResearch } from "../site/content/store";
import { getSecret, loadStoredKey, putSecret } from "../write/stored-key";
import {
  ACROSS_SYSTEM,
  ACROSS_TOOL,
  type AcrossItem,
  acrossPrompt,
  parseAcross,
  sourcesLine,
} from "./across";
import { DEFAULT_LAG, type Word, airAfter, captionLag, cueLags, spokenAt } from "./align";
import { costSource, forSource } from "./attribution";
import {
  BIG_COUNTS,
  BIG_RANK,
  eventStory,
  latestBig,
  recentBig,
  refreshBig,
  storyFor,
} from "./bigtoday";
import { COST, download, groupCues, isEnglish, listUploads, transcripts } from "./cpac";
import {
  floorOf as cpacFloor,
  isWorthy as cpacWorthy,
  fetchEpisode as fetchCpacEpisode,
  listEpisodes as listCpacEpisodes,
} from "./cpacweb";
import {
  NOT_KINO,
  type RoundupNote,
  SHORT_FORM_MAX_S,
  VERTICAL_MAX_S,
  isHouse,
  ottawaMidnightSql,
} from "./data";
import { DVIDS, fetchVideo, listVideos } from "./dvids";
import {
  type EditorFigure,
  HOUSE_AWAY_UNTIL,
  NEWS_MARK,
  OUTSIDE_PLAN_MIN,
  PLAN_MIN,
  PLAN_TOOL,
  POST_SCORE_RULES,
  type PlannedCut,
  type PlannedSegment,
  type SegmentOverlay,
  TOP_STORY_FIRST_OUTLETS,
  TOP_STORY_OUTLETS,
  WAVE_PLAN_MIN,
  editorPrompt,
  editorSystem,
  figureValue,
  parsePlan,
  postScore,
  sessionScript,
  storyName,
} from "./editor";
import { editOn, editsOff } from "./edits-state";
import {
  EU_PAGE,
  englishWordShare,
  fetchVideo as fetchEuVideo,
  listVideos as listEuVideos,
} from "./eu";
import { liveEvents, windowOf } from "./events";
import { FED, fetchPressConference, listPressConferences, playable } from "./fed";
import { type Candidate, type PastClip, callClaude, judge } from "./judge";
import { indexFootage } from "./library";
import {
  type ExchangeTurn,
  type Member,
  type Moment,
  type Term,
  exchangeOf,
  exchangesFor,
  findMoments,
  headlineTerms,
  lowercaseWords,
  matchTerms,
  membersFromXml,
  ministerFor,
  ministersFromXml,
  questionPeriod,
  recordTerms,
  stripMarks,
  turnsOf,
} from "./moments";
import { fetchVideo as fetchNasaVideo, listVideos as listNasaVideos } from "./nasa";
import { RELAYED_MARK, originalFirst } from "./original";
import {
  type Chamber,
  type Cue,
  PARLVU,
  SOURCE_OF,
  chamberOf,
  eventUrl,
  fetchRecording,
  frenchShare,
  interpretedSpans,
  listToday,
  markedFrench,
  peekTitle,
} from "./parlvu";
import { ROUNDUP_SYSTEM, ROUNDUP_TOOL, noneWhy, parseRoundup, roundupPrompt } from "./roundup";
import { SHORT_LIMIT_S, fitShort } from "./short-fit";
import { KEY_SQL, type SourceKey, keyOfRecording } from "./source-registry";
import { sourceSettings, sourcesOff } from "./source-state";
import { type Timing, timingFor, withBig } from "./timing";
import { UNTV, fetchMeeting, listMeetings } from "./un";
import {
  assetUrl,
  datelineDay,
  fetchStory,
  listStories,
  speakerStarts,
  usable,
  wordsToCues,
} from "./unifeed";
import { type XKeys, type XOAuth2, metrics, tokenRequest } from "./x";
import {
  ASKED_BY_LINK,
  COMMENTARY_CANDIDATES,
  LINK_PART_S,
  SHOWS_PER_DAY,
  YT_CHANNELS,
  YT_MAX_S,
  channelOf,
  isPoliticsShow,
  isWeb,
  isYouTube,
  listChannel,
  looksFrench,
  namesSomeone,
  newsRank,
  newsWorthy,
  worthyOn,
  ytCredit,
  ytSetting,
} from "./ytsrc";

/** The note on a YouTube video asked for by hand (`POST /v1/admin/clips/fetch`,
 *  2026-12-18, the author: "lets just find what the best stories of the day
 *  are"): downloaded past the channel's allowance and never set aside after. */
export const ASKED_BY_HAND = "Asked for by hand";

/** How much a YouTube video carrying one of Canada's top or rising Google
 *  searches would be ranked up in the reading order (2026-12-18, trends.ts).
 *  Not used since the same evening: the rules went back to 16 December's and
 *  the searches run beside them as a comparison (shadow.ts). */
export const SEARCH_RANK = 3;

export const APIFY_DAILY_CENTS = 100;
export const CPAC_DAILY_TRANSCRIPTS = 12;
export const KEEP_PER_SOURCE = 12;
/** The daily pick runs on the first check at or after this hour, Ottawa time. */
export const JUDGE_HOUR = 18;

type Fetch = typeof fetch;

export const ottawaDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
export const ottawaHour = (d = new Date()) =>
  Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Toronto",
      hour: "2-digit",
      hour12: false,
    }).format(d),
  ) % 24;

const ymd = (yyyymmdd: string) =>
  `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

export async function spend(env: Env, what: string, cents: number): Promise<void> {
  // Booked to the source it was spent on, when the work runs for one
  // (forSource, attribution.ts); else to none.
  await run(
    env.DB,
    "INSERT INTO clip_spend (id, day, what, cents, source) VALUES (?, ?, ?, ?, ?)",
    [newId(), ottawaDay(), what, cents, costSource()],
  );
}

/** The source a recording, or a clip's recording, belongs to. */
async function keyOfSource(env: Env, sourceId: string): Promise<string | null> {
  const r = await one<{ k: string }>(
    env.DB,
    `SELECT ${KEY_SQL} AS k FROM clip_sources s WHERE s.id = ?`,
    [sourceId],
  ).catch(() => null);
  return r?.k ?? null;
}
async function keyOfClip(env: Env, id: string): Promise<string | null> {
  const r = await one<{ k: string }>(
    env.DB,
    `SELECT ${KEY_SQL} AS k FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id WHERE m.id = ?`,
    [id],
  ).catch(() => null);
  return r?.k ?? null;
}

export async function spentToday(env: Env, like: string): Promise<number> {
  const r = await one<{ c: number }>(
    env.DB,
    "SELECT COALESCE(SUM(cents), 0) AS c FROM clip_spend WHERE day = ? AND what LIKE ?",
    [ottawaDay(), like],
  );
  return r?.c ?? 0;
}

export async function apifyToken(env: Env): Promise<string | null> {
  return (await getSecret(env, "apify_token")).value;
}

/** How the clipper is let into X: an OAuth 2.0 token (refreshed here when
 *  it is about to run out, and kept again, since X hands out a new refresh
 *  token each time), else an older app's four keys. */
export async function xKeys(env: Env, f: Fetch = fetch): Promise<XKeys | null> {
  const o = (await getSecret(env, "x_oauth2")).value;
  if (o) {
    try {
      const t = JSON.parse(o) as XOAuth2;
      if (t.expires > Date.now() + 120_000) return { bearer: t.access };
      if (!t.refresh) return null;
      const r = await tokenRequest(t, { grant_type: "refresh_token", refresh_token: t.refresh }, f);
      if (!r.ok) return null;
      const hint = (await getSecret(env, "x_oauth2")).hint ?? "connected";
      await putSecret(
        env,
        "x_oauth2",
        JSON.stringify({ ...t, ...r, refresh: r.refresh || t.refresh }),
        hint,
      );
      return { bearer: r.access };
    } catch {
      return null;
    }
  }
  const v = (await getSecret(env, "x_keys")).value;
  if (!v) return null;
  try {
    const k = JSON.parse(v) as {
      apiKey: string;
      apiSecret: string;
      token: string;
      tokenSecret: string;
    };
    return k.apiKey && k.apiSecret && k.token && k.tokenSecret ? k : null;
  } catch {
    return null;
  }
}

async function ministers(f: Fetch): Promise<Array<{ name: string; title: string }>> {
  try {
    const res = await f("https://www.ourcommons.ca/members/en/ministry/xml");
    return res.ok ? ministersFromXml(await res.text()) : [];
  } catch {
    return [];
  }
}

/** The exchange inside a clip, turn by turn: who spoke (a minister named from
 *  the Commons' ministry list when the Speaker gave only the role), their
 *  party, and their words as captioned, marks taken out. */
export async function clipTurns(
  cues: Cue[],
  from: number,
  to: number,
  f: Fetch = fetch,
): Promise<ExchangeTurn[]> {
  const [mem, min] = await Promise.all([members(f), ministers(f)]);
  return exchangeOf(turnsOf(cues, mem), from, to, mem, min);
}

async function members(f: Fetch): Promise<Map<string, Member>> {
  try {
    const res = await f("https://www.ourcommons.ca/members/en/search/xml");
    return res.ok ? membersFromXml(await res.text()) : new Map();
  } catch {
    return new Map();
  }
}

/** Today's headlines: Google News for Canadian politics and CBC Politics. */
export async function headlines(f: Fetch = fetch): Promise<string[]> {
  const feeds = [
    "https://news.google.com/rss/search?q=Canada+politics+when:1d&hl=en-CA&gl=CA&ceid=CA:en",
    "https://www.cbc.ca/webfeed/rss/rss-politics",
  ];
  const out: string[] = [];
  for (const u of feeds) {
    try {
      const res = await f(u, { headers: { "user-agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const xml = await res.text();
      for (const m of xml.matchAll(
        /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g,
      ))
        out.push(
          (m[1] ?? "")
            .replace(/&amp;/g, "&")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/ - [^-]+$/, "")
            .trim(),
        );
    } catch {}
  }
  return [...new Set(out)].slice(0, 60);
}

/** Every word the site writes in lowercase, from its pieces' whole text:
 *  what tells an ordinary word from a name (`titleNames`). Read once an
 *  isolate; the pieces change only with a deploy. */
let siteLower: Set<string> | null = null;
function siteLowercase(pieces: Array<{ title: string; dek: string }>): Set<string> {
  if (!siteLower)
    siteLower = lowercaseWords([
      ...pieces.flatMap((p) => [p.title, p.dek]),
      ...allArticles().map((a) => a.body),
      ...allTheories().map((t) => t.body),
      ...publicResearch().map((d) => d.body),
    ]);
  return siteLower;
}

function recordContext() {
  const pieces = catalog()
    .filter((i) => ["essay", "brief", "theory", "report", "proposal"].includes(i.type))
    .map((i) => ({ route: i.route, title: i.title, dek: i.dek, tags: i.tags }));
  return recordTerms(pieces, siteLowercase(pieces));
}

async function keepMoments(env: Env, sourceId: string, day: string, ms: Moment[]): Promise<number> {
  const top = ms.slice(0, KEEP_PER_SOURCE);
  for (const m of top) {
    await run(
      env.DB,
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        sourceId,
        day,
        m.start,
        m.end,
        m.speaker,
        m.party,
        m.text,
        m.quote,
        m.score,
        JSON.stringify(m.reasons),
        JSON.stringify(m.related),
        JSON.stringify(m.around ?? []),
      ],
    );
  }
  return top.length;
}

export interface SourceRow {
  id: string;
  source: string;
  title: string;
  day: string;
  media_url: string | null;
  cues_key: string | null;
  status: string;
  note?: string | null;
  page_url?: string | null;
}

/** A recording's row, its media address made playable now (the Fed's
 *  addresses are signed for a few hours and are asked for afresh). */
async function sourceRow(env: Env, id: string, f: Fetch): Promise<SourceRow | null> {
  const row = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [id]);
  if (row?.media_url) row.media_url = await playable(row.media_url, f);
  return row;
}

export interface WatchReport {
  lines: string[];
  picked?: string;
}

/** Steps 1 to 4. `judgeNow` runs the daily pick whatever the hour. */
type WatchOpts = { judgeNow?: boolean; f?: Fetch; now?: Date; ids?: string[]; only?: SourceKey };

/** One check, kept in clip_checks as it runs, so the Clips page can say what
 *  the clipper is doing and what its last check found. */
export async function runClipWatch(env: Env, opts: WatchOpts = {}): Promise<WatchReport> {
  const id = newId();
  await run(env.DB, "INSERT INTO clip_checks (id, only) VALUES (?, ?)", [
    id,
    opts.only ?? null,
  ]).catch(() => null);
  try {
    const r = await watchOnce(env, opts);
    await run(
      env.DB,
      "UPDATE clip_checks SET finished_at = CURRENT_TIMESTAMP, lines = ? WHERE id = ?",
      [JSON.stringify(r.lines.slice(0, 80)), id],
    ).catch(() => null);
    return r;
  } catch (err) {
    await run(
      env.DB,
      "UPDATE clip_checks SET finished_at = CURRENT_TIMESTAMP, error = ? WHERE id = ?",
      [String((err as Error).message ?? err).slice(0, 500), id],
    ).catch(() => null);
    throw err;
  }
}

async function watchOnce(env: Env, opts: WatchOpts = {}): Promise<WatchReport> {
  // Seconds of audio transcribed this check (HEAR_PER_CHECK_S).
  let heard = 0;
  const f = opts.f ?? fetch;
  const now = opts.now ?? new Date();
  // Which sources this check looks at: one, when Admin's Check now asks for
  // it (switched off or not); else every source not switched off.
  const off = opts.only ? new Set<string>() : await sourcesOff(env);
  const want = (k: string) => (opts.only ? opts.only === k : !off.has(k));
  // Each source's own daily limit (Admin's Sources page), else its default.
  const settings = await sourceSettings(env);
  const cap = (k: string, d: number) => settings[k]?.perDay ?? d;
  const today = ottawaDay(now);
  const lines: string[] = [];
  // Big today (src/clips/bigtoday.ts): the day's biggest stories by how many
  // outlets carry them, read afresh at most every BIG_EVERY_MIN minutes. A
  // video or press conference on one is read first.
  const big = (
    opts.only ? await latestBig(env).catch(() => []) : await refreshBig(env, f, now).catch(() => [])
  ).slice(0, BIG_COUNTS);
  // The day's headline words: the politics feeds. (Every headline on the big
  // stories was added on 2026-12-18 and taken out the same evening: it let
  // two-minute reporter pieces on the top story take the download slots.)
  const ctx = { record: recordContext(), news: headlineTerms(await headlines(f)), big };
  // What people are watching on those stories (demand.ts): YouTube's views an
  // hour on each, measured again every few hours, for the editor and the lines.
  if (!opts.only && FIND_EXTRAS)
    lines.push(
      ...(await (
        await import("./demand")
      )
        .measureDemand(env, f, now)
        .catch((e: Error) => [`Story demand: ${e.message}`])),
    );
  // What Canadians are searching on Google (trends.ts): Google Trends' daily
  // top and rising searches, read twice a day from BigQuery once approved.
  if (!opts.only && FIND_EXTRAS)
    lines.push(
      ...(await (
        await import("./trends")
      )
        .readTrends(env, f)
        .catch((e: Error) => [`Google Trends: ${e.message}`])),
    );
  // The new ranking beside the old (shadow.ts): its points for each new cut,
  // recorded for the comparison; they change nothing.
  if (!opts.only && FIND_EXTRAS)
    lines.push(
      ...(await (
        await import("./shadow")
      )
        .recordShadow(env, now)
        .catch((e: Error) => [`Comparison: ${e.message}`])),
    );
  lines.push(
    `${ctx.news.length} words from today's headlines; ${ctx.record.length} from this site's pieces.${big[0] ? (big[0].event ? ` On the event radar now: ${big[0].title}.` : ` Biggest story: ${big[0].title} (${big[0].outlets.length} outlets).`) : ""}`,
  );

  // 1a. ParlVU, for the House and (since 2026-12-08) the Senate: the same
  // platform, each with its own site and its own event numbers.
  for (const ch of CHAMBERS) {
    if (!want(ch === "senate" ? "senate" : "house") && !want("committees")) continue;
    const src = SOURCE_OF[ch];
    const name = ch === "senate" ? "Senate ParlVU" : "ParlVU";
    try {
      const events = await listToday(f, ch);
      for (const e of events) {
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, ?, ?, ?, ?)",
          [`${src}:${e.id}`, src, e.title, ymd(e.date), eventUrl(e.id, e.date, ch)],
        );
        // The front page's status ("Not Started", "In Progress", "Adjourned"),
        // so a meeting that has not begun is not opened.
        await run(env.DB, "UPDATE clip_sources SET note = ? WHERE id = ? AND status = 'seen'", [
          e.status,
          `${src}:${e.id}`,
        ]);
      }
      lines.push(`${name} lists ${events.length} events today.`);
    } catch (err) {
      lines.push(`${name} list failed: ${(err as Error).message}`);
    }
  }
  // Question Period gets its own recording ("Question Period for HoC Sitting
  // No. 180"), archived soon after it ends, while the full sitting is archived
  // only when the House rises. It is not always on the front page, so look at
  // the next few event numbers too.
  const max = await one<{ n: number }>(
    env.DB,
    "SELECT MAX(CAST(substr(id, 8) AS INTEGER)) AS n FROM clip_sources WHERE source = 'parlvu'",
  );
  if (max?.n && (want("house") || want("committees"))) {
    for (let n = max.n + 1; n <= max.n + 10; n++) {
      const title = await peekTitle(String(n), f).catch(() => null);
      if (title)
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'parlvu', ?, ?, ?)",
          [`parlvu:${n}`, title, today, eventUrl(String(n))],
        );
    }
  }
  for (const id of opts.ids ?? []) {
    // "fed:20261028" is a Federal Reserve press conference, by its date.
    const fd = /^fed:(\d{8})$/.exec(id);
    if (fd) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'fed', 'FOMC press conference', ?, ?)",
        [id, ymd(fd[1] ?? ""), `${FED}/monetarypolicy/fomcpresconf${fd[1]}.htm`],
      );
      continue;
    }
    // "dvids:1031888" is a Pentagon video on DVIDS, by its number.
    const dv = /^dvids:(\d+)$/.exec(id);
    if (dv) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'dvids', 'Pentagon video', ?, ?)",
        [id, today, `${DVIDS}/video/${dv[1]}`],
      );
      continue;
    }
    // "nasa:<nasa_id>" is a NASA video, by its library id.
    const ns = /^nasa:([\w.-]{6,200})$/.exec(id);
    if (ns) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'nasa', 'NASA video', ?, ?)",
        [id, today, `https://images.nasa.gov/details/${ns[1]}`],
      );
      continue;
    }
    // "eu:I-299254" is a European Commission video, by its reference.
    const eu = /^eu:(I-\d{5,8})$/.exec(id);
    if (eu) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'eu', 'European Commission press conference', ?, ?)",
        [id, today, `${EU_PAGE}/${eu[1]}`],
      );
      continue;
    }
    // "unifeed:d3701648" is a UNifeed story, by its asset number.
    const uf = /^unifeed:(d\d{5,9})$/.exec(id);
    if (uf) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'unifeed', 'UNifeed story', ?, ?)",
        [id, today, assetUrl(uf[1] ?? "")],
      );
      continue;
    }
    // "un:1_5oysfcw4" is a UN Security Council meeting, by its Kaltura entry.
    const un = /^un:(1_[a-z0-9]+)$/.exec(id);
    if (un) {
      await run(
        env.DB,
        "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'un', 'Security Council meeting', ?, ?)",
        [id, today, `${UNTV}/en/asset/k${(un[1] ?? "").slice(2, 4)}/k${(un[1] ?? "").slice(2)}`],
      );
      continue;
    }
    // "46327" is the House's; "senvu:15870" the Senate's.
    const m = /^(?:(parlvu|senvu):)?(\d+)$/.exec(id);
    if (!m) continue;
    const src = m[1] ?? "parlvu";
    const ch = chamberOf(src) ?? "commons";
    const num = m[2] ?? "";
    await run(
      env.DB,
      "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, ?, ?, ?, ?)",
      [
        `${src}:${num}`,
        src,
        (await peekTitle(num, f, ch).catch(() => null)) ?? `ParlVU ${num}`,
        today,
        eventUrl(num, undefined, ch),
      ],
    );
  }
  const mps = await members(f);
  const waiting = await all<SourceRow>(
    env.DB,
    `SELECT * FROM clip_sources s WHERE source IN ('parlvu', 'senvu') AND status = 'seen'
     AND COALESCE(note, '') NOT IN ('Not Started', 'Cancelled', 'Postponed')
     AND ${KEY_SQL} IN (${
       ["house", "senate", "committees"]
         .filter(want)
         .map((k) => `'${k}'`)
         .join(", ") || "''"
     })
     ORDER BY CASE WHEN title LIKE 'Question Period%' THEN 0 WHEN title LIKE 'Senate sitting%' THEN 1
       WHEN title LIKE 'HoC Sitting%' THEN 3 ELSE 2 END, seen_at DESC LIMIT ?`,
    [READS_PER_CHECK],
  );
  for (const s of waiting) {
    await forSource(keyOfRecording(s.source, s.title), async () => {
      const ch = chamberOf(s.source) ?? "commons";
      const id = s.id.slice(s.id.indexOf(":") + 1);
      const rec = await fetchRecording(id, f, ch).catch((e: Error) => ({ wait: e.message }));
      if ("wait" in rec) {
        if (s.day < ottawaDay(new Date(now.getTime() - 3 * 86400_000)))
          await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
            rec.wait,
            s.id,
          ]);
        return;
      }
      const key = await storeCues(env, s.id, rec.cues, mps);
      const kept = await keepMoments(
        env,
        s.id,
        rec.day,
        findMoments(rec.cues, { ...ctx, french: rec.french }, mps),
      );
      await run(
        env.DB,
        "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
        [rec.media, key, rec.title, `${rec.cues.length} caption lines, ${kept} moments kept`, s.id],
      );
      lines.push(`Read ${rec.title}: ${kept} moments kept.`);
      // After every Question Period, each listed member's exchanges, joined.
      // The editor reads a session and plans its cuts: every Question Period
      // and Senate sitting, and the committees a rule picks (planWorthy).
      const worth = await planWorthy(env, s.id, rec.title, today).catch(() => null);
      if (worth) {
        const plan = await planSession(env, s.id, f).catch((e: Error) => ({
          ok: false,
          lines: [`Planning failed: ${e.message}`],
        }));
        lines.push(...plan.lines);
      }
      if (/^Question Period/i.test(rec.title) && (await editOn(env, "supercut"))) {
        for (const m of SUPERCUT_MEMBERS) {
          const r = await cutSupercut(env, s.id, m, f).catch((e: Error) => ({
            ok: false,
            line: e.message,
          }));
          lines.push(r.line);
        }
      }
    });
  }

  // 1b'. The US Federal Reserve's press conferences (2026-12-09): listed from
  // its calendar, read once the video and its transcript are posted (about
  // an hour and a half after the press conference ends), then planned like a
  // Question Period.
  if (want("fed"))
    await forSource("fed", async () => {
      try {
        const recent = (await listPressConferences(f)).filter(
          (pc) =>
            ymd(pc.date) >= ottawaDay(new Date(now.getTime() - 3 * 86400_000)) &&
            ymd(pc.date) <= today,
        );
        for (const pc of recent)
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'fed', ?, ?, ?)",
            [`fed:${pc.date}`, "FOMC press conference", ymd(pc.date), pc.url],
          );
        const fedWaiting = await all<SourceRow & { page_url: string }>(
          env.DB,
          "SELECT * FROM clip_sources WHERE source = 'fed' AND status = 'seen' ORDER BY day DESC LIMIT 2",
        );
        for (const s of fedWaiting) {
          const rec = await fetchPressConference({ date: s.id.slice(4), url: s.page_url }, f).catch(
            (e: Error) => ({ wait: e.message }),
          );
          if ("wait" in rec) {
            lines.push(`The Fed's press conference of ${s.day}: ${rec.wait}.`);
            if (s.day < ottawaDay(new Date(now.getTime() - 3 * 86400_000)))
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [rec.wait, s.id],
              );
            continue;
          }
          const key = await storeCues(env, s.id, rec.cues, mps);
          const kept = await keepMoments(env, s.id, rec.day, findMoments(rec.cues, ctx, mps));
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
            [
              rec.media,
              key,
              rec.title,
              `${rec.cues.length} caption lines, ${kept} moments kept`,
              s.id,
            ],
          );
          lines.push(`Read ${rec.title}: ${kept} moments kept.`);
          const plan = await planSession(env, s.id, f).catch((e: Error) => ({
            ok: false,
            lines: [`Planning failed: ${e.message}`],
          }));
          lines.push(...plan.lines);
        }
      } catch (err) {
        lines.push(`The Fed failed: ${(err as Error).message}`);
      }
    });

  // 1b''. The UN Security Council (2026-12-09), from UN Web TV: the meetings
  // of the last two days, one read a check and at most UN_PER_DAY planned a
  // day, since a meeting runs two or three hours.
  if (want("un"))
    await forSource("un", async () => {
      try {
        // The UN trims a meeting hours after it, which moves every second in it.
        for (const r of await all<{ id: string }>(
          env.DB,
          "SELECT id FROM clip_sources WHERE source = 'un' AND status = 'read' AND day >= ? ORDER BY day DESC LIMIT 4",
          [ottawaDay(new Date(now.getTime() - 5 * 86400_000))],
        )) {
          const got = await (await import("./un-moved")).followMeeting(env, r.id, f);
          if (got) lines.push(got.line);
        }
        const since = ottawaDay(new Date(now.getTime() - 2 * 86400_000));
        for (const a of (await listMeetings(f)).filter((x) => x.day >= since))
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'un', ?, ?, ?)",
            [`un:${a.entry}`, a.title, a.day, a.url],
          );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'un' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        const next =
          (read?.n ?? 0) < cap("un", UN_PER_DAY)
            ? await one<SourceRow>(
                env.DB,
                "SELECT * FROM clip_sources WHERE source = 'un' AND status = 'seen' ORDER BY day DESC, seen_at DESC LIMIT 1",
              )
            : null;
        if (next) {
          const rec = await fetchMeeting(
            { entry: next.id.slice(3), title: next.title, day: next.day },
            f,
          ).catch((e: Error) => ({ wait: e.message }));
          if ("wait" in rec) {
            lines.push(`UN ${next.title}: ${rec.wait}.`);
            if (next.day < ottawaDay(new Date(now.getTime() - 3 * 86400_000)))
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [rec.wait, next.id],
              );
          } else {
            const key = await storeCues(env, next.id, rec.cues, mps);
            const kept = await keepMoments(env, next.id, rec.day, findMoments(rec.cues, ctx, mps));
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
              [
                rec.media,
                key,
                rec.title,
                `${rec.cues.length} caption lines, ${kept} moments kept`,
                next.id,
              ],
            );
            lines.push(`Read UN ${rec.title}: ${kept} moments kept.`);
            const plan = await planSession(env, next.id, f).catch((e: Error) => ({
              ok: false,
              lines: [`Planning failed: ${e.message}`],
            }));
            lines.push(...plan.lines);
          }
        }
      } catch (err) {
        lines.push(`UN Web TV failed: ${(err as Error).message}`);
      }
    });

  // 1b'''. The Pentagon (2026-12-09), from DVIDS: the War.gov unit's
  // briefings, speeches and testimony of the last three days, one read a
  // check and at most DVIDS_PER_DAY a day.
  if (want("pentagon"))
    await forSource("pentagon", async () => {
      try {
        const since = ottawaDay(new Date(now.getTime() - 3 * 86400_000));
        for (const v of (await listVideos(f)).filter((x) => x.day >= since))
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'dvids', ?, ?, ?)",
            [`dvids:${v.id}`, v.title, v.day, v.url],
          );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'dvids' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        const next =
          (read?.n ?? 0) < cap("pentagon", DVIDS_PER_DAY)
            ? await one<SourceRow>(
                env.DB,
                "SELECT * FROM clip_sources WHERE source = 'dvids' AND status = 'seen' ORDER BY day DESC, seen_at DESC LIMIT 1",
              )
            : null;
        if (next) {
          const rec = await fetchVideo(
            { id: next.id.slice(6), title: next.title, day: next.day },
            f,
          ).catch((e: Error) => ({ wait: e.message }));
          if ("wait" in rec) {
            lines.push(`DVIDS ${next.title}: ${rec.wait}.`);
            if (next.day < ottawaDay(new Date(now.getTime() - 3 * 86400_000)))
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [rec.wait, next.id],
              );
          } else {
            const key = await storeCues(env, next.id, rec.cues, mps);
            const kept = await keepMoments(env, next.id, rec.day, findMoments(rec.cues, ctx, mps));
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
              [
                rec.media,
                key,
                rec.title,
                `${rec.cues.length} caption lines, ${kept} moments kept`,
                next.id,
              ],
            );
            lines.push(`Read DVIDS ${rec.title}: ${kept} moments kept.`);
            const plan = await planSession(env, next.id, f).catch((e: Error) => ({
              ok: false,
              lines: [`Planning failed: ${e.message}`],
            }));
            lines.push(...plan.lines);
          }
        }
      } catch (err) {
        lines.push(`DVIDS failed: ${(err as Error).message}`);
      }
    });

  // 1b (US Senate committee hearings, 2026-12-11, ussenate.ts): each
  // committee's list of hearings, the pages not opened before (to find the
  // player's file name), then one finished hearing read a check from its
  // own live captions, USSEN_PER_DAY a day, and planned under the bar for
  // everything outside the House.
  if (want("ussen"))
    await forSource("ussen", async () => {
      try {
        const U = await import("./ussenate");
        let opened = 0;
        let listsRead = 0;
        let found = 0;
        for (const c of U.US_COMMITTEES) {
          if (opened >= U.PAGES_PER_CHECK) break;
          const res = await f(`${c.site}${c.list}`, {
            headers: { "user-agent": "Mozilla/5.0" },
          }).catch(() => null);
          if (!res?.ok) continue;
          listsRead++;
          const links = U.hearingLinks(await res.text(), c).slice(0, 6);
          for (const url of links) {
            if (opened >= U.PAGES_PER_CHECK) break;
            // A page with no player yet (an upcoming hearing) is opened again
            // after a day; one with a player never.
            const known = await one(
              env.DB,
              "SELECT url FROM hearing_pages WHERE url = ? AND (source_id IS NOT NULL OR seen_at > datetime('now', '-1 day'))",
              [url],
            );
            if (known) continue;
            opened++;
            const page = await f(url, { headers: { "user-agent": "Mozilla/5.0" } }).catch(
              () => null,
            );
            const hp = page?.ok ? U.parseHearingPage(await page.text()) : null;
            const id = hp?.day ? `ussen:${hp.comm}:${hp.filename}` : null;
            if (hp?.day && id) found++;
            if (hp?.day && id)
              await run(
                env.DB,
                "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'ussen', ?, ?, ?)",
                [id, `${U.committeeName(hp.comm)}: ${hp.title}`.slice(0, 300), hp.day, url],
              );
            await run(
              env.DB,
              "INSERT OR REPLACE INTO hearing_pages (url, source_id, seen_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
              [url, id],
            );
          }
        }
        lines.push(
          `US Senate: ${listsRead} of ${U.US_COMMITTEES.length} committee lists read, ${opened} hearing pages opened, ${found} with video.`,
        );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'ussen' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        // A hearing asked for by id (`POST /v1/admin/clips/hearing`) is read
        // first, whatever its day and the day's limit.
        const asked: SourceRow[] = [];
        for (const id of opts.ids ?? []) {
          if (!id.startsWith("ussen:")) continue;
          const row = await one<SourceRow>(
            env.DB,
            "SELECT * FROM clip_sources WHERE id = ? AND status = 'seen'",
            [id],
          );
          if (row) asked.push(row);
        }
        if (asked.length || (read?.n ?? 0) < cap("ussen", U.USSEN_PER_DAY)) {
          const since = ottawaDay(new Date(now.getTime() - 3 * 86400_000));
          const waiting = asked.length
            ? asked
            : await all<SourceRow>(
                env.DB,
                "SELECT * FROM clip_sources WHERE source = 'ussen' AND status = 'seen' AND day >= ? AND day <= ? ORDER BY day DESC, seen_at DESC LIMIT 3",
                [since, today],
              );
          for (const next of waiting) {
            const [, comm = "", filename = ""] = next.id.split(":");
            const page = next.page_url
              ? await f(next.page_url, { headers: { "user-agent": "Mozilla/5.0" } }).catch(
                  () => null,
                )
              : null;
            const text = page?.ok ? (U.parseHearingPage(await page.text())?.text ?? "") : "";
            const rec = await U.readHearing(comm, filename, `${next.title}. ${text}`, f).catch(
              (e: Error) => ({ wait: e.message }),
            );
            if ("wait" in rec && rec.wait === U.NO_CAPTIONS && asked.includes(next)) {
              // An older hearing with no captions: heard with Whisper, a
              // part a check, the speakers named from the printed record.
              lines.push(
                ...(await hearUncaptioned(env, next, comm, filename, {
                  ctx,
                  mps,
                  f,
                }).catch((e: Error) => [`US Senate ${next.title}: ${e.message}`])),
              );
              break;
            }
            if ("wait" in rec) {
              lines.push(`US Senate ${next.title}: ${rec.wait}`);
              continue;
            }
            const key = await storeCues(env, next.id, rec.cues, mps);
            const kept = await keepMoments(env, next.id, next.day, findMoments(rec.cues, ctx, mps));
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
              [rec.media, key, `${rec.cues.length} caption lines, ${kept} moments kept`, next.id],
            );
            lines.push(`Read the US Senate's ${next.title}: ${kept} moments kept.`);
            const plan = await planSession(env, next.id, f).catch((e: Error) => ({
              ok: false,
              lines: [`Planning failed: ${e.message}`],
            }));
            lines.push(...plan.lines);
            break;
          }
          // A hearing never archived within three days is set aside.
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'skipped', note = 'Never archived with captions' WHERE source = 'ussen' AND status = 'seen' AND day < ?",
            [since],
          );
        }
      } catch (err) {
        lines.push(`US Senate failed: ${(err as Error).message}`);
      }
    });

  // 1b (UNifeed, 2026-12-09): the UN's free news footage. Held to the bar
  // for everything outside the House: a story is read only when it has no
  // restrictions, an English soundbite, and a shotlist that touches this
  // site's subjects or today's headlines; at most UNIFEED_PER_DAY a day. It
  // has no timed captions, so the story is transcribed with Whisper.
  if (want("unifeed"))
    await forSource("unifeed", async () => {
      try {
        for (const it of await listStories(f))
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'unifeed', ?, ?, ?)",
            [`unifeed:${it.id}`, it.title, today, assetUrl(it.id)],
          );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'unifeed' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        if ((read?.n ?? 0) < cap("unifeed", UNIFEED_PER_DAY)) {
          const waiting = await all<SourceRow>(
            env.DB,
            "SELECT * FROM clip_sources WHERE source = 'unifeed' AND status = 'seen' AND day >= ? ORDER BY seen_at DESC LIMIT 4",
            [ottawaDay(new Date(now.getTime() - 2 * 86400_000))],
          );
          for (const next of waiting) {
            const story = await fetchStory(next.id.slice(8), f).catch(() => null);
            if (!story) continue;
            const touches = storyTouches(story.text, ctx);
            const why =
              usable(story) ??
              (touches.length ? null : "Touches nothing on this site or in today's headlines");
            if (why) {
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [why, next.id],
              );
              continue;
            }
            const seconds = Math.min(story.seconds ?? 600, 900);
            const ws = await transcribeWhole(env, story.media ?? "", seconds, f);
            const cues = wordsToCues(ws, speakerStarts(ws, story.soundbites));
            if (cues.length < 8) {
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                ["Too little was said to transcribe", next.id],
              );
              continue;
            }
            const day = datelineDay(story.dateline) ?? next.day;
            const key = await storeCues(env, next.id, cues, mps);
            const kept = await keepMoments(env, next.id, day, findMoments(cues, ctx, mps));
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, day = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
              [
                story.media,
                key,
                story.title || next.title,
                day,
                `${cues.length} lines transcribed; touches ${touches.slice(0, 4).join(", ")}`,
                next.id,
              ],
            );
            lines.push(
              `Read UNifeed ${story.title}: ${kept} moments kept (touches ${touches.slice(0, 3).join(", ")}).`,
            );
            const plan = await planSession(env, next.id, f).catch((e: Error) => ({
              ok: false,
              lines: [`Planning failed: ${e.message}`],
            }));
            lines.push(...plan.lines);
            break;
          }
        }
      } catch (err) {
        lines.push(`UNifeed failed: ${(err as Error).message}`);
      }
    });

  // 1b (the European Commission, 2026-12-09): press conferences and press
  // statements from its Audiovisual Service, CC BY 4.0. Held to the bar for
  // everything outside the House: read only when listed as the European
  // Union's under CC BY and its title or summary touches this site's
  // subjects or today's headlines; at most EU_PER_DAY a day; transcribed
  // with Whisper, English speech only, the first EU_MAX_S seconds.
  if (want("eu"))
    await forSource("eu", async () => {
      try {
        const since = ottawaDay(new Date(now.getTime() - 2 * 86400_000));
        const listed = (await listEuVideos(f)).filter((v) => v.day >= since);
        for (const v of listed)
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, 'eu', ?, ?, ?, ?)",
            [
              `eu:${v.reference}`,
              v.title,
              v.day,
              `${EU_PAGE}/${v.reference}`,
              v.summary.slice(0, 400),
            ],
          );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'eu' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        if ((read?.n ?? 0) < cap("eu", EU_PER_DAY)) {
          const open = new Set(listed.filter((v) => v.open).map((v) => `eu:${v.reference}`));
          const waiting = await all<SourceRow>(
            env.DB,
            "SELECT * FROM clip_sources WHERE source = 'eu' AND status = 'seen' AND day >= ? ORDER BY day DESC, seen_at DESC LIMIT 6",
            [since],
          );
          for (const next of waiting) {
            const touches = storyTouches(`${next.title} ${next.note ?? ""}`, ctx);
            const why = !open.has(next.id)
              ? "Not listed as the European Union's under CC BY"
              : touches.length
                ? null
                : "Touches nothing on this site or in today's headlines";
            if (why) {
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [why, next.id],
              );
              continue;
            }
            const vid = await fetchEuVideo(next.id.slice(3), f).catch(() => null);
            if (!vid?.media) {
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                ["No video file with the room's sound", next.id],
              );
              continue;
            }
            const ws = await transcribeWhole(
              env,
              vid.media,
              Math.min(vid.seconds || EU_MAX_S, EU_MAX_S),
              f,
              (text) => englishWordShare(text) >= 0.2,
            );
            const cues = wordsToCues(ws);
            const r = await keepTranscribed(env, next, {
              media: vid.media,
              title: vid.title || next.title,
              day: next.day,
              cues,
              note: `${cues.length} lines transcribed (English only); touches ${touches.slice(0, 4).join(", ")}`,
              ctx,
              mps,
              f,
            });
            lines.push(`European Commission ${next.title}: ${r.join(" ")}`);
            if (cues.length >= 8) break;
          }
        }
      } catch (err) {
        lines.push(`European Commission failed: ${(err as Error).message}`);
      }
    });

  // 1b (YouTube through the home downloader, 2026-12-11, ytsrc.ts and
  // homefetch.ts): each channel's feed is read here; a video worth having is
  // asked of the downloader on the author's computer (a channel's perDay at
  // most, a news outlet's only when its title touches this site's subjects
  // or today's headlines); a fetched one is transcribed (English only, the
  // first YT_MAX_S seconds) and planned, two a check.
  try {
    const hf = await import("./homefetch");
    const since = ottawaDay(new Date(now.getTime() - 2 * 86400_000));
    for (const ch of YT_CHANNELS.filter((c) => want(c.source))) {
      const vids = await listChannel(ch, ottawaDay, f).catch(() => []);
      for (const v of vids.filter((x) => x.day >= since && worthyOn(ch, x)))
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, ?, ?, ?, ?, ?)",
          [`yt:${v.id}`, ch.source, v.title, v.day, v.url, v.description.slice(0, 400)],
        );
    }
    // Breakouts on the channels read here (2026-12-16, the author: the radar
    // spotted CPAC's Carney on Brazil and Global's Macklem "keep cash on
    // hand" breaking out, and neither was downloaded): a video of the last
    // two days with three times its channel's usual views (yt-insights.ts)
    // is added if the feed missed it, set waiting again if it was set aside,
    // and asked for first, past the channel's allowance.
    const breaking = new Set<string>();
    if (FIND_EXTRAS) {
      const yi = await import("./yt-insights");
      const byId = new Map(YT_CHANNELS.map((c) => [c.channel, c]));
      const hot = await all<{
        video_id: string;
        channel_id: string;
        title: string;
        published_at: string;
        ratio: number;
      }>(
        env.DB,
        `SELECT video_id, channel_id, title, published_at, ratio FROM yt_radar
         WHERE published_at >= ? AND ratio >= ? AND views >= ?`,
        [
          new Date(now.getTime() - 2 * 86400_000).toISOString(),
          yi.BREAKOUT_RATIO,
          yi.BREAKOUT_MIN_VIEWS,
        ],
      ).catch(() => []);
      for (const b of hot) {
        const ch = byId.get(b.channel_id);
        if (!ch || !want(ch.source) || looksFrench(b.title)) continue;
        const id = `yt:${b.video_id}`;
        const note = `Breaking out on YouTube: ${Math.round(b.ratio)} times the channel's usual views`;
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, ?, ?, ?, ?, ?)",
          [
            id,
            ch.source,
            b.title,
            ottawaDay(new Date(b.published_at)),
            `https://www.youtube.com/watch?v=${b.video_id}`,
            note,
          ],
        );
        await run(
          env.DB,
          "UPDATE clip_sources SET status = 'seen', note = ? WHERE id = ? AND status = 'skipped' AND id NOT IN (SELECT source_id FROM fetch_jobs)",
          [note, id],
        );
        breaking.add(id);
      }
      // The most watched stories (demand.ts, 2026-12-18): their fastest
      // videos from a channel read here, asked for the same way.
      const dm = await import("./demand");
      for (const { video, story, channel, published } of dm.watchedVideos(
        await dm.currentDemand(env).catch(() => []),
        YT_CHANNELS,
      )) {
        const ch = byId.get(channel);
        if (!ch || !want(ch.source) || looksFrench(video.title)) continue;
        const id = `yt:${video.id}`;
        const note = `Most watched on YouTube: ${video.vph.toLocaleString("en-CA")} views an hour, on ${story.title}`;
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, ?, ?, ?, ?, ?)",
          [
            id,
            ch.source,
            video.title,
            ottawaDay(new Date(published)),
            `https://www.youtube.com/watch?v=${video.id}`,
            note,
          ],
        );
        await run(
          env.DB,
          "UPDATE clip_sources SET status = 'seen', note = ? WHERE id = ? AND status = 'skipped' AND id NOT IN (SELECT source_id FROM fetch_jobs)",
          [note, id],
        );
        breaking.add(id);
      }
    }
    // Today's requests by channel: the political shows (Question Period,
    // The West Block, Rosemary Barton Live, Power & Politics, Power Play)
    // count against their own allowance, SHOWS_PER_DAY, not the channel's.
    const asked = await all<{ source: string; title: string; day: string }>(
      env.DB,
      `SELECT s.source, s.title, s.day FROM fetch_jobs j JOIN clip_sources s ON s.id = j.source_id
       WHERE j.created_at >= ?`,
      [ottawaMidnightSql(ottawaDay(now))],
    );
    const left = new Map(
      YT_CHANNELS.map((c) => [
        c.source,
        cap(c.source, c.perDay) -
          asked.filter((a) => a.source === c.source && !isPoliticsShow(a.title)).length,
      ]),
    );
    // A day's allowance is not spent on the day before's videos (2026-12-12:
    // CBC's, CTV's and Global's three were all spent at noon on Friday's
    // Modi rally, so the Canada-India trade deal, announced at 6:30 pm, was
    // seen on all three and downloaded by none): at most OLD_PER_DAY of them.
    const todayDay = ottawaDay(now);
    const oldLeft = new Map(
      YT_CHANNELS.map((c) => [
        c.source,
        OLD_PER_DAY -
          asked.filter((a) => a.source === c.source && !isPoliticsShow(a.title) && a.day < todayDay)
            .length,
      ]),
    );
    const showsLeft = new Map(
      YT_CHANNELS.map((c) => [
        c.source,
        SHOWS_PER_DAY -
          asked.filter((a) => a.source === c.source && isPoliticsShow(a.title)).length,
      ]),
    );
    const fresh = await all<SourceRow>(
      env.DB,
      `SELECT s.* FROM clip_sources s LEFT JOIN fetch_jobs j ON j.source_id = s.id
       WHERE s.id LIKE 'yt:%' AND s.status = 'seen' AND s.day >= ? AND j.id IS NULL
       ORDER BY s.day DESC, s.seen_at DESC LIMIT 400`,
      [since],
    );
    // The political shows first: they are why the news channels are read.
    // Then, within the day's allowance, the videos most worth clipping
    // (2026-12-11: CTV posts some fifty a day, and the newest-first order
    // spent its three on local newscasts while Joly and Unifor's president on
    // the day's top story waited; sixty newest across every channel also
    // left the White House's one video unread).
    // A video on one of the day's biggest stories counts 4 more, enough to
    // be read and to get past a channel's allowance as a top story.
    // The channel's own lines under every description ("Subscribe to CTV
    // News…", "For breaking news, fast…") are left out: they had made a
    // photography contest match this site's words (2026-12-13).
    const onBig = new Set(
      fresh.filter((r) => storyFor(`${r.title} ${noteLead(r.note)}`, ctx.big)).map((r) => r.id),
    );
    // On an event on the radar (events.ts, 2026-12-16: the White House's
    // closing press conference and both day-two plenaries of the G20 waited
    // behind a channel's allowance of three): EVENT_EXTRA more a channel a
    // day, yesterday's too while the event is being harvested.
    const evStories = ctx.big.filter((b) => b.event);
    const onEvent = new Set(
      evStories.length
        ? fresh
            .filter((r) => storyFor(`${r.title} ${noteLead(r.note)}`, evStories))
            .map((r) => r.id)
        : [],
    );
    const rankOf = new Map(
      fresh.map((r) => [
        r.id,
        newsRank(r.title, storyTouches(`${r.title} ${noteLead(r.note)}`, ctx).length) +
          (onBig.has(r.id) ? BIG_RANK : 0),
      ]),
    );
    fresh.sort(
      (a, b) =>
        Number(breaking.has(b.id)) - Number(breaking.has(a.id)) ||
        Number(isPoliticsShow(b.title)) - Number(isPoliticsShow(a.title)) ||
        (rankOf.get(b.id) ?? 0) - (rankOf.get(a.id) ?? 0) ||
        b.day.localeCompare(a.day),
    );
    // Breakouts asked for today, by channel.
    const breakoutsAsked = new Map<string, number>();
    for (const a of await all<{ source: string }>(
      env.DB,
      `SELECT s.source FROM fetch_jobs j JOIN clip_sources s ON s.id = j.source_id
       WHERE j.created_at >= ? AND (s.note LIKE 'Breaking out on YouTube%' OR s.note LIKE 'Most watched on YouTube%')`,
      [ottawaMidnightSql(ottawaDay(now))],
    ))
      breakoutsAsked.set(a.source, (breakoutsAsked.get(a.source) ?? 0) + 1);
    for (const next of fresh) {
      const ch = channelOf(next.source);
      if (!ch || !want(ch.source)) continue;
      // Set aside before downloading what would be set aside after (a
      // ceremony at the White House, a French copy).
      if (!worthyOn(ch, next)) {
        await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
          "No one speaking in the title, or a French copy",
          next.id,
        ]);
        continue;
      }
      // A breakout is asked for whatever the allowance and the title rules
      // say: people are already watching it (BREAKOUT_EXTRA a channel a day).
      if (breaking.has(next.id)) {
        const used = breakoutsAsked.get(ch.source) ?? 0;
        if (used < BREAKOUT_EXTRA) {
          await hf.requestFetch(env, next.id, next.page_url ?? "");
          breakoutsAsked.set(ch.source, used + 1);
          lines.push(
            `Asked the home downloader for ${ch.name}'s ${next.note?.startsWith("Most watched") ? "most watched video on a story" : "breakout"}: ${next.title}`,
          );
          continue;
        }
      }
      const show = ch.commentary && isPoliticsShow(next.title);
      if (show) {
        if ((showsLeft.get(ch.source) ?? 0) <= 0) continue;
        await hf.requestFetch(env, next.id, next.page_url ?? "");
        showsLeft.set(ch.source, (showsLeft.get(ch.source) ?? 0) - 1);
        lines.push(`Asked the home downloader for ${ch.name}'s show: ${next.title}`);
        continue;
      }
      // The news outlets' everyday uploads are not read (2026-12-19): only
      // their politics shows and full interviews, taken above, and since
      // 2026-12-22 a video on one of the day's stories, or one naming or
      // quoting someone in office, which goes on to the ordinary rules.
      if (
        ch.commentary &&
        NEWS_SHOWS_ONLY &&
        !(newsWorthy(next.title) && (onBig.has(next.id) || namesSomeone(next.title)))
      ) {
        await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
          "An everyday upload: not a politics show, an interview, the day's story or someone in office",
          next.id,
        ]);
        continue;
      }
      const old = next.day < todayDay;
      const ev = onEvent.has(next.id);
      if (old && !ev && (oldLeft.get(ch.source) ?? 0) <= 0) continue;
      // The day's top story gets through once the allowance is spent:
      // TOP_STORY_EXTRA more a channel for a video ranked TOP_STORY_RANK.
      const rank = topRank(next, rankOf.get(next.id) ?? 0);
      const room = left.get(ch.source) ?? 0;
      // Past the allowance, only today's videos on one of the stories every
      // outlet is on (a P.E.I. drug bust had passed on its rank alone).
      if (
        room <= 0 &&
        !(ev && room > -EVENT_EXTRA) &&
        !(!old && room > -TOP_STORY_EXTRA && rank >= TOP_STORY_RANK && onBig.has(next.id))
      )
        continue;
      if (
        ch.commentary &&
        (!newsWorthy(next.title) ||
          ((rankOf.get(next.id) ?? 0) < NEWS_READ_MIN_RANK && !namesSomeone(next.title)))
      ) {
        await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
          !newsWorthy(next.title)
            ? "A local, weather, crime or sport story"
            : storyTouches(`${next.title} ${noteLead(next.note)}`, ctx).length
              ? "No one in office or in the news named, and no quotation, in its title"
              : "Not on this site's subjects or today's news",
          next.id,
        ]);
        continue;
      }
      await hf.requestFetch(env, next.id, next.page_url ?? "");
      left.set(ch.source, room - 1);
      if (old) oldLeft.set(ch.source, (oldLeft.get(ch.source) ?? 0) - 1);
      lines.push(
        `Asked the home downloader for ${ch.name}${room <= 0 ? " (the day's top story, past its allowance)" : ""}: ${next.title}`,
      );
    }
    // A fetch given up: set the recording aside with the reason.
    await run(
      env.DB,
      `UPDATE clip_sources SET status = 'skipped', note = 'The home downloader could not fetch it: ' || COALESCE((SELECT error FROM fetch_jobs j WHERE j.source_id = clip_sources.id), '')
       WHERE (id LIKE 'yt:%' OR id LIKE 'tt:%') AND status = 'seen' AND id IN (SELECT source_id FROM fetch_jobs WHERE status = 'failed')`,
    );
    const ready = await all<SourceRow & { token: string; seconds: number | null }>(
      env.DB,
      `SELECT s.*, j.token AS token, j.seconds AS seconds FROM clip_sources s JOIN fetch_jobs j ON j.source_id = s.id
       WHERE (s.id LIKE 'yt:%' OR s.id LIKE 'tt:%') AND s.status = 'seen' AND j.status = 'done'
         ${opts.only?.startsWith("web:") ? "AND s.source = ?" : ""}
       ORDER BY s.note LIKE '${ASKED_BY_LINK}%' AND COALESCE(j.seconds, 0) > ${LINK_PART_S}, j.done_at LIMIT ?`,
      // One asked for by its link is not kept behind the news waiting ahead of it.
      [...(opts.only?.startsWith("web:") ? [opts.only] : []), opts.only ? 6 : 4],
    );
    for (const next of ready.filter((r) => want(r.source))) {
      // Asked for under an older rule, or a French copy: set aside unread.
      const chan = channelOf(next.source);
      if (
        chan &&
        !next.note?.startsWith("Breaking out on YouTube") &&
        !next.note?.startsWith("Most watched on YouTube") &&
        !next.note?.startsWith(ASKED_BY_HAND) &&
        !next.note?.startsWith(ASKED_BY_LINK) &&
        (!worthyOn(chan, next) ||
          (chan.commentary && !newsWorthy(next.title) && !isPoliticsShow(next.title)))
      ) {
        await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
          "Downloaded, then set aside: a local, weather, crime, sport or French video",
          next.id,
        ]);
        continue;
      }
      if (heard >= HEAR_PER_CHECK_S) break;
      heard += Math.min(next.seconds ?? YT_MAX_S, YT_MAX_S);
      await forSource(next.source, async () => {
        const media = hf.fetchedUrl(next.token);
        const secs = Math.min(next.seconds ?? YT_MAX_S, YT_MAX_S);
        const hear = (from: number, dur: number) =>
          transcribeWhole(env, media, dur, f, (text) => englishWordShare(text) >= 0.2, from);
        let ws: Word[];
        if (next.note?.startsWith(ASKED_BY_LINK) && secs > LINK_PART_S) {
          // A long one asked for by link: a part a check, kept as it goes.
          const { hearPart } = await import("./outside");
          const p = await hearPart(env, next.id, secs, hear);
          if (!p.done) {
            lines.push(`${next.title}: heard to ${Math.round(p.to / 60)} minutes so far.`);
            return;
          }
          ws = p.words;
        } else ws = await hear(0, secs);
        const cues = wordsToCues(ws);
        const r = await keepTranscribed(env, next, {
          media,
          title: next.title,
          day: next.day,
          cues,
          note: `${cues.length} lines transcribed (English only)${COMMENTARY_CANDIDATES.has(next.source) ? "; a commentary candidate" : ""}`,
          ctx,
          mps,
          f,
          plan: !next.note?.startsWith(ASKED_BY_LINK),
        });
        lines.push(`${ytCredit(next.source)} ${next.title}: ${r.join(" ")}`);
      });
    }
  } catch (err) {
    lines.push(`YouTube sources failed: ${(err as Error).message}`);
  }

  // 1b (Kino Casino from Kick, 2026-12-20, kino.ts): the channel's list
  // read on the author's computer, each new stream's sound fetched and heard
  // a part at a time as Admin jobs, the stretches the editor planned fetched
  // and cut. Its cuts go to the Kino channel only.
  if (want("kino"))
    await forSource("kino", async () => {
      try {
        const { kinoStep } = await import("./kino");
        lines.push(...(await kinoStep(env, { now, f, ottawaDay })));
      } catch (err) {
        lines.push(`Kino Casino failed: ${(err as Error).message}`);
      }
    });

  // 1b (CPAC's own site, 2026-12-10): press conferences from Headline
  // Politics, the Canadian politics there is while the House is away. Read
  // when archived, at most CPAC_WEB_PER_CHECK a check and CPAC_WEB_PER_DAY a
  // day; the room's own sound transcribed with Whisper, English speech only
  // (nothing heard through the interpreter), the first CPAC_WEB_MAX_S
  // seconds; planned under the bar for everything outside the House.
  if (want("cpac"))
    await forSource("cpac", async () => {
      try {
        const since = ottawaDay(new Date(now.getTime() - 2 * 86400_000));
        const listed = (await listCpacEpisodes(f)).filter((e) => e.day >= since);
        // An older episode asked for by id (`run?ids=cpac:<uuid>`) is read
        // from its own page, first, whatever its day.
        const asked: string[] = [];
        for (const id of opts.ids ?? []) {
          const m = /^cpac:([0-9a-f-]{36})$/.exec(id);
          if (!m?.[1] || listed.some((e) => e.id === m[1])) continue;
          const e = await fetchCpacEpisode(m[1], f).catch(() => null);
          if (!e) {
            lines.push(`CPAC episode ${m[1]}: not found on cpac.ca.`);
            continue;
          }
          listed.push(e);
          asked.push(id);
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'seen' WHERE id = ? AND status = 'skipped'",
            [id],
          );
        }
        const byId = new Map(listed.map((e) => [`cpac:${e.id}`, e]));
        for (const e of listed)
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, 'cpac', ?, ?, ?, ?)",
            [`cpac:${e.id}`, e.title, e.day, e.page, e.description.slice(0, 400)],
          );
        const read = await one<{ n: number }>(
          env.DB,
          "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'cpac' AND page_url LIKE '%cpac.ca%' AND status = 'read' AND read_at >= ?",
          [ottawaMidnightSql(ottawaDay(now))],
        );
        let room = Math.min(CPAC_WEB_PER_CHECK, cap("cpac", CPAC_WEB_PER_DAY) - (read?.n ?? 0));
        if (asked.length) room = Math.max(room, asked.length);
        if (room > 0) {
          const waiting = await all<SourceRow>(
            env.DB,
            "SELECT * FROM clip_sources WHERE source = 'cpac' AND page_url LIKE '%cpac.ca%' AND status = 'seen' AND day >= ? ORDER BY day DESC, seen_at DESC LIMIT 20",
            [since],
          );
          for (const id of asked) {
            const row = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [
              id,
            ]);
            if (row?.status === "seen") waiting.unshift(row);
          }
          // The day's biggest stories first, an episode asked for by id before all.
          const onBig = (r: SourceRow) =>
            asked.includes(r.id) ? 9 : Number(Boolean(storyFor(`${r.title} ${r.note ?? ""}`, big)));
          waiting.sort((a, b) => onBig(b) - onBig(a));
          for (const next of waiting) {
            if (room <= 0) break;
            const e = byId.get(next.id);
            // Not archived yet: the live stream's window can still move; wait.
            if (e && !e.archived) continue;
            if (!e || !cpacWorthy(e)) {
              await run(
                env.DB,
                "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?",
                [e ? "Too short, or a party or ceremony" : "No longer in CPAC's list", next.id],
              );
              continue;
            }
            if (heard >= HEAR_PER_CHECK_S) break;
            heard += Math.min(e.seconds, CPAC_WEB_MAX_S);
            room--;
            const floor = await cpacFloor(e.media, f).catch(() => e.media);
            const ws = await transcribeWhole(
              env,
              floor,
              Math.min(e.seconds, CPAC_WEB_MAX_S),
              f,
              (text) => englishWordShare(text) >= 0.2,
            );
            const cues = wordsToCues(ws);
            const r = await keepTranscribed(env, next, {
              media: e.media,
              title: e.title,
              day: e.day,
              cues,
              note: `${cues.length} lines transcribed from the room's sound (English only)`,
              ctx,
              mps,
              f,
            });
            lines.push(`CPAC ${e.title}: ${r.join(" ")}`);
          }
        }
      } catch (err) {
        lines.push(`CPAC's site failed: ${(err as Error).message}`);
      }
    });

  // 1b (NASA, 2026-12-09): news conferences and briefings from NASA's
  // library, with their own captions. Each new one is read into the footage
  // library (no Whisper: the captions come with it), two a check at most;
  // the editor plans one only when its title or description touches this
  // site's subjects or today's headlines, under the bar outside the House.
  if (want("nasa"))
    await forSource("nasa", async () => {
      try {
        const since = ottawaDay(new Date(now.getTime() - 21 * 86400_000));
        for (const v of (await listNasaVideos(f)).filter((x) => x.day >= since))
          await run(
            env.DB,
            "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url, note) VALUES (?, 'nasa', ?, ?, ?, ?)",
            [
              `nasa:${v.id}`,
              v.title,
              v.day,
              `https://images.nasa.gov/details/${v.id}`,
              v.description,
            ],
          );
        const waiting = await all<SourceRow>(
          env.DB,
          "SELECT * FROM clip_sources WHERE source = 'nasa' AND status = 'seen' ORDER BY day DESC, seen_at DESC LIMIT 2",
        );
        for (const next of waiting) {
          const rec = await fetchNasaVideo(
            { id: next.id.slice(5), title: next.title, day: next.day },
            f,
          ).catch((e: Error) => ({ wait: e.message }));
          if ("wait" in rec) {
            await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
              rec.wait,
              next.id,
            ]);
            lines.push(`NASA ${next.title}: ${rec.wait}.`);
            continue;
          }
          const key = await storeCues(env, next.id, rec.cues, mps);
          const kept = await keepMoments(env, next.id, rec.day, findMoments(rec.cues, ctx, mps));
          const touches = storyTouches(`${next.title} ${next.note ?? ""}`, ctx);
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
            [
              rec.media,
              key,
              `${rec.cues.length} caption lines${touches.length ? `; touches ${touches.slice(0, 4).join(", ")}` : "; in the library only"}`,
              next.id,
            ],
          );
          lines.push(
            `Read NASA ${rec.title}: ${kept} moments kept${touches.length ? "" : ", in the library only"}.`,
          );
          if (touches.length) {
            const plan = await planSession(env, next.id, f).catch((e: Error) => ({
              ok: false,
              lines: [`Planning failed: ${e.message}`],
            }));
            lines.push(...plan.lines);
          }
        }
      } catch (err) {
        lines.push(`NASA failed: ${(err as Error).message}`);
      }
    });

  // 1b. Hansard (2026-12-10): the current session's records not read yet,
  // a few a check; each sitting's is posted some hours after the House rises.
  if (want("hansard"))
    await forSource("hansard", async () => {
      try {
        const { catchUpHansard } = await import("./hansard");
        const h = await catchUpHansard(env, f);
        if (h.read)
          lines.push(`Hansard: read ${h.read} sitting(s), ${h.items} questions and answers.`);
      } catch (err) {
        lines.push(`Hansard failed: ${(err as Error).message}`);
      }
    });

  // A check of one source (Admin's Sources page, or a download just
  // finished) ends here, after cutting what is planned, strongest first.
  if (opts.only) {
    // A video asked for by link is only read (outside.ts).
    if (isWeb(opts.only)) return { lines };
    lines.push(...(await cutNextPlanned(env, CUTS_PER_CHECK, f)).lines);
    return { lines };
  }

  // 1c. In the evening, once a day, the pass that joins cuts across
  // recordings (the House, the Senate, committees, earlier days).
  // Each automatic edit runs only while its switch is on (edits-state.ts).
  const edits = await editsOff(env);
  if (ottawaHour(now) >= ACROSS_HOUR) {
    if (!edits.has("across")) {
      const r = await planAcross(env, f, { now }).catch((e: Error) => ({
        ok: false,
        lines: [`Joining across recordings failed: ${e.message}`],
      }));
      lines.push(...r.lines);
    }
    // Then today's who said what, across every source.
    if (!edits.has("roundup")) {
      const w = await planRoundup(env, f, { now }).catch((e: Error) => ({
        ok: false,
        lines: [`Who said what today failed: ${e.message}`],
      }));
      lines.push(...w.lines);
    }
  }

  // 1c''. Said then, said now, at every full check (2026-12-17): when a story
  // breaks, what the people in today's clips said about it before, from
  // Hansard and our own recordings; and the day's strongest House clips.
  if (!edits.has("thennow")) {
    const { autoThenNow } = await import("./then-now");
    lines.push(
      ...(await autoThenNow(env, f, now).catch((e: Error) => [
        `Said then, said now failed: ${e.message}`,
      ])),
    );
  }

  // 1c'. On Friday afternoon, once a week, This week in Parliament.
  if (
    !edits.has("week") &&
    new Date(`${today}T12:00:00Z`).getUTCDay() === 5 &&
    ottawaHour(now) >= 15
  ) {
    const r = await planWeek(env, f, { now }).catch((e: Error) => ({
      ok: false,
      lines: [`This week in Parliament failed: ${e.message}`],
    }));
    lines.push(...r.lines);
  }

  // 1d. The editor's planned cuts, a few each check (a check has about
  // fifteen minutes, and a cut takes one to three).
  lines.push(...(await cutNextPlanned(env, CUTS_PER_CHECK, f)).lines);

  // 1b. CPAC, through Apify
  const token = want("cpac") ? await apifyToken(env) : null;
  if (!token) {
    if (want("cpac")) lines.push("CPAC skipped: no Apify token yet.");
  } else {
    try {
      const ups = await listUploads(f);
      const recent = ups.filter(
        (u) => now.getTime() - Date.parse(u.published) < 36 * 3600_000 && isEnglish(u.title),
      );
      for (const u of recent)
        await run(
          env.DB,
          "INSERT OR IGNORE INTO clip_sources (id, source, title, day, page_url) VALUES (?, 'cpac', ?, ?, ?)",
          [
            `cpac:${u.id}`,
            u.title,
            ottawaDay(new Date(u.published)),
            `https://www.youtube.com/watch?v=${u.id}`,
          ],
        );
      const doneToday = (await spentToday(env, "apify-transcript")) / COST.transcript;
      const room = Math.max(0, Math.min(CPAC_DAILY_TRANSCRIPTS - doneToday, 6));
      const budget = APIFY_DAILY_CENTS - (await spentToday(env, "apify-%"));
      const todo =
        room > 0 && budget > COST.transcript * 2
          ? await all<SourceRow>(
              env.DB,
              "SELECT * FROM clip_sources WHERE source = 'cpac' AND page_url LIKE '%youtube.com%' AND status = 'seen' ORDER BY seen_at DESC LIMIT ?",
              [room],
            )
          : [];
      if (todo.length) {
        const got = await transcripts(
          token,
          todo.map((s) => s.id.slice(5)),
          f,
        );
        await spend(env, "apify-transcript", COST.transcript * todo.length);
        for (const s of todo) {
          const cues = got.get(s.id.slice(5));
          if (!cues?.length) {
            await run(
              env.DB,
              "UPDATE clip_sources SET status = 'skipped', note = 'no English captions' WHERE id = ?",
              [s.id],
            );
            continue;
          }
          const grouped = groupCues(cues);
          const key = await storeCues(env, s.id, grouped, mps);
          const kept = await keepMoments(env, s.id, s.day, findMoments(grouped, ctx, mps, 4));
          await run(
            env.DB,
            "UPDATE clip_sources SET status = 'read', cues_key = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
            [key, `${grouped.length} caption lines, ${kept} moments kept`, s.id],
          );
          lines.push(`Read CPAC: ${s.title}: ${kept} moments kept.`);
        }
      }
    } catch (err) {
      lines.push(`CPAC failed: ${(err as Error).message}`);
    }
  }

  // 2 and 3. The daily pick and its cut.
  const done = await one<{ day: string }>(
    env.DB,
    "SELECT day FROM clip_days WHERE day = ? AND moment_id IS NOT NULL",
    [today],
  );
  let picked: string | undefined;
  // A day the editor planned is the editor's: the single pick is for days
  // with no Question Period read.
  const planned = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM clip_moments WHERE day >= ? AND segments IS NOT NULL",
    [ottawaDay(new Date(now.getTime() - 86400_000))],
  ).catch(() => null);
  if (!done && !planned?.n && (opts.judgeNow || ottawaHour(now) >= JUDGE_HOUR)) {
    // The day's last check takes what there is; earlier ones wait for a
    // fuller list (a recording archived late can hold the day's best).
    const last = opts.judgeNow || ottawaHour(now) >= 23;
    const r = await pickAndCut(env, today, f, last ? 1 : MIN_CANDIDATES);
    lines.push(...r.lines);
    picked = r.id;
  }

  // 3b. Autopilot: the best fresh clips into the free posting slots.
  try {
    const { autoQueue } = await import("./queue");
    lines.push(...(await autoQueue(env, now)));
  } catch (err) {
    lines.push(`Autopilot failed: ${(err as Error).message}`);
  }

  // 4. How posted clips did.
  const keys = await xKeys(env);
  if (keys) lines.push(await readBack(env, keys, f));
  {
    const { readBackYouTube } = await import("./youtube");
    lines.push(
      await readBackYouTube(env, f).catch((e: Error) => `YouTube read-back: ${e.message}`),
    );
    // Playlists by story (2026-12-17): uploads not yet filed, once a
    // channel's key has the permission.
    const pl = await import("./yt-playlists");
    for (const ch of [1, 2] as const)
      if ((await pl.playlistsGranted(env, ch)) === true)
        lines.push(
          await pl
            .filePlaylists(env, ch, { days: 30, max: 10, f })
            .catch((e: Error) => `Playlists: ${e.message}`),
        );
  }
  // 4a. How the clips did through Buffer (2026-12-16): TikTok, Threads,
  // Instagram and the rest, read back from Buffer's own numbers.
  {
    const { readBufferStats } = await import("./buffer-stats");
    lines.push(await readBufferStats(env, f).catch((e: Error) => `Buffer stats: ${e.message}`));
  }
  // 4b. What YouTube says beyond views (2026-12-15): watch time, what is
  // breaking out elsewhere, viewers' comments. Each at most every six hours.
  {
    const { readInsights } = await import("./yt-insights");
    lines.push(
      ...(await readInsights(env, f).catch((e: Error) => [`YouTube insights: ${e.message}`])),
    );
  }
  // 4b'. Fact-checks already published (2026-12-17, clips/factcheck.ts):
  // the newest clips looked up once each, filed on their Admin page.
  {
    const { lookRecent } = await import("./factcheck");
    lines.push(...(await lookRecent(env, f).catch((e: Error) => [`Fact-checks: ${e.message}`])));
  }
  // 4c. The weekly review (2026-12-16): Monday from 9 am Ottawa, once a week.
  {
    const { maybeReview } = await import("./review");
    const line = await maybeReview(env, f, now).catch((e: Error) => `Weekly review: ${e.message}`);
    if (line) lines.push(line);
  }
  return picked ? { lines, picked } : { lines };
}

/** How recent clips did as Shorts, for the editor: YouTube's numbers and,
 *  since 2026-12-16, TikTok's through Buffer, each under its own heading. */
async function shortsLessons(env: Env): Promise<string[]> {
  const [yt, tt] = await Promise.all([
    import("./youtube").then((m) => m.youtubeLessons(env)).catch(() => [] as string[]),
    import("./buffer-stats").then((m) => m.tiktokLessons(env)).catch(() => [] as string[]),
  ]);
  return [...(yt.length ? ["On YouTube:", ...yt] : []), ...tt];
}

/** Breakouts on our own channels asked for a day, per channel, past the
 *  channel's allowance (2026-12-16). */
export const BREAKOUT_EXTRA = 3;
/** Finding, trimmed back (2026-12-19, the author: "we overengineered and
 *  overcomplicated things"). Over the twelve days before, the clips scored 8
 *  or more came from Question Period, press conferences, the White House and
 *  hearings, and none from the layers added on 16 to 18 December: breakouts
 *  and "most watched" downloads, story demand, Google searches and the shadow
 *  comparison. With this false they do not run; the code stays. */
export const FIND_EXTRAS = false;
/** From CBC, CTV and Global only the politics shows and full interviews are
 *  read (`isPoliticsShow`), never their everyday uploads and newscasts. */
export const NEWS_SHOWS_ONLY = true;

interface MomentRow {
  id: string;
  source_id: string;
  day: string;
  start_s: number;
  end_s: number;
  speaker: string | null;
  party: string | null;
  text: string;
  quote: string | null;
  score: number;
  reasons: string;
  related: string;
  around: string;
  status: string;
  post: string | null;
  clip_key: string | null;
  clip_start: number | null;
  clip_end: number | null;
  public: number;
  x_id: string | null;
  headline?: string | null;
}

type Around = Array<{ t0: number; t1: number; text: string; speaker: string | null }>;

/** Site pieces by address, for a clip's related list set by hand. Unknown
 *  addresses are dropped. */
export function relatedOf(routes: string[]): Array<{ route: string; title: string }> {
  const byRoute = new Map(catalog().map((i) => [i.route, i.title]));
  return routes
    .map((r) => r.trim())
    .filter((r) => byRoute.has(r))
    .map((r) => ({ route: r, title: byRoute.get(r) ?? r }));
}

/** Set a clip's related pieces by hand (the pages it shows on). */
/** Whose exchanges are cut into a supercut after every Question Period
 *  (2026-12-08, the author's ask: the Opposition leader's questions and the
 *  answers, Carney's when he rises). Matched against the captions' speaker. */
export const SUPERCUT_MEMBERS: ReadonlyArray<{ name: string; match: RegExp; party: string }> = [
  { name: "Pierre Poilievre", match: /Poilievre/i, party: "Conservative" },
];

const SHORT_MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
const dayLong = (d: string) =>
  `${Number(d.slice(8, 10))} ${SHORT_MONTHS[Number(d.slice(5, 7)) - 1]}`;

/** Every exchange one member had in a recording's Question Period, cut back to
 *  back into one video with the captions timed to the speech (each stretch's
 *  caption lag measured on its own words), kept like a clip (kind
 *  'supercut'). Once per recording and member unless `force`. */
export async function cutSupercut(
  env: Env,
  sourceId: string,
  member: (typeof SUPERCUT_MEMBERS)[number],
  f: Fetch = fetch,
  opts: { force?: boolean } = {},
): Promise<{ ok: boolean; line: string; id?: string }> {
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [sourceId]);
  if (!s?.cues_key || !s.media_url) return { ok: false, line: "That recording has not been read." };
  const had = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_moments WHERE source_id = ? AND kind = 'supercut' AND speaker = ?",
    [sourceId, member.name],
  ).catch(() => null);
  if (had && !opts.force) return { ok: true, line: `Already cut: ${member.name}.`, id: had.id };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const turns = turnsOf(cues, await members(f));
  const window = /^Question Period/i.test(s.title) ? null : questionPeriod(cues);
  // A stretch spoken mostly in French reaches the English video through the
  // interpreter; it is left out, as a French moment is for a clip.
  const interpreted = interpretedSpans(cues);
  const stretches = exchangesFor(turns, member.match, window)
    .filter((x) => frenchShare(interpreted, x.from, x.to) <= 0.5)
    .slice(0, 16);
  if (!stretches.length) return { ok: false, line: `${member.name} did not speak in it.` };
  const segments: Array<{ start_s: number; duration_s: number }> = [];
  const burned: Array<{ t0: number; t1: number; text: string }> = [];
  let at = 0;
  for (const x of stretches) {
    // Each stretch found in the speech: its first and last words heard, its
    // caption lines timed to them.
    const inside = cues.filter((c) => c.t >= x.from - 0.5 && c.t <= x.to + 0.5);
    const a = await alignStretch(
      env,
      s.media_url,
      cues,
      {
        from: x.from,
        to: x.to,
        firstText: stripMarks(inside[0]?.text ?? "").replace(/>>/g, " "),
        lastText: stripMarks(inside[inside.length - 1]?.text ?? "").replace(/>>/g, " "),
      },
      f,
    );
    const start = a.start;
    const dur = Math.max(3, Math.min(300, a.end - start));
    for (const c of burnCues(cues, x.from, x.to, a.lags.length ? a.lags : a.lag, start))
      if (c.t0 < dur) burned.push({ t0: c.t0 + at, t1: Math.min(c.t1, dur) + at, text: c.text });
    segments.push({ start_s: start, duration_s: dur });
    at += dur;
  }
  if (at > 900) return { ok: false, line: "The exchanges add up to more than 15 minutes." };
  const res = await video(
    env,
    "/clip/multi",
    {
      url: s.media_url,
      segments,
      cues: burned,
      layout: "wide",
      source: "House of Commons",
    },
    f,
  );
  if (!res.ok)
    return {
      ok: false,
      line: `the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`,
    };
  const id = had?.id ?? newId();
  const key = `clips/${id}.mp4`;
  const mp4 = await res.arrayBuffer();
  await env.FILES.put(key, mp4, { httpMetadata: { contentType: "video/mp4" } });
  const first = segments[0] as { start_s: number; duration_s: number };
  const frame = await video(
    env,
    "/clip/frame",
    { url: s.media_url, at_s: posterAt(first.start_s, first.duration_s) },
    f,
  ).catch(() => null);
  if (frame?.ok)
    await env.FILES.put(`clips/${id}.jpg`, await frame.arrayBuffer(), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  const exchange = (
    await Promise.all(stretches.map((x) => clipTurns(cues, x.from, x.to, f).catch(() => [])))
  ).flat();
  const text = exchange.map((t) => t.text).join(" ");
  const minutes = Math.max(1, Math.round(at / 60));
  const headline = `Every ${member.name.split(" ").slice(-1)[0]} exchange in Question Period, ${dayLong(s.day)}`;
  const asked = exchange.filter((t) => member.match.test(t.speaker ?? "")).length;
  const dek = `Each question ${member.name} asked in English and the answer he got, back to back: ${asked} ${asked === 1 ? "question" : "questions"}, about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
  const post = `Every question ${member.name} asked in Question Period on ${dayLong(s.day)}, and the answer he got, back to back.`;
  const row = [
    sourceId,
    s.day,
    stretches[0]?.from ?? 0,
    stretches[stretches.length - 1]?.to ?? 0,
    member.name,
    member.party,
    text.slice(0, 20000),
    (exchange[0]?.text ?? "").slice(0, 200),
    JSON.stringify(["Supercut: every exchange"]),
    key,
    mp4.byteLength,
    first.start_s,
    first.start_s + at,
    JSON.stringify(exchange),
    JSON.stringify(burned),
    headline,
    dek,
    post,
  ];
  if (had)
    await run(
      env.DB,
      `UPDATE clip_moments SET source_id = ?, day = ?, start_s = ?, end_s = ?, speaker = ?, party = ?, text = ?, quote = ?, reasons = ?,
       clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?, turns = ?, burn_cues = ?, headline = ?, dek = ?, post = ?, status = 'cut', cut_at = CURRENT_TIMESTAMP, public = ${PUBLIC_AT_CUT},
       error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [...row, id],
    );
  else
    await run(
      env.DB,
      `INSERT INTO clip_moments (source_id, day, start_s, end_s, speaker, party, text, quote, reasons, clip_key, clip_bytes, clip_start, clip_end,
       turns, burn_cues, headline, dek, post, id, score, related, around, status, public, kind)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '[]', '[]', 'cut', 1, 'supercut')`,
      [...row, id],
    );
  return {
    ok: true,
    id,
    line: `Supercut of ${member.name}: ${asked} questions in ${stretches.length} stretches, ${Math.round(at)} s.`,
  };
}

/** Where one stretch truly starts and ends in the sound, and how far each
 *  of its caption lines trails the speech. The first and last sentences are
 *  found among Whisper's words (`spokenAt`), so a cut opens on the first
 *  spoken word and closes after the last, not on caption times, which trail
 *  by 3 to 9 seconds and drift. A stretch longer than one Whisper call is
 *  heard at its head and at its tail. */
export async function alignStretch(
  env: Env,
  media: string,
  cues: Cue[],
  seg: { from: number; to: number; firstText?: string; lastText?: string },
  f: Fetch,
): Promise<{ start: number; end: number; lags: number[]; lag: number; found: number }> {
  const inside = cues.filter((c) => c.t >= seg.from - 0.5 && c.t <= seg.to + 0.5);
  const headFrom = Math.max(0, seg.from - 14);
  const headDur = Math.min(178, seg.to - headFrom + 3);
  const hear = async (from: number, dur: number): Promise<Word[]> => {
    const aud = await video(
      env,
      "/clip/audio",
      { url: media, start_s: from, duration_s: dur },
      f,
    ).catch(() => null);
    if (!aud?.ok) return [];
    return whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[]);
  };
  const head = await hear(headFrom, headDur);
  let lag = DEFAULT_LAG;
  const lags = inside.map(() => lag);
  let first: number | null = null;
  let last: number | null = null;
  // The words the last sentence was found among, to end before the next.
  let heard: { words: Word[]; from: number } = { words: head, from: headFrom };
  if (head.length) {
    const headCues = inside.filter((c) => c.t <= headFrom + headDur);
    lag = captionLag(headCues, head, headFrom).lag;
    const hl = cueLags(headCues, head, headFrom, lag);
    for (let i = 0; i < inside.length; i++) lags[i] = i < hl.length ? (hl[i] ?? lag) : lag;
    first = spokenAt(
      seg.firstText ?? inside.map((c) => c.text).join(" "),
      head,
      headFrom,
      inside[0]?.t ?? seg.from,
    );
  }
  // The last words reach the screen toward the end of their caption line, so
  // they are looked for against the line's end, not its start (with the
  // start, a long line put the words "before" the caption and none matched).
  const lastCueT = inside[inside.length - 1]?.end ?? seg.to;
  const lastCueStart = inside[inside.length - 1]?.t ?? seg.to;
  const lastText = seg.lastText ?? inside.map((c) => c.text).join(" ");
  const findLast = (w: Word[], from: number) =>
    spokenAt(lastText, w, from, lastCueT, true) ?? spokenAt(lastText, w, from, lastCueStart, true);
  if (seg.to + 3 <= headFrom + headDur) {
    if (head.length) last = findLast(head, headFrom);
  } else {
    // The tail: the last eighty seconds or so of speech, which the captions
    // show a few seconds later.
    const tailFrom = Math.max(seg.from, seg.to - 80);
    const tail = await hear(tailFrom, seg.to + 3 - tailFrom);
    if (tail.length) {
      const k = inside.findIndex((c) => c.t >= tailFrom + 8);
      if (k >= 0) {
        const tailCues = inside.slice(k);
        const tl = cueLags(tailCues, tail, tailFrom, captionLag(tailCues, tail, tailFrom).lag);
        for (let i = 0; i < tl.length; i++) if (tl[i] !== undefined) lags[k + i] = tl[i] as number;
      }
      last = findLast(tail, tailFrom);
      heard = { words: tail, from: tailFrom };
    }
  }
  const endLag = lags[lags.length - 1] ?? lag;
  // A second of air before the first word and after the last.
  const start = Math.max(0, (first ?? seg.from - lag) - 1.1);
  const end = Math.max(
    start + 3,
    last !== null ? airAfter(last, heard.words, heard.from) : seg.to - endLag + 0.6 + 1.2,
  );
  return { start, end, lags, lag, found: (first !== null ? 1 : 0) + (last !== null ? 1 : 0) };
}

/** What was cut or planned today from other recordings, as "story:
 *  headline" (2026-12-12: Stellantis was cut five times in one day from
 *  different programmes, each later one watched less). */
export async function cutTodayElsewhere(env: Env, sourceId: string): Promise<string[]> {
  const rows = await all<{ story: string | null; headline: string | null }>(
    env.DB,
    `SELECT story, headline FROM clip_moments
     WHERE headline IS NOT NULL AND source_id != ? AND status IN ('planned', 'cutting', 'cut')
       AND created_at >= ? ORDER BY created_at DESC LIMIT 40`,
    [sourceId, ottawaMidnightSql(ottawaDay())],
  ).catch(() => []);
  return rows.map((r) => `${r.story ?? "No story"}: ${r.headline}`);
}

/** The stories clips were filed under in the last week, most used first. */
export async function runningStories(env: Env): Promise<string[]> {
  const rows = await all<{ story: string }>(
    env.DB,
    `SELECT story FROM clip_moments WHERE story IS NOT NULL AND story != ''
     AND day >= date('now', '-7 days') GROUP BY story ORDER BY COUNT(*) DESC LIMIT 30`,
    [],
  ).catch(() => []);
  return rows.map((r) => r.story);
}

/** File the clips already cut under stories (2026-12-09, once, for the clips
 *  made before the editor named one): one small Claude call over their
 *  headlines and deks. Only clips with no story are touched. */
/** Score the cuts of the last few days for posting, by the editor's
 *  scoring rules, in one small Claude call (2026-12-09: cuts planned before
 *  the score existed, and joined cuts, which carry none). Never re-cuts. */
export async function rescoreClips(
  env: Env,
  f: Fetch = fetch,
  days = 2,
  all_ = false,
): Promise<{ ok: boolean; line: string }> {
  const rows = await all<{
    id: string;
    day: string;
    kind: string | null;
    headline: string | null;
    dek: string | null;
    why: string | null;
    speaker: string | null;
    start_s: number;
    end_s: number;
    clip_start: number | null;
    clip_end: number | null;
  }>(
    env.DB,
    `SELECT id, day, kind, headline, dek, why, speaker, start_s, end_s, clip_start, clip_end FROM clip_moments
     WHERE status IN ('cut', 'planned', 'cutting') AND COALESCE(kind, 'clip') NOT IN ('supercut', 'commentary', 'week')
       AND ${NOT_KINO} AND day >= date('now', ?) ${all_ ? "" : "AND post_score IS NULL"} ORDER BY day DESC LIMIT 80`,
    [`-${days} days`],
  ).catch(() => []);
  if (!rows.length) return { ok: true, line: "Every recent cut already has a score." };
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system: `You score Parliament video clips for posting on X and TikTok for Canopticon, an independent research publication.\n\n${POST_SCORE_RULES}\n\nA clip from before Question Period (Statements by Members) is a one-minute statement with no answer. Use the score_clips tool.`,
      tool: {
        name: "score_clips",
        description: "The posting score for each clip, by number.",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  n: { type: "integer" },
                  score: { type: "integer" },
                  why: { type: "string" },
                },
                required: ["n", "score", "why"],
              },
            },
          },
          required: ["items"],
        },
      },
      user: `The clips (number, day, kind, length, who, headline, what it shows, why it was cut):\n${rows
        .map((r, i) => {
          const len = Math.round((r.clip_end ?? r.end_s) - (r.clip_start ?? r.start_s));
          return `[${i + 1}] ${r.day}, ${r.kind ?? "clip"}, ${len} s, ${r.speaker ?? "several"}: ${r.headline ?? ""}. ${r.dek ?? ""} (Why: ${r.why ?? "not given"})`;
        })
        .join("\n")}`,
      maxTokens: 6000,
    },
    f,
  );
  if ("error" in res) return { ok: false, line: `Scoring failed: ${res.error}` };
  await spend(env, "claude-scores", Math.max(0.01, res.cents));
  const items =
    (res.input as { items?: Array<{ n: number; score: number; why: string }> })?.items ?? [];
  let n = 0;
  for (const it of items) {
    const row = rows[Number(it.n) - 1];
    const score = postScore(it.score);
    if (!row || score === null) continue;
    await run(env.DB, "UPDATE clip_moments SET post_score = ?, post_why = ? WHERE id = ?", [
      score,
      String(it.why ?? "")
        .trim()
        .slice(0, 200) || null,
      row.id,
    ]);
    n++;
  }
  return {
    ok: true,
    line: `Scored ${n} of ${rows.length} cuts (${res.cents.toFixed(1)} cents).`,
  };
}

export async function fileStories(
  env: Env,
  f: Fetch = fetch,
  days = 7,
): Promise<{ ok: boolean; line: string }> {
  const rows = await all<{ id: string; headline: string | null; dek: string | null; day: string }>(
    env.DB,
    `SELECT id, headline, dek, day FROM clip_moments
     WHERE public = 1 AND clip_key IS NOT NULL AND (story IS NULL OR story = '')
       AND day >= date('now', ?) ORDER BY day DESC LIMIT 80`,
    [`-${days} days`],
  ).catch(() => []);
  if (!rows.length) return { ok: true, line: "Every clip already has a story." };
  await loadStoredKey(env, true);
  const running = await runningStories(env);
  const res = await callClaude(
    env,
    {
      system:
        'You file Parliament video clips under running stories, the way a newsroom files them: one to four words naming the subject ("Stellantis", "Bail and repeat offenders", "Bill C-39", "Alto high-speed rail"). Clips on the same subject take exactly the same words. A clip on a subject no other clip shares still gets its own name; a clip whose subject cannot be told from what is given gets an empty story. Use the file_stories tool.',
      tool: {
        name: "file_stories",
        description: "The story for each clip, by number.",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: { n: { type: "integer" }, story: { type: "string" } },
                required: ["n", "story"],
              },
            },
          },
          required: ["items"],
        },
      },
      user: `Stories already running: ${running.join("; ") || "none yet"}\n\nThe clips (number, day, headline, what it shows):\n${rows
        .map((r, i) => `[${i + 1}] ${r.day}: ${r.headline ?? ""}. ${r.dek ?? ""}`)
        .join("\n")}`,
      maxTokens: 4000,
    },
    f,
  );
  if ("error" in res) return { ok: false, line: `Filing stories failed: ${res.error}` };
  await spend(env, "claude-stories", Math.max(0.01, res.cents));
  const items = (res.input as { items?: Array<{ n: number; story: string }> })?.items ?? [];
  let n = 0;
  for (const it of items) {
    const row = rows[Number(it.n) - 1];
    const story = storyName(it.story);
    if (!row || !story) continue;
    await run(env.DB, "UPDATE clip_moments SET story = ? WHERE id = ?", [story, row.id]);
    n++;
  }
  return {
    ok: true,
    line: `Filed ${n} of ${rows.length} clips under stories (${res.cents.toFixed(1)} cents).`,
  };
}

/** The poster frame (2026-12-09, the author: a still of MPs applauding):
 *  four seconds after the first word, where the camera is on the speaker and
 *  the broadcast's name band is up. */
export const posterAt = (start: number, dur: number) => start + Math.min(4, dur * 0.25);

/** Recordings read a check, at most: Question Period first, then Senate
 *  sittings, then committees, the full House sitting last. Each is a page of
 *  2 to 3 MB; the rest wait for the next check (a recording not archived
 *  after three days is skipped). */
export const READS_PER_CHECK = 6;

/** The chambers the clipper reads. */
export const CHAMBERS: readonly Chamber[] = ["commons", "senate"];

/** Committees the editor plans a day, at most (each plan is about 20 to 40
 *  cents). */
export const COMMITTEE_PLANS_PER_DAY = 2;

/** Whether the editor should read a recording: every Question Period and
 *  Senate sitting; a committee only when at least two of the moments the
 *  plain rules kept touch this site's subjects or today's headlines, and
 *  only the first few a day. The full House sitting is left out: its
 *  Question Period has its own recording. The rule keeps the reading small:
 *  a source is read cheaply by rules first, and a model reads only what the
 *  rules say is worth it. */
export async function planWorthy(
  env: Env,
  sourceId: string,
  title: string,
  today: string,
): Promise<boolean> {
  if (
    sourceId.startsWith("fed:") ||
    sourceId.startsWith("un:") ||
    sourceId.startsWith("dvids:") ||
    sourceId.startsWith("unifeed:") ||
    sourceId.startsWith("eu:") ||
    sourceId.startsWith("nasa:") ||
    sourceId.startsWith("ussen:") ||
    sourceId.startsWith("yt:") ||
    sourceId.startsWith("tt:") ||
    /^cpac:[0-9a-f-]{36}$/.test(sourceId)
  )
    return true;
  if (/^Question Period/i.test(title) || /^Senate sitting/i.test(title)) return true;
  if (/^HoC Sitting/i.test(title)) return false;
  const hits = await one<{ n: number }>(
    env.DB,
    `SELECT COUNT(*) AS n FROM clip_moments WHERE source_id = ? AND status = 'found'
     AND (reasons LIKE '%Covered on this site%' OR reasons LIKE '%In today''s news%')`,
    [sourceId],
  );
  if ((hits?.n ?? 0) < 2) return false;
  const planned = await one<{ n: number }>(
    env.DB,
    `SELECT COUNT(DISTINCT m.source_id) AS n FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.segments IS NOT NULL AND s.day = ? AND s.title NOT LIKE 'Question Period%' AND s.title NOT LIKE 'Senate sitting%'`,
    [today],
  );
  const own = (await sourceSettings(env).catch(() => ({}) as Record<string, { perDay?: number }>))
    .committees?.perDay;
  return (planned?.n ?? 0) < (own ?? COMMITTEE_PLANS_PER_DAY);
}

/** The longest transcript the editor reads whole, in sentences (about 25,000
 *  words, a Question Period and then some). A longer one (a Senate sitting
 *  runs five hours) is cut down to the windows around the moments the plain
 *  rules kept, ninety seconds either side. */
export const SCRIPT_MAX = 900;

export function narrowScript<T extends { t0: number; t1: number }>(
  lines: T[],
  around: Array<{ start: number; end: number }>,
  pad = 90,
): T[] {
  if (lines.length <= SCRIPT_MAX || !around.length) return lines.slice(0, SCRIPT_MAX);
  const keep = lines.filter((l) =>
    around.some((w) => l.t1 >= w.start - pad && l.t0 <= w.end + pad),
  );
  return keep.slice(0, SCRIPT_MAX);
}

/** Where a recording was made, in words, for the editor. */
export function settingOf(source: string, title: string): string {
  if (isYouTube(source)) return ytSetting(source, title);
  if (source === "ussen")
    return `a hearing of the US Senate (${title}): senators question a nominee, officials or other witnesses, each senator in turn for a few minutes. The words are the Senate's live captions, typed in capitals and set back in ordinary case, so names and words can be misheard; a turn marked "Sen." or "Chair" is a senator, a turn with no name is usually the witness. A cut is a senator's question and the answer, or a sharp exchange, whole; the stakes for a Canadian viewer count`;
  if (source === "un")
    return `a meeting of the United Nations Security Council (${title}): the President gives the floor to briefers and then to each member's representative in turn; speeches in other languages are heard through the UN's English interpretation, and the transcript is made by machine, so names and words can be misheard`;
  if (source === "nasa")
    return `a NASA news conference or briefing (${title}): officials, scientists and astronauts, then reporters' questions; the captions name no speakers, so work out who is speaking from what is said and leave a speaker unnamed rather than guess`;
  if (source === "eu")
    return `a press conference or press statement at the European Commission (${title}): a Commissioner's statement, then journalists' questions; it is in several languages and only English speech was transcribed (by machine, so names and words can be misheard), so a jump in time is speech in another language left out. Name the Commissioner from the title when it is plainly them speaking; leave journalists unnamed. A cut is an answer or a statement that stands on its own`;
  if (source === "unifeed")
    return `a UNifeed story (${title}): a short news package edited by the United Nations, soundbites from officials between pictures; the words were transcribed by machine from the sound, so names and words can be misheard, and speakers are named where UNifeed's shotlist names them. A cut is usually one soundbite, whole`;
  if (source === "dvids")
    return `a video from the US Department of War (the Pentagon), posted on DVIDS (${title}): a press briefing, a speech or testimony; the captions are made by machine and name no speakers, so work out who is speaking from what is said, and leave a speaker unnamed rather than guess`;
  if (source === "cpac")
    return `a press conference or announcement carried by CPAC (${title}): a minister, a premier or the Prime Minister speaking, then reporters' questions; the words were transcribed by machine from the room's own sound, English speech only (so names and words can be misheard, and a jump in time is French left out). Name the speaker from the title when it is plainly them; leave reporters unnamed. A cut is an answer or a statement that stands on its own`;
  if (source === "fed")
    return "a press conference by the Chair of the US Federal Reserve after the Federal Open Market Committee's interest-rate decision: an opening statement, then reporters' questions called on by the Fed's spokesperson";
  if (source === "senvu")
    return /^Senate sitting/i.test(title)
      ? "a sitting of the Senate of Canada (Senators' statements, the Senate's own Question Period with the Government Representative, and debate)"
      : `a meeting of a Senate of Canada committee (${title}), senators questioning witnesses`;
  if (/^Question Period/i.test(title)) return "Question Period in Canada's House of Commons";
  return `a meeting of a House of Commons committee (${title}), members questioning witnesses`;
}

/** The name burned into the video's corner as its source. */
export const sourceName = (source: string) =>
  source === "kino"
    ? "Kino Casino"
    : source === "montage"
      ? "Canopticon"
      : isYouTube(source)
        ? ytCredit(source)
        : source === "cpac"
          ? "CPAC"
          : source === "ussen"
            ? "US Senate"
            : source === "senvu"
              ? "Senate of Canada"
              : source === "fed"
                ? "Federal Reserve"
                : source === "un"
                  ? "UN Web TV"
                  : source === "dvids"
                    ? "US Department of War"
                    : source === "unifeed"
                      ? "United Nations"
                      : source === "eu"
                        ? "European Commission (© European Union, CC BY 4.0)"
                        : source === "nasa"
                          ? "NASA"
                          : "House of Commons";

/** A cut goes on the site when made, every source alike (since 2026-12-11,
 *  when news outlets' cuts stopped being commentary only; ytsrc.ts). */
export const PUBLIC_AT_CUT = "1";

/** Cuts the editor plans after each check, at most. */
export const CUTS_PER_CHECK = 3;

/** UN Security Council meetings read and planned a day, at most. */
export const UN_PER_DAY = 2;

/** A recording's lines kept in R2 and put in the footage library; the
 *  key they are kept under. The library is best effort: a failure there
 *  never stops a recording being read. */
export async function storeCues(
  env: Env,
  sourceId: string,
  cues: Cue[],
  mps?: Map<string, Member>,
): Promise<string> {
  const key = `clips/cues/${sourceId.replace(":", "-")}.json`;
  await env.FILES.put(key, JSON.stringify(cues), {
    httpMetadata: { contentType: "application/json" },
  });
  await indexFootage(env, sourceId, cues, mps).catch(() => 0);
  return key;
}

/** Recordings read before the library existed, put in it, a few at a time. */
export async function backfillFootage(env: Env, n: number, f: Fetch = fetch): Promise<string[]> {
  const rows = await all<{ id: string; cues_key: string }>(
    env.DB,
    "SELECT id, cues_key FROM clip_sources WHERE cues_key IS NOT NULL AND id NOT IN (SELECT DISTINCT source_id FROM footage) ORDER BY day DESC LIMIT ?",
    [n],
  );
  const mps = await members(f).catch(() => new Map<string, Member>());
  const lines: string[] = [];
  for (const r of rows) {
    const obj = await env.FILES.get(r.cues_key);
    if (!obj) {
      lines.push(`${r.id}: no lines kept.`);
      continue;
    }
    const cues = (await obj.json()) as Cue[];
    const k = await indexFootage(env, r.id, cues, mps).catch((e: Error) => {
      lines.push(`${r.id}: ${e.message}`);
      return -1;
    });
    if (k >= 0) lines.push(`${r.id}: ${k} sentences.`);
  }
  return lines;
}

/** UNifeed stories read and planned a day, at most. */
export const UNIFEED_PER_DAY = 2;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The site's subjects and today's headline words a text names. */
/** Capitalised headline words that name no story ("December", "Coverage"):
 *  a UN Ukraine update had counted as touching the day's news on them. */
const GENERIC_NEWS_WORDS = new Set(
  "january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday coverage less terms news update live watch video report says new more after over first last year years week today what why how when where who this that these those here there could would should will says said".split(
    " ",
  ),
);

export function storyTouches(text: string, ctx: { record: Term[]; news: string[] }): string[] {
  const named = matchTerms(text, ctx.record).map((t) => t.term);
  const news = ctx.news.filter(
    (w) =>
      !GENERIC_NEWS_WORDS.has(w.toLowerCase()) &&
      new RegExp(`(^|[^A-Za-z0-9])${escapeRe(w)}([^A-Za-z0-9]|$)`).test(text),
  );
  return [...new Set([...named, ...news])];
}

/** A whole recording through Whisper, in stretches of under three minutes,
 *  as words in the recording's own seconds. */
export async function transcribeWhole(
  env: Env,
  media: string,
  seconds: number,
  f: Fetch,
  keep: (text: string) => boolean = () => true,
  /** Where to begin, in the recording's seconds; `seconds` are heard from there. */
  startAt = 0,
): Promise<Word[]> {
  const out: Word[] = [];
  const STEP = 170;
  const end = startAt + seconds;
  for (let from = startAt; from < end; from += STEP) {
    const dur = Math.min(STEP, end - from);
    if (dur < 1) break;
    // A part already heard is read back: a long press conference takes more
    // than one check, and each goes on from where the last one stopped.
    const key = await heardKey(media, from, dur);
    let ws = await env.FILES?.get(key)
      .then((o) => o?.json<Word[]>())
      .catch(() => undefined);
    if (!ws) {
      const aud = await video(
        env,
        "/clip/audio",
        { url: media, start_s: from, duration_s: dur },
        f,
      ).catch(() => null);
      if (!aud?.ok) continue;
      const got = await whisperWords(env, await aud.arrayBuffer()).catch(() => null);
      if (!got) continue;
      ws = got;
      await env.FILES?.put(key, JSON.stringify(ws)).catch(() => {});
    }
    if (!keep(ws.map((w) => w.word).join(" "))) continue;
    for (const w of ws)
      if (w.start < dur) out.push({ ...w, start: w.start + from, end: w.end + from });
  }
  return out;
}

/** Where one heard part of a recording is kept. */
export async function heardKey(media: string, from: number, dur: number): Promise<string> {
  const d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(media));
  const hex = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `heard-parts/${hex}/${from}-${dur}.json`;
}

/** European Commission press conferences read and planned a day, at most. */
export const EU_PER_DAY = 2;

/** CPAC press conferences read from cpac.ca a day, a check, and the
 *  seconds transcribed of each, at most. */
export const CPAC_WEB_PER_DAY = 20;
export const CPAC_WEB_PER_CHECK = 4;
export const CPAC_WEB_MAX_S = 7200;
/** Audio one check transcribes, at most, across CPAC and the YouTube
 *  channels; what is left waits for the next check (half an hour). Whisper
 *  takes about a minute for every ten of audio. */
export const HEAR_PER_CHECK_S = 3 * 3600;
/** Only so much of a long press conference is transcribed: the opening
 *  statement and the first questions. */
export const EU_MAX_S = 1800;

/** An older US Senate hearing archived without captions, heard with Whisper
 *  a part (`HEAR_PART_S`) a check from where the hearing starts; what was
 *  heard waits in R2 (`hearing/<id>.json`) until the end, then the speakers
 *  are named from the printed record's turns (`hearing/<id>-turns.json`,
 *  sent with the request; `speakerStarts` finds each turn's first words) and
 *  the recording is kept and planned like any transcribed one. Each call
 *  hears one part; the next call goes on from there. */
export async function hearUncaptioned(
  env: Env,
  row: SourceRow,
  comm: string,
  filename: string,
  o: {
    ctx: Parameters<typeof findMoments>[1];
    mps: Parameters<typeof findMoments>[2];
    f: Fetch;
  },
): Promise<string[]> {
  const U = await import("./ussenate");
  const media = `${U.streamBase(comm, filename)}/master.m3u8`;
  const key = `hearing/${row.id}.json`;
  type Progress = { next: number; total: number; words: Word[] };
  const saved = (await (await env.FILES.get(key))?.json<Progress>().catch(() => null)) ?? null;
  const turnsObj = await env.FILES.get(`hearing/${row.id}-turns.json`);
  const turns = turnsObj
    ? ((await turnsObj.json<{ start?: number; turns?: Array<{ who: string; text: string }> }>()) ??
      {})
    : {};
  const total = saved?.total ?? (await U.hlsSeconds(media, o.f));
  if (!total) return [`US Senate ${row.title}: the recording's length could not be read.`];
  const next = saved?.next ?? Math.max(0, turns.start ?? 0);
  const upto = Math.min(total, next + U.HEAR_PART_S);
  const ws = await transcribeWhole(env, media, upto - next, o.f, () => true, next);
  const words = [...(saved?.words ?? []), ...ws];
  if (upto < total) {
    await env.FILES.put(key, JSON.stringify({ next: upto, total, words }));
    const note = `Transcribing: ${Math.round(upto / 60)} of ${Math.round(total / 60)} minutes heard`;
    await run(env.DB, "UPDATE clip_sources SET note = ? WHERE id = ?", [note, row.id]);
    return [`US Senate ${row.title}: ${note}. Ask again to go on.`];
  }
  const starts = speakerStarts(
    words,
    (turns.turns ?? []).map((t) => ({ who: t.who, text: t.text, language: "English" })),
  );
  const cues = wordsToCues(words, starts);
  const out = await keepTranscribed(env, row, {
    media,
    title: row.title,
    day: row.day,
    cues,
    note: `Heard with Whisper (no captions in the archive), ${starts.size} speakers' turns named from the printed record`,
    ctx: o.ctx,
    mps: o.mps,
    f: o.f,
  });
  await env.FILES.delete(key).catch(() => undefined);
  return [`US Senate ${row.title}: read.`, ...out];
}

/** A transcribed recording kept and planned: its lines stored, its moments
 *  kept, the source marked read, and the editor run. Too little said, and
 *  the source is set aside. */
/** What a recording kept for its pictures alone is noted as. */
export const FOOTAGE_ONLY = "Pictures only: nothing is said in it";

export async function keepTranscribed(
  env: Env,
  next: SourceRow,
  rec: {
    media: string;
    title: string;
    day: string;
    cues: Cue[];
    note: string;
    ctx: Parameters<typeof findMoments>[1];
    mps: Parameters<typeof findMoments>[2];
    f: Fetch;
    /** False for a video asked for by link: its words are kept, no cut is
     *  planned and the editor is not called. */
    plan?: boolean;
  },
): Promise<string[]> {
  // One he asked for by link where nobody talks is footage: a factory line, a
  // drone over a plant. It was thrown away as having too little said until
  // 30 December 2026. Its picture is kept, and there are no words to find.
  if (rec.plan === false && rec.cues.length < 2) {
    await run(
      env.DB,
      "UPDATE clip_sources SET status = 'read', media_url = ?, title = ?, day = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
      [rec.media, rec.title, rec.day, FOOTAGE_ONLY, next.id],
    );
    return ["kept for its pictures; nothing is said in it."];
  }
  if (rec.cues.length < 8 && rec.plan !== false) {
    await run(env.DB, "UPDATE clip_sources SET status = 'skipped', note = ? WHERE id = ?", [
      "Too little was said in English to transcribe",
      next.id,
    ]);
    return ["too little said in English, set aside."];
  }
  const key = await storeCues(env, next.id, rec.cues, rec.mps);
  const kept =
    rec.plan === false
      ? 0
      : await keepMoments(env, next.id, rec.day, findMoments(rec.cues, rec.ctx, rec.mps));
  await run(
    env.DB,
    "UPDATE clip_sources SET status = 'read', media_url = ?, cues_key = ?, title = ?, day = ?, read_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?",
    [rec.media, key, rec.title, rec.day, rec.note, next.id],
  );
  if (rec.plan === false) {
    const { settleFor } = await import("./answer");
    await settleFor(env, next.id).catch(() => null);
    return ["in the footage library."];
  }
  const plan = await planSession(env, next.id, rec.f).catch((e: Error) => ({
    ok: false,
    lines: [`Planning failed: ${e.message}`],
  }));
  return [`${kept} moments kept.`, ...plan.lines];
}

/** Pentagon videos read and planned a day, at most. */
export const DVIDS_PER_DAY = 2;

/** The figures the editor may draw on screen (2026-12-09): every story
 *  file's figures that carry a short label and a value, numbered F1, F2…,
 *  then the bars of the charts in the published pieces this session touches
 *  (`routes`), numbered C1, C2… A chart's values are written in its piece's
 *  text (the build checks), and its labels are kept only when short enough
 *  to draw. */
export function editorFigures(routes: string[] = []): EditorFigure[] {
  const out: EditorFigure[] = [];
  for (const file of allFiles())
    for (const g of file.figures)
      if (g.label && figureValue(g.figure))
        out.push({
          id: `F${out.length + 1}`,
          file: file.slug,
          story: file.story,
          figure: g.figure,
          label: g.label,
          what: g.what,
          group: `file:${file.slug}`,
          source: `files/${file.slug}`,
        });
  let c = 0;
  for (const route of routes) {
    const slug = /^\/articles\/([a-z0-9-]+)$/.exec(route)?.[1];
    const a = slug ? article(slug) : null;
    if (!a?.chart?.length || !slug) continue;
    const name = (a.headline || a.title).slice(0, 80);
    for (const bar of a.chart) {
      const [label = "", value = ""] = bar.split("|").map((x) => x.trim());
      const figure = `${a.chart_prefix ?? ""}${value}${a.chart_unit ?? ""}`;
      if (!label || label.length > 34 || !figureValue(figure)) continue;
      out.push({
        id: `C${++c}`,
        file: slug,
        story: `piece: ${name}`,
        figure,
        label,
        what: `${a.chart_title ?? "chart"}: ${label}`,
        group: `chart:${slug}`,
        source: `articles/${slug}`,
      });
    }
  }
  return out;
}

/** The editor (editor.ts): one Claude call reads a Question Period whole and
 *  plans every cut worth making; each is stored as 'planned' with its
 *  stretches, cut later a few at a time. Once per recording unless `force`,
 *  which replaces the cuts not yet made. */
export async function planSession(
  env: Env,
  sourceId: string,
  f: Fetch = fetch,
  opts: { force?: boolean } = {},
): Promise<{ ok: boolean; lines: string[] }> {
  if (!costSource()) {
    const k = await keyOfSource(env, sourceId);
    if (k) return forSource(k, () => planSession(env, sourceId, f, opts));
  }
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [sourceId]);
  if (!s?.cues_key) return { ok: false, lines: ["That recording has not been read."] };
  const had = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM clip_moments WHERE source_id = ? AND segments IS NOT NULL",
    [sourceId],
  );
  if (had?.n && !opts.force)
    return { ok: true, lines: [`Already planned: ${had.n} cuts from ${s.title}.`] };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const mins = await ministers(f).catch(() => []);
  const turns = turnsOf(cues, await members(f));
  const isQp = /^Question Period/i.test(s.title);
  const window = isQp ? null : questionPeriod(cues);
  // Statements by Members come before "Oral questions" in a Question Period
  // recording: marked, so the editor scores them for what they are.
  const full = sessionScript(
    turns,
    markedFrench(cues),
    window,
    (who) => {
      if (who.includes("(")) return null;
      const name = ministerFor(who, mins);
      return name ? `${name}, ${who}` : null;
    },
    isQp ? (questionPeriod(cues)?.from ?? null) : null,
  );
  // A long sitting is read only around what the plain rules kept.
  const kept = await all<{ start_s: number; end_s: number }>(
    env.DB,
    "SELECT start_s, end_s FROM clip_moments WHERE source_id = ? AND segments IS NULL ORDER BY score DESC LIMIT 16",
    [sourceId],
  ).catch(() => []);
  const narrowed = narrowScript(
    full,
    kept.map((k) => ({ start: k.start_s, end: k.end_s })),
  );
  // Numbered afresh, so the editor's sentence numbers index what it read.
  const script = narrowed.map((l, i) => ({ ...l, n: i + 1 }));
  if (script.length < 10) return { ok: false, lines: [`Too little was said in ${s.title}.`] };
  const routes = new Map<string, string>();
  for (const t of matchTerms(script.map((l) => l.text).join(" "), recordContext()))
    for (const r of t.routes) routes.set(r.route, r.title);
  const pieces = [...routes].slice(0, 30).map(([route, title]) => ({ route, title }));
  const figures = editorFigures(pieces.map((p) => p.route));
  await loadStoredKey(env, true);
  const heads = await headlines(f);
  // The stories every outlet is on now (bigtoday.ts): the editor is told
  // them, and a cut on one is planned and posted on a lower bar.
  const fresh = s.day >= ottawaDay(new Date(Date.now() - 86400_000));
  // An older recording of an event still being harvested (a late upload, or
  // one the home downloader fetched days after) is planned as on the event.
  const bigNow = fresh
    ? await recentBig(env).catch(() => [])
    : liveEvents()
        .filter((e) => s.day >= windowOf(e).from && s.day <= e.end)
        .map((e) => eventStory(e, new Date().toISOString()));
  // The day's top story or an event on the radar is harvested: no cap of
  // two cuts outside the House, the same bar (editor.ts, TOP_STORY_OUTLETS).
  const harvest =
    !isHouse(s.source, s.title) &&
    !!storyFor(
      s.title,
      bigNow.filter(
        (b, i) =>
          !!(b as { event?: unknown }).event ||
          b.outlets.length >= TOP_STORY_OUTLETS ||
          // With Google refusing the Worker a story counts a handful of
          // outlets at most, so ten was never reached: the day's first story
          // counts from TOP_STORY_FIRST_OUTLETS (2026-12-22).
          (i === 0 && b.outlets.length >= TOP_STORY_FIRST_OUTLETS),
      ),
    );
  const res = await callClaude(
    env,
    {
      system: editorSystem(
        settingOf(s.source, s.title),
        !isHouse(s.source, s.title),
        ottawaDay() < HOUSE_AWAY_UNTIL,
        harvest,
      ),
      tool: PLAN_TOOL,
      user: editorPrompt(
        s.title,
        dayLong(s.day),
        script,
        heads,
        pieces,
        await runningStories(env),
        figures,
        await shortsLessons(env),
        await cutTodayElsewhere(env, sourceId),
        bigNow.slice(0, 3),
        {
          ...(await (
            await import("./yt-insights")
          )
            .insightLessons(env)
            .catch(() => ({ retention: [], breakouts: [] }))),
          // What people are watching (demand.ts) and searching (trends.ts) were
          // given here on 18 December 2026 and taken out the same evening: the
          // editor planned nothing on a quiet day. They run beside as a
          // comparison (shadow.ts).
        },
        await (await import("./review")).activeRules(env).catch(() => []),
      ),
      maxTokens: 16000,
    },
    f,
  );
  if ("error" in res) return { ok: false, lines: [`The editor failed: ${res.error}`] };
  await spend(env, "claude", res.cents);
  // A source's own posting score (Admin's Sources page) also lowers the bar
  // a cut outside the House must clear to be cut at all.
  const ownBar = (await sourceSettings(env).catch(() => ({}) as Record<string, { bar?: number }>))[
    keyOfRecording(s.source, s.title)
  ]?.bar;
  const outside = !isHouse(s.source, s.title);
  // Never under PLAN_MIN: whatever is cut must be something a network posts.
  const planMin = Math.max(
    PLAN_MIN,
    ownBar !== undefined ? Math.min(OUTSIDE_PLAN_MIN, ownBar) : OUTSIDE_PLAN_MIN,
  );
  const plan = parsePlan(
    res.input,
    script,
    pieces,
    figures,
    outside,
    bigNow.length ? Math.min(planMin, WAVE_PLAN_MIN) : planMin,
    harvest,
  );
  // Under the ordinary bar, only a cut on one of the big stories stays.
  if (outside && bigNow.length) {
    const kept = plan.items.filter(
      (it) =>
        it.news ||
        (it.score ?? 0) >= planMin ||
        !!storyFor(`${it.story ?? ""} ${it.headline}`, bigNow.slice(0, 3)),
    );
    for (const it of plan.items)
      if (!kept.includes(it))
        plan.dropped.push(`${it.headline}: scored under ${planMin}, so not cut`);
    plan.items = kept;
  }
  if (opts.force)
    await run(
      env.DB,
      "DELETE FROM clip_moments WHERE source_id = ? AND segments IS NOT NULL AND status = 'planned'",
      [sourceId],
    );
  // Timing (src/clips/timing.ts): only for what was recorded today or
  // yesterday, when the news it is checked against is the same news.
  const timings = fresh
    ? await Promise.all(
        plan.items.map((it) =>
          timingFor(
            { headline: it.headline, story: it.story, speaker: it.segments[0]?.speaker ?? null },
            heads,
            f,
          ).catch(() => null),
        ),
      )
    : plan.items.map(() => null);
  // A cut on one of the day's biggest stories gets at least one timing point,
  // however often its speaker is quoted (2026-12-13: Carney announcing the
  // India deal got none, as every outlet quoted him), and one on the two
  // biggest gets two, so a 6 on the wave everyone is riding posts at 8.
  for (const [i, it] of plan.items.entries()) {
    const on = storyFor(`${it.story ?? ""} ${it.headline}`, bigNow);
    if (on) timings[i] = withBig(timings[i] ?? null, on, bigNow.indexOf(on) < 2);
  }
  let rank = plan.items.length;
  for (const [i, it] of plan.items.entries())
    await keepPlanned(env, s, it, rank--, timings[i] ?? null);
  const counts = (["clip", "exchange", "thread"] as const)
    .map((k) => [k, plan.items.filter((i) => i.kind === k).length] as const)
    .filter(([, n]) => n)
    .map(([k, n]) => `${n} ${k}${n === 1 ? "" : "s"}`);
  return {
    ok: true,
    lines: [
      `The editor read ${script.length} sentences of ${s.title} and planned ${plan.items.length} cuts${counts.length ? ` (${counts.join(", ")})` : ""} for ${res.cents.toFixed(1)} cents.${plan.dropped.length ? ` Set aside: ${plan.dropped.join("; ")}.` : ""}`,
    ],
  };
}

export async function keepPlanned(
  env: Env,
  s: SourceRow,
  it: PlannedCut,
  rank: number,
  timing: Timing | null = null,
): Promise<void> {
  const first = it.segments[0] as PlannedSegment;
  const speakers = [...new Set(it.segments.map((x) => x.speaker).filter(Boolean))];
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, background, post, why, risk, story, lead, shorts_fit, post_score, post_why,
     post_timing, timing_why, title_quote)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'planned', ?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?, NULLIF(?, ''), ?, ?, ?, NULLIF(?, ''), ?, ?, ?)`,
    [
      newId(),
      s.id,
      s.day,
      Math.min(...it.segments.map((x) => x.from)),
      Math.max(...it.segments.map((x) => x.to)),
      it.kind === "thread" && speakers.length > 1 ? null : first.speaker,
      it.kind === "thread" && speakers.length > 1 ? null : first.party,
      it.text.slice(0, 20000),
      first.firstText.slice(0, 200),
      rank,
      JSON.stringify([
        `Planned by the editor: ${it.why}`,
        ...(it.relayed ? [RELAYED_MARK] : []),
        ...(it.news ? [NEWS_MARK] : []),
      ]),
      JSON.stringify(it.related),
      it.kind,
      JSON.stringify(it.segments),
      it.headline,
      it.dek,
      it.background,
      it.post,
      it.why,
      it.risk,
      it.story,
      it.lead ? 1 : 0,
      it.shorts ? 1 : 0,
      it.score,
      it.scoreWhy,
      timing?.points ?? null,
      timing?.why ?? null,
      it.titleQuote ?? null,
    ],
  );
}

/** The pass across recordings runs at the first check from 7 pm, Ottawa. */
export const ACROSS_HOUR = 19;

/** How many days back the pass across recordings looks. */
export const ACROSS_DAYS = 3;

/** The cuts planned or made from `since` to `today`, as the passes that
 *  join recordings read them; a cut already joined is left out. */
async function joinableItems(
  env: Env,
  since: string,
  today: string,
): Promise<Array<AcrossItem & { title: string }>> {
  const rows = await all<{
    id: string;
    kind: string | null;
    day: string;
    source_id: string;
    title: string;
    source: string;
    headline: string | null;
    dek: string | null;
    story: string | null;
    related: string | null;
    segments: string;
  }>(
    env.DB,
    `SELECT m.id, m.kind, m.day, m.source_id, s.title, s.source, m.headline, m.dek, m.story, m.related, m.segments
     FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.day <= ? AND m.status IN ('cut', 'planned') AND m.segments IS NOT NULL
       AND COALESCE(m.kind, 'clip') IN ('clip', 'exchange', 'thread') AND m.${NOT_KINO}
     ORDER BY m.day DESC, m.score DESC LIMIT 60`,
    [since, today],
  ).catch(() => []);
  const items: Array<AcrossItem & { title: string }> = [];
  for (const r of rows) {
    let segs: Array<PlannedSegment & { source?: string }> = [];
    try {
      segs = JSON.parse(r.segments);
    } catch {}
    // A cut already joined across recordings is not offered again.
    if (!segs.length || segs.some((g) => g.source && g.source !== r.source_id)) continue;
    let related: string[] = [];
    try {
      related = JSON.parse(r.related || "[]");
    } catch {}
    items.push({
      id: r.id,
      kind: r.kind ?? "clip",
      day: r.day,
      source: r.source_id,
      setting: settingOf(r.source, r.title),
      title: r.title,
      headline: r.headline ?? "",
      dek: r.dek ?? "",
      ...(r.story ? { story: r.story } : {}),
      related,
      stretches: segs.map((g) => ({
        from: g.from,
        to: g.to,
        first: g.first,
        last: g.last,
        firstText: g.firstText,
        lastText: g.lastText,
        speaker: g.speaker,
        party: g.party,
      })),
    });
  }
  return items;
}

/** The pass across recordings (src/clips/across.ts): the cuts planned or made
 *  over the last few days, read as a list, and joined where one story runs
 *  through more than one recording. Once a day (a row in clip_spend marks
 *  it) unless forced. */
/** Joined cuts made or planned from `since` on, with their stretches, so a
 *  new join is not the same footage as one already made. */
async function joinedSince(env: Env, since: string) {
  const { spansOfRow } = await import("./across");
  const rows = await all<{
    id: string;
    headline: string | null;
    source_id: string;
    segments: string | null;
  }>(
    env.DB,
    "SELECT id, headline, source_id, segments FROM clip_moments WHERE day >= ? AND segments IS NOT NULL AND status IN ('planned', 'cutting', 'cut')",
    [since],
  ).catch(() => []);
  return rows.map((r) => ({ id: r.id, headline: r.headline, spans: spansOfRow(r) }));
}

export async function planAcross(
  env: Env,
  f: Fetch = fetch,
  opts: { force?: boolean; now?: Date } = {},
): Promise<{ ok: boolean; lines: string[] }> {
  const now = opts.now ?? new Date();
  const today = ottawaDay(now);
  if (!opts.force && (await spentToday(env, "claude-across")) > 0)
    return { ok: true, lines: ["Already joined across recordings today."] };
  const since = ottawaDay(new Date(now.getTime() - (ACROSS_DAYS - 1) * 86400_000));
  const items = await joinableItems(env, since, today);
  if (new Set(items.map((it) => it.source)).size < 2 || !items.some((it) => it.day === today))
    return { ok: true, lines: ["Nothing to join across recordings yet."] };
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system: ACROSS_SYSTEM,
      tool: ACROSS_TOOL,
      user: acrossPrompt(items, await headlines(f)),
      maxTokens: 8000,
    },
    f,
  );
  if ("error" in res)
    return { ok: false, lines: [`Joining across recordings failed: ${res.error}`] };
  await spend(env, "claude-across", Math.max(0.01, res.cents));
  const plan = parseAcross(res.input, items);
  const { sameStretches } = await import("./across");
  const joined = await joinedSince(env, since);
  const twins: string[] = [];
  for (const [i, t] of plan.threads.entries()) {
    const first = t.segments[0];
    if (!first) continue;
    const mine = t.segments.map((g) => ({ source: g.source, from: g.from, to: g.to }));
    const twin = joined.find((j) => sameStretches(mine, j.spans));
    if (twin) {
      twins.push(`${t.headline}: the same moments as "${twin.headline ?? twin.id}"`);
      continue;
    }
    joined.push({ id: `new-${i}`, headline: t.headline, spans: mine });
    const speakers = [...new Set(t.segments.map((g) => g.speaker).filter(Boolean))];
    await run(
      env.DB,
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
       status, kind, segments, headline, dek, background, post, why, risk, story)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'planned', 'thread', ?, ?, ?, NULLIF(?, ''), ?, ?, ?, NULLIF(?, ''))`,
      [
        newId(),
        first.source,
        today,
        first.from,
        first.to,
        speakers.length === 1 ? first.speaker : null,
        speakers.length === 1 ? first.party : null,
        t.segments
          .map((g) => `${g.speaker ?? ""}: ${g.firstText} … ${g.lastText}`)
          .join("\n")
          .slice(0, 20000),
        first.firstText.slice(0, 200),
        // Ranked just under the day's best single-recording cuts.
        50 - i,
        JSON.stringify([`Joined across recordings: ${t.why}`]),
        JSON.stringify(t.related),
        JSON.stringify(t.segments),
        t.headline,
        t.dek,
        t.background,
        t.post,
        t.why,
        t.risk,
        t.story,
      ],
    );
  }
  return {
    ok: true,
    lines: [
      `Joined across recordings: ${plan.threads.length - twins.length} planned (${res.cents.toFixed(1)} cents).${plan.threads.map((t) => ` ${t.headline}.`).join("")}`,
      ...plan.dropped.map((d) => `Not joined: ${d}`),
      ...twins.map((d) => `Not joined, already made: ${d}`),
    ],
  };
}

async function noteRoundup(env: Env, n: RoundupNote): Promise<void> {
  await putSecret(env, "clips_roundup_last", JSON.stringify(n), "roundup").catch(() => {});
}

/** Who said what today (src/clips/roundup.ts): today's cuts from every
 *  source, read as a list, and one subject that two or more people spoke to
 *  put back to back, each part opening on a card with the speaker's name.
 *  Once a day from ACROSS_HOUR (a row in clip_spend marks it) unless forced;
 *  filed as a planned thread. */
export async function planRoundup(
  env: Env,
  f: Fetch = fetch,
  opts: { force?: boolean; now?: Date } = {},
): Promise<{ ok: boolean; lines: string[] }> {
  const now = opts.now ?? new Date();
  const today = ottawaDay(now);
  if (!opts.force && (await spentToday(env, "claude-roundup")) > 0)
    return { ok: true, lines: ["Already made today's who said what."] };
  const items = (await joinableItems(env, today, today)).filter((it) => it.day === today);
  if (new Set(items.map((it) => it.source)).size < 2) {
    await noteRoundup(env, {
      day: today,
      made: false,
      why: "Fewer than two recordings were cut today.",
    });
    return { ok: true, lines: ["Who said what today: fewer than two recordings cut today."] };
  }
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system: ROUNDUP_SYSTEM,
      tool: ROUNDUP_TOOL,
      user: roundupPrompt(items, await headlines(f)),
      maxTokens: 6000,
    },
    f,
  );
  if ("error" in res) return { ok: false, lines: [`Who said what today failed: ${res.error}`] };
  await spend(env, "claude-roundup", Math.max(0.01, res.cents));
  const { roundup: t, dropped } = parseRoundup(res.input, items);
  const cost = `${res.cents.toFixed(1)} cents`;
  if (!t) {
    const why =
      noneWhy(res.input) ||
      (dropped.length ? `What it chose was not usable: ${dropped.join("; ")}` : "No reason given.");
    await noteRoundup(env, { day: today, made: false, why });
    return {
      ok: true,
      lines: [
        `Who said what today: nothing two people spoke to (${cost}).`,
        ...dropped.map((d) => `Not made: ${d}`),
      ],
    };
  }
  const first = t.segments[0];
  if (!first) return { ok: true, lines: ["Who said what today: no parts."] };
  const { sameStretches } = await import("./across");
  const twin = (await joinedSince(env, today)).find((j) =>
    sameStretches(
      t.segments.map((g) => ({ source: g.source, from: g.from, to: g.to })),
      j.spans,
    ),
  );
  if (twin) {
    const why = `The same moments are already joined in "${twin.headline ?? twin.id}".`;
    await noteRoundup(env, { day: today, made: false, why });
    return { ok: true, lines: [`Who said what today: ${why} (${cost})`] };
  }
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, background, post, why, risk, story)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, 49, ?, ?, '[]', 'planned', 'thread', ?, ?, ?, NULLIF(?, ''), ?, ?, ?, NULLIF(?, ''))`,
    [
      newId(),
      first.source,
      today,
      first.from,
      first.to,
      t.segments
        .map((g) => `${g.chapter}: ${g.firstText} … ${g.lastText}`)
        .join("\n")
        .slice(0, 20000),
      first.firstText.slice(0, 200),
      JSON.stringify([`Who said what today: ${t.why}`]),
      JSON.stringify(t.related),
      JSON.stringify(t.segments),
      t.headline,
      t.dek,
      t.background,
      t.post,
      t.why,
      t.risk,
      t.story,
    ],
  );
  await noteRoundup(env, { day: today, made: true, why: t.headline });
  return {
    ok: true,
    lines: [`Who said what today: ${t.headline}, ${t.segments.length} people (${cost}).`],
  };
}

/** This week in Parliament (src/clips/week.ts): the week's cuts arranged
 *  into stories, one joined cut with a chapter at each story, and the
 *  written post for Substack. Once a week, Friday from WEEK_HOUR, unless
 *  forced; the cut is filed to be cut at once. */
export async function planWeek(
  env: Env,
  f: Fetch = fetch,
  opts: { force?: boolean; now?: Date; test?: boolean } = {},
): Promise<{ ok: boolean; lines: string[]; id?: string }> {
  const W = await import("./week");
  const now = opts.now ?? new Date();
  const today = ottawaDay(now);
  // A test is kept apart from the week's own row, and never posted.
  const monday = W.mondayOf(today);
  const key = opts.test ? `test-${monday}` : monday;
  if (!opts.force && (await W.weekRow(env, key)))
    return { ok: true, lines: ["This week in Parliament is already arranged."] };
  const items = await W.weekItems(env, monday, today, settingOf);
  if (items.length < W.WEEK_MIN_STORIES)
    return { ok: false, lines: [`This week in Parliament: only ${items.length} cuts this week.`] };
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system: W.WEEK_SYSTEM,
      tool: W.WEEK_TOOL,
      user: W.weekPrompt(items, await headlines(f)),
      maxTokens: 8000,
    },
    f,
  );
  if ("error" in res) return { ok: false, lines: [`This week in Parliament failed: ${res.error}`] };
  await spend(env, "claude-week", Math.max(0.01, res.cents));
  const { plan, dropped } = W.parseWeek(res.input, items);
  if (!plan)
    return { ok: false, lines: [`This week in Parliament: no programme (${dropped.join("; ")}).`] };
  const segs = W.weekSegments(plan);
  const first = segs[0];
  if (!first) return { ok: false, lines: ["This week in Parliament: no stretches."] };
  const span = W.weekSpan(monday, today);
  const routes = [...new Set(plan.stories.flatMap((s) => s.related))];
  const related = relatedOf(routes).slice(0, 4);
  const titles = new Map(relatedOf(routes).map((r) => [r.route, r.title]));
  const id = newId();
  const headline = `This week in Parliament, ${span}`;
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, post, why, risk, story, post_score)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, 60, ?, ?, '[]', 'planned', 'week', ?, ?, ?, ?, ?, 'none', ?, NULL)`,
    [
      id,
      first.source,
      today,
      first.from,
      first.to,
      plan.stories
        .map((x) => `${x.heading}: ${x.summary}`)
        .join("\n")
        .slice(0, 20000),
      plan.intro.slice(0, 200),
      JSON.stringify(["The week arranged into stories"]),
      JSON.stringify(related),
      JSON.stringify(segs),
      headline,
      plan.intro,
      plan.intro.slice(0, 280),
      `${plan.stories.length} stories: ${plan.stories.map((x) => x.heading).join("; ")}`,
      W.WEEK_STORY,
    ],
  );
  await W.saveWeek(env, {
    week: key,
    span,
    clipId: id,
    plan,
    post: W.weekPost(plan, span, id, titles),
  });
  if (opts.test)
    await run(env.DB, "UPDATE clip_moments SET substack_sent = ? WHERE id = ?", [
      JSON.stringify({ test: true, at: null }),
      id,
    ]);
  const { enqueue } = await import("./jobs");
  await enqueue(env, "cut", id, `Cutting: ${headline}`, { page: `/admin/clips/${id}` }).catch(
    () => null,
  );
  return {
    ok: true,
    id,
    lines: [
      `This week in Parliament: ${plan.stories.length} stories (${res.cents.toFixed(1)} cents). ${plan.stories.map((x) => x.heading).join("; ")}.`,
      ...dropped.map((d) => `Left out: ${d}`),
    ],
  };
}

/** The next planned cuts, best first, newest day first. */
/** How long a graphic stays on screen, at most. */
export const OVERLAY_S = 7;

const plainWords = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9$.%' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** When a graphic's words are on screen: the first caption line carrying
 *  its first three words (captions wrap, so the rest may be on the next). */
export function overlayAt(cues: Array<{ t0: number; text: string }>, words: string): number | null {
  const head = plainWords(words).split(" ").slice(0, 3).join(" ");
  if (!head) return null;
  const hit = cues.find((c) => plainWords(c.text).includes(head));
  if (hit) return hit.t0;
  // Across two lines.
  for (let i = 0; i + 1 < cues.length; i++) {
    const a = cues[i];
    const b = cues[i + 1];
    if (a && b && plainWords(`${a.text} ${b.text}`).includes(head)) return a.t0;
  }
  return null;
}

/** A receipt card (2026-12-09): what the record says, set after a clip. */
export interface ReceiptCard {
  kicker?: string;
  quote: string;
  who: string;
  seconds: number;
}

/** Cards as stored or sent, checked as the cutter checks them; null when
 *  there are none or they do not hold up. */
/** A planned cut's graphics on the joined timeline, found again from its
 *  stored stretches and burned captions (for the vertical version). */
export function overlaysFor(
  segs: Array<{ duration_s?: number; overlays?: SegmentOverlay[] }>,
  burned: Array<{ t0: number; t1: number; text: string }>,
): Array<Omit<SegmentOverlay, "at"> & { t0: number; t1: number }> {
  const out: Array<Omit<SegmentOverlay, "at"> & { t0: number; t1: number }> = [];
  let at = 0;
  for (const g of segs) {
    const dur = typeof g.duration_s === "number" ? g.duration_s : 0;
    const mine = burned.filter((c) => c.t0 >= at - 0.01 && c.t0 < at + dur);
    for (const ov of g.overlays ?? []) {
      const t0 = overlayAt(mine, ov.at);
      if (t0 === null) continue;
      const { at: _words, ...rest } = ov;
      out.push({ ...rest, t0, t1: Math.min(t0 + OVERLAY_S, at + dur - 0.3) });
    }
    at += dur;
  }
  return out;
}

export function cardsOf(raw: unknown): ReceiptCard[] | null {
  let list: unknown = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || !list.length || list.length > 3) return null;
  const out: ReceiptCard[] = [];
  for (const c of list as Array<Partial<ReceiptCard>>) {
    const quote = String(c?.quote ?? "").trim();
    const who = String(c?.who ?? "").trim();
    const kicker = String(c?.kicker ?? "").trim();
    // About three words a second to read, and never under four seconds.
    const seconds = Math.min(
      12,
      Math.max(4, Number(c?.seconds) || Math.round(quote.split(/\s+/).length / 3 + 2)),
    );
    if (!quote || quote.length > 300 || !who || who.length > 140) return null;
    out.push({ quote, who, seconds, ...(kicker ? { kicker: kicker.slice(0, 60) } : {}) });
  }
  return out;
}

/** A receipt (2026-12-09, the author's pick for what the story file's
 *  contradictions are worth): a clip already made, or a stretch of it by
 *  caption times, cut again with cards after it saying what the record
 *  shows. Stored as a new cut beside the first, filed under the same story. */
export async function makeReceipt(
  env: Env,
  opts: {
    from: string;
    start?: number;
    end?: number;
    cards: unknown;
    headline?: string;
    dek?: string;
    post?: string;
  },
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const cards = cardsOf(opts.cards);
  if (!cards)
    return { ok: false, line: "The cards do not hold up: 1 to 3, each with quote and who." };
  const m = await one<
    MomentRow & {
      segments: string | null;
      kind: string | null;
      dek: string | null;
      story: string | null;
    }
  >(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [opts.from]);
  if (!m) return { ok: false, line: "No such clip." };
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [m.source_id]);
  if (!s?.cues_key) return { ok: false, line: "Its recording has not been read." };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  let segs: PlannedSegment[];
  try {
    segs = JSON.parse(m.segments || "[]") as PlannedSegment[];
  } catch {
    segs = [];
  }
  if (opts.start !== undefined && opts.end !== undefined) {
    const inside = cues.filter((c) => c.t >= (opts.start ?? 0) - 0.5 && c.t <= (opts.end ?? 0));
    const clean = (t: string) => t.replace(/>>\s*/g, "").replace(/^[^:]{1,60}:\s*/, "");
    const firstCue = inside[0];
    const lastCue = inside[inside.length - 1];
    if (!firstCue || !lastCue) return { ok: false, line: "No captions in that stretch." };
    segs = [
      {
        from: firstCue.t,
        to: lastCue.end,
        first: 1,
        last: inside.length,
        firstText: clean(firstCue.text),
        lastText: clean(lastCue.text),
        speaker: segs[0]?.speaker ?? m.speaker,
        party: segs[0]?.party ?? m.party,
      },
    ];
  }
  if (!segs.length)
    segs = [
      {
        from: m.start_s,
        to: m.end_s,
        first: 1,
        last: 1,
        firstText: m.quote ?? "",
        lastText: "",
        speaker: m.speaker,
        party: m.party,
      },
    ];
  const id = newId();
  const text = cues
    .filter((c) => segs.some((g) => c.t >= g.from - 0.5 && c.t <= g.to))
    .map((c) => c.text.replace(/>>\s*/g, ""))
    .join(" ")
    .slice(0, 20000);
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, background, post, story, cards)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'planned', 'clip', ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      m.source_id,
      m.day,
      Math.min(...segs.map((g) => g.from)),
      Math.max(...segs.map((g) => g.to)),
      m.speaker,
      m.party,
      text || m.text,
      m.quote,
      m.score,
      JSON.stringify(["A receipt: the clip, then what the record shows"]),
      m.related,
      JSON.stringify(segs),
      opts.headline ?? m.headline ?? null,
      opts.dek ?? m.dek ?? null,
      (m as { background?: string | null }).background ?? null,
      opts.post ?? null,
      m.story ?? null,
      JSON.stringify(cards),
    ],
  );
  const cut = await cutPlanned(env, id, f);
  return { ...cut, id };
}

/** One stretch of a joined cut, taken from a cut clip: the clip's own
 *  stretches, or a stretch of its recording by caption times. */
export interface JoinPart {
  clip: string;
  start?: number;
  end?: number;
  chapter?: string;
}

/** Cut clips joined into one video, in the order given (2026-12-14, the
 *  author's commentary on Carney at the G20: the clips the commentary answers,
 *  back to back, from two recordings). Filed as a planned thread with no
 *  posting score, so autopilot never posts it; the caller files the cut. */
export async function makeJoin(
  env: Env,
  opts: {
    parts: JoinPart[];
    headline: string;
    dek?: string;
    post?: string;
    story?: string;
  },
): Promise<{ ok: boolean; line: string; id?: string }> {
  if (!opts.parts.length || opts.parts.length > 14)
    return { ok: false, line: "Give 1 to 14 parts." };
  if (!opts.headline.trim()) return { ok: false, line: "Give a headline." };
  const clean = (t: string) => t.replace(/>>\s*/g, "").replace(/^[^:]{1,60}:\s*/, "");
  const segs: Array<PlannedSegment & { source: string; chapter?: string }> = [];
  const texts: string[] = [];
  for (const p of opts.parts) {
    const m = await one<MomentRow & { segments: string | null }>(
      env.DB,
      "SELECT * FROM clip_moments WHERE id = ?",
      [p.clip],
    );
    if (!m) return { ok: false, line: `No clip ${p.clip}.` };
    const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [
      m.source_id,
    ]);
    if (!s?.cues_key) return { ok: false, line: `The recording of ${p.clip} has not been read.` };
    const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
    let own: PlannedSegment[] = [];
    try {
      own = JSON.parse(m.segments || "[]") as PlannedSegment[];
    } catch {
      own = [];
    }
    let parts: PlannedSegment[];
    if (p.start !== undefined || p.end !== undefined || !own.length) {
      const a = p.start ?? m.start_s;
      const b = p.end ?? m.end_s;
      const inside = cues.filter((c) => c.t >= a - 0.5 && c.t <= b);
      const firstCue = inside[0];
      const lastCue = inside[inside.length - 1];
      if (!firstCue || !lastCue)
        return { ok: false, line: `No captions in ${p.clip} from ${a} to ${b}.` };
      parts = [
        {
          from: firstCue.t,
          to: lastCue.end,
          first: 1,
          last: inside.length,
          firstText: clean(firstCue.text),
          lastText: clean(lastCue.text),
          speaker: own[0]?.speaker ?? m.speaker,
          party: own[0]?.party ?? m.party,
        },
      ];
    } else parts = own;
    parts.forEach((g, i) => {
      segs.push({
        ...g,
        source: m.source_id,
        ...(i === 0 && p.chapter ? { chapter: p.chapter.slice(0, 120) } : {}),
      });
      texts.push(
        cues
          .filter((c) => c.t >= g.from - 0.5 && c.t <= g.to)
          .map((c) => clean(c.text))
          .join(" "),
      );
    });
  }
  const first = segs[0];
  if (!first) return { ok: false, line: "No parts." };
  const id = newId();
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, post, story)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, '[]', '[]', 'planned', 'thread', ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''))`,
    [
      id,
      first.source,
      ottawaDay(),
      first.from,
      first.to,
      first.speaker,
      first.party,
      texts.join("\n").slice(0, 20000),
      first.firstText.slice(0, 200),
      JSON.stringify(["Joined by hand"]),
      JSON.stringify(segs),
      opts.headline.trim().slice(0, 200),
      opts.dek ?? "",
      opts.post ?? "",
      opts.story ?? "",
    ],
  );
  return { ok: true, line: `Filed ${segs.length} stretches as one cut.`, id };
}

export async function cutNextPlanned(
  env: Env,
  n: number,
  f: Fetch = fetch,
  now = new Date(),
): Promise<{ lines: string[] }> {
  // A cut a run claimed and never finished (the run was stopped) goes back.
  await run(
    env.DB,
    "UPDATE clip_moments SET status = 'planned' WHERE status = 'cutting' AND updated_at < datetime('now', '-40 minutes')",
  ).catch(() => null);
  const since = ottawaDay(new Date(now.getTime() - 2 * 86400_000));
  // Nothing is cut without a posting score (2026-12-16, the author: a cut no
  // network takes is wasted): a joined cut planned with none (across
  // recordings, who said what) is scored first, and a cut scored under
  // PLAN_MIN is set aside. The week's programme has its own place.
  const unscored = await one<{ n: number }>(
    env.DB,
    `SELECT COUNT(*) AS n FROM clip_moments WHERE status = 'planned' AND post_score IS NULL
       AND COALESCE(kind, 'clip') != 'week' AND day >= ? AND ${NOT_KINO}`,
    [since],
  ).catch(() => null);
  if (unscored?.n) await rescoreClips(env, f, 3).catch(() => null);
  await run(
    env.DB,
    `UPDATE clip_moments SET status = 'dismissed', why = COALESCE(why, '') || ' (Set aside: scored under ${PLAN_MIN}.)'
     WHERE status = 'planned' AND COALESCE(kind, 'clip') != 'week' AND day >= ?
       AND post_score IS NOT NULL AND post_score < ${PLAN_MIN}
       AND COALESCE(reasons, '') NOT LIKE '%${NEWS_MARK}%'`,
    [since],
  ).catch(() => null);
  // Today's leads first, then the rest, newest day first, best first; a plan
  // older than the posting line (three days) is left.
  const rows = await all<{ id: string; headline: string | null }>(
    env.DB,
    `SELECT id, headline FROM clip_moments WHERE status = 'planned' AND segments IS NOT NULL AND day >= ?
       AND (kind = 'week' OR post_score IS NOT NULL) AND ${NOT_KINO}
     ORDER BY day DESC, lead DESC, score DESC LIMIT ?`,
    [since, n * 4],
  ).catch(() => []);
  const lines: string[] = [];
  let cut = 0;
  for (const r of rows) {
    if (cut >= n) break;
    // A news outlet relaying an event: cut from the original recording when
    // it is in the library, or wait for it a while (original.ts).
    const o = await originalFirst(env, r.id, now).catch(() => "as-planned" as const);
    if (o === "wait") continue;
    if (o === "moved") lines.push(`${r.headline ?? r.id}: moved to the original recording.`);
    cut++;
    // Claimed, so a run started meanwhile does not cut it too.
    const got = await run(
      env.DB,
      "UPDATE clip_moments SET status = 'cutting', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'planned'",
      [r.id],
    ).catch(() => null);
    if (!((got as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0)) continue;
    const c = await cutPlanned(env, r.id, f).catch((e: Error) => ({ ok: false, line: e.message }));
    await run(
      env.DB,
      "UPDATE clip_moments SET status = 'planned' WHERE id = ? AND status = 'cutting'",
      [r.id],
    ).catch(() => null);
    lines.push(`${r.headline ?? r.id}: ${c.line}`);
  }
  return { lines };
}

/** One planned cut: each stretch found in the speech, the captions timed to
 *  it, joined into one video (and a vertical one when it is three minutes or
 *  less). `nudge` moves the first start and the last end by seconds. */
export async function cutPlanned(
  env: Env,
  id: string,
  f: Fetch = fetch,
  nudge: { from?: number; to?: number } = {},
  stage: (stage: string, pct: number) => Promise<void> = async () => undefined,
): Promise<{ ok: boolean; line: string }> {
  if (!costSource()) {
    const k = await keyOfClip(env, id);
    if (k) return forSource(k, () => cutPlanned(env, id, f, nudge, stage));
  }
  const m = await one<
    MomentRow & {
      segments: string | null;
      kind: string | null;
      headline: string | null;
      cards?: string | null;
    }
  >(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [id]);
  if (!m?.segments) return { ok: false, line: "That is not a planned cut." };
  const cards = cardsOf(m.cards);
  const s = await sourceRow(env, m.source_id, f);
  if (!s?.cues_key || !s.media_url) return { ok: false, line: "Its recording has not been read." };
  // A cut joined across recordings names each stretch's own recording.
  const recs = new Map<string, { s: SourceRow; cues: Cue[] }>();
  const recOf = async (id: string) => {
    const got = recs.get(id);
    if (got) return got;
    const row = id === s.id ? s : await sourceRow(env, id, f);
    if (!row?.cues_key || !row.media_url) throw new Error(`recording ${id} has not been read`);
    const cues = JSON.parse((await (await env.FILES.get(row.cues_key))?.text()) ?? "[]") as Cue[];
    const r = { s: row, cues };
    recs.set(id, r);
    return r;
  };
  const fail = async (why: string) => {
    await run(
      env.DB,
      "UPDATE clip_moments SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [why, id],
    );
    return { ok: false, line: `Cutting failed: ${why}` };
  };
  try {
    const segs = JSON.parse(m.segments) as Array<
      PlannedSegment & { start_s?: number; duration_s?: number; source?: string }
    >;
    // A single stretch spoken in French slips past the captions now and
    // then; the floor's own sound settles it, as for a clip.
    if (segs.length === 1 && chamberOf(s.source)) {
      const floor = floorStream(s.media_url);
      const g = segs[0] as PlannedSegment;
      if (floor) {
        const a = Math.max(0, g.from - 9);
        const mid = (a + g.to - 2) / 2;
        const halves = await Promise.all([
          spokenFrench(env, floor, a, Math.min(60, mid - a), f).catch(() => null),
          spokenFrench(env, floor, mid, Math.min(60, g.to - 2 - mid), f).catch(() => null),
        ]);
        if (halves.includes(true)) {
          await run(
            env.DB,
            "UPDATE clip_moments SET status = 'interpreted', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            ["Spoken in French: the English video carries the interpreter's voice.", id],
          );
          return { ok: false, line: "Not cut: spoken in French." };
        }
      }
    }
    const segments: Array<{ start_s: number; duration_s: number; url: string }> = [];
    const burned: Array<{ t0: number; t1: number; text: string }> = [];
    const overlays: Array<Omit<SegmentOverlay, "at"> & { t0: number; t1: number }> = [];
    const names: string[] = [];
    const chapters: Array<{ t: number; title: string }> = [];
    let at = 0;
    let found = 0;
    await stage(
      segs.length > 1
        ? `Finding where each of ${segs.length} stretches starts and ends`
        : "Finding where it starts and ends",
      5,
    );
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i] as PlannedSegment & { source?: string };
      const { s: gs, cues: gc } = await recOf(g.source ?? s.id);
      const media = gs.media_url as string;
      names.push(sourceName(gs.source));
      // Live captions trail the speech: the House's, the Senate's and the US
      // Senate's hearings are aligned on the spoken words.
      const a =
        chamberOf(gs.source) || gs.source === "ussen"
          ? await alignStretch(env, media, gc, g, f)
          : {
              start: Math.max(0, g.from - 1),
              end: g.to + 1.2,
              lags: [] as number[],
              lag: 0,
              found: 0,
            };
      found += a.found;
      // Moves by hand add up across cuts: kept on the first and last stretch.
      const gg = g as PlannedSegment & { pad0?: number; pad1?: number };
      const pad0 = i === 0 ? (gg.pad0 ?? 0) + (nudge.from ?? 0) : 0;
      const pad1 = i === segs.length - 1 ? (gg.pad1 ?? 0) + (nudge.to ?? 0) : 0;
      const start = Math.max(0, a.start + pad0);
      const end = Math.max(start + 3, a.end + pad1);
      const dur = Math.max(3, Math.min(300, end - start));
      const mine: Array<{ t0: number; t1: number; text: string }> = [];
      for (const c of burnCues(gc, g.from, g.to, a.lags.length ? a.lags : a.lag, start))
        if (c.t0 < dur) mine.push({ t0: c.t0 + at, t1: Math.min(c.t1, dur) + at, text: c.text });
      burned.push(...mine);
      // Graphics land on the caption line that carries their words.
      for (const ov of (g as PlannedSegment).overlays ?? []) {
        const t0 = overlayAt(mine, ov.at);
        if (t0 === null) continue;
        const { at: _words, ...rest } = ov;
        overlays.push({ ...rest, t0, t1: Math.min(t0 + OVERLAY_S, at + dur - 0.3) });
      }
      segments.push({ start_s: start, duration_s: dur, url: media });
      // A long cut's parts open on their titles (This week in Parliament).
      const chapter = (g as { chapter?: string }).chapter;
      if (chapter) chapters.push({ t: Math.round(at * 10) / 10, title: chapter });
      segs[i] = {
        ...g,
        start_s: start,
        duration_s: dur,
        ...(pad0 ? { pad0 } : {}),
        ...(pad1 ? { pad1 } : {}),
      };
      at += dur;
    }
    if (at > 900) return fail("the stretches add up to more than 15 minutes");
    await stage("Cutting the video", 25);
    const source = sourcesLine(names);
    const res = await video(
      env,
      "/clip/multi",
      {
        url: s.media_url,
        segments,
        cues: burned,
        layout: "wide",
        source,
        ...(m.headline ? { title: m.headline } : {}),
        ...(cards ? { cards } : {}),
        ...(overlays.length ? { overlays } : {}),
        ...(chapters.length ? { chapters } : {}),
      },
      f,
    );
    if (!res.ok)
      return fail(`the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const key = `clips/${id}.mp4`;
    const mp4 = await res.arrayBuffer();
    await env.FILES.put(key, mp4, { httpMetadata: { contentType: "video/mp4" } });
    const first = segments[0] as { start_s: number; duration_s: number; url: string };
    const frame = await video(
      env,
      "/clip/frame",
      { url: first.url, at_s: posterAt(first.start_s, first.duration_s) },
      f,
    ).catch(() => null);
    if (frame?.ok)
      await env.FILES.put(`clips/${id}.jpg`, await frame.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const turns = (
      await Promise.all(
        segs.map(async (g) =>
          clipTurns((await recOf(g.source ?? s.id)).cues, g.from, g.to, f).catch(() => []),
        ),
      )
    ).flat();
    await run(
      env.DB,
      `UPDATE clip_moments SET status = 'cut', cut_at = CURRENT_TIMESTAMP, public = ${PUBLIC_AT_CUT}, clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?,
       segments = ?, turns = ?, burn_cues = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [
        key,
        mp4.byteLength,
        first.start_s,
        first.start_s + at,
        JSON.stringify(segs),
        JSON.stringify(turns),
        JSON.stringify(burned),
        id,
      ],
    );
    let v = "";
    if (at <= SHORT_FORM_MAX_S) {
      await stage("Making the vertical version", 70);
      const r = await cutVertical(env, id, f).catch((e: Error) => ({ ok: false, line: e.message }));
      v = r.ok ? " Vertical version made." : ` No vertical version: ${r.line}`;
    } else if (at <= VERTICAL_MAX_S) {
      // A long vertical (for TikTok) takes minutes to make, so it runs as
      // its own job rather than inside this one.
      const { enqueue } = await import("./jobs");
      await enqueue(env, "vertical", id, "Make the vertical version").catch(() => null);
      v = " The vertical version is being made on its own.";
    }
    const sure = chamberOf(s.source)
      ? ` Found ${found} of ${segs.length * 2} ends in the speech.`
      : "";
    return {
      ok: true,
      line: `Cut ${Math.round(at)} seconds in ${segs.length} ${segs.length === 1 ? "stretch" : "stretches"}.${sure}${v}`,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

const MONTH_NAMES =
  "January February March April May June July August September October November December".split(
    " ",
  );

/** "House of Commons, 9 December 2026": the vertical's line above the
 *  headline. A day it cannot read leaves the room alone. */
export function withDate(source: string, day: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  const month = m ? MONTH_NAMES[Number(m[2]) - 1] : undefined;
  if (!m || !month) return source;
  const date = `${Number(m[3])} ${month} ${m[1]}`;
  return source ? `${source}, ${date}` : date;
}

/** Verticals are made for cuts up to VERTICAL_MAX_S (data.ts). */
export { VERTICAL_MAX_S };

/** The vertical version (2026-12-08): the same stretch and the same timed
 *  captions, laid out 1080×1920 with the headline above, kept at
 *  clips/<id>-v.mp4. Made at the cut, and again by hand. */
export interface VerticalParts {
  ok: true;
  m: {
    clip_start: number;
    clip_end: number;
    end_s: number;
    burn_cues: string | null;
    headline: string | null;
    source_id: string;
    speaker: string | null;
    day: string;
    segments: string | null;
    cards: string | null;
  };
  s: SourceRow;
  cutSegs: Array<{ start_s: number; duration_s: number; url: string }>;
  cues: unknown[];
  source: string;
  overlays: ReturnType<typeof overlaysFor>;
  cards: ReturnType<typeof cardsOf>;
  chapters: Array<{ t: number; title: string }>;
}

/** What a vertical version is cut from (2026-12-16, shared by the vertical
 *  and the close-up): the recording, the stretches as cut, the burned
 *  captions, the source line, the graphics and the cards. */
export async function verticalParts(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<VerticalParts | { ok: false; line: string }> {
  const m = await one<{
    clip_start: number | null;
    clip_end: number | null;
    burn_cues: string | null;
    headline: string | null;
    source_id: string;
    speaker: string | null;
    day: string;
    segments: string | null;
    cards: string | null;
    end_s: number;
  }>(
    env.DB,
    "SELECT clip_start, clip_end, end_s, burn_cues, headline, source_id, speaker, day, segments, cards FROM clip_moments WHERE id = ?",
    [id],
  );
  if (!m || m.clip_start === null || m.clip_end === null)
    return { ok: false, line: "That clip has not been cut." };
  const s = await sourceRow(env, m.source_id, f);
  if (!s?.media_url) return { ok: false, line: "Its recording has no address." };
  let cues: unknown[] = [];
  try {
    cues = JSON.parse(m.burn_cues || "[]") as unknown[];
  } catch {}
  // A planned cut's stretches, as cut; a clip is one stretch.
  let cutSegs: Array<{ start_s: number; duration_s: number; url: string }> = [];
  const names: string[] = [];
  const chapters: Array<{ t: number; title: string }> = [];
  try {
    const raw = (
      JSON.parse(m.segments || "[]") as Array<{
        start_s?: number;
        duration_s?: number;
        source?: string;
        chapter?: string;
      }>
    ).filter((g) => typeof g.start_s === "number" && typeof g.duration_s === "number");
    let at = 0;
    for (const g of raw) {
      if (g.chapter) chapters.push({ t: Math.round(at * 10) / 10, title: g.chapter });
      at += g.duration_s as number;
    }
    const rows = new Map<string, SourceRow | null>([[s.id, s]]);
    for (const g of raw) {
      const sid = g.source ?? s.id;
      if (!rows.has(sid)) rows.set(sid, await sourceRow(env, sid, f));
      const row = rows.get(sid);
      if (!row?.media_url) continue;
      names.push(sourceName(row.source));
      cutSegs.push({
        start_s: g.start_s as number,
        duration_s: g.duration_s as number,
        url: row.media_url,
      });
    }
  } catch {
    cutSegs = [];
  }
  // The date rides beside the room (2026-12-09, the author: on TikTok, so a
  // viewer sees at once that the video is current).
  // A cut whose parts carry their own dates (said then, said now) names
  // them part by part instead.
  const room = cutSegs.length ? sourcesLine(names) : sourceName(s.source);
  const source = chapters.length ? room : withDate(room, m.day);
  // The same graphics and receipt cards as the wide cut, and the sign-off
  // (2026-12-09: the vertical gets the site's look too).
  let overlays: ReturnType<typeof overlaysFor> = [];
  try {
    overlays = overlaysFor(
      JSON.parse(m.segments || "[]") as PlannedSegment[],
      cues as Array<{ t0: number; t1: number; text: string }>,
    );
  } catch {}
  const cards = cardsOf(m.cards);
  return {
    ok: true,
    m: { ...m, clip_start: m.clip_start, clip_end: m.clip_end },
    s,
    cutSegs,
    cues,
    source,
    overlays,
    cards,
    chapters,
  };
}

export async function cutVertical(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  if (!costSource()) {
    const k = await keyOfClip(env, id);
    if (k) return forSource(k, () => cutVertical(env, id, f));
  }
  const p = await verticalParts(env, id, f);
  if (!p.ok) return p;
  const { m, s, cutSegs, cues, source, overlays, cards, chapters } = p;
  // The same fade as the wide cut: short when the next sentence is close.
  const fade =
    cutSegs.length || chamberOf(s.source) || !(m.end_s < m.clip_end)
      ? {}
      : { fade_s: m.clip_end - m.end_s };
  const segs = cutSegs.length
    ? cutSegs
    : [
        {
          start_s: m.clip_start,
          duration_s: m.clip_end - m.clip_start,
          url: s.media_url as string,
        },
      ];
  const held = (cards ?? []).reduce((n, c) => n + (c.seconds ?? 0), 0);
  const plan = fitShort(segs, cues as Array<{ t1?: number }>, held);
  const make = (x: { segs: typeof segs; tighten: boolean }) =>
    video(
      env,
      "/clip/multi",
      {
        url: s.media_url,
        segments: x.segs,
        cues,
        layout: "vertical",
        title: m.headline ?? "",
        source,
        ...fade,
        ...(x.tighten ? { tighten: true } : {}),
        ...(cards ? { cards } : {}),
        ...(overlays.length ? { overlays } : {}),
        ...(chapters.length ? { chapters } : {}),
      },
      f,
    );
  let res =
    cutSegs.length || plan.fitting
      ? await make(plan)
      : await video(
          env,
          "/clip",
          {
            url: s.media_url,
            start_s: m.clip_start,
            duration_s: m.clip_end - m.clip_start,
            cues,
            layout: "vertical",
            title: m.headline ?? "",
            source,
            ...fade,
          },
          f,
        );
  const ran = (x: Response, planned: number) => {
    const n = Number(x.headers.get("x-duration-s"));
    return n > 0 ? n : planned;
  };
  let seconds = ran(res, plan.seconds);
  // Its pauses were not enough: made whole again, and it is no Short.
  if (res.ok && plan.fitting && seconds > SHORT_LIMIT_S) {
    res = await make({ segs, tighten: false });
    seconds = ran(res, segs.reduce((n, g) => n + g.duration_s, 0) + held);
  }
  if (!res.ok) return { ok: false, line: `the cutter answered ${res.status}` };
  const key = `clips/${id}-v.mp4`;
  await env.FILES.put(key, await res.arrayBuffer(), {
    httpMetadata: { contentType: "video/mp4" },
  });
  // The poster again, on the speaker (posterAt).
  const frame = await video(
    env,
    "/clip/frame",
    {
      url: s.media_url,
      at_s: cutSegs[0]
        ? posterAt(cutSegs[0].start_s, cutSegs[0].duration_s)
        : posterAt(m.clip_start, m.clip_end - m.clip_start),
    },
    f,
  ).catch(() => null);
  if (frame?.ok)
    await env.FILES.put(`clips/${id}.jpg`, await frame.arrayBuffer(), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  await run(env.DB, "UPDATE clip_moments SET vertical_key = ?, vertical_s = ? WHERE id = ?", [
    key,
    Math.round(seconds * 100) / 100,
    id,
  ]);
  return {
    ok: true,
    line:
      plan.fitting && seconds <= SHORT_LIMIT_S
        ? "Vertical version made, to fit a Short."
        : "Vertical version made.",
  };
}

/** A clip's page, written or corrected by hand: any of headline, dek,
 *  background and next (an empty string clears one; a missing one is left),
 *  and names for speakers the captions give only as a role. */
export async function setPage(
  env: Env,
  id: string,
  page: {
    headline?: string | undefined;
    dek?: string | undefined;
    background?: string | undefined;
    next?: string | undefined;
    post?: string | undefined;
    story?: string | undefined;
    names?: Record<string, string> | undefined;
  },
): Promise<{ line: string; ok: boolean }> {
  const row = await one<{ turns: string | null }>(
    env.DB,
    "SELECT turns FROM clip_moments WHERE id = ?",
    [id],
  );
  if (!row) return { line: "No such clip.", ok: false };
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const k of ["headline", "dek", "background", "next", "post", "story"] as const) {
    const v = page[k];
    if (v === undefined) continue;
    sets.push(`${k} = ?`);
    vals.push(v.trim() ? v.trim().slice(0, k === "headline" ? 120 : 3000) : null);
  }
  if (page.names && Object.keys(page.names).length) {
    const turns = JSON.parse(row.turns || "[]") as Array<{
      speaker: string | null;
      name?: string | undefined;
    }>;
    for (const t of turns) {
      const n = t.speaker ? page.names[t.speaker] : undefined;
      if (n !== undefined) {
        t.name = n.trim() || undefined;
      }
    }
    sets.push("turns = ?");
    vals.push(JSON.stringify(turns));
  }
  if (!sets.length) return { line: "Nothing to change.", ok: false };
  await run(
    env.DB,
    `UPDATE clip_moments SET ${sets.join(", ")}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [...vals, id],
  );
  return { line: `Changed ${sets.map((s) => s.split(" ")[0]).join(", ")}.`, ok: true };
}

/** The exchange read again from the stored captions, without cutting again. */
export async function refreshTurns(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ line: string; ok: boolean }> {
  const m = await one<MomentRow>(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [id]);
  if (!m) return { line: "No such clip.", ok: false };
  const s = await sourceRow(env, m.source_id, f);
  if (!s?.cues_key) return { line: "Its recording has no captions stored.", ok: false };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const turns = await clipTurns(cues, m.start_s, m.end_s, f);
  await run(env.DB, "UPDATE clip_moments SET turns = ? WHERE id = ?", [JSON.stringify(turns), id]);
  return {
    line: `${turns.length} turn(s): ${turns.map((t) => t.name ?? t.speaker ?? "unnamed").join("; ")}`,
    ok: true,
  };
}

export async function setRelated(
  env: Env,
  id: string,
  routes: string[],
): Promise<{ line: string; ok: boolean }> {
  const rel = relatedOf(routes);
  await run(
    env.DB,
    "UPDATE clip_moments SET related = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(rel), id],
  );
  return {
    line: `${rel.length} related piece(s) set: ${rel.map((x) => x.title).join("; ")}`,
    ok: true,
  };
}

/** A stretch chosen by hand may run this long: a whole exchange, question
 *  and answer (the editor's exchanges run to 300 s too). */
export const HAND_MAX_S = 300;

/** The single cutter takes up to 140 s with its air; a longer stretch is cut
 *  as a planned exchange (the container's joined cut). */
export const SINGLE_MAX_S = 120;

/** A clip of a stretch the author chose by its caption times, from a
 *  recording already read: made a moment, marked chosen and cut. For the
 *  days when the finder missed the moment, or there are two worth cutting. */
export async function cutStretch(
  env: Env,
  sourceId: string,
  from: number,
  to: number,
  post: string | null,
  f: Fetch = fetch,
  routes: string[] = [],
): Promise<{ line: string; ok: boolean; id?: string }> {
  if (!costSource()) {
    const k = await keyOfSource(env, sourceId);
    if (k) return forSource(k, () => cutStretch(env, sourceId, from, to, post, f, routes));
  }
  if (!(to > from) || to - from > HAND_MAX_S)
    return { line: "The stretch must be under five minutes, its end after its start.", ok: false };
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [sourceId]);
  if (!s?.cues_key) return { line: "That recording has not been read yet.", ok: false };
  const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const turns = turnsOf(cues, await members(f)).filter((t) => !t.chair && t.t1 > from && t.t0 < to);
  if (!turns.length) return { line: "No speech in that stretch.", ok: false };
  const speakers = [...new Set(turns.map((t) => t.speaker).filter(Boolean))] as string[];
  const parties = [...new Set(turns.map((t) => t.party).filter(Boolean))] as string[];
  const text = turns
    .flatMap((t) => t.sentences.filter((x) => x.t1 > from && x.t0 < to).map((x) => x.text))
    .join(" ");
  const quote = turns[0]?.sentences.find((x) => x.t1 > from)?.text ?? text.slice(0, 200);
  const id = newId();
  const speaker =
    speakers.length === 1 ? (speakers[0] ?? null) : speakers.length ? speakers.join(" and ") : null;
  const party = parties.length === 1 ? (parties[0] ?? null) : null;
  if (to - from > SINGLE_MAX_S) {
    // Past what the single cutter takes: one stretch cut the way the
    // editor's exchanges are (aligned, joined, captioned), up to five minutes.
    const inside = turns.flatMap((t) => t.sentences.filter((x) => x.t1 > from && x.t0 < to));
    const seg: PlannedSegment = {
      from,
      to,
      first: 1,
      last: Math.max(1, inside.length),
      firstText: inside[0]?.text ?? quote,
      lastText: inside[inside.length - 1]?.text ?? "",
      speaker,
      party,
    };
    await run(
      env.DB,
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
       status, kind, segments, post)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, '[]', 'planned', 'exchange', ?, ?)`,
      [
        id,
        sourceId,
        s.day,
        from,
        to,
        speaker,
        party,
        text,
        quote,
        JSON.stringify(["Chosen by hand"]),
        JSON.stringify(relatedOf(routes)),
        JSON.stringify([seg]),
        post ?? quote,
      ],
    );
    const cut = await cutPlanned(env, id, f);
    return { line: cut.line, ok: cut.ok, id };
  }
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around, status, post)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, '[]', 'chosen', ?)`,
    [
      id,
      sourceId,
      s.day,
      from,
      to,
      speaker,
      party,
      text,
      quote,
      JSON.stringify(["Chosen by hand"]),
      JSON.stringify(relatedOf(routes)),
      post ?? quote,
    ],
  );
  const cut = await cutMoment(env, id, f);
  return { line: cut.line, ok: cut.ok, id };
}

/** The day's pick, cut. A pick heard through the interpreter is set aside
 *  and the day chosen again from the rest, twice at most. */
export async function pickAndCut(
  env: Env,
  today: string,
  f: Fetch = fetch,
  atLeast = 1,
): Promise<{ lines: string[]; id?: string; ok: boolean }> {
  const lines: string[] = [];
  for (let tries = 0; tries < 3; tries++) {
    const r = await pickToday(env, today, f, atLeast);
    lines.push(r.line);
    if (!r.id) return { lines, ok: false };
    const cut = await cutMoment(env, r.id, f);
    lines.push(cut.line);
    if (!cut.french) return { lines, id: r.id, ok: cut.ok };
    await run(env.DB, "DELETE FROM clip_days WHERE day = ?", [today]);
  }
  return { lines, ok: false };
}

/** Fewer candidates than this, and the pick waits for a later check. */
export const MIN_CANDIDATES = 8;

/** A news outlet's video (not one of its political shows) is downloaded only
 *  at this rank (`newsRank` in ytsrc.ts): on this site's subjects or today's
 *  news (2 for each, up to 8) and naming someone in office or in the news (2)
 *  or carrying their words in quotation marks (3). 2026-12-12, the author:
 *  "raise the bar across the board for finding stories"; a title touching
 *  the news with no one named had been enough. */
export const NEWS_READ_MIN_RANK = 4;

/** Videos from a day before today one channel may download a day. */
export const OLD_PER_DAY = 1;
/** Past a channel's daily allowance, this many more of today's videos ranked
 *  TOP_STORY_RANK or higher (`topRank`: the title's rank, with a leader
 *  named in the description's first lines counted too). */
export const TOP_STORY_EXTRA = 2;
/** Downloads past a channel's daily allowance for videos on an event on the
 *  radar while it is on or being harvested (2026-12-16). */
export const EVENT_EXTRA = 8;
export const TOP_STORY_RANK = 6;

/** A video description without the channel's own lines (subscribe, follow,
 *  download the app, links), which every video of a channel carries. */
export function noteLead(note: string | null | undefined): string {
  const t = note ?? "";
  const cut = t.search(
    /\b(?:Subscribe to|Connect with|For live updates|For breaking news|Must-watch|Follow us|Follow CBC|Follow Global|Watch more|Download the)\b|https?:\/\//i,
  );
  return (cut >= 0 ? t.slice(0, cut) : t).trim();
}

export function topRank(v: { title: string; note?: string | null }, rank: number): number {
  const lead = noteLead(v.note).slice(0, 240);
  return newsRank(v.title, 0) === 0 && newsRank(lead, 0) >= 2 ? rank + 2 : rank;
}

export async function pickToday(
  env: Env,
  today: string,
  f: Fetch = fetch,
  atLeast = 1,
): Promise<{ line: string; id?: string }> {
  const since = ottawaDay(new Date(Date.parse(`${today}T12:00:00Z`) - 86400_000));
  const rows = await all<MomentRow & { title: string; source: string }>(
    env.DB,
    `SELECT m.*, s.title, s.source FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.status = 'found' ORDER BY m.score DESC LIMIT 80`,
    [since],
  );
  const chosen: typeof rows = [];
  for (const r of rows) {
    if (chosen.length >= 25) break;
    if (chosen.filter((c) => c.source_id === r.source_id).length >= 10) continue;
    if (
      chosen.some((c) => c.source_id === r.source_id && r.start_s < c.end_s && c.start_s < r.end_s)
    )
      continue;
    // The same words from the full sitting and from its Question Period recording.
    if (r.quote && chosen.some((c) => c.quote === r.quote)) continue;
    chosen.push(r);
  }
  if (chosen.length && chosen.length < atLeast)
    return { line: `Only ${chosen.length} candidates so far; the pick waits for a later check.` };
  if (!chosen.length) {
    await run(env.DB, "INSERT OR REPLACE INTO clip_days (day, note) VALUES (?, ?)", [
      today,
      "No moments found today.",
    ]);
    return { line: "No moments to choose from today." };
  }
  const cands: Candidate[] = chosen.map((r) => {
    const around = JSON.parse(r.around || "[]") as Around;
    const base = around[0]?.t0 ?? r.start_s;
    return {
      id: r.id,
      source: r.source === "parlvu" ? "ParlVU" : r.source === "senvu" ? "Senate ParlVU" : "CPAC",
      sourceTitle: r.title,
      day: r.day,
      speaker: r.speaker,
      party: r.party,
      reasons: JSON.parse(r.reasons || "[]") as string[],
      sentences: around.map((s, i) => ({
        n: i + 1,
        at: s.t0 - base,
        text: `${s.speaker ? `(${s.speaker}) ` : ""}${s.text}`,
      })),
      before: "",
      after: "",
      related: JSON.parse(r.related || "[]") as Array<{ route: string; title: string }>,
    };
  });
  const past = (
    await all<
      MomentRow & {
        x_views: number | null;
        x_reposts: number | null;
        x_replies: number | null;
        x_likes: number | null;
      }
    >(env.DB, "SELECT * FROM clip_moments WHERE x_id IS NOT NULL ORDER BY day DESC LIMIT 30")
  ).map(
    (p): PastClip => ({
      day: p.day,
      speaker: p.speaker,
      quote: p.quote ?? "",
      views: p.x_views,
      reposts: p.x_reposts,
      replies: p.x_replies,
      likes: p.x_likes,
    }),
  );
  await loadStoredKey(env, true);
  const res = await judge(env, cands, await headlines(f), past, f);
  if ("error" in res) return { line: `The daily pick failed: ${res.error}` };
  await spend(env, "claude", res.cents);
  const { pick } = res;
  const row = chosen.find((c) => c.id === pick.id);
  const around = JSON.parse(row?.around || "[]") as Around;
  const a = around[pick.first - 1];
  const b = around[pick.last - 1];
  if (!row || !a || !b) return { line: "The daily pick named sentences that are not there." };
  await run(
    env.DB,
    `UPDATE clip_moments SET status = 'chosen', start_s = ?, end_s = ?, speaker = COALESCE(NULLIF(?, ''), speaker), post = ?, why = ?, risk = ?, context = ?,
     related = ?, headline = NULLIF(?, ''), dek = NULLIF(?, ''), background = NULLIF(?, ''), text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [
      a.t0,
      b.t1,
      pick.speaker,
      pick.post,
      pick.why,
      pick.risk,
      pick.context,
      JSON.stringify(pick.related),
      pick.headline,
      pick.dek,
      pick.background,
      around
        .slice(pick.first - 1, pick.last)
        .map((s) => s.text)
        .join(" "),
      pick.id,
    ],
  );
  await run(
    env.DB,
    "INSERT OR REPLACE INTO clip_days (day, moment_id, ranking, note) VALUES (?, ?, ?, ?)",
    [
      today,
      pick.id,
      JSON.stringify(pick.ranking),
      `Chosen from ${cands.length} candidates; Claude cost ${res.cents.toFixed(1)} cents.`,
    ],
  );
  return { line: `Chosen from ${cands.length}: ${pick.post}`, id: pick.id };
}

export async function video(
  env: Env,
  path: string,
  body: unknown,
  f: Fetch = fetch,
  /** Which container, for work that is shared out (packages/video, routes/clip.ts). */
  lane = 0,
): Promise<Response> {
  if (!env.VIDEO_INTERNAL_TOKEN) throw new Error("the video Worker's token is not set");
  const init = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-internal-token": env.VIDEO_INTERNAL_TOKEN,
      ...(lane ? { "x-lane": String(lane) } : {}),
    },
    body: JSON.stringify(body),
  };
  const once = (): Promise<Response> => {
    if (env.VIDEO) return env.VIDEO.fetch(new Request(`https://video${path}`, init));
    if (!env.VIDEO_BASE) throw new Error("the video Worker is not configured");
    return f(`${env.VIDEO_BASE}${path}`, init);
  };
  // The container drops now and then ("Container suddenly disconnected, try
  // again", seen on the editor's first run); every call here is safe to
  // repeat, so a server error is tried once more after a pause.
  let t0 = Date.now();
  const timed = async (r: Response) => {
    await spend(env, "container", containerCents((Date.now() - t0) / 1000)).catch(() => {});
    return r;
  };
  let res = await once();
  // "There is no Container instance available at this time": it is starting,
  // or has just been replaced by a new version, which takes a minute or two.
  for (let k = 0; k < 6 && res.status === 503; k++) {
    await res.body?.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, VIDEO_RETRY_MS * (k + 1) * 2));
    t0 = Date.now();
    res = await once();
  }
  if (res.status < 500) return timed(res);
  await res.body?.cancel().catch(() => {});
  await new Promise((r) => setTimeout(r, VIDEO_RETRY_MS));
  return timed(await once());
}

/** The container's cost for a call, at most (2026-12-09, Cloudflare's
 *  published rates for a standard-4: 12 GiB at $0.0000025 a GiB-second,
 *  20 GB at $0.00000007 a GB-second, and 4 vCPU at $0.00002 a vCPU-second
 *  if all four are busy, as they are while ffmpeg encodes). Time the
 *  container stays awake between calls is not counted. */
export const CONTAINER_CENTS_PER_S = (12 * 0.0000025 + 20 * 0.00000007 + 4 * 0.00002) * 100;
export const containerCents = (seconds: number) => Math.max(0, seconds) * CONTAINER_CENTS_PER_S;

/** Whisper's price on Workers AI, both models: $0.0005 an audio minute. */
export const WHISPER_CENTS_PER_MIN = 0.05;
/** An MP3 from the container's /clip/audio is 32 kb/s: 4,000 bytes a second. */
export const whisperCents = (mp3Bytes: number) => (mp3Bytes / 4000 / 60) * WHISPER_CENTS_PER_MIN;

/** The pause before a call the container dropped is tried again. */
const VIDEO_RETRY_MS = 4000;

/** Whisper's word timings for an MP3 (Workers AI). */
export async function whisperWords(env: Env, mp3: ArrayBuffer): Promise<Word[]> {
  await spend(env, "whisper", whisperCents(mp3.byteLength)).catch(() => {});
  const out = (await env.AI.run(
    "@cf/openai/whisper" as never,
    { audio: [...new Uint8Array(mp3)] } as never,
  )) as {
    words?: Word[];
  };
  return out.words ?? [];
}

/** The same recording with the floor's own sound (each speaker in the
 *  language they spoke), from the English stream's address. */
export function floorStream(media: string): string | null {
  // The House's streams are pvvodhoc-*, the Senate's pvvodsoc-*.
  const m = /\/pvvod(hoc|soc)-en\//.exec(media);
  if (!m) return null;
  return media
    .replace(`/pvvod${m[1]}-en/`, `/pvvod${m[1]}-fl/`)
    .replace(/audioindex=1&wowzalanguage=eng/, "audioindex=2");
}

const FRENCH_WORDS = new Set(
  "le la les de des du et est que qui pour dans nous vous pas une un sur au aux ce cette il elle ils ont sont mais avec leur leurs je ne se son sa ses notre nos très monsieur président c'est qu'il".split(
    " ",
  ),
);

/** The share of a transcript's words that are common French words. */
export function frenchWordShare(text: string): number {
  const words = text.toLowerCase().match(/[a-zàâçéèêëîïôûùüÿœ']+/g) ?? [];
  if (words.length < 6) return 0;
  return words.filter((w) => FRENCH_WORDS.has(w)).length / words.length;
}

/** Whether a stretch of the floor's sound was spoken in French: Whisper
 *  names the language, and the words it heard are counted too. Null when
 *  the sound could not be read (the clip is not held up for that). */
async function spokenFrench(
  env: Env,
  floor: string,
  from: number,
  dur: number,
  f: Fetch,
): Promise<boolean | null> {
  const aud = await video(env, "/clip/audio", { url: floor, start_s: from, duration_s: dur }, f);
  if (!aud.ok) return null;
  const bytes = new Uint8Array(await aud.arrayBuffer());
  await spend(env, "whisper", whisperCents(bytes.length)).catch(() => {});
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const out = (await env.AI.run(
    "@cf/openai/whisper-large-v3-turbo" as never,
    { audio: btoa(bin) } as never,
  )) as { text?: string; transcription_info?: { language?: string } };
  const lang = out.transcription_info?.language;
  return lang === "fr" || frenchWordShare(out.text ?? "") > 0.18;
}

/** Caption lines for the burn-in: the official words, moved by the lag,
 *  without bracketed marks or the Speaker's labels. */
/** A second of air at each end, less where the sentence before or after is
 *  closer than that (2026-12-28: four of five clips cut by hand ran on into
 *  the next sentence). For recordings whose lines are timed to the speech; a
 *  chamber's captions trail it, and its ends are found by ear (`airAfter`). */
export function cleanEnds(
  cues: Array<{ t: number; end: number }>,
  from: number,
  to: number,
): { start: number; end: number } {
  const before = Math.max(
    0,
    ...cues.filter((c) => c.end <= from + 0.3 && c.t < from - 0.5).map((c) => c.end),
  );
  const next = Math.min(...cues.filter((c) => c.t >= to - 0.3).map((c) => c.t));
  return {
    start: Math.max(0, Math.min(from, Math.max(from - 1.1, before + 0.05))),
    end: Math.max(to, Math.min(to + 1.2, next - 0.05)),
  };
}

export function burnCues(
  cues: Cue[],
  from: number,
  to: number,
  lag: number | number[],
  start: number,
) {
  const inside = cues.filter((c) => c.t >= from - 0.5 && c.t <= to + 0.5);
  const lagOf = (i: number) => (Array.isArray(lag) ? (lag[i] ?? lag[lag.length - 1] ?? 0) : lag);
  return inside
    .map((c, i) => {
      const next = inside[i + 1];
      const text = stripMarks(
        c.text
          .replace(/>>/g, " ")
          .trim()
          .replace(/^(The Speaker|The Chair):\s*/i, ""),
      );
      const t0 = c.t - lagOf(i) - start;
      const t1 = Math.min((next ? next.t - lagOf(i + 1) : c.end + 1.5 - lagOf(i)) - start, t0 + 6);
      return { t0: Math.max(0, t0), t1: Math.max(t0 + 0.6, t1), text };
    })
    .filter((c) => c.text);
}

export async function cutMoment(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ line: string; ok: boolean; french?: boolean }> {
  let m = await one<MomentRow>(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [id]);
  if (!m) return { line: "No such moment.", ok: false };
  // Where the UN has it now, before it is cut by its seconds.
  if (m.source_id.startsWith("un:")) {
    const moved = await (await import("./un-moved"))
      .followMeeting(env, m.source_id, f)
      .catch(() => null);
    if (moved)
      m = (await one<MomentRow>(env.DB, "SELECT * FROM clip_moments WHERE id = ?", [id])) ?? m;
  }
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [m.source_id]);
  if (!s?.cues_key) return { line: "Its recording has no captions stored.", ok: false };
  const fail = async (why: string) => {
    await run(
      env.DB,
      "UPDATE clip_moments SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [why, id],
    );
    return { line: `Cutting failed: ${why}`, ok: false };
  };
  try {
    let media = s.media_url;
    if (!media && s.source === "cpac") {
      const token = await apifyToken(env);
      if (!token) return fail("no Apify token to download the CPAC video");
      if ((await spentToday(env, "apify-%")) >= APIFY_DAILY_CENTS)
        return fail("today's Apify cap is spent");
      const d = await download(token, s.id.slice(5), f);
      await spend(env, "apify-video", d.minutes * COST.minute720);
      media = d.url;
      await run(env.DB, "UPDATE clip_sources SET media_url = ? WHERE id = ?", [media, s.id]);
    }
    if (!media) return fail("no recording address");
    const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
    // ParlVU's live captions trail the speech; YouTube's are already timed.
    let lag = 0;
    let lags: number[] | null = null;
    let first: number | null = null;
    let last: number | null = null;
    let lastEnd: number | null = null;
    if (chamberOf(s.source)) {
      // Spoken in French, a moment is heard on the English video only in the
      // interpreter's voice. The captions mark most of these; the floor's own
      // sound settles the rest, each half on its own (members switch).
      const floor = floorStream(media);
      if (floor) {
        const a = Math.max(0, m.start_s - 9);
        const mid = (a + m.end_s - 2) / 2;
        const halves = await Promise.all([
          spokenFrench(env, floor, a, mid - a, f).catch(() => null),
          spokenFrench(env, floor, mid, m.end_s - 2 - mid, f).catch(() => null),
        ]);
        if (halves.includes(true)) {
          await run(
            env.DB,
            "UPDATE clip_moments SET status = 'interpreted', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            ["Spoken in French: the English video carries the interpreter's voice.", id],
          );
          return {
            line: "Not cut: it was spoken in French, so the English video carries the interpreter's voice.",
            ok: false,
            french: true,
          };
        }
      }
      const from = Math.max(0, m.start_s - 14);
      const aud = await video(
        env,
        "/clip/audio",
        { url: media, start_s: from, duration_s: m.end_s - from + 3 },
        f,
      );
      if (aud.ok) {
        const words = await whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[]);
        lag = captionLag(
          cues.filter((c) => c.t >= m.start_s - 2 && c.t <= m.end_s),
          words,
          from,
        ).lag;
        const inside = cues.filter((c) => c.t >= m.start_s - 0.5 && c.t <= m.end_s + 0.5);
        if (words.length) lags = cueLags(inside, words, from, lag);
        // The moment's first and last words, found among the spoken words.
        first = spokenAt(m.text, words, from, inside[0]?.t ?? m.start_s);
        last = spokenAt(m.text, words, from, inside[inside.length - 1]?.end ?? m.end_s, true);
        if (last !== null) lastEnd = airAfter(last, words, from);
      } else lag = 4.5;
    }
    // A second of air before the first word and after the last.
    const clean = chamberOf(s.source) ? null : cleanEnds(cues, m.start_s, m.end_s);
    const start = clean?.start ?? Math.max(0, (first ?? m.start_s - lag) - 1.1);
    const end = clean?.end ?? lastEnd ?? (last ?? m.end_s - lag) + 1.2;
    const dur = Math.min(140, end - start);
    const burned = burnCues(
      clean ? cues.filter((c) => c.t < m.end_s - 0.02) : cues,
      m.start_s,
      m.end_s,
      lags ?? lag,
      start,
    );
    const res = await video(
      env,
      "/clip",
      {
        url: media,
        start_s: start,
        duration_s: dur,
        cues: burned,
        source: sourceName(s.source),
        ...(m.headline ? { title: m.headline } : {}),
        ...(clean ? { fade_s: end - m.end_s } : {}),
      },
      f,
    );
    if (!res.ok)
      return fail(`the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const mp4 = await res.arrayBuffer();
    const key = `clips/${id}.mp4`;
    await env.FILES.put(key, mp4, { httpMetadata: { contentType: "video/mp4" } });
    // The poster: on the speaker, with the name band up (posterAt).
    const frame = await video(
      env,
      "/clip/frame",
      { url: media, at_s: posterAt(start, dur) },
      f,
    ).catch(() => null);
    if (frame?.ok)
      await env.FILES.put(`clips/${id}.jpg`, await frame.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    await run(
      env.DB,
      `UPDATE clip_moments SET status = 'cut', cut_at = CURRENT_TIMESTAMP, public = ${PUBLIC_AT_CUT}, clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?, lag_s = ?,
       turns = ?, burn_cues = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [
        key,
        mp4.byteLength,
        start,
        start + dur,
        lag,
        JSON.stringify(await clipTurns(cues, m.start_s, m.end_s, f).catch(() => [])),
        JSON.stringify(burned),
        id,
      ],
    );
    // The vertical version for TikTok, Shorts and Reels; a failure here
    // leaves the clip itself cut and on the site.
    const v = await cutVertical(env, id, f).catch((e: Error) => ({ ok: false, line: e.message }));
    return {
      line: `Cut ${dur.toFixed(0)} seconds (captions moved ${lag.toFixed(1)} s).${v.ok ? " Vertical version made." : ` No vertical version: ${v.line}`}`,
      ok: true,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

async function readBack(env: Env, keys: XKeys, f: Fetch): Promise<string> {
  const rows = await all<{ id: string; x_id: string }>(
    env.DB,
    `SELECT id, x_id FROM clip_moments WHERE x_id IS NOT NULL AND x_id NOT LIKE 'buffer:%' AND day >= date('now', '-7 day')
     AND (x_checked_at IS NULL OR x_checked_at < datetime('now', '-20 hour'))`,
  );
  if (!rows.length) return "No posted clips to read back.";
  const got = await metrics(
    keys,
    rows.map((r) => r.x_id),
    f,
  );
  await spend(env, "x-read", 0.5);
  for (const r of rows) {
    const m = got.get(r.x_id);
    if (!m) continue;
    await run(
      env.DB,
      "UPDATE clip_moments SET x_views = ?, x_reposts = ?, x_replies = ?, x_likes = ?, x_checked_at = CURRENT_TIMESTAMP WHERE id = ?",
      [m.views, m.reposts, m.replies, m.likes, r.id],
    );
  }
  return `Read back ${got.size} posted clips from X.`;
}

export { PARLVU };

/** One stretch of a recording heard again, in English, its transcript lines
 *  replaced (2026-12-17: in CPAC's 3 November press conference in Antigua,
 *  Whisper ran Carney's French answer on hockey into the English question
 *  on Telesat and his answer, so the stored line read "… la guerre illég
 *  things, one, yes, and secondly …" and would have been burned in that
 *  way). Whisper large v3 turbo, told the language, hears it whole. */
export async function rehear(
  env: Env,
  sourceId: string,
  from: number,
  to: number,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; cues?: Cue[] }> {
  if (!(to > from) || to - from > 170)
    return { ok: false, line: "The stretch must be under 170 seconds, its end after its start." };
  const s = await sourceRow(env, sourceId, f);
  if (!s?.media_url || !s.cues_key) return { ok: false, line: "That recording has not been read." };
  const media =
    s.source === "cpac" && /vustreams\.com/.test(s.media_url)
      ? await cpacFloor(s.media_url, f).catch(() => s.media_url as string)
      : (floorStream(s.media_url) ?? s.media_url);
  const aud = await video(
    env,
    "/clip/audio",
    { url: media, start_s: from, duration_s: to - from },
    f,
  );
  if (!aud.ok) return { ok: false, line: `The audio could not be read (${aud.status}).` };
  const bytes = new Uint8Array(await aud.arrayBuffer());
  await spend(env, "whisper", whisperCents(bytes.length)).catch(() => {});
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const out = (await env.AI.run(
    "@cf/openai/whisper-large-v3-turbo" as never,
    { audio: btoa(bin), language: "en" } as never,
  )) as { segments?: Array<{ start?: number; end?: number; text?: string; words?: Word[] }> };
  const words: Word[] = [];
  for (const seg of out.segments ?? []) {
    if (seg.words?.length)
      for (const w of seg.words)
        words.push({ word: w.word, start: w.start + from, end: w.end + from });
    else if (seg.text?.trim() && seg.start !== undefined && seg.end !== undefined) {
      // No word times: spread the segment's words over its span.
      const ws = seg.text.trim().split(/\s+/);
      const step = (seg.end - seg.start) / ws.length;
      ws.forEach((w, i) =>
        words.push({
          word: w,
          start: from + (seg.start as number) + i * step,
          end: from + (seg.start as number) + (i + 1) * step,
        }),
      );
    }
  }
  if (!words.length) return { ok: false, line: "Whisper heard nothing there." };
  const fresh = wordsToCues(words);
  const old = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const kept = old.filter((c) => c.end <= from || c.t >= to);
  const cues = [...kept, ...fresh].sort((a, b) => a.t - b.t);
  await storeCues(env, sourceId, cues);
  return {
    ok: true,
    line: `Heard ${Math.round(to - from)} s again: ${fresh.length} lines replaced ${old.length - kept.length}.`,
    cues: fresh,
  };
}

/** The transcript with the lines between two times replaced by corrected ones
 *  (2026-12-22, the author's go-ahead: the Diab clips' burned captions read
 *  "SIPA" for CEPA and "Revesties" for Refugees). Null when a line falls
 *  outside the stretch, is empty, or ends before it starts. Pure. */
export function correctedCues(old: Cue[], from: number, to: number, lines: unknown): Cue[] | null {
  if (!(to > from) || !Array.isArray(lines) || !lines.length || lines.length > 200) return null;
  const fresh: Cue[] = [];
  for (const l of lines as Array<Partial<Cue>>) {
    const text = typeof l?.text === "string" ? l.text.trim().slice(0, 600) : "";
    if (!text || typeof l.t !== "number" || typeof l.end !== "number") return null;
    if (!(l.end > l.t) || l.t < from || l.end > to) return null;
    // The burner shows a line for six seconds at most, so a long one would
    // leave the rest of its sentence with no caption.
    if (l.end - l.t > 8) return null;
    fresh.push({ t: l.t, end: l.end, text });
  }
  const kept = old.filter((c) => c.t < from || c.t >= to);
  return [...kept, ...fresh].sort((a, b) => a.t - b.t);
}

/** Correct a recording's transcript by hand; cut the clip again to burn it. */
export async function correctCaptions(
  env: Env,
  sourceId: string,
  from: number,
  to: number,
  lines: unknown,
): Promise<{ ok: boolean; line: string }> {
  const s = await one<SourceRow>(env.DB, "SELECT * FROM clip_sources WHERE id = ?", [sourceId]);
  if (!s?.cues_key) return { ok: false, line: "That recording has not been read." };
  const old = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const cues = correctedCues(old, from, to, lines);
  if (!cues)
    return {
      ok: false,
      line: "The lines do not hold up: each needs t, end and text, eight seconds or less.",
    };
  await storeCues(env, sourceId, cues);
  return { ok: true, line: `${(lines as unknown[]).length} corrected lines kept.` };
}
