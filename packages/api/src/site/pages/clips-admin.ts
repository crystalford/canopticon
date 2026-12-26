// /admin/clips (2026-12-08, second pass: the author found one long page of
// cards with a trim box reading "start 0, end 0" hard to use). Two pages:
//
//  - the desk: autopilot (on or off, what goes out next and when), the day's
//    cuts ranked as short rows with where each stands (on the site, queued for
//    X, in Buffer), the planned cuts not made yet, then, folded, the moments
//    found by rule and the recordings read;
//  - a clip's own page, /admin/clips/<id>: both videos playing side by side,
//    the caption that goes with it everywhere, posting, trimming by buttons
//    ("start 2 s earlier"), the page a reader sees, and the words.

import { on } from "../../addons/state";
import { statsLines, statsOf, viewsWords } from "../../clips/buffer-stats";
import type { CommentaryRow } from "../../clips/commentary";
import {
  type AdminClips,
  type ClipRow,
  SHORT_FORM_MAX_S,
  type TodayWork,
  VERTICAL_MAX_S,
} from "../../clips/data";
import {
  clipHeadline,
  clipTitle,
  dayWords,
  setting,
  speakerParts,
  turnsOf,
} from "../../clips/data";
import {
  DRIP_NAMES,
  type DripNet,
  NEWS_EXTRA,
  PACE_BOUNDS,
  PACE_DEFAULTS,
  type Pace,
  type UpNext,
  gapWords,
} from "../../clips/drip";
import { KIND_WORDS, PLAN_MIN } from "../../clips/editor";
import { type FactCheck, ratingLine } from "../../clips/factcheck";
import { type Job, barShare, jobFor, jobView } from "../../clips/jobs";
import { MAIN_NAMES_DEFAULT, MAIN_QUALITY_MIN } from "../../clips/main-channel";
import type { Outlet } from "../../clips/outlets";
import { clockWords } from "../../clips/pipeline";
import {
  HELD,
  LEAD_MIN_SCORE,
  type LanePlace,
  MIN_POST_SCORE,
  X_MAX_S,
  X_VIA_BUFFER,
  type lineUp,
  networkName,
  type nextUp,
  ottawaDay,
  slotWords,
} from "../../clips/queue";
import { NETWORKS, type Network, fileFor, openNetworks } from "../../clips/social";
import { CLIP_SOURCES, type SourceKey, keyOfRecording } from "../../clips/source-registry";
import { wantsShort } from "../../clips/youtube";
import { COMMENTARY_CANDIDATES } from "../../clips/ytsrc";
import { esc, shell } from "../layout";
import { networkIcon } from "../network-icons";
import { adminFrame, adminHead } from "./admin-frame";
import { sourceMark } from "./clip-sources";
import type { PipelineParts } from "./clips-pipeline";
import { clipsFilter, clipsTabs } from "./clips-tabs";
import { commentaryRows } from "./commentary";
import { OPEN_AT_HASH, rowFold, rowGroup } from "./rows";

export interface ClipsAdminArgs {
  /** Each waiting cut's place in every network's line (drip.ts `linePlaces`). */
  places?: Map<string, Array<{ net: DripNet; place: number }>> | undefined;
  m: AdminClips;
  /** The list's order: the newest cuts first (default), or by the day recorded. */
  order?: "newest" | "day";
  /** Cuts made after this (ISO, the previous visit) are marked New. */
  seenBefore?: string | null;
  claude: boolean;
  apify: string | null;
  x: string | null;
  /** Buffer is connected (Settings). */
  buffer?: boolean;
  /** The YouTube channel connected for direct uploads (2026-12-11). */
  youtube?: string | null;
  /** The second YouTube channel, for the lower-scored clips (2026-12-12). */
  youtube2?: string | null;
  /** The Kino Casino channel (kino.ts). */
  youtube3?: string | null;
  /** More networks connected directly (clips/social.ts). */
  networks?: Partial<Record<Network, string>>;
  /** The story a clip was cut for. */
  story?: { slug: string; title: string } | null;
  /** Autopilot posts the best clips by itself. */
  autopilot?: boolean;
  /** What goes out next in each lane, and today's counts against the limits. */
  next?: Awaited<ReturnType<typeof nextUp>> | undefined;
  flash: { error?: string | undefined; done?: string | undefined };
  /** The commentaries recorded on this clip (a clip's own page). */
  commentary?: CommentaryRow[];
  /** Published fact-checks found for the clip (2026-12-17, clips/factcheck.ts). */
  factChecks?: { key: boolean; checks: FactCheck[]; looked: string | null };
  /** What people are watching on the clip's story (demand.ts), if measured. */
  demand?: { title: string; vph: number; points: number } | null;
  /** The Google search in Canada its words carry (trends.ts), if any. */
  search?: { term: string; rank: number; kind: "top" | "rising"; points: number } | null;
  /** What is running in the background (cutting, checks, planning). */
  jobs?: Job[];
  /** Each lane's line, in autopilot's order, with when each should go. */
  line?: Awaited<ReturnType<typeof lineUp>> | undefined;
  /** What the clipper is doing now (clips/pipeline.ts), drawn in parts. */
  pipeline?: PipelineParts | undefined;
  /** Every video network: how it is reached, today's posts, its ceiling. */
  outlets?: Outlet[];
  /** Each network's pace and bar (clips/drip.ts). */
  pace?: Record<DripNet, Pace> | undefined;
  /** Who the main YouTube channel takes (clips/main-channel.ts). */
  mainNames?: string[] | undefined;
  /** Each network's next post (clips/drip.ts `upNext`). */
  upNext?: UpNext[] | undefined;
  /** Substack's Notes (clips/substack.ts `substackNext`), when connected. */
  substack?:
    | {
        today: number;
        perDay: number;
        waiting: number;
        next: {
          id: string;
          headline: string | null;
          score: number | null;
          at: string | null;
        } | null;
      }
    | undefined;
  /** The week's count and the day's spend, drawn (shown in the Today fold). */
  stats?: string;
  /** The automatic edits and whether each is on (clips/edits-state.ts). */
  edits?: Array<{ key: string; name: string; what: string; on: boolean }>;
}

/** The automatic edits, each with its switch (2026-12-19): what the clipper
 *  assembles by itself, so it is visible and can be switched off. */
export function editsCard(edits: ClipsAdminArgs["edits"]): string {
  if (!edits?.length) return "";
  const on = edits.filter((e) => e.on).length;
  const rows = edits
    .map(
      (e) =>
        `<li class="ed-row"><div><strong>${esc(e.name)}</strong> <span class="adm-tag${e.on ? " ok" : ""}">${e.on ? "On" : "Off"}</span><p class="adm-k">${esc(e.what)}</p></div><form method="post" action="/op/admin/clips/edits/toggle"><input type="hidden" name="key" value="${esc(e.key)}"><input type="hidden" name="on" value="${e.on ? "0" : "1"}"><button class="sx-sw${e.on ? " on" : ""}" role="switch" aria-checked="${e.on}" aria-label="${esc(`${e.name}: ${e.on ? "on, switch off" : "off, switch on"}`)}"><i></i></button></form></li>`,
    )
    .join("");
  return `<details class="adm-card cq-fold" id="edits"><summary><h2>Automatic edits <span class="adm-k">${on} of ${edits.length} on</span></h2></summary><p class="adm-k">Videos the clipper puts together by itself from several stretches or recordings. Switched off, a check never starts one; what it already made stays.</p><ul class="ed-list">${rows}</ul></details>`;
}

/** When a clip in a lane goes, in words: "next, about 7:00 pm". */
function placeWords(p: LanePlace | undefined): string | null {
  if (!p) return null;
  const n =
    p.pos === 1 ? "next" : `${p.pos}${p.pos === 2 ? "nd" : p.pos === 3 ? "rd" : "th"} in line`;
  return p.at ? `${n}, about ${slotWords(p.at).replace(/^\S+ /, "")}` : `${n}, tomorrow or later`;
}

/** The posting score and what it rests on. */
function scoreLine(r: ClipRow): string {
  if (r.post_score == null) return "";
  const t = r.post_timing ?? 0;
  const total = r.post_score + t;
  return `<p class="cq-plan"><span class="cq-score${total < MIN_POST_SCORE ? " low" : ""}">${total} of 10</span>${t ? ` <span class="adm-k">(${r.post_score}, plus ${t} for timing)</span>` : ""}${r.post_why ? ` ${esc(r.post_why)}` : ""}${t && r.timing_why ? ` ${esc(r.timing_why)}` : ""}</p>`;
}

/** Where a cut is headed (2026-12-16, rewritten from the drip's own lines,
 *  the author having found a row giving a rule from before them): its place
 *  in each network's line, else the one reason autopilot leaves it. */
const ordinal = (n: number) =>
  n === 1
    ? "next"
    : `${n}${n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : n % 10 === 1 && n % 100 !== 11 ? "st" : "th"} in line`;
function headed(r: ClipRow, a: ClipsAdminArgs): string {
  if (!r.clip_key || r.status !== "cut") return "";
  const parts: string[] = [];
  const x = !r.x_id && !r.x_queue_at ? placeWords(a.line?.x.get(r.id)) : null;
  if (x) parts.push(`X ${x}`);
  const places = (a.places?.get(r.id) ?? []).sort((p, q) => p.place - q.place);
  if (places.length)
    parts.push(places.map((p) => `${DRIP_NAMES[p.net]} ${ordinal(p.place)}`).join(", "));
  let line = parts.length ? `Waiting: ${parts.join("; ")}.` : "";
  if (!line && !bufferOf(r).length && !r.x_id) {
    const total = (r.post_score ?? 0) + (r.post_timing ?? 0);
    const len = length(r);
    line = !r.public
      ? "Off the site, so autopilot leaves it."
      : !a.autopilot
        ? "Not posted yet."
        : r.post_score === null || r.post_score === undefined
          ? "Not scored, so autopilot leaves it. Post it by hand if you want it."
          : total < PLAN_MIN
            ? `Scored ${total}; autopilot posts ${PLAN_MIN} and up. Post it by hand if you want it.`
            : !r.vertical_key
              ? len !== null && len > VERTICAL_MAX_S
                ? "Too long for a vertical video."
                : "No vertical version yet (Make it on the clip's page)."
              : "Older than three days, or every network has had its fill of this story today.";
  }
  return `${scoreLine(r)}${line ? `<p class="cq-plan">${esc(line)}</p>` : ""}`;
}

const clockOf = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** A bar for a job on one clip; the page's script keeps it moving. */
function jobBar(j: Job): string {
  const v = jobView(j);
  const said =
    j.status === "queued"
      ? "Waiting to start, within a minute"
      : `${j.stage ?? "Working"}. ${clockOf(v.elapsed)} of about ${clockOf(v.expect)}`;
  return `<div class="jrow" data-job-for="${esc(j.target ?? "")}"><div class="jbar"><span style="width:${barShare(v)}%"></span></div><span class="job-n">${esc(said)}</span></div>`;
}

