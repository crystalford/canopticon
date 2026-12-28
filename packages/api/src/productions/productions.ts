// Videos laid out shot by shot before the one editor (2026-12-21): read here so
// that one opens in it (clips/older.ts), with its pictures and recordings. And
// the drawing of a picture, which the editor uses (clips/shows.ts): FLUX.2 on
// Workers AI, Cloudflare's own hosting, so it needs no AI Gateway credit.

import type { Env } from "../env";
import { all, one } from "../lib/d1";

const HOW = {
  film: "You film it",
  render: "Rendered here",
  generate: "Generated",
} as const;
type How = keyof typeof HOW;

export interface Production {
  id: string;
  slug: string;
  title: string;
  point: string | null;
  look: string | null;
  article: string | null;
  notes: string | null;
  updated_at: string;
}

export interface Shot {
  id: string;
  production_id: string;
  n: number;
  line: string;
  shows: string;
  how: How;
  picture_prompt: string;
  motion: string;
  ends_on: string;
  liquid: number;
  picture_id: string | null;
  voice_key: string | null;
  voice_mime: string | null;
  voice_s: number | null;
}

export interface Picture {
  id: string;
  shot_id: string;
  key: string;
  mime: string;
  prompt: string;
  model: string;
  cents: number;
}

// ---- reading -------------------------------------------------------------------------

export const productions = (env: Env) =>
  all<Production>(env.DB, "SELECT * FROM video_productions ORDER BY created_at");

export const production = (env: Env, slug: string) =>
  one<Production>(env.DB, "SELECT * FROM video_productions WHERE slug = ?", [slug]);

export const shotsOf = (env: Env, id: string) =>
  all<Shot>(env.DB, "SELECT * FROM production_shots WHERE production_id = ? ORDER BY n", [id]);

export const shot = (env: Env, id: string) =>
  one<Shot>(env.DB, "SELECT * FROM production_shots WHERE id = ?", [id]);

export const picturesOf = (env: Env, productionId: string) =>
  all<Picture>(
    env.DB,
    "SELECT p.* FROM production_pictures p JOIN production_shots s ON s.id = p.shot_id WHERE s.production_id = ? ORDER BY p.created_at DESC, p.rowid DESC",
    [productionId],
  );

export const picture = (env: Env, id: string) =>
  one<Picture>(env.DB, "SELECT * FROM production_pictures WHERE id = ?", [id]);

// ---- pictures ---------------------------------------------------------------------------

const PICTURE_MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
/** Tall, at the size a video model starts from. */
const W = 1088;
const H = 1920;

/** Cents a picture costs: $0.015 for the first megapixel, $0.002 for each
 *  after it and for each picture sent in (Cloudflare's price list). */
export const pictureCents = (refs = 0): number =>
  1.5 + 0.2 * Math.ceil((W * H) / 1_048_576 - 1) + 0.2 * refs;

export const mimeOf = (b: Uint8Array): string =>
  b[0] === 0x89 && b[1] === 0x50
    ? "image/png"
    : b[0] === 0x52 && b[8] === 0x57
      ? "image/webp"
      : "image/jpeg";

export const fromBase64 = (s: string): Uint8Array =>
  Uint8Array.from(atob(s.replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0));

/** One picture from a description, or from a picture to change. */
export async function draw(
  env: Env,
  prompt: string,
  ref: ArrayBuffer | null = null,
): Promise<{ bytes?: Uint8Array; why: string }> {
  const ai = env.AI as unknown as {
    run: (m: string, i: unknown) => Promise<{ image?: string }>;
  };
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", String(W));
  form.append("height", String(H));
  form.append("seed", String(Math.floor(Math.random() * 1e9)));
  if (ref) form.append("input_image_0", new Blob([ref], { type: "image/jpeg" }));
  const body = new Response(form);
  try {
    const r = await ai.run(PICTURE_MODEL, {
      multipart: { body: body.body, contentType: body.headers.get("content-type") },
    });
    if (!r.image) throw new Error("no picture came back");
    return { bytes: fromBase64(r.image), why: "" };
  } catch (e) {
    return { why: String((e as Error).message ?? e).slice(0, 300) };
  }
}
