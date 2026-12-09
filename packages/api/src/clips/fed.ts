// The US Federal Reserve's press conferences (2026-12-09, the author's "go"
// on a source outside Parliament, chosen because it works the way ParlVU
// does: the Fed's own video host serves the recording and its English
// captions, which are the Fed's own transcript, timed). Eight a year, after
// each FOMC meeting, posted about an hour and a half after the press
// conference ends. Works of the US government are in the public domain.
//
// The calendar page links each meeting's press conference page
// (/monetarypolicy/fomcpresconfYYYYMMDD.htm); that page names a Brightcove
// video; Brightcove's playback API, with the key its public player carries,
// gives the stream and the caption file. Its addresses are signed and expire
// within hours, so a recording is stored as "brightcove:<account>:<video>"
// and turned into a fresh address each time it is cut (`playable`).

import type { Cue } from "./parlvu";

type Fetch = typeof fetch;

export const FED = "https://www.federalreserve.gov";
const CALENDAR = `${FED}/monetarypolicy/fomccalendars.htm`;
const ACCOUNT = "66043936001";
const PLAYER = `https://players.brightcove.net/${ACCOUNT}/default_default/index.min.js`;
const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";

export interface PressConference {
  /** YYYYMMDD, as the Fed writes it in the address. */
  date: string;
  url: string;
}

/** Every press conference page the calendar links, newest first. */
export function parseCalendar(html: string): PressConference[] {
  const seen = new Set<string>();
  const out: PressConference[] = [];
  for (const m of html.matchAll(/\/monetarypolicy\/fomcpresconf(\d{8})\.htm/g)) {
    const date = m[1] ?? "";
    if (seen.has(date)) continue;
    seen.add(date);
    out.push({ date, url: `${FED}/monetarypolicy/fomcpresconf${date}.htm` });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export async function listPressConferences(f: Fetch = fetch): Promise<PressConference[]> {
  const res = await f(CALENDAR, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`The Fed's calendar answered ${res.status}`);
  return parseCalendar(await res.text());
}

/** The press conference page's video, once it is posted. */
export const videoIdOf = (html: string): string | null =>
  /data-video-id="(\d+)"/.exec(html)?.[1] ?? null;

let key: { value: string; at: number } | null = null;

/** The playback key the Fed's public player carries (it is in the player's
 *  own script, for every visitor). Read once an hour. */
export async function policyKey(f: Fetch = fetch): Promise<string> {
  if (key && Date.now() - key.at < 3600_000) return key.value;
  const res = await f(PLAYER, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`The Fed's player answered ${res.status}`);
  const value = /policyKey:"([^"]+)"/.exec(await res.text())?.[1];
  if (!value) throw new Error("No playback key in the Fed's player");
  key = { value, at: Date.now() };
  return value;
}

interface Playback {
  name?: string;
  duration?: number;
  sources?: Array<{ src?: string; type?: string; container?: string; height?: number }>;
  text_tracks?: Array<{
    kind?: string;
    srclang?: string;
    src?: string;
    sources?: Array<{ src?: string }>;
  }>;
}

async function playback(videoId: string, f: Fetch): Promise<Playback> {
  const pk = await policyKey(f);
  const res = await f(
    `https://edge.api.brightcove.com/playback/v1/accounts/${ACCOUNT}/videos/${videoId}`,
    {
      headers: { accept: `application/json;pk=${pk}`, "user-agent": UA },
    },
  );
  if (!res.ok) throw new Error(`Brightcove answered ${res.status} for video ${videoId}`);
  return (await res.json()) as Playback;
}

/** The stream to cut from: the HLS master (the cutter reads HLS, as it does
 *  for ParlVU), else the largest MP4. Secure addresses only. */
export function streamOf(p: Playback): string | null {
  const ss = (p.sources ?? []).filter((s) => s.src?.startsWith("https://"));
  const hls = ss.find((s) => s.type === "application/x-mpegURL");
  if (hls?.src) return hls.src;
  const mp4 = ss
    .filter((s) => s.container === "MP4")
    .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  return mp4?.src ?? null;
}

export function captionsOf(p: Playback): string | null {
  const t = (p.text_tracks ?? []).find(
    (x) => x.kind === "captions" && (x.srclang ?? "en") === "en",
  );
  if (!t) return null;
  return (
    (t.sources ?? []).map((s) => s.src).find((s) => s?.startsWith("https://")) ?? t.src ?? null
  );
}