const list = (s: string | null | undefined): string[] => {
  try {
    return JSON.parse(s || "[]") as string[];
  } catch {
    return [];
  }
};

const mmss = (s: number) =>
  `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A length as a reader says it: "52 s", "4:50". */
const span = (sec: number) => {
  const n = Math.round(sec);
  return n < 90 ? `${n} s` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

/** How many stretches a cut joins. */
const stretches = (r: ClipRow): number => {
  try {
    const a = JSON.parse(r.segments || "[]") as unknown[];
    return Array.isArray(a) ? a.length : 0;
  } catch {
    return 0;
  }
};

const length = (r: ClipRow): number | null =>
  r.clip_start !== null && r.clip_end !== null ? r.clip_end - r.clip_start : null;

const plannedLength = (r: ClipRow): number => {
  try {
    const n = (JSON.parse(r.segments || "[]") as Array<{ from: number; to: number }>).reduce(
      (t, g) => t + (Number(g.to) - Number(g.from)),
      0,
    );
    return Number.isFinite(n) && n > 0 ? n : r.end_s - r.start_s;
  } catch {
    return r.end_s - r.start_s;
  }
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** The day's spending by what it paid for, in words (2026-12-09: Whisper
 *  and the container are estimated from Cloudflare's published rates; the
 *  container's is an upper figure for the time it worked). */
/** Said then, said now on a clip's Admin page (2026-12-10). */
/** Published fact-checks found for this clip, each to show or dismiss. Pure. */
export function factCheckCard(
  r: ClipRow,
  fc: { key: boolean; checks: FactCheck[]; looked: string | null } | undefined,
): string {
  if (!fc) return "";
  const hid = `<input type="hidden" name="id" value="${r.id}">`;
  const head =
    "<h2>Fact-checks by others</h2><p class=\"adm-q\">Fact-checks newsrooms have published on claims like these, from Google's Fact Check Tools. A match is a lead: read it before showing it. Only those you show appear on the clip's page.</p>";
  if (!fc.key)
    return `<section class="adm-card" id="fc">${head}<p class="adm-k">Connect it on <a href="/admin/settings#set-factcheck" class="ulink">Settings</a>.</p></section>`;
  const set = (k: FactCheck, to: string, label: string, cls = "ghost") =>
    `<form method="post" action="/op/admin/factcheck/set">${hid}<input type="hidden" name="url" value="${esc(k.url)}"><input type="hidden" name="to" value="${to}"><button type="submit" class="btn sm ${cls}">${label}</button></form>`;
  const list = fc.checks.length
    ? `<ul class="fc-l">${fc.checks
        .map(
          (k) =>
            `<li${k.status === "shown" ? ' class="on"' : ""}><p class="fc-q">"${esc(k.claim)}"${k.claimant ? ` <span>(${esc(k.claimant)})</span>` : ""}</p><p><a href="${esc(k.url)}" class="ulink" rel="noopener">${esc(ratingLine(k))}</a></p><p class="adm-k">${Math.round(k.overlap * 100)}% of the claim's words are in the clip.${k.status === "shown" ? " Shown on the clip's page." : ""}</p><div class="sh-btns">${k.status === "shown" ? set(k, "found", "Take it off the page") : set(k, "shown", "Show on the clip's page", "primary")}${set(k, "dismissed", "Dismiss")}</div></li>`,
        )
        .join("")}</ul>`
    : `<p class="adm-k">${fc.looked ? "None found when it was looked up." : "Not looked up yet: new clips are looked up at the next full check."}</p>`;
  return `<section class="adm-card" id="fc">${head}${list}<form method="post" action="/op/admin/factcheck/look">${hid}<button type="submit" class="btn sm">${fc.looked ? "Look again" : "Look it up now"}</button></form></section>`;
}

function thenNowForm(r: ClipRow): string {
  if (!r.clip_key || !["clip", "exchange", "thread", undefined, null].includes(r.kind)) return "";
  return `<p class="cl-p">Looks in Hansard (2016 on) for what the people in this clip said in Question Period before on the same subject. If one earlier answer plainly relates (a position changed, the same promise made, a contradiction), it is cut with this one: the earlier answer first under its date, then today's. If none does, nothing is made.</p><form method="post" action="/op/admin/clips/thennow"><input type="hidden" name="id" value="${esc(r.id)}"><button type="submit" class="btn primary">Find what they said before</button></form>`;
}

export function spendParts(rows: Array<{ what: string; cents: number }>): string {
  const groups: Array<[string, (w: string) => boolean]> = [
    ["Claude", (w) => w.startsWith("claude")],
    ["Whisper", (w) => w === "whisper"],
    ["cutting video, at most", (w) => w === "container"],
    ["Apify", (w) => w.startsWith("apify")],
    ["X", (w) => w.startsWith("x-")],
  ];
  const out: string[] = [];
  for (const [name, test] of groups) {
    const c = rows.filter((r) => test(r.what)).reduce((n, r) => n + r.cents, 0);
    if (c > 0) out.push(`${name} ${money(c)}`);
  }
  const rest = rows
    .filter((r) => !groups.some(([, t]) => t(r.what)))
    .reduce((n, r) => n + r.cents, 0);
  if (rest > 0) out.push(`other ${money(rest)}`);
  return out.join(", ");
}

const kindTag = (r: ClipRow) =>
  `<span class="adm-tag">${esc(KIND_WORDS[r.kind ?? "clip"] ?? "Clip")}</span>`;

/** Where the shorts went through Buffer. */
const bufferOf = (r: ClipRow): Array<{ service: string; name?: string; queued?: boolean }> => {
  try {
    return JSON.parse(r.buffer_sent || "[]") as Array<{ service: string; queued?: boolean }>;
  } catch {
    return [];
  }
};

const SERVICE: Record<string, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
};

/** Where a cut stands, as short tags: the site, X, the shorts. */
function standing(r: ClipRow): string {
  const tags: string[] = [];
  // A news outlet's cut goes out like any clip; it is marked as one worth
  // a commentary (ytsrc.ts).
  if (COMMENTARY_CANDIDATES.has(r.source))
    tags.push('<span class="adm-tag q">Commentary candidate</span>');
  if (r.status === "failed") tags.push('<span class="adm-tag bad">Cutting failed</span>');
  else if (r.status === "interpreted")
    tags.push('<span class="adm-tag bad">Set aside: spoken in French</span>');
  else if (r.clip_key)
    tags.push(
      r.public
        ? '<span class="adm-tag ok">On the site</span>'
        : '<span class="adm-tag">Off the site</span>',
    );
  if (r.x_id)
    tags.push(
      `<span class="adm-tag ok">On X${r.x_views != null ? `, ${r.x_views} views` : ""}</span>`,
    );
  else if (r.x_queue_at === HELD) tags.push('<span class="adm-tag">Held from X</span>');
  else if (r.x_queue_at)
    tags.push(`<span class="adm-tag q">X at ${esc(slotWords(r.x_queue_at))}</span>`);
  if (r.yt_views != null)
    tags.push(
      `<span class="adm-tag ok">${r.yt_views.toLocaleString("en-CA")} views on YouTube</span>`,
    );
  for (const w of viewsWords(statsOf(r.net_stats)))
    tags.push(`<span class="adm-tag ok">${esc(w)}</span>`);
  // X through Buffer shows as On X above (2026-12-21).
  const sent = bufferOf(r).filter((b) => !/^(twitter|x)$/i.test(b.service));
  if (sent.some((b) => b.service === "failed"))
    tags.push('<span class="adm-tag bad">Buffer failed</span>');
  else if (sent.length) {
    const names = [...new Set(sent.map((b) => SERVICE[b.service] ?? b.service))].join(", ");
    tags.push(
      `<span class="adm-tag ${sent.some((b) => b.queued) ? "q" : "ok"}">${sent.some((b) => b.queued) ? `In Buffer's schedule for ${esc(names)}` : `Sent to ${esc(names)}`}</span>`,
    );
  }
  return tags.join("");
}

const thumb = (r: ClipRow, cutting = false) =>
  r.clip_key
    ? `<img src="/clips/${r.id}.jpg?v=${encodeURIComponent(r.updated_at ?? "")}" alt="" loading="lazy">`
    : `<span>${cutting || r.status === "cutting" ? "Being cut" : r.status === "planned" ? "Not cut yet" : "No video"}</span>`;

/** Where a clip can go, one button per network with its logo (2026-12-12,
 *  the author: the sharing buttons needed the second YouTube channel, logos
 *  and order). Networks come in one fixed order; a network the clip has
 *  gone to shows as sent (a link when its address is known), one it cannot
 *  take (too long, no vertical) is left out, and one not connected is not
 *  shown. Each stands under the version it sends (2026-12-26, the author: "it
 *  needs to really say share the vertical"). The same strip is on the list and on a clip's page. */
type Chip = {
  id: string;
  label: string;
  /** "hand": the button hands over the video and caption to post by hand. */
  state: "sent" | "go" | "queued" | "hand";
  title: string;
  href?: string;
  action?: string;
  name?: string;
  value?: string;
  /** Which file it sends, or sent. */
  shape: Shape;
};
type Shape = "vertical" | "horizontal";

