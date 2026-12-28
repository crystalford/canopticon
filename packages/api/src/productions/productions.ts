// Productions (2026-12-21, the author: "build everything we need so that it
// makes the whole process easier… so that it doesn't take 50 iterations to
// land on an actually good video"). A video is settled on stills first: its
// lines, a picture for every shot, his voice on every line, and a rough cut
// that plays them in time. Motion is the only part that costs real money, so
// a shot has to pass a check (readyFor) before it is worth buying any.
//
// What the check rests on: image-to-video from an approved still, one camera
// move a shot, a motion prompt that says only what moves, and an end picture
// for a shot with liquid in it, which is what video models get wrong most.
// Pictures come from FLUX.2 on Workers AI, Cloudflare's own hosting, so they
// need no AI Gateway credit.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";

export const HOW = {
  film: "You film it",
  render: "Rendered here",
  generate: "Generated",
} as const;
export type How = keyof typeof HOW;
export const isHow = (v: unknown): v is How => typeof v === "string" && Object.hasOwn(HOW, v);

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

const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// ---- timing and money ----------------------------------------------------------

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Seconds a shot is on screen: his recording's length, else the line at an
 *  ordinary reading pace (2.6 words a second) and half a second of air. */
export const secondsOf = (s: Pick<Shot, "line" | "voice_s">): number =>
  s.voice_s && s.voice_s > 0
    ? Math.round(s.voice_s * 10) / 10
    : Math.max(2.5, Math.round((words(s.line) / 2.6 + 0.5) * 10) / 10);

/** Kling 4.0 at 1080p on Cloudflare's catalog, cents a second (its page,
 *  21 December 2026), and the takes to allow for. */
export const MOTION_CENTS_S = 23.5;
export const TAKES = 2;

/** What a shot's motion would cost: whole seconds, at least three. */
export const motionCents = (s: Pick<Shot, "how" | "line" | "voice_s">): number =>
  s.how === "generate" ? Math.max(3, Math.ceil(secondsOf(s))) * MOTION_CENTS_S * TAKES : 0;

// ---- the check before any motion is bought ----------------------------------------

const MOVES =
  /\b(push(?:es)? in|pull(?:s)? (?:back|out)|pan(?:s)?|tilt(?:s)?|orbit(?:s)?|track(?:s)?|dolly|zoom(?:s)?|crane(?:s)?|rack(?:s)? focus)\b/gi;

/** What still has to be settled; empty means it is worth paying to move. */
export function readyFor(s: Shot): string[] {
  const out: string[] = [];
  if (!s.picture_id) out.push("Keep a picture");
  if (!s.voice_s) out.push("Record the line, so its length is known");
  if (s.how !== "generate") return out;
  const m = s.motion.trim();
  if (!m) out.push("Say what moves");
  else {
    if (words(m) > 45)
      out.push("Shorten the motion: only what moves, never what is in the picture");
    if ((m.match(MOVES) ?? []).length > 1) out.push("Ask for one camera move");
  }
  if (s.liquid && !s.ends_on.trim())
    out.push("Say what the last frame shows: liquids drift without one");
  if (secondsOf(s) > 10) out.push("Split it: over 10 seconds a shot drifts");
  if (/\b(text|words|numbers?|label|logo|clock|chart|document)\b/i.test(s.picture_prompt))
    out.push("Render this one: video models get lettering and numbers wrong");
  return out;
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

const productionOfShot = (env: Env, shotId: string) =>
  one<Production>(
    env.DB,
    "SELECT p.* FROM video_productions p JOIN production_shots s ON s.production_id = p.id WHERE s.id = ?",
    [shotId],
  );

// ---- laying one out --------------------------------------------------------------------

/** Finished frames made in a session live in the repository, which is public. */
const FRAMES = "https://raw.githubusercontent.com/crystalford/canopticon/";

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);

/** Lay a video out from a plan. A shot is matched by its number, so laying the
 *  same plan out again changes its words and keeps its pictures and voice. A
 *  line he has already recorded is left as he recorded it. */
