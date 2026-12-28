import { getSecret } from "../write/stored-key";
// Reading clips for the pages (2026-12-08): the public list at /clips, one
// clip's page, and Admin's day.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { montageNames } from "./montage";

export interface ClipRow {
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
  status: string;
  post: string | null;
  why: string | null;
  risk: string | null;
  context: string | null;
  lag_s: number | null;
  clip_key: string | null;
  clip_bytes: number | null;
  clip_start: number | null;
  clip_end: number | null;
  public: number;
  x_id: string | null;
  x_url: string | null;
  x_views: number | null;
  x_reposts: number | null;
  x_replies: number | null;
  x_likes: number | null;
  /** How it did on YouTube (2026-12-12), both channels together. */
  yt_views?: number | null;
  yt_likes?: number | null;
  yt_comments?: number | null;
  /** How it did through Buffer (2026-12-16), JSON by network (buffer-stats.ts). */
  net_stats?: string | null;
  error: string | null;
  updated_at: string | null;
  /** When the row was made, and when it was cut (SQLite UTC text). */
  created_at?: string | null;
  cut_at?: string | null;
  /** The page (migration 0077): a headline naming the subject, a dek, the
   *  background, what happens next, and the exchange as JSON turns. */
  headline?: string | null;
  dek?: string | null;
  background?: string | null;
  next?: string | null;
  turns?: string | null;
  /** The 1080×1920 version (migration 0078). */
  vertical_key?: string | null;
  /** How long the vertical file runs (migration 0131, short-fit.ts). */
  vertical_s?: number | null;
  burn_cues?: string | null;
  /** 'clip', or 'supercut' for a member's exchanges joined (migration 0079). */
  kind?: string | null;
  /** The running subject (2026-12-09), for grouping on the Videos page. */
  story?: string | null;
  /** The speaker's own line as a title (title-test.ts). */
  title_quote?: string | null;
  /** A receipt's cards (2026-12-09), as JSON: kicker, quote, who, seconds. */
  cards?: string | null;
  /** One of its session's one or two biggest moments (migration 0087). */
  lead?: number | null;
  /** Fit for short vertical video. */
  shorts_fit?: number | null;
  /** How worth posting it is, 1 to 10, and why (2026-12-09). */
  post_score?: number | null;
  post_why?: string | null;
  /** Timing points (0 to 2) and why, src/clips/timing.ts. */
  post_timing?: number | null;
  timing_why?: string | null;
  /** A planned cut's stretches (editor.ts), JSON. */
  segments?: string | null;
  youtube_manual_at?: string | null;
  /** Where the vertical went through Buffer: JSON [{service, name, id}]. */
  buffer_sent?: string | null;
  /** Substack Note (migration 0093): {"id","piece","at"} or {"failed"}. */
  substack_sent?: string | null;
  /** When it goes out on X (UTC ISO), or 'held' (migration 0081). */
  x_queue_at?: string | null;
  // from the source
  source: string;
  source_title: string;
  page_url: string | null;
  media_url?: string | null;
}

const SELECT = `SELECT m.*, s.source AS source, s.title AS source_title, s.page_url AS page_url, s.media_url AS media_url
  FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id`;

export async function publicClips(env: Env, limit = 150): Promise<ClipRow[]> {
  return all<ClipRow>(
    env.DB,
    `${SELECT} WHERE m.public = 1 AND m.clip_key IS NOT NULL ORDER BY m.day DESC, m.created_at DESC LIMIT ?`,
    [limit],
  ).catch(() => []);
}

/** Every clip on the site, newest first, without its words (2026-12-26): what
 *  the lists, the subjects and the stories read. */
const LIGHT =
  "id source_id day start_s end_s score status public clip_key clip_start clip_end vertical_key headline dek quote speaker party story kind related reasons cards post_score post_timing segments created_at cut_at"
    .split(" ")
    .map((c) => `m.${c}`)
    .join(", ");