export function postChips(
  r: ClipRow,
  a: Omit<ClipsAdminArgs, "m">,
): { chips: Chip[]; vertical: boolean } {
  const len = length(r);
  const sentAll = bufferOf(r).filter((b) => b.service !== "failed") as Array<{
    service: string;
    id?: string;
    url?: string;
    queued?: boolean;
    short?: boolean;
    vertical?: boolean;
  }>;
  const sentOf = (n: string) => sentAll.find((b) => b.service === n);
  const viaBuffer = new Set((a.outlets ?? []).filter((o) => o.via === "Buffer").map((o) => o.id));
  const direct = a.networks ?? {};
  const open = new Set(r.public ? openNetworks(r, direct) : []);
  const long = len !== null && len > SHORT_FORM_MAX_S;
  const chips: Chip[] = [];
  let needsVertical = false;
  const add = (c: Chip) => chips.push(c);
  const name = (n: string) => NETWORKS.find((x) => x.id === n)?.name ?? networkName(n);

  // X takes the horizontal one.
  if (r.x_id)
    add({
      id: "x",
      shape: "horizontal",
      label: "X",
      state: "sent",
      title: `On X${r.x_views != null ? `, ${r.x_views} views` : ""}`,
      ...(r.x_url ? { href: r.x_url } : {}),
    });
  else if (r.x_queue_at && r.x_queue_at !== HELD)
    add({
      id: "x",
      shape: "horizontal",
      label: `X, ${slotWords(r.x_queue_at)}`,
      state: "queued",
      title: "Queued for X",
    });
  else if (a.x && r.public && (len === null || len <= X_MAX_S))
    add({
      id: "x",
      shape: "horizontal",
      label: "X",
      state: "go",
      title: "Post to X now",
      action: "/op/admin/clips/post",
    });

  // A network reached through Buffer, which takes the vertical.
  const buffered = (n: string) => {
    const was = sentOf(n);
    if (was)
      return add({
        id: n,
        shape: "vertical",
        label: name(n),
        state: was.queued ? "queued" : "sent",
        title: was.queued ? `In Buffer's schedule for ${name(n)}` : `Sent to ${name(n)}`,
      });
    if (!viaBuffer.has(n) || !r.public) return;
    if (!r.vertical_key) {
      needsVertical = true;
      return;
    }
    if (long && n !== "tiktok") return;
    const rest = a.outlets?.find((o) => o.id === n)?.resting;
    if (rest)
      return add({
        id: n,
        shape: "vertical",
        label: `Share to ${name(n)}`,
        state: "hand",
        title: `Buffer takes no posts until ${dayWords(ottawaDay(new Date(rest)))}: gives you the vertical video and copies the caption`,
        href: `/clips/${r.id}-v.mp4`,
      });
    add({
      id: n,
      shape: "vertical",
      label: name(n),
      state: "go",
      title: `Post the vertical to ${name(n)} now, through Buffer`,
      action: `/op/admin/clips/shorts-now?to=${n}`,
    });
  };
  // A YouTube channel connected directly.
  const tube = (n: "youtube" | "youtube2") => {
    const was = sentOf(n);
    const channel = n === "youtube2" ? a.youtube2 : a.youtube;
    const label = n === "youtube2" ? "YouTube 2nd" : "YouTube";
    if (was)
      return add({
        id: n,
        shape: was.vertical || was.short ? "vertical" : "horizontal",
        label: `${label}${was.short ? " Short" : ""}`,
        state: "sent",
        title: `On ${channel ?? "YouTube"}${r.yt_views != null ? `, ${r.yt_views.toLocaleString("en-CA")} views on YouTube` : ""}`,
        ...(was.id ? { href: `https://youtu.be/${was.id}` } : {}),
      });
    if (!channel || !r.public) return;
    // Both versions, each saying what it is (2026-12-26): the vertical is a
    // Short up to three minutes, made first when missing, and an ordinary
    // upload past that. The horizontal is always an ordinary video.
    const short = wantsShort(r);
    const send = (form: "short" | "video") => ({
      state: "go" as const,
      action: `/op/admin/clips/youtube/send?form=${form}`,
      ...(n === "youtube2" ? { name: "channel", value: "2" } : {}),
    });
    if (r.vertical_key || short)
      add({
        id: n,
        shape: "vertical",
        label: `${label}${short ? " Short" : ""}`,
        title: short
          ? `Upload the vertical to ${channel} as a Short${r.vertical_key ? "" : " (it is made first)"}`
          : `Upload the vertical to ${channel}. Over three minutes, so YouTube shows it as an ordinary video`,
        ...send("short"),
      });
    add({
      id: n,
      shape: "horizontal",
      label,
      title: `Upload the horizontal to ${channel} as an ordinary video`,
      ...send("video"),
    });
  };
  // A network connected directly (clips/social.ts).
  const social = (n: Network) => {
    const was = sentOf(n);
    const file = fileFor(n, r);
    const shape: Shape = file.ok && file.vertical ? "vertical" : "horizontal";
    if (was)
      return add({
        id: n,
        shape,
        label: name(n),
        state: "sent",
        title: `On ${name(n)}`,
        ...(was.url ? { href: was.url } : {}),
      });
    if (open.has(n))
      add({
        id: n,
        shape,
        label: name(n),
        state: "go",
        title: `Post the ${shape} to ${name(n)} now`,
        action: "/op/admin/clips/social/send",
        name: "net",
        value: n,
      });
  };

  // Kino Casino's clips (kino.ts) go to the Kino channel only.
  if (r.source === "kino") {
    const was = sentOf("youtube3");
    if (was)
      add({
        id: "youtube3",
        shape: r.vertical_key && wantsShort(r) ? "vertical" : "horizontal",
        label: "Kino channel",
        state: "sent",
        title: `On ${a.youtube3 ?? "the Kino Casino channel"}${r.yt_views != null ? `, ${r.yt_views.toLocaleString("en-CA")} views on YouTube` : ""}`,
        ...(was.id ? { href: `https://youtu.be/${was.id}` } : {}),
      });
    else if (a.youtube3 && r.public)
      add({
        id: "youtube3",
        shape: r.vertical_key && wantsShort(r) ? "vertical" : "horizontal",
        label: "Kino channel",
        state: "go",
        title: `Upload to ${a.youtube3}`,
        action: "/op/admin/clips/youtube/send",
        name: "channel",
        value: "3",
      });
    return { chips, vertical: false };
  }
  buffered("tiktok");
  if (a.youtube || sentOf("youtube")?.id) tube("youtube");
  else buffered("youtube");
  tube("youtube2");
  if (direct.instagram) social("instagram");
  else buffered("instagram");
  // Each network connected directly, else through Buffer when Buffer has it.
  for (const n of ["facebook", "threads", "bluesky", "mastodon", "linkedin"] as const)
    if (direct[n]) social(n);
    else buffered(n);
  return {
    chips,
    vertical: needsVertical && !r.vertical_key && (len === null || len <= VERTICAL_MAX_S),
  };
}

const SHAPE_ICON: Record<Shape, string> = {
  vertical:
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="4.5" y="1.5" width="7" height="13" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  horizontal:
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.5" y="4.5" width="13" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
};

/** One version's file, to any app at all: a phone's own share sheet with the
 *  caption copied, or a download on a computer (script.ts). */
const shareFile = (r: ClipRow, shape: Shape, cls = "pb-n pb-s", label = "Share or save") =>
  `<a class="${cls}" href="/clips/${r.id}${shape === "vertical" ? "-v" : ""}.mp4" download="canopticon-clip-${r.id}-${shape}.mp4" data-share-video data-share-text="${esc(r.post ?? r.quote ?? "")}" title="On a phone, opens its share menu with the ${shape} video. On a computer, downloads it. The caption is copied either way."><span data-share-label>${esc(label)}</span></a>`;

/** The strip itself: buttons inside the caller's form, the vertical's on one
 *  line and the horizontal's on another. */
export function chipStrip(r: ClipRow, a: Omit<ClipsAdminArgs, "m">): string {
  if (!on("social")) return "";
  const { chips, vertical } = postChips(r, a);
  const one = (c: Chip) => {
    const inner = `${networkIcon(c.id, 18)}<span>${esc(c.label)}</span>${c.state === "sent" ? '<span class="pb-ok" aria-label="sent">✓</span>' : ""}`;
    if (c.state === "go")
      return `<button type="submit" class="pb-n" formaction="${esc(c.action ?? "")}"${c.name ? ` name="${c.name}" value="${esc(c.value ?? "")}"` : ""} title="${esc(c.title)}">${inner}</button>`;
    if (c.state === "hand")
      return `<a class="pb-n" href="${esc(c.href ?? "")}" download="canopticon-clip-${r.id}-vertical.mp4" data-share-video data-share-text="${esc(r.post ?? r.quote ?? "")}" title="${esc(c.title)}">${networkIcon(c.id, 18)}<span data-share-label>${esc(c.label)}</span></a>`;
    const cls = `pb-n ${c.state === "sent" ? "done" : "q"}`;
    return c.href
      ? `<a class="${cls}" href="${esc(c.href)}" rel="noopener" target="_blank" title="${esc(c.title)}">${inner}</a>`
      : `<span class="${cls}" title="${esc(c.title)}">${inner}</span>`;
  };
  const xGo = chips.some((c) => c.id === "x" && c.state === "go");
  const xQueued = chips.some((c) => c.id === "x" && c.state === "queued");
  const len = length(r);
  const over = len !== null ? len - SHORT_FORM_MAX_S : 0;
  const line = (shape: Shape) => {
    const mine = chips.filter((c) => c.shape === shape).map(one);
    const file = shape === "vertical" ? r.vertical_key : r.clip_key;
    const extra =
      shape === "horizontal"
        ? `${xGo ? '<button type="submit" class="pb-a" formaction="/op/admin/clips/queue">Queue for X</button>' : ""}${xQueued ? '<button type="submit" class="pb-a" formaction="/op/admin/clips/hold">Hold X</button>' : ""}`
        : !r.vertical_key && (vertical || (r.clip_key && (len === null || len <= VERTICAL_MAX_S)))
          ? '<button type="submit" class="pb-a" formaction="/op/admin/clips/vertical">Make the vertical</button>'
          : "";
    if (!file && !mine.length && !extra) return "";
    const note =
      shape === "vertical" && r.vertical_key && over > 0
        ? `<span class="pb-note">Runs ${over < 60 ? `${over.toFixed(over < 10 ? 1 : 0)} seconds` : span(over)} past three minutes, so it cannot be a Short or go to Instagram.</span>`
        : "";
    return `<div class="pb"><span class="pb-k">${SHAPE_ICON[shape]}${shape === "vertical" ? "Vertical" : "Horizontal"}</span>${file ? shareFile(r, shape) : ""}${mine.join("")}${extra}${note}</div>`;
  };
  return `${line("vertical")}${line("horizontal")}`;
}

/** What "Post everywhere now" sends to each, in words. YouTube picks its own
 *  version: a Short up to three minutes, else the horizontal. */