export async function layOut(
  env: Env,
  plan: Record<string, unknown>,
  f: typeof fetch = fetch,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const slug = String(plan.slug ?? "");
  const shots = Array.isArray(plan.shots) ? (plan.shots as Array<Record<string, unknown>>) : [];
  if (!/^[a-z0-9-]{3,80}$/.test(slug) || !plan.title || !shots.length || shots.length > 40)
    return { ok: false, line: "A plan needs a slug, a title and 1 to 40 shots." };
  const had = await production(env, slug);
  const id = had?.id ?? newId();
  const vals = [
    str(plan.title, 200),
    str(plan.point, 1000),
    str(plan.look, 1000),
    str(plan.article, 200),
    str(plan.notes, 4000),
  ];
  if (had)
    await run(
      env.DB,
      "UPDATE video_productions SET title = ?, point = ?, look = ?, article = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [...vals, id],
    );
  else
    await run(
      env.DB,
      "INSERT INTO video_productions (title, point, look, article, notes, id, slug) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [...vals, id, slug],
    );
  const old = new Map((await shotsOf(env, id)).map((s) => [s.n, s]));
  let frames = 0;
  for (const [i, s] of shots.entries()) {
    const o = old.get(i + 1);
    const sid = o?.id ?? newId();
    const row = [
      o?.voice_key ? o.line : str(s.line, 600),
      str(s.shows, 600),
      isHow(s.how) ? s.how : "generate",
      str(s.picture, 2000),
      str(s.motion, 600),
      str(s.ends_on, 600),
      s.liquid ? 1 : 0,
    ];
    if (o)
      await run(
        env.DB,
        "UPDATE production_shots SET line = ?, shows = ?, how = ?, picture_prompt = ?, motion = ?, ends_on = ?, liquid = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [...row, sid],
      );
    else
      await run(
        env.DB,
        "INSERT INTO production_shots (line, shows, how, picture_prompt, motion, ends_on, liquid, id, production_id, n) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [...row, sid, id, i + 1],
      );
    const frame = String(s.frame ?? "");
    const name = `Rendered: ${frame.split("/").pop()}`;
    // Laid out again, a frame already on the shot is not brought in twice.
    const have = await one(
      env.DB,
      "SELECT id FROM production_pictures WHERE shot_id = ? AND prompt = ? LIMIT 1",
      [sid, name],
    );
    if (frame.startsWith(FRAMES) && !have) {
      const r = await f(frame);
      if (r.ok) {
        const pid = await keepBytes(env, sid, new Uint8Array(await r.arrayBuffer()), {
          prompt: name,
          model: "blender",
          cents: 0,
        });
        await choose(env, pid);
        frames += 1;
      }
    }
  }
  return {
    ok: true,
    id,
    line: `${shots.length} shots laid out${frames ? `, ${frames} with a rendered frame` : ""}.`,
  };
}

/** His edits to one shot. A changed line drops its recording, which no longer
 *  says it. */