export async function lightClips(env: Env): Promise<ClipRow[]> {
  return all<ClipRow>(
    env.DB,
    `SELECT ${LIGHT}, '' AS text, s.source AS source, s.title AS source_title, s.page_url AS page_url, s.media_url AS media_url
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE m.public = 1 AND m.clip_key IS NOT NULL ORDER BY m.day DESC, m.created_at DESC LIMIT 3000`,
  );
}

/** The clips on the site that hold every word looked for, in the headline, the
 *  words said, the people or the recording's name. instr, since D1 refuses a
 *  long LIKE. */
export async function clipsSaying(env: Env, q: string, limit = 60): Promise<string[]> {
  const words = q.toLowerCase().replace(/["“”]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const hay =
    "lower(COALESCE(m.headline,'') || ' ' || COALESCE(m.dek,'') || ' ' || COALESCE(m.speaker,'') || ' ' || COALESCE(m.story,'') || ' ' || s.title || ' ' || COALESCE(m.text,'') || ' ' || COALESCE(m.turns,''))";
  const rows = await all<{ id: string }>(
    env.DB,
    `SELECT m.id FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
      WHERE m.public = 1 AND m.clip_key IS NOT NULL${words.map(() => ` AND instr(${hay}, ?) > 0`).join("")}
      ORDER BY m.day DESC, m.created_at DESC LIMIT ?`,
    [...words, limit],
  ).catch(() => []);
  return rows.map((r) => r.id);
}

/** Cuts on the site from the last `days` days, for uploading by hand
 *  (2026-12-10): best first by quality plus timing, then newest. */
export async function uploadClips(env: Env, since: string): Promise<ClipRow[]> {
  return all<ClipRow>(
    env.DB,
    `${SELECT} WHERE m.public = 1 AND m.clip_key IS NOT NULL AND m.status = 'cut' AND m.day >= ?
     ORDER BY (COALESCE(m.post_score, 0) + COALESCE(m.post_timing, 0)) DESC, m.day DESC, m.created_at DESC
     LIMIT 200`,
    [since],
  ).catch(() => []);
}

export async function clipById(env: Env, id: string): Promise<ClipRow | null> {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  return one<ClipRow>(env.DB, `${SELECT} WHERE m.id = ?`, [id]).catch(() => null);
}

export interface AdminClips {
  today: string;
  chosen: ClipRow[];
  /** The editor's cuts not made yet, best first. */
  planned: ClipRow[];
  /** Queued for X, soonest first. */
  queue: ClipRow[];
  candidates: ClipRow[];
  sources: Array<{
    id: string;
    source: string;
    title: string;
    day: string;
    status: string;
    note: string | null;
  }>;
  spentToday: Array<{ what: string; cents: number }>;
  spentMonth: number;
  day: { day: string; moment_id: string | null; note: string | null; ranking: string } | null;
  week: Array<{ party: string | null; n: number }>;
  /** What happened today, whatever day it was recorded. */
  todayWork: TodayWork;
}

/** The day's work by when it happened (the lists below go by the day a
 *  recording was made, so a night's cutting of yesterday's Question Period
 *  sits under yesterday). */
/** What the day's round-up came to, kept so the Clips page can say it
 *  (2026-12-10: a round-up that made nothing had left no trace). */
export interface RoundupNote {
  day: string;
  made: boolean;
  /** The headline when made, else why not. */
  why: string;
}

export async function lastRoundup(env: Env): Promise<RoundupNote | null> {
  try {
    const { value } = await getSecret(env, "clips_roundup_last");
    return value ? (JSON.parse(value) as RoundupNote) : null;
  } catch {
    return null;
  }
}

export interface TodayWork {
  /** Recordings read, skipped or failed today. */
  read: Array<{ title: string; source: string; status: string; note: string | null }>;
  /** Recordings seen today and not read yet (not started, or waiting their turn). */
  waiting: number;
  /** Cuts made today, with the day each was recorded. */
  cut: Array<{ day: string; kind: string }>;
  /** Cuts planned today and not made yet. */
  planned: number;
  /** Whether a House Question Period was recorded today. */
  house: boolean;
  /** Today's who-said-what, once its evening pass has run. */
  roundup?: { made: boolean; why: string } | null;
}

/** Ottawa's midnight starting `day`, as SQLite's CURRENT_TIMESTAMP writes
 *  times ("2026-12-10 05:00:00", UTC). */
export function ottawaMidnightSql(day: string): string {
  for (const off of [5, 4]) {
    const d = new Date(Date.parse(`${day}T00:00:00Z`) + off * 3600_000);
    const clock = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Toronto",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).format(d);
    if (clock.startsWith(day) && /\b(00|24)\b/.test(clock.slice(10)))
      return d.toISOString().slice(0, 19).replace("T", " ");
  }
  return `${day} 05:00:00`;
}

export async function todayWork(env: Env, today: string): Promise<TodayWork> {
  const since = ottawaMidnightSql(today);
  const [read, waiting, cut, planned, house] = await Promise.all([
    all<TodayWork["read"][number]>(
      env.DB,
      `SELECT title, source, status, note FROM clip_sources
       WHERE read_at >= ? OR (status IN ('skipped', 'failed') AND seen_at >= ?)
       ORDER BY COALESCE(read_at, seen_at) DESC LIMIT 40`,
      [since, since],
    ),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM clip_sources WHERE status = 'seen' AND seen_at >= ?",
      [since],
    ),
    all<TodayWork["cut"][number]>(
      env.DB,
      `SELECT day, kind FROM clip_moments
       WHERE status = 'cut' AND COALESCE(cut_at, created_at) >= ? ORDER BY day DESC`,
      [since],
    ),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM clip_moments WHERE status IN ('planned', 'cutting') AND created_at >= ?",
      [since],
    ),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM clip_sources WHERE source = 'parlvu' AND title LIKE 'Question Period%' AND day = ?",
      [today],
    ),
  ]);
  const r = await lastRoundup(env);
  return {
    read,
    waiting: waiting?.n ?? 0,
    cut,
    planned: planned?.n ?? 0,
    house: (house?.n ?? 0) > 0,
    roundup: r && r.day === today ? { made: r.made, why: r.why } : null,
  };
}

