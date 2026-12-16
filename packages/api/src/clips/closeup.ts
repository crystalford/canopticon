// Close-ups (2026-12-16, the author: a true 9:16 version where the speaker's
// face fills the frame, beside the letterboxed vertical, and pauses inside
// an answer shortened "if it wouldn't diminish the quality"). A test first:
// for each clip asked for, two files are made and kept apart from what
// autopilot posts: the close-up as cut (clips/<id>-c.mp4) and the close-up
// with its long pauses shortened (clips/<id>-ct.mp4). Admin's Close-ups page
// plays them beside the letterboxed version.
//
// The speaker is found by code, no judgement: a few frames across the cut go
// through Workers AI's object detection, the largest person in each is taken
// as the speaker, and the crop is centred on the middle of those.

import type { Env } from "../env";
import { getSecret, putSecret } from "../write/stored-key";
import { verticalParts, video } from "./watch";

type Fetch = typeof fetch;

const KEY = "clips_closeups";
const DETECT = "@cf/facebook/detr-resnet-50";
/** How sure the detector must be that a box is a person. */
const PERSON_MIN = 0.6;

export interface CloseupTest {
  id: string;
  at: string;
  /** Where the crop is centred, 0 (left) to 1 (right). */
  focus: number;
  /** Frames looked at, and in how many a person was found. */
  frames: number;
  found: number;
  /** Seconds of the cut, before and after the pauses were shortened. */
  seconds: number | null;
  tight: number | null;
  removed: number | null;
  error?: string;
}

interface Box {
  label?: string;
  score?: number;
  box?: { xmin: number; ymin: number; xmax: number; ymax: number };
}

/** A JPEG's width, from its frame header. */
export function jpegWidth(b: Uint8Array): number | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const mark = b[i + 1] as number;
    const len = ((b[i + 2] as number) << 8) + (b[i + 3] as number);
    // SOF0 to SOF15, leaving out DHT (C4), JPG (C8) and DAC (CC).
    if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc)
      return ((b[i + 7] as number) << 8) + (b[i + 8] as number);
    i += 2 + len;
  }
  return null;
}

/** The speaker's place across one frame: the middle of the largest person
 *  the detector is sure of, as a share of the width; null when none. */
export function speakerX(boxes: Box[], width: number): number | null {
  let best: { area: number; x: number } | null = null;
  for (const d of boxes) {
    if (d.label !== "person" || (d.score ?? 0) < PERSON_MIN || !d.box) continue;
    const { xmin, ymin, xmax, ymax } = d.box;
    const area = (xmax - xmin) * (ymax - ymin);
    if (!best || area > best.area) best = { area, x: (xmin + xmax) / 2 / width };
  }
  return best ? Math.min(1, Math.max(0, best.x)) : null;
}

/** The middle value; the centre when there is none. */
export function median(xs: number[]): number {
  if (!xs.length) return 0.5;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/** Up to six moments across the stretches, a third and two thirds in. */
export function sampleTimes(
  segs: Array<{ start_s: number; duration_s: number; url: string }>,
): Array<{ url: string; at: number }> {
  const out: Array<{ url: string; at: number }> = [];
  for (const g of segs)
    for (const k of [0.3, 0.7]) out.push({ url: g.url, at: g.start_s + g.duration_s * k });
  if (out.length <= 6) return out;
  const step = out.length / 6;
  return Array.from({ length: 6 }, (_, i) => out[Math.floor(i * step)] as (typeof out)[number]);
}

async function findFocus(
  env: Env,
  segs: Array<{ start_s: number; duration_s: number; url: string }>,
  f: Fetch,
): Promise<{ focus: number; frames: number; found: number }> {
  const xs: number[] = [];
  const times = sampleTimes(segs);
  for (const t of times) {
    const r = await video(env, "/clip/frame", { url: t.url, at_s: t.at }, f).catch(() => null);
    if (!r?.ok) continue;
    const bytes = new Uint8Array(await r.arrayBuffer());
    const width = jpegWidth(bytes) ?? 1280;
    const boxes = (await env.AI.run(DETECT as never, { image: [...bytes] } as never).catch(
      () => [],
    )) as Box[];
    const x = speakerX(Array.isArray(boxes) ? boxes : [], width);
    if (x !== null) xs.push(x);
  }
  return { focus: Math.round(median(xs) * 1000) / 1000, frames: times.length, found: xs.length };
}

export async function closeupTests(env: Env): Promise<CloseupTest[]> {
  const s = await getSecret(env, KEY).catch(() => ({ value: null }));
  try {
    return s.value ? (JSON.parse(s.value) as CloseupTest[]) : [];
  } catch {
    return [];
  }
}

async function record(env: Env, t: CloseupTest): Promise<void> {
  const list = (await closeupTests(env)).filter((x) => x.id !== t.id);
  await putSecret(env, KEY, JSON.stringify([t, ...list].slice(0, 20)), "closeups");
}

/** Make both test files for one clip. */
export async function makeCloseup(
  env: Env,
  id: string,
  f: Fetch = fetch,
  stage: (s: string, pct: number) => Promise<void> = async () => {},
): Promise<{ ok: boolean; line: string }> {
  const p = await verticalParts(env, id, f);
  if (!p.ok) return p;
  const { m, s, cues, source, overlays, cards, chapters } = p;
  const segs = p.cutSegs.length
    ? p.cutSegs
    : [
        {
          start_s: m.clip_start,
          duration_s: m.clip_end - m.clip_start,
          url: s.media_url as string,
        },
      ];
  await stage("Finding the speaker", 5);
  const where = await findFocus(env, segs, f);
  const test: CloseupTest = {
    id,
    at: new Date().toISOString(),
    ...where,
    seconds: null,
    tight: null,
    removed: null,
  };
  const body = {
    url: s.media_url,
    segments: segs,
    cues,
    layout: "closeup",
    focus_x: where.focus,
    title: m.headline ?? "",
    source,
    end_card: true,
    ...(cards ? { cards } : {}),
    ...(overlays.length ? { overlays } : {}),
    ...(chapters.length ? { chapters } : {}),
  };
  for (const tight of [false, true]) {
    await stage(
      tight ? "Cutting the close-up with shorter pauses" : "Cutting the close-up",
      tight ? 55 : 15,
    );
    const res = await video(env, "/clip/multi", tight ? { ...body, tighten: true } : body, f);
    if (!res.ok) {
      test.error = `The cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`;
      await record(env, test);
      return { ok: false, line: test.error };
    }
    const secs = Number(res.headers.get("x-duration-s"));
    if (tight) {
      test.tight = Number.isFinite(secs) ? secs : null;
      test.removed = Number(res.headers.get("x-removed-s")) || 0;
    } else test.seconds = Number.isFinite(secs) ? secs : null;
    await env.FILES.put(`clips/${id}-${tight ? "ct" : "c"}.mp4`, await res.arrayBuffer(), {
      httpMetadata: { contentType: "video/mp4" },
    });
  }
  await record(env, test);
  return {
    ok: true,
    line: `Close-ups made: speaker found in ${where.found} of ${where.frames} frames; ${test.removed ?? 0} seconds of pauses taken out.`,
  };
}