function everywhere(r: ClipRow, a: Omit<ClipsAdminArgs, "m">): string {
  const go = postChips(r, a).chips.filter(
    (c) =>
      c.state === "go" &&
      c.id !== "x" &&
      c.id !== "youtube2" &&
      (c.id !== "youtube" || (c.shape === "vertical") === wantsShort(r)),
  );
  const of = (s: Shape) => go.filter((c) => c.shape === s).map((c) => c.label);
  return [
    of("vertical").length ? `the vertical to ${of("vertical").join(", ")}` : "",
    of("horizontal").length ? `the horizontal to ${of("horizontal").join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" and ");
}

/** Posting from the list (2026-12-10; logos 2026-12-12): the strip, each
 *  button coming back to the list at this row. */
export function postButtons(r: ClipRow, a: ClipsAdminArgs, job: boolean): string {
  if (job || r.status !== "cut" || !r.clip_key) return "";
  const strip = chipStrip(r, a);
  if (!strip) return "";
  return `<form method="post" class="cq-post"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="from" value="list">${strip}</form>`;
}

/** When a row was cut, as a Date (cut_at, else created_at for rows made cut). */
export function cutMoment(r: Pick<ClipRow, "cut_at" | "created_at">): Date | null {
  const t = r.cut_at ?? r.created_at;
  if (!t) return null;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Cut 4:12 am" (and the day recorded when it is another day), and New. */
function cutLine(r: ClipRow, a: ClipsAdminArgs, now = new Date()): string {
  if (r.status !== "cut" && !r.clip_key) return "";
  const at = cutMoment(r);
  if (!at) return "";
  const day = ottawaDay(at);
  const when = day === ottawaDay(now) ? clockWords(at) : `${dayWords(day)}, ${clockWords(at)}`;
  const recorded =
    r.day !== day ? `, recorded ${r.day === ottawaDay(now) ? "today" : dayWords(r.day)}` : "";
  const fresh =
    a.seenBefore && at.toISOString() > a.seenBefore ? '<span class="adm-tag new">New</span>' : "";
  return `${fresh}<span class="adm-k">Cut ${esc(when)}${esc(recorded)}</span>`;
}

/** A joined stretch's source by its recording's prefix (its title is not
 *  at hand; a House recording is taken as the House). */
const PREFIX_KEY: Record<string, SourceKey> = {
  parlvu: "house",
  senvu: "senate",
  cpac: "cpac",
  fed: "fed",
  eu: "eu",
  nasa: "nasa",
  ussen: "ussen",
  un: "un",
  unifeed: "unifeed",
  dvids: "pentagon",
};

/** Where a cut comes from, in short: the House, CPAC, CBC News… A committee
 *  is named by its committee. */
export function sourceLabel(
  key: SourceKey,
  r?: Pick<ClipRow, "source" | "source_title" | "reasons">,
): string {
  if (key === "house") return "House of Commons";
  if (key === "senate") return "Senate";
  if (key === "ussen") return "US Senate";
  if (key === "pentagon") return "Pentagon";
  if (key === "committees" && r) return setting(r).replace(/^the /, "");
  const s = CLIP_SOURCES.find((x) => x.key === key);
  return (s?.name ?? key).replace(/\s*\([^)]*\)$/, "");
}

/** The source of a cut, with its logo, and of every other recording a
 *  joined cut draws on (2026-12-13, the author: the rows did not say where
 *  a clip came from). */
export function sourceTags(r: ClipRow): string {
  const keys: SourceKey[] = [];
  const add = (k: SourceKey | undefined) => {
    if (k && !keys.includes(k)) keys.push(k);
  };
  add(keyOfRecording(r.source, r.source_title ?? ""));
  try {
    for (const g of JSON.parse(r.segments || "[]") as Array<{ source?: string }>)
      if (g.source && g.source !== r.source_id) add(PREFIX_KEY[g.source.split(":")[0] ?? ""]);
  } catch {}
  return keys
    .map((k) => {
      const s = CLIP_SOURCES.find((x) => x.key === k);
      const mark = s ? sourceMark(s, 18) : "";
      return `<span class="cq-src">${mark}${esc(sourceLabel(k, k === keys[0] ? r : undefined))}</span>`;
    })
    .join("");
}

function row(r: ClipRow, rank: number, a: ClipsAdminArgs): string {
  const jobs = a.jobs ?? [];
  const job = jobFor(jobs, r.id);
  const len = length(r);
  const n = stretches(r);
  const facts = [
    r.status === "planned" || r.status === "cutting"
      ? `about ${span(plannedLength(r))}`
      : len !== null
        ? span(len)
        : "",
    n > 1 ? `${n} stretches` : "",
    r.lead && (r.post_score ?? 0) >= LEAD_MIN_SCORE ? "lead: goes out first" : "",
    r.shorts_fit ? "fit for TikTok" : "",
  ].filter(Boolean);
  const href = `/admin/clips/${r.id}`;
  const side = job
    ? jobBar(job)
    : r.status === "cutting"
      ? `<span class="adm-k">Being cut now</span>`
      : r.status === "planned"
        ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/cut-planned">Cut it now</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form>`
        : r.status === "failed"
          ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/retry">Try again</button></form><a href="${href}" class="btn sm ghost">Open</a>`
          : `<a href="${href}" class="btn sm">Open</a>`;
  return `<li class="cq" id="c-${r.id}"><span class="cq-n">${rank}</span><a href="${href}" class="cq-t" tabindex="-1" aria-hidden="true">${thumb(r, !!job)}</a><div class="cq-m"><div class="cq-tags">${cutLine(r, a)}${sourceTags(r)}${kindTag(r)}<span class="adm-k">${esc(facts.join(", "))}</span>${standing(r)}</div><h3 class="cq-h"><a href="${href}">${esc(clipHeadline(r))}</a></h3>${r.post ? `<p class="cq-p">${esc(r.post)}</p>` : r.dek ? `<p class="cq-p">${esc(r.dek)}</p>` : ""}${headed(r, a)}${postButtons(r, a, !!job)}${r.status === "planned" && !job ? '<p class="cq-plan">Waiting to be cut. Each half-hourly check cuts the next three, best first.</p>' : ""}${r.error && r.status === "failed" ? `<p class="cq-p bad">${esc(r.error)}</p>` : ""}</div><div class="cq-s">${side}</div></li>`;
}

/** A time on the schedule: "8:00 pm" today, "Thu 7:00 am" another day. */
function whenWords(iso: string, now = new Date()): string {
  const w = slotWords(iso);
  return slotWords(now.toISOString()).slice(0, 3) === w.slice(0, 3) ? w.replace(/^\S+ /, "") : w;
}

/** The desk's top (2026-12-09, fourth pass): a status line, then each lane
 *  as a panel with today's posts against its limit and what goes out today,
 *  in order, with its time and score; the rest rolled into one line. The
 *  limits and how it works fold away at the foot. */
function autopilotCard(a: ClipsAdminArgs, now = new Date()): string {
  const on = !!a.autopilot;
  const toggle = `<form method="post" action="/op/admin/clips/autopilot"><input type="hidden" name="on" value="${on ? "0" : "1"}"><button type="submit" class="btn sm${on ? " ghost" : " primary"}">${on ? "Pause autopilot" : "Turn autopilot on"}</button></form>`;
  const n = a.next;
  // A time already past goes at the next half-hourly check.
  const nextCheck = new Date(Math.ceil(now.getTime() / 1_800_000) * 1_800_000).toISOString();
  type Slot = {
    id: string;
    headline: string;
    at: string | null;
    score: number | null;
    hand?: boolean;
  };
  const fromLine = (m: Map<string, LanePlace> | undefined): Slot[] =>
    [...(m?.entries() ?? [])]
      .sort((x, y) => x[1].pos - y[1].pos)
      .map(([id, p]) => ({
        id,
        headline: p.headline ?? "A clip",
        at: p.at,
        score: p.score ?? null,
      }));
  const hand: Slot[] = a.m.queue.map((r) => ({
    id: r.id,
    headline: clipHeadline(r),
    at: r.x_queue_at ? (r.x_queue_at < nextCheck ? nextCheck : r.x_queue_at) : null,
    score: r.post_score ?? null,
    hand: true,
  }));
  const byTime = (x: Slot, y: Slot) =>
    x.at === null ? (y.at === null ? 0 : 1) : y.at === null ? -1 : x.at.localeCompare(y.at);
  const outs = a.outlets ?? [];
  const live = outs.filter((o) => o.via && o.auto && o.id !== "substack");
  const pace = a.pace ?? PACE_DEFAULTS;
  const empty = (t: string) => `<p class="ap-empty">${t}</p>`;
  const xSlots = [...hand, ...(on ? fromLine(a.line?.x) : [])].sort(byTime);
  const xToday = n?.x.today ?? 0;
  // Up next (2026-12-14, the author: "why does it only have x and tiktok?"):
  // one row a network, in the posting strip's order, each with today's
  // count against its pace, how many wait for it, and its next clip and time.
  type UpRow = {
    net: string;
    name: string;
    today: number;
    perDay: number;
    /** The most this network posts today (its rhythm, clips/rhythm.ts). */
    dayCap: number;
    waiting: number;
    next: { id: string; headline: string | null; score: number | null; at: string | null } | null;
    hand?: boolean;
    /** Why autopilot is holding this network (the YouTube brake). */
    held?: string;
  };
  const ups: UpRow[] = (a.upNext ?? []).map((u) => ({
    net: u.net,
    name:
      u.net === "youtube2"
        ? (outs.find((o) => o.id === "youtube2")?.name ?? "YouTube, second")
        : DRIP_NAMES[u.net],
    today: u.today,
    perDay: u.pace.perDay,
    dayCap: u.dayCap ?? u.pace.perDay,
    waiting: u.waiting,
    next: u.next,
    ...(u.held ? { held: u.held } : {}),
  }));
  if (a.x) {
    const first = xSlots[0];
    ups.unshift({
      net: "x",
      name: "X",
      today: xToday,
      perDay: pace.x.perDay,
      dayCap: pace.x.perDay,
      waiting: xSlots.length,
      next: first
        ? { id: first.id, headline: first.headline, score: first.score, at: first.at }
        : null,
      ...(first?.hand ? { hand: true } : {}),
    });
  }
  if (a.substack)
    ups.push({
      net: "substack",
      name: "Substack Notes",
      today: a.substack.today,
      perDay: a.substack.perDay,
      dayCap: a.substack.perDay,
      waiting: a.substack.waiting,
      next: a.substack.next,
    });
  const when = (u: UpRow) =>
    u.held
      ? '<span class="un-at off">Held</span>'
      : !u.next
        ? "<span></span>"
        : !on && !u.hand
          ? '<span class="un-at off">Paused</span>'
          : u.perDay <= 0
            ? '<span class="un-at off">Off</span>'
            : u.next?.at
              ? `<time class="un-at" datetime="${esc(u.next.at)}">${esc(whenWords(u.next.at < nextCheck ? nextCheck : u.next.at, now))}</time>`
              : '<span class="un-at off">Tomorrow</span>';
  // One row a network: its name, then the clip with today's count (and why
  // it is held) under it, the score, the time, Hold. The count sits under the
  // headline so it wraps there instead of running past the card's edge.
  const counts = (u: UpRow) =>
    `${u.today} of ${u.dayCap} today${u.waiting > 1 ? `, ${u.waiting} waiting` : ""}`;
  const upRow = (u: UpRow) =>
    `<li class="un-row"><span class="un-net">${networkIcon(u.net, 20)}<b>${esc(u.name)}</b></span><div class="un-main">${
      u.next
        ? `<a href="/admin/clips/${u.next.id}" class="un-t">${esc(u.next.headline ?? "A clip")}</a>`
        : '<span class="un-t un-none">Nothing waiting it can take</span>'
    }<span class="un-n">${counts(u)}</span>${u.held ? `<span class="un-held">${esc(u.held)}</span>` : ""}</div>${
      u.next?.score == null
        ? "<span></span>"
        : `<span class="ap-sc" title="Posting score">${u.next.score}</span>`
    }${when(u)}${
      u.hand && u.next
        ? `<form method="post" action="/op/admin/clips/hold" class="un-hold"><input type="hidden" name="id" value="${u.next.id}"><button type="submit" class="btn sm ghost" title="You queued this one. Hold keeps it back.">Hold</button></form>`
        : "<span></span>"
    }</li>`;
  const moreHand = hand.slice(1);
  const upNextList = ups.length
    ? `<div class="un"><div class="ap-lh"><h3>Up next</h3><span class="adm-k">Each network posts at its own rhythm: one gap after its last post, yours by hand included. Today's news goes to the front of the line, never sooner. A clip leaves the line a day after it was cut. Times are estimates.</span></div><ol class="un-list">${ups.map(upRow).join("")}</ol>${
        moreHand.length
          ? `<p class="ap-more">You also queued for X: ${moreHand.map((h) => `<a href="/admin/clips/${h.id}" class="ulink">${esc(h.headline)}</a>`).join(", ")}.</p>`
          : ""
      }</div>`
    : `<div class="un">${empty('No network is connected. <a href="/admin/settings" class="ulink">Connect one in Settings</a>.')}</div>`;
  const tile = (o: Outlet) => {
    // A network connected directly is a switch here (2026-12-12).
    const state = !o.via
      ? '<a href="/admin/settings" class="ap-st off">Connect</a>'
      : o.toggle
        ? `<form method="post" action="/op/admin/social/${esc(o.id)}/auto"><input type="hidden" name="on" value="${o.auto ? "0" : "1"}"><input type="hidden" name="back" value="clips"><button type="submit" class="ap-st sw ${o.auto ? "on" : "hand"}" aria-pressed="${o.auto ? "true" : "false"}" title="${o.auto ? "Autopilot posts the day's clips here. Press to post here only by hand." : "Only by hand now. Press to let autopilot post the day's clips here."}">${o.auto ? "Autopilot" : "By hand"}</button></form>`
        : o.auto
          ? '<span class="ap-st on">Autopilot</span>'
          : '<span class="ap-st hand">By hand</span>';
    const full = o.limit !== null && o.today >= o.limit;
    const count = o.via
      ? `<span class="ap-nc${full ? " full" : ""}">${o.today}${o.limit !== null ? ` of ${o.limit}` : ""} today</span>`
      : "";
    const meter =
      o.via && o.limit
        ? `<span class="ap-track sm"><i style="width:${Math.min(100, Math.round((o.today / o.limit) * 100))}%"></i></span>`
        : "";
    return `<li class="ap-net${o.via ? "" : " dim"}">${networkIcon(o.id, 32)}<div class="ap-nm"><div class="ap-nn"><strong>${esc(o.name)}</strong>${state}</div>${o.via ? `<span class="ap-via">${o.via === "Buffer" ? "Through Buffer" : "Connected directly"}${o.account ? `, as ${esc(o.account)}` : ""}</span>` : ""}<p>${o.via ? esc(full ? "Done for today, its own limit" : o.rule) : "Not connected"}</p>${count || meter ? `<div class="ap-nr">${count}${meter}</div>` : ""}</div></li>`;
  };
  const connectedFirst = [...outs].sort((p, q) => Number(!!q.via) - Number(!!p.via));
  const nets = outs.length
    ? `<div class="ap-nets"><p class="adm-k"><a href="/admin/settings" class="ulink">Connect or switch networks in Settings</a></p><ul class="ap-ng">${connectedFirst.map(tile).join("")}</ul></div>`
    : "";
  // Each network's pace, editable (2026-12-13, the drip).
  const shown = new Set(outs.filter((o) => o.via && o.pace).map((o) => o.id as DripNet));
  if (a.x) shown.add("x");
  const gapChoices = [0, 30, 45, 60, 90, 120, 150, 180, 240, 320, 360, 480, 720, 960, 1440];
  const gapSelect = (n: DripNet) => {
    const now = pace[n].gapMin;
    const opts = [...new Set([...gapChoices, now])].sort((x, y) => x - y);
    return `<select name="${n}_gap" aria-label="${esc(DRIP_NAMES[n])}: time between posts">${opts
      .map(
        (m) =>
          `<option value="${m}"${m === now ? " selected" : ""}>${m === 0 ? "Off" : `Every ${gapWords(m)}`}</option>`,
      )
      .join("")}</select>`;
  };
  const paceRows = (Object.keys(DRIP_NAMES) as DripNet[])
    .filter((n) => shown.has(n))
    .map(
      (n) =>
        `<tr><th scope="row">${networkIcon(n, 18)} ${esc(DRIP_NAMES[n])}</th><td>${gapSelect(n)}</td><td class="ap-hrs"><input type="time" name="${n}_from" value="${esc(pace[n].from)}" step="1800" aria-label="${esc(DRIP_NAMES[n])}: first post from"> to <input type="time" name="${n}_until" value="${esc(pace[n].until)}" step="1800" aria-label="${esc(DRIP_NAMES[n])}: last post by"></td><td><input type="number" name="${n}_min" value="${pace[n].min}" min="${PACE_BOUNDS.score.min}" max="${PACE_BOUNDS.score.max}" aria-label="${esc(DRIP_NAMES[n])}: lowest score"></td><td class="ap-pg">${pace[n].perDay ? `at most ${pace[n].perDay} a day` : "off"}</td></tr>`,
    )
    .join("");
  const paceForm = paceRows
    ? `<form method="post" action="/op/admin/clips/pace" class="ap-pace" id="pace"><div class="ap-lh"><h3>How often</h3><span class="adm-k">Each network posts once per gap, inside its hours, counting posts you make by hand. A slow day leaves a slot empty; a busy day changes which clip goes, never how many. The news channels' own clips need ${NEWS_EXTRA} point more. Off turns a network off.</span></div><table class="tbl"><thead><tr><th scope="col">Network</th><th scope="col">Time between posts</th><th scope="col">Hours</th><th scope="col">Lowest score</th><th scope="col">In a day</th></tr></thead><tbody>${paceRows}</tbody></table><button type="submit" class="btn sm primary">Save</button></form>`
    : "";
  // The main YouTube channel's names (2026-12-16, main-channel.ts).
  const namesForm = shown.has("youtube")
    ? `<form method="post" action="/op/admin/clips/main-names" class="ap-pace" id="main-names"><div class="ap-lh"><h3>Who the main YouTube channel takes</h3><span class="adm-k">Only clips where one of these people speaks or is named in the headline, scored ${MAIN_QUALITY_MIN} or more on quality alone (timing points do not count). Everything else goes to the second channel as before. One name a line, or commas between.</span></div><textarea name="names" rows="5" class="st-text" aria-label="Names the main YouTube channel takes">${esc((a.mainNames ?? MAIN_NAMES_DEFAULT).join(", "))}</textarea><button type="submit" class="btn sm primary">Save the names</button></form>`
    : "";
  const how = `<ul class="ap-steps">
<li><strong>Finding.</strong> Every half hour from 7 am to 11 pm: Question Period, the Senate and committees, the US Senate, the Federal Reserve, the UN, the European Commission, the Pentagon, NASA, CPAC, the Prime Minister, the White House and the news channels.</li>
<li><strong>Choosing.</strong> Claude reads each recording, plans the cuts and scores each from 1 to 10 for how worth posting it is.</li>
<li><strong>Cutting.</strong> Three cuts each half hour, the day's biggest first.</li>
<li><strong>Posting.</strong> Each network has its own rhythm (the table above): the time between posts, its hours and the lowest score it takes. Nothing else decides when a clip goes out. At each half-hourly check, a network whose gap has passed since its last post (yours by hand included) takes the best clip waiting for it: today's leads first, then by score, today's news ahead at the same score. If nothing clears its score, the slot stays empty. A story gets two posts a day on a network, three while every outlet is on it, never two in a row, and a cut that repeats one already posted there is skipped. The main YouTube channel takes only the names listed under "Who the main YouTube channel takes"; the second channel takes what the main one does not. Each check reads every upload's views back, and the editor sees which clips were watched when it scores new ones. Substack gets up to three Notes a day. A clip leaves the line a day after it was cut.</li>
</ul>`;
  const perDay = live.reduce((n, o) => n + (o.pace?.perDay ?? 0), 0) + (a.x ? pace.x.perDay : 0);
  const sub = on
    ? `Posting to ${live.length + (a.x ? 1 : 0)} networks, each at its own rhythm, at most ${perDay} posts a day in all.`
    : "Paused. Nothing goes out unless you post it or queue it.";
  // One card for the top of the page (2026-12-13, the author: "very busy at
  // the top of clips page"): the state, the checks and today's count in two
  // lines, what goes out next, and everything else folded.
  const pl = a.pipeline;
  const t = a.m.todayWork ? todayParts(a.m.todayWork, a.m.today) : null;
  const stat = [pl ? pl.status : "", t ? `<b>Today:</b> ${esc(t.line)}` : ""]
    .filter(Boolean)
    .join(" ");
  const fold = (title: string, hint: string, inner: string, id = "") =>
    `<details class="ap-fold"${id ? ` id="${id}"` : ""}><summary><b>${title}</b>${hint ? ` <span class="adm-k">${hint}</span>` : ""}</summary><div class="ap-fb">${inner}</div></details>`;
  const folds = [
    pl ? fold("In the pipeline", esc(pl.summary), pl.body) : "",
    t || a.stats
      ? fold(
          "Today",
          "what was read and cut, and what it cost",
          `${t?.qp ? `<p>${t.qp}</p>` : ""}${t?.ru ?? ""}${t?.more ?? ""}${a.stats ?? ""}`,
        )
      : "",
    nets || paceForm
      ? fold(
          "Where clips go, and how often",
          "each network's posts a day and lowest score",
          `${nets}${paceForm}${namesForm}`,
          "nets",
        )
      : "",
    fold("How it works", "", how),
  ].join("");
  return `<section class="adm-card ap${on ? " on" : ""}"><div class="ap-h"><div class="ap-state"><span class="ap-dot" aria-hidden="true"></span><div><h2>Autopilot is ${on ? "on" : "paused"}</h2><p>${sub}</p></div></div><div class="ap-acts">${on ? `<a class="btn sm ghost" href="/admin/clips/library#find">Find a moment you saw</a>` : ""}${toggle}</div></div>
${on && stat ? `<p class="ap-stat">${stat}</p>` : ""}
${upNextList}
<div class="ap-folds">${folds}</div></section>`;
}

/** The clip's page, editable: what a reader sees around the video. */
function pageForm(r: ClipRow): string {
  const id = `p-${r.id}`;
  const roles = [
    ...new Set(
      turnsOf(r)
        .map((t) => t.speaker ?? "")
        .filter((s) => s && !s.includes("(")),
    ),
  ];
  const names = roles
    .map((role) => {
      const t = turnsOf(r).find((x) => x.speaker === role);
      return `${role} = ${t?.name ?? ""}`;
    })
    .join("\n");
  const who = turnsOf(r)
    .map((t) => speakerParts(t).name)
    .join(", ");
  return `<details class="sh-long"><summary>Edit the page</summary>
<form method="post" action="/op/admin/clips/page" class="sh-f"><input type="hidden" name="id" value="${r.id}">
<label for="${id}-h">Headline (names the subject, never a finding)</label><input id="${id}-h" name="headline" value="${esc(r.headline ?? "")}" maxlength="120" placeholder="${esc(clipTitle(r))}">
<label for="${id}-d">Under the headline</label><textarea id="${id}-d" name="dek" rows="2">${esc(r.dek ?? "")}</textarea>
<label for="${id}-b">Background (a blank line between paragraphs)</label><textarea id="${id}-b" name="background" rows="4">${esc(r.background ?? "")}</textarea>
<label for="${id}-n">What happens next</label><textarea id="${id}-n" name="next" rows="2">${esc(r.next ?? "")}</textarea>
${roles.length ? `<label for="${id}-s">Names for roles (role = name, one a line)</label><textarea id="${id}-s" name="names" rows="${roles.length}">${esc(names)}</textarea>` : ""}
<p class="ca-hint">Speakers on the page: ${esc(who || "none stored yet")}.</p>
<div class="sh-row"><button type="submit" class="btn sm">Save the page</button></div></form></details>`;
}

/** The first message of a workspace article about the clip. */
export function storySeed(r: ClipRow): string {
  return `A clip from ${clipTitle(r)} (${r.source_title}). The words, as captioned: "${r.text}"${r.context ? ` What the record shows: ${r.context}` : ""} Find what this moment is about, check its claims against the record, and show me the points before drafting.`.slice(
    0,
    3000,
  );
}

function candidateRow(r: ClipRow): string {
  return `<li class="cd"><div class="cd-main"><div class="cd-h"><strong>${esc(r.speaker?.replace(/\s*\([^)]*\)\s*$/, "") ?? "Speaker not named")}</strong>${r.party ? `<span class="adm-k">${esc(r.party)}</span>` : ""}<span class="adm-k">${esc(setting(r).replace(/^the /, "The "))}, ${mmss(r.start_s)}, about ${Math.round(r.end_s - r.start_s)} s</span></div><p class="cd-q">“${esc(r.quote ?? r.text.slice(0, 200))}”</p><p class="cd-why">${esc(list(r.reasons).join("; "))}</p></div><div class="cd-side"><span class="cd-score" title="Score by rule">${r.score.toFixed(1)}</span><form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/choose">Cut this one</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form></div></li>`;
}

/** The clipper's connections (Apify and X), each opened from its row on
 *  Accounts. */
export function clipConnections(a: Pick<ClipsAdminArgs, "apify" | "x">): {
  apify: string;
  x: string;
} {
  const apify = a.apify
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>Apify</strong> token ending ${esc(a.apify)}</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="apify_token"><button type="submit" class="btn sm ghost">Remove</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>Apify</strong> is not connected, so CPAC is skipped. <span class="ulink">Connect it</span></summary><p class="cl-p">In Apify, open <strong>Settings → API &amp; Integrations</strong> and copy your personal API token. CPAC transcripts cost about half a cent to two and a half cents a video, and video about $0.008 a minute; the clipper stops for the day at $1.</p><form method="post" action="/op/admin/clips/keys/apify" class="cl-keyform" autocomplete="off"><input name="token" type="text" placeholder="apify_api_…" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  const x = a.x
    ? a.x === X_VIA_BUFFER
      ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>X</strong> posts through Buffer's X channel</span></li>`
      : `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>X</strong> posts as <code>@${esc(a.x)}</code></span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="x_keys"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>X</strong> is not connected. <span class="ulink">Connect it</span></summary>
<ol class="cl-steps">
<li>At <strong>console.x.com</strong>, open your app. If it asks which environment, choose <strong>Production</strong>. The Consumer Key, Consumer Secret and Bearer Token it showed when you made the app are not used here.</li>
<li>In the app's settings, find <strong>User authentication settings</strong> and press <strong>Set up</strong> (or Edit). Choose app permissions <strong>Read and write</strong> and type of app <strong>Web App, Automated App or Bot</strong>. For the callback address enter <code>https://canopticon.com/op/admin/clips/x/callback</code>, and for the website <code>https://canopticon.com</code>. Save.</li>
<li>X then shows an <strong>OAuth 2.0 Client ID and Client Secret</strong> (later under <strong>Keys and tokens</strong>). Paste both below and press <strong>Connect X</strong>. X asks you to approve, then sends you back here.</li>
<li>Add a few dollars of credit in the console's billing. A post costs about 1.5 cents.</li>
</ol>
<form method="post" action="/op/admin/clips/x/start" class="cl-keyform" autocomplete="off"><input name="clientId" type="text" placeholder="OAuth 2.0 Client ID" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><input name="clientSecret" type="text" placeholder="OAuth 2.0 Client Secret" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect X</button></form></details></li>`;
  const ul = (li: string) => `<ul class="sh-accs">${li}</ul>`;
  return { apify: ul(apify), x: ul(x) };
}

/** Where a recording came from, for the Today card ("the Senate Banking committee"). */
function placeOf(r: TodayWork["read"][number]): string {
  return setting({ source: r.source, source_title: r.title, reasons: "" });
}

/** "the Senate, the UN Security Council (2) and NASA" */
function placesList(rows: TodayWork["read"]): string {
  const n = new Map<string, number>();
  for (const r of rows) n.set(placeOf(r), (n.get(placeOf(r)) ?? 0) + 1);
  const words = [...n].map(([p, k]) => (k > 1 ? `${p} (${k})` : p));
  return words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : (words[0] ?? "");
}

/** What happened today, whatever day it was recorded: the lists below go by
 *  the day a recording was made, so a night's cutting of yesterday's
 *  Question Period sits under yesterday (the author, 2026-12-10: "I find it
 *  hard to see what exactly was clipped today"). */
function todayParts(
  t: TodayWork,
  today: string,
): { line: string; qp: string; ru: string; more: string } {
  // A few numbers in tiles (2026-12-10, the author found the card a wall of
  // text); the lists behind them are folded underneath.
  const byDay = new Map<string, number>();
  for (const c of t.cut) byDay.set(c.day, (byDay.get(c.day) ?? 0) + 1);
  const recorded = [...byDay]
    .sort((x, y) => y[0].localeCompare(x[0]))
    .map(([d, k]) => `${k} recorded ${d === today ? "today" : `on ${dayWords(d)}`}`);
  const done = t.read.filter((r) => r.status === "read");
  const set = t.read.filter((r) => r.status !== "read");
  const more: string[] = [];
  // One sentence (2026-12-11, the author found the five tiles too much):
  // what was cut and what waits; the rest is folded under it.
  if (done.length || set.length || t.waiting)
    more.push(
      `<p>${done.length} ${done.length === 1 ? "recording" : "recordings"} read, ${set.length} set aside, ${t.waiting} seen and not read yet.</p>`,
    );
  if (recorded.length) more.push(`<p><b>Cuts made today:</b> ${esc(recorded.join(", "))}.</p>`);
  if (done.length) more.push(`<p><b>Read:</b> ${esc(placesList(done))}.</p>`);
  if (set.length) more.push(`<p><b>Set aside:</b> ${esc(placesList(set))}.</p>`);
  if (t.waiting)
    more.push(
      "<p>A sitting is posted when it ends, so recordings seen and not read yet are read at a later check.</p>",
    );
  const qp = t.house ? "" : '<span class="adm-k">No Question Period today.</span>';
  const ru = t.roundup
    ? `<p class="cq-ru"><b>Who said what today:</b> ${esc(t.roundup.made ? `made, "${t.roundup.why}"` : `nothing made. ${t.roundup.why}`)}</p>`
    : "";
  const line =
    t.cut.length || t.planned
      ? `${t.cut.length} ${t.cut.length === 1 ? "cut" : "cuts"} made, ${t.planned} waiting to be cut.`
      : "Nothing cut yet.";
  return { line, qp, ru, more: more.join("") };
}

export function todayCard(t: TodayWork, today: string): string {
  const { line, qp, ru, more } = todayParts(t, today);
  return `<section class="adm-card cq-today"><p class="cq-line"><b>Today, ${esc(dayWords(today))}:</b> ${esc(line)} ${qp}</p>${ru}${more ? `<details class="cq-more"><summary>What was read and cut</summary>${more}</details>` : ""}</section>`;
}

/** Newest first or by the day recorded (2026-12-12, the author: new cuts of
 *  older recordings sat under their recording's day, below a clip cut hours
 *  earlier, and he had to scan the page to find them). */
function orderSwitch(order: "newest" | "day"): string {
  const link = (o: "newest" | "day", label: string) =>
    o === order
      ? `<b aria-current="true">${label}</b>`
      : `<a href="/admin/clips${o === "day" ? "?order=day" : ""}" class="ulink">${label}</a>`;
  return `<p class="cq-order">${link("newest", "Newest cuts first")}<span aria-hidden="true">·</span>${link("day", "By the day recorded")}</p>`;
}

/** The cuts grouped by the Ottawa day they were cut, newest first; the cuts
 *  still waiting folded after today's. */
export function newestGroups(m: AdminClips, a: ClipsAdminArgs, now = new Date()): string {
  const cut = [...m.chosen].sort(
    (x, y) => (cutMoment(y)?.getTime() ?? 0) - (cutMoment(x)?.getTime() ?? 0),
  );
  const today = ottawaDay(now);
  const yesterday = ottawaDay(new Date(now.getTime() - 86400_000));
  const byDay = new Map<string, ClipRow[]>();
  for (const r of cut) {
    const at = cutMoment(r);
    const d = at ? ottawaDay(at) : r.day;
    byDay.set(d, [...(byDay.get(d) ?? []), r]);
  }
  const fresh = a.seenBefore
    ? cut.filter((r) => (cutMoment(r)?.toISOString() ?? "") > (a.seenBefore ?? "")).length
    : 0;
  const parts: string[] = [];
  [...byDay].forEach(([d, list], i) => {
    const name =
      d === today ? "Cut today" : d === yesterday ? "Cut yesterday" : `Cut ${dayWords(d)}`;
    const extra = i === 0 && fresh ? `, ${fresh} new since you last looked` : "";
    const label = `${esc(name)} <span class="adm-k">${list.length}${extra}</span>`;
    const body = `<ol class="cq-list">${list.map((r, k) => row(r, k + 1, a)).join("")}</ol>`;
    parts.push(
      i < 2
        ? `<section class="cq-day"><h2 class="adm-sec">${label}</h2>${body}</section>`
        : `<details class="cq-day"><summary class="adm-sec">${label}</summary>${body}</details>`,
    );
    if (i === 0 && m.planned.length) parts.push(waitingGroup(m.planned, a));
  });
  if (!byDay.size && m.planned.length) parts.push(waitingGroup(m.planned, a));
  return parts.join("");
}

function waitingGroup(planned: ClipRow[], a: ClipsAdminArgs): string {
  const list = [...planned].sort((x, y) => y.score - x.score);
  return `<details class="cq-day"><summary class="adm-sec">Waiting to be cut <span class="adm-k">${list.length}</span></summary><ol class="cq-list">${list.map((r, k) => row(r, k + 1, a)).join("")}</ol></details>`;
}

/** Where things stand while he posts by hand (2026-12-22): the last and next
 *  check and today's cuts in one line, and the way to a moment he saw. */
function handLine(a: ClipsAdminArgs): string {
  if (!on("social")) return "";
  const today = a.m.todayWork ? todayParts(a.m.todayWork, a.m.today) : null;
  const stat = [
    a.pipeline ? a.pipeline.status : "",
    today ? `<b>Today:</b> ${esc(today.line)}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `<section class="adm-card cq-hand" aria-label="Where things stand"><div class="cq-hand-t"><p><b>You are posting by hand.</b> Each cut has a button for every network it can go to.</p>${stat ? `<p class="cq-hand-s">${stat}</p>` : ""}</div><a href="/admin/clips/library#find" class="btn sm">Find a moment you saw</a></section>`;
}

export function renderClipsAdmin(a: ClipsAdminArgs): string {
  const { m } = a;
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const spent = m.spentToday.reduce((s, x) => s + x.cents, 0);
  const cut = m.week.reduce((n, w) => n + w.n, 0);
  const parts = spendParts(m.spentToday);
  const stats = `<p class="cq-sum">${cut} cut this week. Spent ${money(spent)} today${parts ? ` (${esc(parts)})` : ""}, ${money(m.spentMonth)} this month.</p>`;
  // The day's cuts and planned cuts, best first, a group a day.
  const rows = [...m.planned, ...m.chosen];
  const days = [...new Set(rows.map((r) => r.day))].sort().reverse();
  const groups =
    a.order !== "day"
      ? newestGroups(m, a)
      : days
          .map((d, i) => {
            const inDay = rows
              .filter((r) => r.day === d)
              .sort(
                (x, y) =>
                  (x.status === "planned" ? 1 : 0) - (y.status === "planned" ? 1 : 0) ||
                  y.score - x.score,
              );
            const cutN = inDay.filter((r) => r.clip_key).length;
            const body = `<ol class="cq-list">${inDay.map((r, k) => row(r, k + 1, a)).join("")}</ol>`;
            const label = `${esc(dayWords(d))} <span class="adm-k">${cutN} cut${inDay.length > cutN ? `, ${inDay.length - cutN} not yet` : ""}</span>`;
            return i < 2
              ? `<section class="cq-day"><h2 class="adm-sec">${label}</h2>${body}</section>`
              : `<details class="cq-day"><summary class="adm-sec">${label}</summary>${body}</details>`;
          })
          .join("");
  const sources = m.sources.length
    ? `<ul class="cd-src">${m.sources
        .map(
          (s) =>
            `<li><span>${esc(s.title)}</span><span class="adm-k">${esc(s.source === "parlvu" ? "ParlVU" : s.source === "senvu" ? "Senate ParlVU" : "CPAC")}, ${esc(s.day)}</span><span class="adm-tag${s.status === "read" ? " ok" : s.status === "failed" ? " bad" : ""}">${esc(s.status)}</span></li>`,
        )
        .join("")}</ul>`
    : '<p class="adm-q">None since yesterday.</p>';
  const cuts = `${clipsFilter("all")}
${orderSwitch(a.order ?? "newest")}
${groups || '<section class="adm-card"><p class="adm-q">Nothing cut yet.</p></section>'}`;
  const auto = `${on("social") ? autopilotCard({ ...a, stats }) : stats}
${editsCard(a.edits)}`;
  // Posting by hand (2026-12-22): with autopilot off, the cuts are what the
  // page is for, so they come first, under one line saying where things
  // stand; the autopilot card and its settings follow the list. With
  // autopilot on, its schedule leads as before.
  const body = `${adminHead("Clips", "Claude reads each Question Period, each Senate sitting, the committees a rule picks out and the other sources, and cuts what is worth watching. It looks for new videos every half hour on its own.")}${clipsTabs("clips")}${note}
${a.autopilot ? `${auto}\n${cuts}` : `${handLine(a)}\n${cuts}\n${auto}`}
<details class="adm-card cq-fold"><summary><h2>Behind the scenes</h2></summary>
<form method="post" action="/op/admin/clips/check" class="cq-replan"><button type="submit" class="btn sm">Look for new videos now</button><span class="adm-k">Autopilot looks every half hour; this looks right away, at Parliament, CPAC and the other sources.</span></form>
<h3 class="cq-sub">Recordings read since yesterday <span class="adm-k">${m.sources.length}</span></h3>${sources}
<form method="post" action="/op/admin/clips/plan" class="cq-replan"><button type="submit" class="btn sm">Plan the latest Question Period again</button><span class="adm-k">Claude reads it again and replans the cuts not made yet.</span></form>
<h3 class="cq-sub">Moments found by rule <span class="adm-k">${m.candidates.length}</span></h3><p class="adm-k">The older way of finding clips, by rules alone. Cut one if Claude's plan missed it.</p>${m.candidates.length ? `<ol class="cd-list">${m.candidates.map(candidateRow).join("")}</ol>` : '<p class="adm-q">None since yesterday.</p>'}</details>`;
  return shell({
    title: "Clips",
    description: "The clipper's desk.",
    path: "/admin/clips",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}

const NET_NAMES: Record<string, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
  twitter: "X",
  x: "X",
  threads: "Threads",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  substack: "Substack",
};

/** Both shapes in one player (2026-12-26): the tall one had been in a closed
 *  row further down, so a clip that had one looked as if it did not. The
 *  switch works without a script; the script only stops the one put away. */
function player(r: ClipRow, v: string): string {
  const wide = `<video class="cqd-wide" controls playsinline preload="metadata" poster="/clips/${r.id}.jpg?v=${v}" src="/clips/${r.id}.mp4?v=${v}"></video>`;
  if (!r.vertical_key) return wide;
  return `<div class="shp"><input type="radio" name="shape" id="shape-w" class="vh" checked><input type="radio" name="shape" id="shape-t" class="vh"><div class="shp-s"><label for="shape-w">Horizontal</label><label for="shape-t">Vertical</label></div>${wide}<div class="shp-t"><video class="cqd-tall" controls playsinline preload="none" poster="/clips/${r.id}.jpg?v=${v}" src="/clips/${r.id}-v.mp4?v=${v}"></video></div></div><script>document.querySelectorAll('.shp input').forEach(function(i){i.addEventListener('change',function(){document.querySelectorAll('.shp video').forEach(function(x){x.pause()})})});</script>`;
}

/** One clip's own page in Admin. */
export function renderClipAdmin(r: ClipRow, a: Omit<ClipsAdminArgs, "m">): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const v = encodeURIComponent(r.updated_at ?? "");
  const len = length(r);
  const n = stretches(r);
  const back = `<input type="hidden" name="back" value="/admin/clips/${r.id}">`;
  const hid = `<input type="hidden" name="id" value="${r.id}">${back}`;
  const job = jobFor(a.jobs ?? [], r.id);
  const working = job
    ? `<div class="cc-novid cc-job"><strong>${job.kind === "vertical" ? "Making the vertical version" : r.clip_key ? "Cutting it again" : "Being cut"}</strong>${jobBar(job)}<p class="adm-k">You can leave this page. It shows here when it is done.</p></div>`
    : "";
  const videos =
    working && (!r.clip_key || job?.kind !== "vertical")
      ? working
      : r.clip_key
        ? player(r, v)
        : `<div class="cc-novid">${r.status === "planned" ? `Not cut yet <form method="post" action="/op/admin/clips/cut-planned">${hid}<button type="submit" class="btn sm">Cut it now</button></form>` : r.status === "failed" ? `Cutting failed${r.error ? `: ${esc(r.error)}` : ""} <form method="post" action="/op/admin/clips/retry">${hid}<button type="submit" class="btn sm">Try again</button></form>` : "No video"}</div>`;
  const caption = r.post ?? r.quote ?? "";
  const okSent = bufferOf(r).filter((b) => b.service !== "failed");
  const failed = bufferOf(r).find((b) => b.service === "failed");
  // Where it goes (2026-12-12): the list's strip, plus one button for every
  // network at once while it has gone nowhere.
  const all = r.public && !okSent.length && !r.x_id ? everywhere(r, a) : "";
  const strip = !r.clip_key
    ? ""
    : `${r.public ? "" : '<p class="adm-k">Put it on the site to post it from here. You can share or save either video now.</p>'}${chipStrip(r, a)}${failed ? `<p class="cq-p bad">${esc(failed.name ?? "Buffer failed")}</p>` : ""}${
        all
          ? `<div class="cc-acts"><button type="submit" class="btn sm" formaction="/op/admin/clips/shorts-now">Post everywhere now</button><span class="adm-k">Sends ${esc(all)}.</span></div>`
          : ""
      }${(() => {
        const rest = a.outlets?.find((o) => o.id === "tiktok")?.resting;
        return rest && r.vertical_key && !okSent.some((b) => b.service === "tiktok")
          ? `<p class="adm-k">Buffer's monthly allowance is used up until ${esc(dayWords(ottawaDay(new Date(rest))))}. Until then Share to TikTok hands you the vertical video and copies the caption, and you post it in TikTok.</p>`
          : "";
      })()}${len !== null && len > X_MAX_S ? '<p class="adm-k">X is not offered: the clip is longer than 2:20, the most it takes from an ordinary account.</p>' : ""}${r.x_views != null ? `<p class="adm-k">On X: ${r.x_views} views, ${r.x_reposts ?? 0} reposts, ${r.x_replies ?? 0} replies, ${r.x_likes ?? 0} likes.</p>` : ""}${r.yt_views != null ? `<p class="adm-k">On YouTube: ${r.yt_views.toLocaleString("en-CA")} views, ${r.yt_likes ?? 0} likes, ${r.yt_comments ?? 0} comments.</p>` : ""}${statsLines(
        statsOf(r.net_stats),
      )
        .map((l) => `<p class="adm-k">${esc(l)}</p>`)
        .join("")}`;
  let sub: { at?: string | null; piece?: string; failed?: string } | null = null;
  try {
    sub = r.substack_sent ? JSON.parse(r.substack_sent) : null;
  } catch {}
  const hasPiece = /\/articles\//.test(r.related ?? "");
  const substackLine = sub?.at
    ? `<span class="adm-tag ok">Posted as a Note${sub.piece ? `, with the top of /articles/${esc(sub.piece)}` : ""}</span>`
    : !r.clip_key || !r.public
      ? '<span class="adm-k">Put it on the site first.</span>'
      : !hasPiece
        ? '<span class="adm-k">No published piece is linked, so there is nothing to read behind it. Link one under The page.</span>'
        : !a.buffer
          ? '<a href="/admin/settings" class="ulink">Connect Buffer</a>'
          : `${sub?.failed ? `<span class="adm-tag bad">${esc(sub.failed)}</span>` : ""}<button type="submit" class="btn sm" formaction="/op/admin/clips/substack">Post as a Note now</button>`;
  const notes = [
    [
      "Posting score",
      r.post_score != null
        ? `${r.post_score + (r.post_timing ?? 0)} of 10.${r.post_why ? ` ${r.post_why}` : ""}${r.timing_why ? ` Timing: ${r.timing_why}${r.post_timing ? ` (plus ${r.post_timing})` : ""}` : ""}${r.post_score + (r.post_timing ?? 0) < MIN_POST_SCORE ? " Under 5, so autopilot leaves it; post it by hand if you want it out." : ""}`
        : null,
    ],
    [
      "What people are watching on its story",
      a.demand
        ? `${a.demand.title}: ${a.demand.vph.toLocaleString("en-CA")} views an hour on YouTube in Canada. The new ranking being tested would give it ${a.demand.points} more point${a.demand.points === 1 ? "" : "s"}; for now that does not change the order.`
        : null,
    ],
    [
      "What Canadians are searching",
      a.search
        ? `“${a.search.term}” is number ${a.search.rank} in Google's ${a.search.kind} searches in Canada, The new ranking being tested would give it ${a.search.points} more point${a.search.points === 1 ? "" : "s"} (the larger of this and its story's YouTube points); for now that does not change the order.`
        : null,
    ],
    ["Why it was cut", r.why],
    ["Could mislead if", r.risk],
    ["What the record shows", r.context],
  ]
    .filter(([, t]) => t && !/^none\.?$/i.test(t))
    .map(
      ([k, t]) =>
        `<div class="cc-note"><div class="cc-note-k">${esc(k ?? "")}</div><p>${esc(t ?? "")}</p></div>`,
    )
    .join("");
  const words = turnsOf(r).length
    ? `<ol class="cqd-ex">${turnsOf(r)
        .map((t) => {
          const p = speakerParts(t);
          return `<li><div class="cqd-who"><strong>${esc(p.name)}</strong>${p.about ? ` <span class="adm-k">${esc(p.about)}</span>` : ""}</div><p>${esc(t.text)}</p></li>`;
        })
        .join("")}</ol>`
    : `<p class="ca-p">${esc(r.text)}</p>`;
  const facts = [
    KIND_WORDS[r.kind ?? "clip"] ?? "Clip",
    dayWords(r.day),
    len !== null ? span(len) : r.status === "planned" ? `about ${span(plannedLength(r))}` : "",
    n > 1 ? `${n} stretches` : "",
    setting(r).replace(/^the /, "The "),
  ].filter(Boolean);
  // No tall version yet: being made, or a button to make it. One that is
  // made plays in the player above.
  const making = job?.kind === "vertical";
  const tooLong = len !== null && len > VERTICAL_MAX_S;
  const tall =
    r.clip_key && (!r.vertical_key || making)
      ? rowFold(
          {
            id: "tall",
            title: "The vertical",
            about: making
              ? "Being made"
              : tooLong
                ? "None: the clip is longer than ten minutes"
                : "Not made",
          },
          making && job
            ? jobBar(job)
            : tooLong
              ? '<p class="cl-p">The networks that take a vertical video stop at ten minutes.</p>'
              : `<p class="cl-p">Making it takes a few minutes and shows its progress here.</p><form method="post" action="/op/admin/clips/vertical">${hid}<button type="submit" class="btn primary">Make it</button></form>`,
          making,
        )
      : "";
  // What he does most comes first (2026-12-25): the video, the two files and
  // sending it out. The rest opens from a row.
  const went = [
    ...(r.x_id ? ["X"] : []),
    ...okSent.map((b) => NET_NAMES[b.service ?? ""] ?? b.service ?? ""),
  ].filter((x, k, all) => x && all.indexOf(x) === k);
  const dl = r.clip_key
    ? `<div class="cqd-go"><a href="#send" class="btn primary">Send it out</a>${
        r.vertical_key ? shareFile(r, "vertical", "btn", "Share the vertical") : ""
      }${shareFile(r, "horizontal", "btn", "Share the horizontal")}</div>`
    : "";
  const send = rowFold(
    {
      id: "send",
      title: "Caption and posting",
      about: esc(
        went.length
          ? `Sent to ${went.join(", ")}`
          : caption
            ? "Caption written, not posted yet"
            : "No caption yet, not posted yet",
      ),
    },
    `<div class="cqd-post"><p class="cl-p">The caption goes with the video on X, TikTok, YouTube and Instagram. Say what happened, plainly.</p>