export async function adminClips(env: Env, today: string): Promise<AdminClips> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - 86400_000).toISOString().slice(0, 10);
  const twoWeeks = new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86400_000)
    .toISOString()
    .slice(0, 10);
  const [chosen, planned, queue, candidates, sources, spentToday, month, day, week] =
    await Promise.all([
      all<ClipRow>(
        env.DB,
        // Every cut of the last two weeks (it had stopped at 60, so the page
        // showed two sittings' cuts while Videos listed 149; 2026-12-10).
        // A cut of an older recording counts by when it was cut (2026-12-19:
        // the 2023 Senate hearing's clips, cut that week, were not listed).
        `${SELECT} WHERE (m.status IN ('chosen','cut','failed','interpreted') OR m.x_id IS NOT NULL) AND (m.day >= ? OR COALESCE(m.cut_at, m.created_at) >= ?) ORDER BY m.day DESC, m.score DESC LIMIT 800`,
        [twoWeeks, twoWeeks],
      ),
      all<ClipRow>(
        env.DB,
        `${SELECT} WHERE m.status IN ('planned', 'cutting') ORDER BY m.day DESC, m.lead DESC, m.score DESC LIMIT 30`,
      ),
      all<ClipRow>(
        env.DB,
        `${SELECT} WHERE m.x_queue_at LIKE '20%' AND m.x_id IS NULL ORDER BY m.x_queue_at LIMIT 20`,
      ),
      all<ClipRow>(
        env.DB,
        `${SELECT} WHERE m.day >= ? AND m.status = 'found' ORDER BY m.score DESC LIMIT 25`,
        [since],
      ),
      all<AdminClips["sources"][number]>(
        env.DB,
        "SELECT id, source, title, day, status, note FROM clip_sources WHERE day >= ? ORDER BY day DESC, seen_at DESC LIMIT 60",
        [since],
      ),
      all<{ what: string; cents: number }>(
        env.DB,
        "SELECT what, SUM(cents) AS cents FROM clip_spend WHERE day = ? GROUP BY what",
        [today],
      ),
      one<{ c: number }>(
        env.DB,
        "SELECT COALESCE(SUM(cents),0) AS c FROM clip_spend WHERE day >= ?",
        [`${today.slice(0, 7)}-01`],
      ),
      one<AdminClips["day"] & object>(env.DB, "SELECT * FROM clip_days WHERE day = ?", [today]),
      all<{ party: string | null; n: number }>(
        env.DB,
        "SELECT party, COUNT(*) AS n FROM clip_moments WHERE status IN ('cut') AND day >= date('now','-7 day') GROUP BY party",
      ),
    ]).catch(() => [[], [], [], [], [], [], null, null, []] as const);
  return {
    today,
    chosen: chosen as ClipRow[],
    planned: planned as ClipRow[],
    queue: queue as ClipRow[],
    candidates: candidates as ClipRow[],
    sources: sources as AdminClips["sources"],
    spentToday: spentToday as AdminClips["spentToday"],
    spentMonth: (month as { c: number } | null)?.c ?? 0,
    day: (day as AdminClips["day"]) ?? null,
    week: week as AdminClips["week"],
    todayWork: await todayWork(env, today).catch(
      (): TodayWork => ({ read: [], waiting: 0, cut: [], planned: 0, house: false }),
    ),
  };
}

