// A finished montage, kept as a clip (2026-12-27, the author, of the G20 and
// Stellantis videos made for him in a session: "could you post that and this
// into the clips section of canopticon so i can share them and stuff via
// socials? and so they are in the system?"). The video is made elsewhere from
// many recordings; this takes the finished files.
//
// How a file gets here: whoever hands it over makes a random key and gives
// Admin only its SHA-256 (`openSlot`), so the key itself is never sent
// through the probe, whose answers are public. The files then come straight
// to /clips/in/<id>/… with that key, in parts, for SLOT_HOURS. The slot
// writes that one clip's files and nothing else.
//
// The clip's recording is a clip_sources row of source 'montage'; the
// recordings it draws on are in `segments` as {name, title, day, url}, with
// no `source`, so nothing takes them for stretches to be cut again. It is
// never scored, so no posting line picks it up: he shares it himself.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { ClipRow, ClipTurn } from "./data";

export const SLOT_HOURS = 3;
/** R2 multipart wants every part but the last the same size, 5 MiB or more. */
export const PART_BYTES = 20 * 1024 * 1024;

export interface MontageSource {
  name: string;
  title: string;
  day?: string;
  url?: string;
}
export interface MontageMeta {
  headline: string;
  dek: string;
  day: string;
  story?: string;
  post?: string;
  background?: string;
  turns: ClipTurn[];
  /** Recordings named by hand, beside those of `clips`. */
  sources: MontageSource[];
  /** The clips it was cut from: their recordings are looked up. */
  clips: string[];
  /** A recording's right day, where the one kept for it is wrong. */
  days: Record<string, string>;
  seconds: number;
}

type FileName = "wide" | "tall";
interface Slot {
  hash: string;
  until: string;
  files: Partial<Record<FileName, { uploadId: string; parts: R2UploadedPart[]; bytes?: number }>>;
  /** Opens the files to be read and nothing else. */
  read?: boolean;
}
const slotKey = (id: string) => `clips-in/${id}.json`;
const fileKey = (id: string, f: FileName) => `clips/${id}${f === "tall" ? "-v" : ""}.mp4`;

const hex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const same = (a: string, b: string) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return d === 0;
};

/** Open a slot for a new montage, or to replace the files and words of one. */
export async function openSlot(
  env: Env,
  a: { hash: string; id?: string | undefined },
  now = Date.now(),
): Promise<{ ok: boolean; id?: string; line: string }> {
  if (!/^[a-f0-9]{64}$/.test(a.hash)) return { ok: false, line: "Give the key's SHA-256." };
  let read = false;
  if (a.id) {
    const r = await one<{ kind: string | null }>(
      env.DB,
      "SELECT kind FROM clip_moments WHERE id = ?",
      [a.id],
    );
    // A video made in the Studio is read back to be checked, never written.
    if (r?.kind === "essay") read = true;
    else if (!r) {
      // A video in the Studio by its own id: its sound, before it is drawn.
      const v = await one<{ kind: string | null }>(
        env.DB,
        "SELECT kind FROM clip_commentaries WHERE id = ?",
        [a.id],
      );
      if (v?.kind !== "stack") return { ok: false, line: "That is not a montage." };
      read = true;
    } else if (r.kind !== "montage") return { ok: false, line: "That is not a montage." };
  }
  const id = a.id ?? hex(crypto.getRandomValues(new Uint8Array(8)));
  const slot: Slot = {
    hash: a.hash,
    until: new Date(now + SLOT_HOURS * 3600_000).toISOString(),
    files: {},
    ...(read ? { read } : {}),
  };
  await env.FILES.put(slotKey(id), JSON.stringify(slot));
  return { ok: true, id, line: `Open for ${SLOT_HOURS} hours.` };
}

/** The slot, when the key is its own and it is still open. */
export async function slotOf(
  env: Env,
  id: string,
  key: string | undefined,
  now = Date.now(),
): Promise<Slot | null> {
  if (!/^[a-f0-9]{16}$/.test(id) || !key || key.length < 32) return null;
  const o = await env.FILES.get(slotKey(id));
  if (!o) return null;
  const s = JSON.parse(await o.text()) as Slot;
  return Date.parse(s.until) > now && same(await sha256(key), s.hash) ? s : null;
}