<form method="post" action="/op/admin/clips/save" data-share>${hid}<div class="sh-l"><label for="cap-${r.id}" class="adm-k">Caption</label><span class="sh-c" data-count-out>${caption.length} of 280</span></div><textarea id="cap-${r.id}" name="text" rows="3" spellcheck="true" data-count>${esc(caption)}</textarea>
<div class="cc-acts"><button type="submit" class="btn sm">Save</button><button type="button" class="btn sm ghost" data-copy-target="cap-${r.id}">Copy</button></div>
${
  on("social")
    ? `<div class="cqd-dest one"><div class="cqd-strip">${strip || '<a href="/admin/settings" class="ulink">Connect an account</a>'}</div></div>
<div class="cqd-dest"><span class="cqd-k">Substack</span><div class="cc-acts">${substackLine}</div></div>`
    : ""
}</form></div>`,
    !!r.public && !!r.clip_key && !went.length,
  );
  const fc = a.factChecks;
  const make = [
    ...(on("commentary") ? commentaryRows(r, a.commentary ?? []) : []),
    ...(on("hansard") && thenNowForm(r)
      ? [
          rowFold(
            { id: "then", title: "Then and now", about: "What they said before, cut with this" },
            thenNowForm(r),
          ),
        ]
      : []),
    ...(on("pieces")
      ? [
          rowFold(
            {
              id: "write",
              title: "Write a piece from it",
              about: "Starts a chat that is given the clip",
            },
            `<p class="cl-p">Claude finds what this moment is about, checks its claims against what is on file, and shows you the points before it writes.</p>${a.story ? `<form method="post" action="/op/chat/start"><input type="hidden" name="story" value="${esc(a.story.slug)}"><input type="hidden" name="text" value="${esc(`Write a piece. ${storySeed(r)}`)}"><button type="submit" class="btn primary">Start the chat</button></form>` : `<form method="post" action="/op/admin/start"><input type="hidden" name="kind" value="article"><input type="hidden" name="text" value="${esc(storySeed(r))}"><button type="submit" class="btn primary">Start the chat</button></form>`}`,
          ),
        ]
      : []),
  ];
  const score = r.post_score != null ? r.post_score + (r.post_timing ?? 0) : null;
  const about = [
    rowFold(
      {
        id: "words",
        title: "What was said",
        about: esc(`${r.source_title}, ${mmss(r.start_s)} to ${mmss(r.end_s)}`),
      },
      words,
    ),
    ...(notes
      ? [
          rowFold(
            {
              id: "why",
              title: "Why it was cut",
              about: score !== null ? `Scored ${score} of 10` : "What the clipper noted about it",
            },
            `<div class="cc-notes">${notes}</div>`,
          ),
        ]
      : []),
    ...(fc
      ? [
          rowFold(
            {
              id: "fc",
              title: "Fact-checks by others",
              about: !fc.key
                ? "Not connected"
                : fc.checks.length
                  ? `${fc.checks.length} found`
                  : fc.looked
                    ? "None found"
                    : "Not looked up yet",
            },
            factCheckCard(r, fc).replace(' id="fc"', ""),
          ),
        ]
      : []),
    rowFold(
      { id: "page", title: "Edit its page", about: "Headline, background and names" },
      pageForm(r).replace('<details class="sh-long">', '<details class="sh-long rw-one" open>'),
    ),
    rowFold(
      {
        id: "off",
        title: r.public ? "Take it off the site" : r.clip_key ? "Put it on the site" : "Dismiss it",
        about: r.public ? "Or dismiss it" : r.clip_key ? "Only you can see it now" : "",
      },
      `<div class="cc-acts"><form method="post">${hid}${r.public ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/hide">Take it off the site</button>` : r.clip_key ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/show">Put it on the site</button>` : ""}<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form></div>`,
    ),
  ];
  const body = `${on("clips") ? '<p class="up-back"><a href="/admin/clips">Clips</a></p>' : ""}
<div class="cqd-h"><h1>${esc(clipHeadline(r))}</h1><div class="cq-tags">${standing(r)}<span class="adm-k">${esc(facts.join(", "))}</span></div>${r.dek ? `<p class="cc-dek">${esc(r.dek)}</p>` : ""}${r.clip_key || a.story ? `<p class="cqd-links">${r.clip_key ? `<a href="/clips/${r.id}" class="ulink">The clip's page on the site</a>` : ""}${a.story ? ` <a href="/admin/stories/${esc(a.story.slug)}" class="ulink">For the story: ${esc(a.story.title)}</a>` : ""}</p>` : ""}</div>${note}
${r.kind === "commentary" && !r.public && r.clip_key ? `<section class="adm-card"><h2>Your commentary</h2><p class="adm-q">Off the site until you put it there. Watch both versions first.</p><form method="post">${hid}<button type="submit" class="btn primary" formaction="/op/admin/clips/show">Put it on the site</button></form></section>` : ""}
${videos}
${dl}${rowGroup("Send it out", [send, tall].filter(Boolean))}${rowGroup("Make something from it", make)}${rowGroup("About it", about)}<script>${OPEN_AT_HASH}</script>`;
  return shell({
    title: clipHeadline(r),
    description: "A clip in Admin.",
    path: `/admin/clips/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}