const COMMITTEES: Record<string, string> = {
  ACVA: "Veterans Affairs",
  AGRI: "Agriculture",
  CHPC: "Canadian Heritage",
  CIIT: "International Trade",
  CIMM: "Immigration",
  ENVI: "Environment",
  ETHI: "Ethics",
  FAAE: "Foreign Affairs",
  FEWO: "Status of Women",
  FINA: "Finance",
  FOPO: "Fisheries",
  HESA: "Health",
  HUMA: "Human Resources",
  INAN: "Indigenous and Northern Affairs",
  INDU: "Industry",
  JUST: "Justice",
  LANG: "Official Languages",
  NDDN: "National Defence",
  OGGO: "Government Operations",
  PACP: "Public Accounts",
  PROC: "Procedure and House Affairs",
  RNNR: "Natural Resources",
  SECU: "Public Safety",
  SRSR: "Science and Research",
  TRAN: "Transport",
};

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const dayWords = (d: string) =>
  `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

const SENATE_COMMITTEES: Record<string, string> = {
  AEFA: "Foreign Affairs and International Trade",
  AGFO: "Agriculture and Forestry",
  AOVS: "Audit and Oversight",
  APPA: "Indigenous Peoples",
  ARCT: "Arctic",
  BANC: "Banking, Commerce and the Economy",
  CIBA: "Internal Economy",
  CONF: "Ethics and Conflict of Interest",
  ENEV: "Energy, the Environment and Natural Resources",
  LCJC: "Legal and Constitutional Affairs",
  NFFN: "National Finance",
  OLLO: "Official Languages",
  POFO: "Fisheries and Oceans",
  RIDR: "Human Rights",
  RPRD: "Rules, Procedures and the Rights of Parliament",
  SECD: "National Security, Defence and Veterans Affairs",
  SOCI: "Social Affairs, Science and Technology",
  TRCM: "Transport and Communications",
  VEAC: "Veterans Affairs",
};

/** Where it was said, in words. */
export function setting(r: Pick<ClipRow, "source" | "source_title" | "reasons">): string {
  if (r.source === "kino") return "Kino Casino";
  if (r.source === "montage") return "several recordings";
  if (r.source === "own") return "Canopticon";
  if (r.source === "cpac") return r.source_title.replace(/\s+[–-]\s+\w+ \d{1,2}, \d{4}$/, "");
  if (r.source === "fed") return "the US Federal Reserve's press conference";
  if (r.source === "un") return "the UN Security Council";
  if (r.source === "dvids") return "the US Department of War";
  if (r.source === "unifeed") return "the United Nations";
  if (r.source === "eu") return "the European Commission";
  if (r.source === "nasa") return "NASA";
  if (r.source === "ussen") {
    const committee = /^([^:]+):/.exec(r.source_title)?.[1];
    return committee ? `the US Senate ${committee} committee` : "a US Senate hearing";
  }
  if (r.source === "pmo") return "the Prime Minister's channel";
  if (r.source === "wh") return "the White House";
  if (r.source === "state") return "the US Department of State";
  if (r.source === "boc") return "the Bank of Canada";
  if (r.source === "cbc") return "CBC News";
  if (r.source === "ctv") return "CTV News";
  if (r.source === "global") return "Global News";
  if (r.source === "senvu") {
    if (/^Senate sitting/i.test(r.source_title)) return "the Senate";
    const code = /^([A-Z]{4})\b/.exec(r.source_title)?.[1];
    return code && SENATE_COMMITTEES[code]
      ? `the Senate ${SENATE_COMMITTEES[code]} committee`
      : "a Senate committee";
  }
  if ((r.reasons ?? "").includes("Question Period") || /^Question Period/i.test(r.source_title))
    return "Question Period";
  if (/^HoC Sitting/i.test(r.source_title)) return "the House of Commons";
  const code = /^([A-Z]{4})\b/.exec(r.source_title)?.[1];
  return code && COMMITTEES[code] ? `the Commons ${COMMITTEES[code]} committee` : r.source_title;
}

/** A clip's title names who spoke, where and when. */
export function clipTitle(r: ClipRow): string {
  // A party in brackets belongs to the record, not the title.
  const who = (r.speaker ?? "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/^(?:the\s+)?(?:right\s+)?(?:hon\.?|honourable)\s+/i, "");
  const where = setting(r);
  return `${who ? `${who}, ` : ""}${where}, ${dayWords(r.day)}`.replace(/^the /, "The ");
}

/** The headline a page and a card carry: the written one, else who, where
 *  and when. */
export const clipHeadline = (r: ClipRow): string => r.headline?.trim() || clipTitle(r);

/** One speaker's part of the exchange, as stored at the cut. `name` is set
 *  by hand where the captions give only a role ("Minister of Industry"). */
export interface ClipTurn {
  speaker: string | null;
  party: string | null;
  text: string;
  name?: string | null;
}

export function turnsOf(r: Pick<ClipRow, "turns">): ClipTurn[] {
  try {
    const t = JSON.parse(r.turns || "[]") as ClipTurn[];
    return Array.isArray(t)
      ? t.filter((x) => x && typeof x.text === "string" && x.text.trim())
      : [];
  } catch {
    return [];
  }
}

/** A turn's speaker in two parts: the name, and what else is known (role,
 *  riding, party). "Pierre Poilievre (Battle River—Crowfoot)" gives the name
 *  and the riding; "Minister of Industry" with a name set by hand gives the
 *  name and the role. */
export function speakerParts(t: ClipTurn): { name: string; about: string } {
  const raw = (t.speaker ?? "").trim();
  const riding = /\(([^)]*)\)\s*$/.exec(raw)?.[1] ?? "";
  // Honorifics belong to the record, not the name a reader scans for.
  const bare = raw
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/^(?:the\s+)?(?:right\s+)?(?:hon\.?|honourable)\s+/i, "");
  // A role keeps its capitals whatever the captioner typed ("Government
  // house Leader").
  const titled = bare.replace(
    /\b(government|house|leader|minister|secretary|state|parliamentary|speaker)\b/gi,
    (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
  );
  const name = t.name?.trim() || titled || "Speaker not named in the captions";
  const role = t.name?.trim() && titled && titled !== t.name.trim() ? titled : "";
  return { name, about: [role, riding, t.party ?? ""].filter(Boolean).join(", ") };
}

/** Ottawa clock time the clip starts, from the recording's start clock in
 *  its file name (ParlVU only). */
/** When a clip begins, in seconds after midnight Ottawa time, from its
 *  recording's file name (ParlVU and Senate ParlVU only). */
export function startsAt(r: Pick<ClipRow, "media_url" | "clip_start" | "source">): number | null {
  if ((r.source !== "parlvu" && r.source !== "senvu") || !r.media_url || r.clip_start === null)
    return null;
  const m = /_(\d{2})-(\d{2})-(\d{2})_V[HL]\.mp4/.exec(decodeURIComponent(r.media_url));
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + r.clip_start;
}

/** Where a clip comes from, for the Videos page's filter: the House floor,
 *  the Senate floor, a committee of either, or CPAC. A cut joined across
 *  recordings belongs to every room it draws from. */
/** The House's own Question Period and sittings: the clipper's home ground.
 *  Everything else (the Senate, committees, the Fed, the UN, the Pentagon and
 *  any source added later) is held to a higher bar (2026-12-09, the author). */
export const isHouse = (source: string, title: string): boolean =>
  source === "parlvu" && /^(?:Question Period|HoC Sitting)/i.test(title);
/** SQL for "this row's recording is the House's", over clip_moments.source_id. */
export const HOUSE_SQL = `source_id IN (SELECT id FROM clip_sources WHERE source = 'parlvu' AND (title LIKE 'Question Period%' OR title LIKE 'HoC Sitting%'))`;

export type Room =
  | "house"
  | "senate"
  | "committees"
  | "cpac"
  | "fed"
  | "un"
  | "pentagon"
  | "eu"
  | "nasa"
  | "ussen"
  | "pmo"
  | "wh"
  | "state"
  | "boc"
  | "news"
  | "montages"
  | "kino";

const roomOfSource = (source: string, title: string): Room => {
  if (source === "kino") return "kino";
  if (source === "montage") return "montages";
  if (source === "cpac") return "cpac";
  if (source === "pmo") return "pmo";
  if (source === "wh") return "wh";
  if (source === "state") return "state";
  if (source === "boc") return "boc";
  if (source === "cbc" || source === "ctv" || source === "global") return "news";
  if (source === "fed") return "fed";
  if (source === "un" || source === "unifeed") return "un";
  if (source === "eu") return "eu";
  if (source === "nasa") return "nasa";
  if (source === "ussen") return "ussen";
  if (source === "dvids") return "pentagon";
  if (source === "senvu") return /^Senate sitting/i.test(title) ? "senate" : "committees";
  return /^(?:Question Period|HoC Sitting)/i.test(title) ? "house" : "committees";
};

/** Kino Casino's recordings (kino.ts): a stream ("kick:") or a stretch of
 *  one ("kicks:"). Its cuts go to the Kino channel only, so every other
 *  posting line and the Parliament passes leave them out. */
export const NOT_KINO = "source_id NOT LIKE 'kick%'";
export const KINO_ONLY = "source_id LIKE 'kick%'";

export function roomsOf(
  r: Pick<ClipRow, "source" | "source_title" | "segments" | "source_id">,
): Room[] {
  const rooms = new Set<Room>([roomOfSource(r.source, r.source_title)]);
  try {
    for (const g of JSON.parse(r.segments || "[]") as Array<{ source?: string }>) {
      if (!g.source || g.source === r.source_id) continue;
      // A joined stretch from the other chamber: its own room by prefix.
      rooms.add(
        g.source.startsWith("senvu:")
          ? "senate"
          : g.source.startsWith("fed:")
            ? "fed"
            : g.source.startsWith("eu:")
              ? "eu"
              : g.source.startsWith("nasa:")
                ? "nasa"
                : g.source.startsWith("ussen:")
                  ? "ussen"
                  : g.source.startsWith("un:") || g.source.startsWith("unifeed:")
                    ? "un"
                    : g.source.startsWith("dvids:")
                      ? "pentagon"
                      : "house",
      );
    }
  } catch {}
  return [...rooms];
}

/** YouTube Shorts and Instagram take a vertical of three minutes at most;
 *  TikTok takes longer ones (VERTICAL_MAX_S in watch.ts). */
export const SHORT_FORM_MAX_S = 180;

/** Verticals are made for cuts this long or shorter (2026-12-10: TikTok
 *  takes ten minutes, and the author's longer TikToks do well). */
export const VERTICAL_MAX_S = 600;
/** A post names CPAC when its video is CPAC's (the news-reporting terms the
 *  author chose for it: the source named on screen and in every post). */
export function credited(post: string, r: Pick<ClipRow, "source" | "segments">): string {
  // A montage names every outlet it draws on (montage.ts).
  if (r.source === "montage") {
    const names = montageNames(r).filter((n) => !post.includes(n));
    if (!names.length) return post;
    return `${post ? `${post}\n\n` : ""}Video: ${names.join(", ")}`;
  }
  // A cut joined across recordings credits CPAC when any part is CPAC's.
  const fromCpac = r.source === "cpac" || /"source":"cpac:/.test(r.segments ?? "");
  // YouTube sources (2026-12-11, ytsrc.ts) are named in every post too.
  const yt: Record<string, string> = {
    pmo: "Prime Minister of Canada",
    wh: "The White House",
    state: "U.S. Department of State",
    boc: "Bank of Canada",
    cbc: "CBC News",
    ctv: "CTV News",
    global: "Global News",
    kino: "Kino Casino",
  };
  const name = fromCpac ? "CPAC" : yt[r.source];
  if (!name || post.includes(name)) return post;
  return post ? `${post}\n\nVideo: ${name}` : `Video: ${name}`;
}

export function clockOf(r: Pick<ClipRow, "media_url" | "clip_start" | "source">): string | null {
  const s = startsAt(r);
  if (s === null) return null;
  const h = Math.floor(s / 3600) % 24;
  const min = Math.floor((s % 3600) / 60);
  return `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** A moment's place in its full recording, for the "watch the whole thing"
 *  link: ParlVU takes no time parameter, YouTube does. */
