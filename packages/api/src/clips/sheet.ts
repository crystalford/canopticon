// What a recording shows (2026-12-30, the author: "every picture has to earn its
// place. Actual plants and stuff"). The footage library finds what was said;
// this gives small pictures of a recording, evenly spread over a stretch of it,
// on one sheet, so footage of a place can be found in what is already here.
// Nothing is kept.

import type { Env } from "../env";
import { playable } from "./fed";
import { recordings } from "./montage-make";
import { video } from "./watch";

type Fetch = typeof fetch;

export const SHEET_N = 36;
/** Two pictures are never closer than this. */
const STEP_S = 0.5;

/** The seconds to look at: evenly spread, each in the middle of its share. Pure. */
export function spread(from: number, to: number, n = SHEET_N): number[] {
  const len = Math.max(0, to - from);
  const k = Math.max(1, Math.min(SHEET_N, n, Math.floor(len / STEP_S) || 1));
  return Array.from(
    { length: k },
    (_, i) => Math.round((from + (len * (i + 0.5)) / k) * 100) / 100,
  );
}

export async function sheetFor(
  env: Env,
  o: { source: string; from: number; to: number; n?: number | undefined },
  f: Fetch = fetch,
): Promise<
  | { ok: true; title: string; day: string; ats: number[]; jpg: ArrayBuffer }
  | { ok: false; line: string }
> {
  const k = (await recordings(env, [o.source])).get(o.source);
  if (!k?.media_url) return { ok: false, line: "No recording with a picture under that name." };
  if (!(o.to > o.from)) return { ok: false, line: "Give the stretch to look at." };
  const ats = spread(o.from, o.to, o.n);
  const res = await video(env, "/clip/sheet", { url: await playable(k.media_url, f), ats }, f);
  if (!res.ok)
    return {
      ok: false,
      // Not the address a recording is read at: it is unlisted.
      line: `${res.status}: ${(await res.text()).replace(/https?:\/\/[^\s"]+/g, "its recording").slice(0, 200)}`,
    };
  return { ok: true, title: k.title, day: k.day, ats, jpg: await res.arrayBuffer() };
}