/** One part of a file, in order from 1. The first starts the upload again. */
export async function putMontagePart(
  env: Env,
  id: string,
  slot: Slot,
  file: FileName,
  n: number,
  body: ArrayBuffer,
): Promise<{ ok: boolean; line: string }> {
  if (n === 1) {
    const up = await env.FILES.createMultipartUpload(fileKey(id, file), {
      httpMetadata: { contentType: "video/mp4" },
    });
    slot.files[file] = { uploadId: up.uploadId, parts: [] };
  }
  const f = slot.files[file];
  if (!f || f.parts.length !== n - 1) return { ok: false, line: "Parts go in order, from 1." };
  const up = env.FILES.resumeMultipartUpload(fileKey(id, file), f.uploadId);
  f.parts.push(await up.uploadPart(n, body));
  await env.FILES.put(slotKey(id), JSON.stringify(slot));
  return { ok: true, line: `Part ${n}.` };
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** What was sent, checked: a headline, a day, who said what, and where every
 *  piece came from. Null when something it cannot do without is missing. */
export function readMeta(v: unknown): MontageMeta | null {
  const m = (v ?? {}) as Record<string, unknown>;
  const turns = (Array.isArray(m.turns) ? m.turns : [])
    .map((t) => t as Record<string, unknown>)
    .map((t) => ({ speaker: text(t.speaker, 160) || null, party: null, text: text(t.text, 2000) }))
    .filter((t) => t.text)
    .slice(0, 200);
  const sources = (Array.isArray(m.sources) ? m.sources : [])
    .map((s) => s as Record<string, unknown>)
    .map((s) => ({
      name: text(s.name, 80),
      title: text(s.title, 300),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(text(s.day, 10)) ? { day: text(s.day, 10) } : {}),
      ...(/^https:\/\/[^\s"<>]+$/.test(text(s.url, 400)) ? { url: text(s.url, 400) } : {}),
    }))
    .filter((s) => s.name && s.title)
    .slice(0, 80);
  const clips = (Array.isArray(m.clips) ? m.clips : [])
    .filter((x): x is string => typeof x === "string" && /^[a-f0-9]{16}$/.test(x))
    .slice(0, 80);
  const days: Record<string, string> = {};
  for (const [k, d] of Object.entries((m.days ?? {}) as Record<string, unknown>))
    if (/^\d{4}-\d{2}-\d{2}$/.test(text(d, 10))) days[k.slice(0, 80)] = text(d, 10);
  const seconds = Number(m.seconds);
  const headline = text(m.headline, 200);
  const day = text(m.day, 10);
  if (!headline || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !turns.length) return null;
  if (!sources.length && !clips.length) return null;
  if (!(seconds > 0 && seconds < 7200)) return null;
  return {
    headline,
    day,
    dek: text(m.dek, 600),
    story: text(m.story, 120),
    post: text(m.post, 1500),
    background: text(m.background, 4000),
    turns,
    sources,
    clips,
    days,
    seconds,
  };
}

/** Where the clips came from, each recording once, in the order used. */
export async function sourcesOfClips(
  env: Env,
  clips: string[],
  days: Record<string, string> = {},
): Promise<MontageSource[]> {
  if (!clips.length) return [];
  const { sourceName } = await import("./watch");
  const rows = await all<{
    id: string;
    source_id: string;
    source: string;
    title: string;
    day: string;
    page_url: string | null;
  }>(
    env.DB,
    `SELECT m.id, m.source_id, s.source, s.title, s.day, s.page_url FROM clip_moments m
       JOIN clip_sources s ON s.id = m.source_id WHERE m.id IN (${clips.map(() => "?").join(",")})`,
    clips,
  );
  const at = new Map(rows.map((r) => [r.id, r]));
  const out = new Map<string, MontageSource>();
  for (const id of clips) {
    const r = at.get(id);
    if (!r || out.has(r.source_id)) continue;
    const name = sourceName(r.source);
    out.set(r.source_id, {
      name: name.toLowerCase() === "cpac" ? "CPAC" : name,
      title: r.title,
      day: days[r.source_id] ?? r.day,
      ...(r.page_url?.startsWith("https://") ? { url: r.page_url } : {}),
    });
  }
  return [...out.values()];
}

/** The montage as a clip of its own. One already there keeps its place on the
 *  site or off it; a new one is where `onSite` says. */
export async function keepMontage(
  env: Env,
  id: string,
  meta: MontageMeta,
  o: {
    sources: MontageSource[];
    bytes: number;
    onSite: boolean;
    /** Made in the Studio with him in it (stack.ts). */
    kind?: "montage" | "essay";
    /** No tall version could be made. */
    wideOnly?: boolean;
    /** Made again: the words he has written on its own page since stay. */
    keepWords?: boolean;
  },
): Promise<void> {
  const speakers = [
    ...new Set(
      meta.turns.map((t) => (t.speaker ?? "").replace(/\s*\([^)]*\)$/, "")).filter(Boolean),
    ),
  ].join(", ");
  const words = meta.turns.map((t) => t.text).join(" ");
  await run(
    env.DB,
    `INSERT INTO clip_sources (id, source, title, day, status, note) VALUES (?, 'montage', ?, ?, 'read', 'A finished montage')
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, day = excluded.day`,
    [`montage:${id}`, meta.headline, meta.day],
  );
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, text, quote, score, status, public, kind,
       clip_key, clip_bytes, clip_start, clip_end, vertical_key, vertical_s, headline, dek, background, post, turns, segments, story, cut_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?, ?, NULL, 0, 'cut', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET source_id = excluded.source_id, kind = excluded.kind, clip_key = excluded.clip_key,
       vertical_key = excluded.vertical_key, status = 'cut', day = excluded.day, end_s = excluded.end_s, speaker = excluded.speaker, text = excluded.text,
       clip_bytes = excluded.clip_bytes, clip_end = excluded.clip_end, vertical_s = excluded.vertical_s, headline = excluded.headline,
       ${
         o.keepWords
           ? "dek = COALESCE(excluded.dek, clip_moments.dek), background = COALESCE(excluded.background, clip_moments.background), post = COALESCE(clip_moments.post, excluded.post)"
           : "dek = excluded.dek, background = excluded.background, post = excluded.post"
       }, turns = excluded.turns, segments = excluded.segments,
       story = excluded.story, updated_at = CURRENT_TIMESTAMP`,
    [
      id,
      `montage:${id}`,
      meta.day,
      meta.seconds,
      speakers.slice(0, 1000),
      words,
      o.onSite ? 1 : 0,
      o.kind ?? "montage",
      fileKey(id, "wide"),
      o.bytes,
      meta.seconds,
      o.wideOnly ? null : fileKey(id, "tall"),
      o.wideOnly ? null : meta.seconds,
      meta.headline,
      meta.dek || null,
      meta.background || null,
      meta.post || null,
      JSON.stringify(meta.turns),
      JSON.stringify(o.sources),
      meta.story || null,
    ],
  );
}

/** Close the uploads and make the clip, on the site. */
export async function finishMontage(
  env: Env,
  id: string,
  slot: Slot,
  meta: MontageMeta,
  picture: ArrayBuffer,
): Promise<{ ok: boolean; line: string }> {
  if (!slot.files.wide || !slot.files.tall)
    return { ok: false, line: "Both the wide and the tall file are needed." };
  const sources = [...(await sourcesOfClips(env, meta.clips, meta.days)), ...meta.sources];
  if (!sources.length) return { ok: false, line: "No recording was found for it." };
  let bytes = 0;
  for (const f of ["wide", "tall"] as const) {
    const u = slot.files[f];
    if (!u) continue;
    const up = env.FILES.resumeMultipartUpload(fileKey(id, f), u.uploadId);
    const done = await up.complete(u.parts);
    if (f === "wide") bytes = done.size;
  }
  await env.FILES.put(`clips/${id}.jpg`, picture, { httpMetadata: { contentType: "image/jpeg" } });
  await keepMontage(env, id, meta, { sources, bytes, onSite: true });
  await env.FILES.delete(slotKey(id));
  return { ok: true, line: "On the site, with its wide and tall versions." };
}

/** The recordings a montage draws on. */
export function montageSources(r: Pick<ClipRow, "source" | "segments">): MontageSource[] {
  if (r.source !== "montage") return [];
  try {
    const a = JSON.parse(r.segments || "[]") as MontageSource[];
    return Array.isArray(a) ? a.filter((s) => s?.name && s?.title) : [];
  } catch {
    return [];
  }
}
/** Whose video it is, each once, in the order they appear. */
export const montageNames = (r: Pick<ClipRow, "source" | "segments">): string[] => [
  ...new Set(montageSources(r).map((s) => s.name)),
];

export const MONTAGE_NOTE =
  "Short excerpts from the recordings listed here, put side by side for news reporting, each with its source named on screen. A recording is taken out if its source asks. The words above were transcribed from the sound and can contain errors.";