export function sourceLink(r: ClipRow): { href: string; label: string } | null {
  if (!r.page_url) return null;
  if (r.source === "cpac")
    return r.page_url.includes("cpac.ca")
      ? { href: r.page_url, label: "The full video on CPAC.ca" }
      : {
          href: `${r.page_url}&t=${Math.floor(r.start_s)}s`,
          label: "The full video on CPAC's YouTube channel",
        };
  if (r.source === "fed")
    return { href: r.page_url, label: "The full press conference on the Federal Reserve's site" };
  if (r.source === "un") return { href: r.page_url, label: "The full meeting on UN Web TV" };
  if (r.source === "dvids") return { href: r.page_url, label: "The full video on DVIDS" };
  if (r.source === "unifeed") return { href: r.page_url, label: "The full story on UNifeed" };
  if (r.source === "nasa") return { href: r.page_url, label: "The full video in NASA's library" };
  if (r.source === "ussen")
    return { href: r.page_url, label: "The full hearing on the committee's site" };
  if (r.source === "kino") return { href: r.page_url, label: "The full stream on Kick" };
  if (["pmo", "wh", "state", "boc", "cbc", "ctv", "global"].includes(r.source))
    return {
      href: `${r.page_url}&t=${Math.floor(r.start_s)}s`,
      label: "The full video on YouTube",
    };
  if (r.source === "eu")
    return { href: r.page_url, label: "The full video on the Commission's Audiovisual Service" };
  return {
    href: r.page_url,
    label:
      r.source === "senvu" ? "The full recording on Senate ParlVU" : "The full recording on ParlVU",
  };
}

/** When a row was cut, as a Date (cut_at, else created_at for rows made cut). */
export function cutMoment(r: Pick<ClipRow, "cut_at" | "created_at">): Date | null {
  const t = r.cut_at ?? r.created_at;
  if (!t) return null;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
