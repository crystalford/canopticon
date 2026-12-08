// CPAC's YouTube channel (2026-12-08, the clipper). Listing new uploads is
// free: YouTube's public feed for the channel. Reading or downloading a video
// is not: YouTube refuses downloads from cloud servers ("Sign in to confirm
// you're not a bot"), so both go through Apify actors, paid per use, with the
// author's own Apify token (pasted in Admin, stored encrypted).
//   - transcript: dltik/youtube-transcript-scraper, about $0.005 to $0.025 a video
//   - video:      lurkapi/youtube-video-downloader, about $0.008 a minute at 720p
// Both are called only for what the clipper needs: transcripts for the day's
// new English uploads (capped), video only for a moment chosen to be cut.

import type { Cue } from "./parlvu";
import { UA } from "./parlvu";

export const CPAC_CHANNEL = "UCFZSV_So_OaXgXVzgu58tJQ";
export const FEED = `https://www.youtube.com/feeds/videos.xml?channel_id=${CPAC_CHANNEL}`;

export interface Upload {
  id: string;
  title: string;
  published: string;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

export function parseFeed(xml: string): Upload[] {
  const out: Upload[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1] ?? "";
    const id = /<yt:videoId>([^<]+)</.exec(e)?.[1];
    const title = /<title>([^<]*)</.exec(e)?.[1];
    const published = /<published>([^<]+)</.exec(e)?.[1];
    if (id && title && published) out.push({ id, title: decode(title), published });
  }
  return out;
}

/** CPAC posts each event twice, in English and in French. The clipper reads
 *  the English ones: a French title has French words a title in English
 *  never carries. */
export function isEnglish(title: string): boolean {
  if (/[àâçèéêëîïôûùüœ]/i.test(title.replace(/[A-Z][a-zà-ÿ]+[–-][A-Z]/g, ""))) {
    // Place names (Laurier–Sainte-Marie) carry accents in either language.
    if (
      /\b(décembre|janvier|février|avril|juillet|août|élections?|partielle|allocution|discours|candidat|candidate|conférence de presse|le chef|la cheffe|s’adresse|s'adresse)\b/i.test(
        title,
      )
    )
      return false;
  }
  return !/\b(décembre|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|partielle|allocution|discours|s’adresse|s'adresse|conférence)\b/i.test(
    title,
  );
}

export async function listUploads(f: typeof fetch = fetch): Promise<Upload[]> {
  const res = await f(FEED, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`YouTube feed answered ${res.status}`);
  return parseFeed(await res.text());
}

const APIFY = "https://api.apify.com/v2";

async function runActor<T>(
  token: string,
  actor: string,
  input: unknown,
  f: typeof fetch,
  timeoutS = 240,
): Promise<T[]> {
  const res = await f(
    `${APIFY}/acts/${actor}/run-sync-get-dataset-items?timeout=${timeoutS}&token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok)
    throw new Error(`Apify ${actor} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T[];
}

interface TranscriptItem {
  video_id?: string;
  language?: string;
  is_auto_generated?: boolean;
  segments?: Array<{ start: number; duration: number; text: string }>;
}

/** English captions for some videos, as cues. A video with no English
 *  captions is left out. */
export async function transcripts(
  token: string,
  ids: string[],
  f: typeof fetch = fetch,
): Promise<Map<string, Cue[]>> {
  const out = new Map<string, Cue[]>();
  if (!ids.length) return out;
  const items = await runActor<TranscriptItem>(
    token,
    "dltik~youtube-transcript-scraper",
    { urls: ids.map((id) => `https://www.youtube.com/watch?v=${id}`), preferredLanguages: ["en"] },
    f,
  );
  for (const it of items) {
    if (!it.video_id || it.language?.slice(0, 2) !== "en" || !it.segments?.length) continue;
    out.set(
      it.video_id,
      it.segments
        .map((s) => ({
          t: s.start,
          end: s.start + s.duration,
          text: s.text.replace(/\s+/g, " ").trim(),
        }))
        .filter((c) => c.text),
    );
  }
  return out;
}

interface DownloadItem {
  status?: string;
  videoId?: string;
  videoFileUrl?: string;
  duration?: number;
  error?: string;
}

/** One video at 720p, stored on Apify; the address the clip cutter reads. */
export async function download(
  token: string,
  id: string,
  f: typeof fetch = fetch,
): Promise<{ url: string; minutes: number }> {
  const items = await runActor<DownloadItem>(
    token,
    "lurkapi~youtube-video-downloader",
    {
      videoUrls: [`https://www.youtube.com/watch?v=${id}`],
      quality: "720p",
      format: "mp4",
      includeSubtitles: false,
      maxVideosPerUrl: 1,
    },
    f,
    300,
  );
  const it = items[0];
  if (!it?.videoFileUrl)
    throw new Error(`Apify download failed: ${it?.error ?? it?.status ?? "no file"}`);
  // A key-value store record may need the token to read.
  const url = it.videoFileUrl.includes("token=")
    ? it.videoFileUrl
    : `${it.videoFileUrl}${it.videoFileUrl.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
  return { url, minutes: Math.ceil((it.duration ?? 0) / 60) };
}

/** What a call costs, in cents, at the actors' listed prices. */
export const COST = {
  transcript: 2.5,
  minute720: 0.8,
};

/** YouTube's own captions have little punctuation; group them into spans of
 *  about eight seconds so moments can be cut on whole lines. */
export function groupCues(cues: Cue[], span = 8): Cue[] {
  const out: Cue[] = [];
  let cur: Cue | null = null;
  for (const c of cues) {
    if (!cur) cur = { ...c };
    else {
      cur.text = `${cur.text} ${c.text}`;
      cur.end = c.end;
    }
    if (cur.end - cur.t >= span || /[.?!]$/.test(c.text)) {
      out.push({ ...cur, text: /[.?!]$/.test(cur.text) ? cur.text : `${cur.text}.` });
      cur = null;
    }
  }
  if (cur) out.push({ ...cur, text: `${cur.text}.` });
  return out;
}