const stamp = (s: string): number => {
  const p = s.split(":").map(Number);
  return p.reduce((acc, n) => acc * 60 + n, 0);
};

/** A WebVTT file as cues. */
export function parseVtt(vtt: string): Cue[] {
  const out: Cue[] = [];
  for (const block of vtt.replace(/\r/g, "").split(/\n\n+/)) {
    const lines = block.split("\n");
    const i = lines.findIndex((l) => l.includes("-->"));
    if (i < 0) continue;
    const m = /([\d:.]+)\s*-->\s*([\d:.]+)/.exec(lines[i] ?? "");
    if (!m) continue;
    const text = lines
      .slice(i + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text) out.push({ t: stamp(m[1] ?? "0"), end: stamp(m[2] ?? "0"), text });
  }
  return out;
}

/** "CHAIRMAN WARSH" → "Chairman Warsh"; "PEDRO DA COSTA" → "Pedro da Costa". */
export function nameCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) =>
      i > 0 && ["da", "de", "del", "van", "von", "la", "le"].includes(w)
        ? w
        : w.replace(/(^|[-'])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()),
    )
    .join(" ");
}

/** The transcript names each speaker in capitals with a full stop
 *  ("CHAIRMAN WARSH." "MICHELLE SMITH." "NICK TIMIRAOS."), sometimes inside a
 *  cue. Each becomes the House's turn mark, ">> Chairman Warsh: ", so the
 *  clipper's turns read it as they read ParlVU. The opening title line
 *  ("Transcript of Chairman Warsh's Press Conference …") is dropped. */
export function markFedTurns(cues: Cue[]): Cue[] {
  const LABEL = /(^|\s)([A-Z][A-Z'’-]+(?: [A-Z][A-Z'’-]+){1,3})\.(?=\s|$)/g;
  const out: Cue[] = [];
  for (const c of cues) {
    if (/^Transcript of\b/i.test(c.text)) continue;
    const text = c.text.replace(LABEL, (_m, pre: string, name: string) =>
      /^(FOMC|GDP|PCE|CPI|U\.?S)$/.test(name) ? `${pre}${name}.` : `${pre}>> ${nameCase(name)}: `,
    );
    // The date that ends the title line ("… October 28, 2026 CHAIRMAN …").
    out.push({
      ...c,
      text: text
        .replace(/^\d{4}\s+(?=>>)/, "")
        .replace(/\s+/g, " ")
        .trim(),
    });
  }
  // A label left alone at the end of one cue belongs to the next.
  return out.filter((c) => c.text !== "");
}

export interface FedRecording {
  title: string;
  /** YYYY-MM-DD */
  day: string;
  media: string;
  cues: Cue[];
}

/** One press conference, or why it cannot be read yet. */
export async function fetchPressConference(
  pc: PressConference,
  f: Fetch = fetch,
): Promise<FedRecording | { wait: string }> {
  const page = await f(pc.url, { headers: { "user-agent": UA } });
  if (!page.ok) return { wait: `The Fed answered ${page.status}` };
  const id = videoIdOf(await page.text());
  if (!id) return { wait: "No video on the page yet" };
  const p = await playback(id, f);
  const cc = captionsOf(p);
  if (!cc) return { wait: "No captions yet" };
  const vtt = await f(cc, { headers: { "user-agent": UA } });
  if (!vtt.ok) return { wait: `The captions answered ${vtt.status}` };
  const cues = markFedTurns(parseVtt(await vtt.text()));
  if (cues.length < 20) return { wait: "The captions are too short yet" };
  const d = pc.date;
  return {
    title: p.name ?? `FOMC Press Conference ${d}`,
    day: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
    media: `brightcove:${ACCOUNT}:${id}`,
    cues,
  };
}

/** A stored recording address as one the cutter can open now: Brightcove's
 *  are signed for a few hours, so they are asked for afresh. Any other
 *  address is returned as it is. */
export async function playable(url: string, f: Fetch = fetch): Promise<string> {
  const m = /^brightcove:(\d+):(\d+)$/.exec(url);
  if (!m) return url;
  const s = streamOf(await playback(m[2] ?? "", f));
  if (!s) throw new Error("Brightcove gave no stream for that video");
  return s;
}

/** The Fed's line under a clip, in place of the Speaker's permission. */
export const FED_NOTE =
  "Video and captions from the Board of Governors of the Federal Reserve System. As a work of the US government it is in the public domain; the words above are the Fed's own transcript.";
