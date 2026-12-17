// CPAC from its own site (2026-12-10). The House rose on 9 December until
// 25 January, and over the break the Canadian politics worth clipping is
// the press conferences: the Prime Minister, ministers and premiers, which
// CPAC carries under Headline Politics. CPAC's YouTube channel is refused to
// cloud servers, but cpac.ca plays its own video: a public list of each
// program's latest episodes (the site's own content service) and, for each
// episode, an HLS stream on CPAC's CDN with three sound tracks once it is
// archived (English, French, and the room's own sound, "Floor"). There are
// no captions, so the room's sound is transcribed with Whisper and only
// English speech is kept (watch.ts), the House's rule against clipping the
// interpreter. CPAC's terms reserve its video; the author chose, knowing
// that, to use short excerpts for news reporting with CPAC named on screen
// and in every post, never monetised, and to take down anything CPAC asks.

type Fetch = typeof fetch;

export const CPAC_WEB = "https://www.cpac.ca";
/** Headline Politics: press conferences, announcements, scrums. */
export const CPAC_PROGRAMS = [6];
const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";

export interface CpacEpisode {
  /** The episode's id on cpac.ca (a UUID). */
  id: string;
  title: string;
  description: string;
  /** YYYY-MM-DD. */
  day: string;
  seconds: number;
  /** The episode's HLS stream (the master playlist). */
  media: string;
  /** Archived (CPAC's VOD), not the live stream's window. */
  archived: boolean;
  page: string;
}

/** "00:38:57" → 2337 */
export function secondsOf(hms: string): number {
  const p = (hms || "").split(":").map(Number);
  if (p.some((n) => Number.isNaN(n))) return 0;
  return p.reduce((s, n) => s * 60 + n, 0);
}

export function episodeOf(it: Record<string, unknown>): CpacEpisode | null {
  const id = String(it.episodeId ?? "");
  const media = String(it.videoUrl ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^https:\/\/[\w.-]+\.vustreams\.com\//.test(media))
    return null;
  const path = String(it.url_en_s ?? "");
  return {
    id,
    title: String(it.title_en_t ?? "").trim(),
    description: String(it.description_en_t ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    day: String(it.liveDateTime ?? it.lastDateModified ?? "").slice(0, 10),
    seconds: secondsOf(String(it.videoDuration ?? "")),
    media,
    archived: /\/vod\//.test(media),
    page: path.startsWith("/") ? `${CPAC_WEB}${path}` : `${CPAC_WEB}/episode?id=${id}`,
  };
}

/** An episode read from its own page on cpac.ca, for an older episode no
 *  longer in the program's list (2026-12-17: Carney in Antigua on 3
 *  November, asked whether he had disclosed his friendship with Telesat's
 *  CEO, the day the ethics commissioner's fine made it news). The page
 *  carries the list's fields as data attributes. */
export function episodeFromPage(html: string, id: string): CpacEpisode | null {
  const attr = (k: string) => {
    const m = new RegExp(`data-${k}="([^"]*)"`, "i").exec(html);
    return m?.[1] ? m[1].replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'") : "";
  };
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "";
  return episodeOf({
    episodeId: id,
    videoUrl: attr("videourl"),
    videoDuration: attr("videoduration"),
    liveDateTime: attr("livedatetime"),
    title_en_t: attr("title_en_t"),
    description_en_t: desc.replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, "&"),
  });
}

export async function fetchEpisode(id: string, f: Fetch = fetch): Promise<CpacEpisode | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const res = await f(`${CPAC_WEB}/episode?id=${id}`, {
    headers: { "user-agent": UA, accept: "text/html" },
    redirect: "follow",
  });
  if (!res.ok) return null;
  return episodeFromPage(await res.text(), id);
}

/** Worth reading: an archived episode of some length, not a party or a
 *  ceremony. The editor still judges what is said. */
export const isWorthy = (e: Pick<CpacEpisode, "title" | "seconds" | "archived">) =>
  e.archived &&
  e.seconds >= 240 &&
  !/\b(holiday party|christmas party|ceremony|tribute|funeral|memorial service|in memoriam)\b/i.test(
    e.title,
  );

export async function listEpisodes(f: Fetch = fetch): Promise<CpacEpisode[]> {
  const out: CpacEpisode[] = [];
  for (const id of CPAC_PROGRAMS) {
    const res = await f(
      `${CPAC_WEB}/api/1/services/item-list-program.json?crafterSite=cpac&id=${id}`,
      { headers: { "user-agent": UA, accept: "application/json" } },
    );
    if (!res.ok) throw new Error(`CPAC's episode list answered ${res.status}`);
    const body = (await res.json()) as { item?: Array<Record<string, unknown>> };
    for (const it of body.item ?? []) {
      const e = episodeOf(it);
      if (e) out.push(e);
    }
  }
  return out;
}

/** The room's own sound from an episode's master playlist (the "Floor"
 *  track, LANGUAGE="mul"); a stream with one sound track is the room's. */
export function floorTrack(master: string, masterUrl: string): string {
  const m = /#EXT-X-MEDIA:TYPE=AUDIO[^\n]*LANGUAGE="mul"[^\n]*URI="([^"]+)"/.exec(master);
  if (!m?.[1]) return masterUrl;
  return new URL(m[1], masterUrl).toString();
}

export async function floorOf(masterUrl: string, f: Fetch = fetch): Promise<string> {
  const res = await f(masterUrl, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`CPAC's stream answered ${res.status}`);
  return floorTrack(await res.text(), masterUrl);
}

/** The line under a clip from CPAC's own site. */
export const CPAC_WEB_NOTE =
  "Video from CPAC, shown for news reporting with the source named; the full video is on cpac.ca. The words above were transcribed by machine from the room's own sound (English speech only) and can contain errors.";