export async function saveShot(env: Env, id: string, b: Record<string, unknown>) {
  const s = await shot(env, id);
  if (!s) return { ok: false, line: "No such shot." };
  const line = str(b.line, 600).trim();
  const same = line === s.line;
  await run(
    env.DB,
    `UPDATE production_shots SET line = ?, shows = ?, how = ?, picture_prompt = ?, motion = ?, ends_on = ?,
       voice_key = ?, voice_mime = ?, voice_s = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [
      line,
      str(b.shows ?? s.shows, 600),
      isHow(b.how) ? b.how : s.how,
      str(b.picture_prompt ?? s.picture_prompt, 2000),
      str(b.motion ?? s.motion, 600),
      str(b.ends_on ?? s.ends_on, 600),
      same ? s.voice_key : null,
      same ? s.voice_mime : null,
      same ? s.voice_s : null,
      id,
    ],
  );
  return {
    ok: true,
    line:
      !same && s.voice_key
        ? "Saved. The line changed, so its recording was dropped; record it again."
        : "Saved.",
  };
}

// ---- pictures ---------------------------------------------------------------------------

export const PICTURE_MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
/** Tall, at the size a video model starts from. */
const W = 1088;
const H = 1920;

/** Cents a picture costs: $0.015 for the first megapixel, $0.002 for each
 *  after it and for each picture sent in (Cloudflare's price list). */
export const pictureCents = (refs = 0): number =>
  1.5 + 0.2 * Math.ceil((W * H) / 1_048_576 - 1) + 0.2 * refs;

export const promptFor = (p: Pick<Production, "look">, s: Pick<Shot, "picture_prompt">): string =>
  [s.picture_prompt.trim(), (p.look ?? "").trim()].filter(Boolean).join("\n\n");

export const mimeOf = (b: Uint8Array): string =>
  b[0] === 0x89 && b[1] === 0x50
    ? "image/png"
    : b[0] === 0x52 && b[8] === 0x57
      ? "image/webp"
      : "image/jpeg";

export const fromBase64 = (s: string): Uint8Array =>
  Uint8Array.from(atob(s.replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0));

async function keepBytes(
  env: Env,
  shotId: string,
  bytes: Uint8Array,
  m: { prompt: string; model: string; cents: number },
): Promise<string> {
  const id = newId();
  const key = `productions/${shotId}/${id}`;
  const mime = mimeOf(bytes);
  await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
  await run(
    env.DB,
    "INSERT INTO production_pictures (id, shot_id, key, mime, prompt, model, cents) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [id, shotId, key, mime, m.prompt.slice(0, 3000), m.model, m.cents],
  );
  return id;
}

/** Keep one picture for its shot. */
export async function choose(env: Env, pictureId: string): Promise<boolean> {
  const p = await picture(env, pictureId);
  if (!p) return false;
  await run(
    env.DB,
    "UPDATE production_shots SET picture_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [p.id, p.shot_id],
  );
  return true;
}

/** A picture of his own (a photo, a still from his camera), kept at once. */
export async function ownPicture(env: Env, shotId: string, bytes: Uint8Array) {
  if (!(await shot(env, shotId))) return { ok: false, line: "No such shot." };
  if (!bytes.length || bytes.length > 15_000_000)
    return { ok: false, line: "A picture up to 15 MB." };
  await choose(
    env,
    await keepBytes(env, shotId, bytes, { prompt: "Yours", model: "own", cents: 0 }),
  );
  return { ok: true, line: "Your picture is in the shot." };
}

/** Where a small copy of the picture being changed waits for its job. The
 *  model takes pictures under 512 pixels a side, so the page shrinks it. */
const refKey = (shotId: string) => `productions/${shotId}/ref`;

export async function keepRef(env: Env, shotId: string, dataUrl: string): Promise<boolean> {
  if (!/^data:image\/jpeg;base64,/.test(dataUrl) || dataUrl.length > 800_000) return false;
  await env.FILES.put(refKey(shotId), fromBase64(dataUrl));
  return true;
}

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

/** Make pictures for a shot; with `change`, from the picture it has. The first
 *  picture a shot ever gets is kept, so the rough cut is never blank. */
export async function makePictures(
  env: Env,
  shotId: string,
  opts: { count?: number; change?: string } = {},
): Promise<{ ok: boolean; line: string; ids: string[] }> {
  const s = await shot(env, shotId);
  const p = s ? await productionOfShot(env, shotId) : null;
  if (!s || !p) return { ok: false, line: "No such shot.", ids: [] };
  const change = (opts.change ?? "").trim();
  if (!change && !s.picture_prompt.trim())
    return { ok: false, line: "Describe the picture first.", ids: [] };
  const ref = change ? await env.FILES.get(refKey(shotId)) : null;
  if (change && !ref) return { ok: false, line: "The picture to change is missing.", ids: [] };
  const refBytes = ref ? await ref.arrayBuffer() : null;
  const prompt = change
    ? `Change this picture: ${change}. Keep everything else, the framing and the light exactly as they are.`
    : promptFor(p, s);
  const count = Math.max(1, Math.min(4, Math.round(opts.count ?? 2)));
  const ids: string[] = [];
  let why = "";
  for (let i = 0; i < count; i++) {
    const d = await draw(env, prompt, refBytes);
    if (d.bytes)
      ids.push(
        await keepBytes(env, shotId, d.bytes, {
          prompt,
          model: PICTURE_MODEL,
          cents: pictureCents(refBytes ? 1 : 0),
        }),
      );
    else why = d.why;
  }
  if (!s.picture_id && ids[0]) await choose(env, ids[0]);
  return ids.length
    ? {
        ok: true,
        ids,
        line: `${ids.length} picture${ids.length === 1 ? "" : "s"} for shot ${s.n}.`,
      }
    : { ok: false, ids, line: `No picture was made: ${why}` };
}

// ---- his voice ----------------------------------------------------------------------------

export async function keepVoice(
  env: Env,
  shotId: string,
  bytes: ArrayBuffer,
  mime: string,
  seconds: number,
) {
  if (!(await shot(env, shotId))) return { ok: false, line: "No such shot." };
  if (!/^audio\/[a-z0-9.+-]+/i.test(mime)) return { ok: false, line: "That is not a sound file." };
  if (!bytes.byteLength || bytes.byteLength > 20_000_000)
    return { ok: false, line: "The recording was empty or too long." };
  if (!(seconds > 0.3 && seconds < 120)) return { ok: false, line: "Lines run up to two minutes." };
  const key = `productions/${shotId}/voice-${newId()}`;
  await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
  await run(
    env.DB,
    "UPDATE production_shots SET voice_key = ?, voice_mime = ?, voice_s = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [key, mime, Math.round(seconds * 100) / 100, shotId],
  );
  return { ok: true, line: "Kept." };
}
