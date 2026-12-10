// NASA (2026-12-09, the author: "NASA's one of them we should add"): its
// image and video library's open API lists the agency's news conferences
// and briefings, each with MP4s and an SRT caption file. NASA's media is
// generally not under copyright and may be used for news and education
// without implying endorsement. Speakers are not named in the captions.
// Held to the high bar for everything outside the House; also feeds the
// footage library.

import type { Cue } from "./parlvu";

type Fetch = typeof fetch;

export const NASA_API = "https://images-api.nasa.gov";
const UA = "canopticon-clipper/1.0 (+https://canopticon.com)";
const QUERIES = ["news conference", "briefing", "press conference"];

export interface NasaItem {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  day: string;
  description: string;
}

/** A briefing or news conference, not a 4K copy of one also listed in HD. */
export const isWorthy = (it: Pick<NasaItem, "id" | "title">) =>
  /\b(news conference|press conference|briefing|update|remarks|testimony|town hall)\b/i.test(
    it.title,
  ) && !/(^|[-_ ])4k([-_ ]|$)/i.test(`${it.id} ${it.title}`);

/** The search results as items, newest first, one of each. */
export function itemsOf(body: unknown): NasaItem[] {
  const items =
    (body as { collection?: { items?: Array<{ data?: Array<Record<string, string>> }> } })
      ?.collection?.items ?? [];
  return items
    .map((i) => i.data?.[0] ?? {})
    .map((d) => ({
      id: String(d.nasa_id ?? ""),
      title: String(d.title ?? "").trim(),
      day: String(d.date_created ?? "").slice(0, 10),
      description: String(d.description ?? "").slice(0, 600),
    }))
    .filter((i) => i.id && i.day);
}

export async function listVideos(
  f: Fetch = fetch,
  year = new Date().getUTCFullYear(),
): Promise<NasaItem[]> {
  const seen = new Map<string, NasaItem>();
  for (const q of QUERIES) {
    const res = await f(
      `${NASA_API}/search?q=${encodeURIComponent(q)}&media_type=video&year_start=${year}&page_size=100`,
      { headers: { "user-agent": UA } },
    );
    if (!res.ok) continue;
    for (const it of itemsOf(await res.json())) if (isWorthy(it)) seen.set(it.id, it);
  }
  return [...seen.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

/** The video file to cut from (720p where there is one) and the captions. */
export function filesOf(hrefs: string[]): { media: string | null; srt: string | null } {
  const https = hrefs.map((h) => h.replace(/^http:\/\//, "https://"));
  const pick = (end: string) => https.find((h) => h.endsWith(end)) ?? null;
  return {
    media: pick("~medium.mp4") ?? pick("~large.mp4") ?? pick("~orig.mp4"),
    srt: https.find((h) => h.endsWith(".srt")) ?? null,
  };
}

const at = (s: string) => {
  const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s);
  return m
    ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
    : Number.NaN;
};

/** SRT captions as caption lines. */
export function parseSrt(text: string): Cue[] {
  const out: Cue[] = [];
  for (const block of text
    .replace(/^﻿/, "")
    .replace(/\r/g, "")
    .split(/\n\s*\n/)) {
    const lines = block.split("\n").filter((l) => l.trim());
    const ti = lines.findIndex((l) => l.includes("-->"));
    if (ti < 0) continue;
    const [a, b] = (lines[ti] ?? "").split("-->");
    const t = at(a ?? "");
    const end = at(b ?? "");
    const words = lines
      .slice(ti + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (Number.isFinite(t) && Number.isFinite(end) && words) out.push({ t, end, text: words });
  }
  return out;
}

export interface NasaRecording {
  title: string;
  day: string;
  media: string;
  cues: Cue[];
}

export async function fetchVideo(
  it: Pick<NasaItem, "id" | "title" | "day">,
  f: Fetch = fetch,
): Promise<NasaRecording | { wait: string }> {
  const res = await f(`${NASA_API}/asset/${encodeURIComponent(it.id)}`, {
    headers: { "user-agent": UA },
  });
  if (!res.ok) return { wait: `NASA's asset list answered ${res.status}` };
  const body = (await res.json()) as { collection?: { items?: Array<{ href?: string }> } };
  const { media, srt } = filesOf((body.collection?.items ?? []).map((i) => i.href ?? ""));
  if (!media) return { wait: "No video file" };
  if (!srt) return { wait: "No captions" };
  const cc = await f(srt, { headers: { "user-agent": UA } });
  if (!cc.ok) return { wait: `The captions answered ${cc.status}` };
  const cues = parseSrt(await cc.text());
  if (cues.length < 40) return { wait: "The captions are too short" };
  return { title: it.title, day: it.day, media, cues };
}

/** The line under a NASA clip. */
export const NASA_NOTE =
  "Video and captions from NASA's image and video library. NASA's media is generally not under copyright and is shown here for news and education; it does not imply NASA's endorsement. The captions name no speakers and can contain errors.";
