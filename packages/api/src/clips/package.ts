// What is left of the news package (2026-12-09; made in the one editor since
// 2026-12-28): the top of a piece as words to say, the shape a script is
// written in, a piece's chart, and a whole recording kept (practice uses it).

import type { Env } from "../env";
import { run } from "../lib/d1";

import { commentaryById } from "./commentary";

/** The longest recording taken whole. */
const MAX_PACKAGE_S = 360;

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : d;
  } catch {
    return d;
  }
};

/** The top of a piece: what comes before its first section. */
export function topOf(body: string): string {
  const cut = body.search(/\n##\s/);
  return (cut >= 0 ? body.slice(0, cut) : body)
    .replace(/<q[^>]*>|<\/q>/g, "")
    .replace(/\s*\[(\d+(?:,\s*\d+)*)\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const SCRIPT_TOOL = {
  name: "write_script",
  description: "The script he reads to camera.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Under 70 characters, naming the subject." },
      script: { type: "string", description: "The script, paragraphs separated by a blank line." },
    },
    required: ["title", "script"],
  },
};

/** The recording is whole: close the upload, keep its length. */
export async function finishPackage(
  env: Env,
  id: string,
  seconds: number,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  if (!(seconds >= 5)) return { ok: false, line: "The recording is too short." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  const secs = Math.min(seconds, MAX_PACKAGE_S);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', takes = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify([{ clip_at: 0, from: 0, to: secs }]), id],
  );
  return { ok: true, line: `Recorded ${Math.round(secs)} seconds.` };
}

/** One of the piece's charts, offered for a full-frame graph (the video
 *  essay, 2026-12-10). */
export interface GraphOffer {
  n: number;
  kind: "bars" | "number";
  title: string;
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source: string;
}
