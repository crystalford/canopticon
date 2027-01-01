// Short turns inside a video (2026-12-28, the author: "shouldn't it all be in
// one like editor / studio kind of thing"): the Montage maker's work, as parts
// of the one editor (stack.ts). A run of turns with nothing between them is
// drawn turn by turn and joined with the music (montage-make.ts); a video that
// is only turns is that one join, and is kept as a montage. With clips or him
// in it, each run is a film of its own that goes in among them.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { CommentaryRow } from "./commentary";
import { enqueue } from "./jobs";
import { keepMontage, sourcesOfClips } from "./montage";
import {
  type Check,
  type Drawn,
  FILM_STYLES,
  type Laid,
  MUSIC,
  type MontagePlan,
  type Shot,
  checksOn,
  cutsLine,
  drawTurns,
  editShot,
  framesOf,
  joinTurns,
  phrases,
  picKey,
  runName,
  runSeconds,
  saidBy,
  shotKey,
  soon,
  soundFirst,
  sourcesOf,
  unlearnt,
  words,
} from "./montage-make";
import {
  type StackPart,
  type StackPlan,
  type TurnFilm,
  type TurnPart,
  type Voices,
  changeRow,
  planOf,
  runsIn,
  stackById,
  turnParts,
  writePlan,
} from "./stack";
import { listenBack } from "./turn-ends";
import { newId, ottawaDay } from "./watch";

type Fetch = typeof fetch;

export const PLAIN: Voices = { ask: "", line: true, music: "steady" };

/** The turns of a video as the drawing takes them. Pure. */
export function laidOut(plan: StackPlan): Laid {
  const mt = plan.mt ?? PLAIN;
  const starts = new Set<number>();
  let n = 0;
  plan.parts.forEach((p, i) => {
    if (p.kind !== "turn") return;
    if (plan.parts[i - 1]?.kind !== "turn") starts.add(n);
    n++;
  });
  const montage: MontagePlan = {
    title: plan.title,
    dek: mt.dek ?? "",
    story: plan.story,
    ask: mt.ask,
    line: mt.line,
    music: mt.music,
    ...(mt.film ? { film: true } : {}),
    ...(mt.style ? { style: mt.style } : {}),
    ...(mt.zero ? { zero: mt.zero } : {}),
    ...(mt.accent ? { accent: mt.accent } : {}),
    post: mt.post ?? "",
    background: mt.background ?? "",
    shots: turnParts(plan).map((p) => p.shot),
  };
  return { plan: montage, starts, end: plan.parts.at(-1)?.kind === "turn" };
}

/** What to look at before it is made. Turns with him or a clip between them
 *  are not one after the other. Pure. */
export function turnChecks(plan: StackPlan): Check[] {
  const { plan: m, starts } = laidOut(plan);
  const from = [...starts];
  return from.flatMap((a, i) => checksOn({ ...m, shots: m.shots.slice(a, from[i + 1]) }));
}

/** A turn as sent: whole, as the page keeps it; or a few words of it, as Claude
 *  sends it, over what it was. Its recording is checked by the caller. Pure. */
export function turnFrom(p: Record<string, unknown>, had?: Shot): Record<string, unknown> {
  if (p.shot && typeof p.shot === "object")
    return { ...(p.shot as Record<string, unknown>), ...(p.id ? { id: p.id } : {}) };
  const who = (Array.isArray(p.who) ? p.who : [])
    .map((w) => (w ?? {}) as Record<string, unknown>)
    .slice(0, 8);
  const said =
    typeof p.words === "string"
      ? p.words.includes("\n")
        ? p.words.split("\n")
        : phrases(p.words)
      : undefined;
  const card = p.card as Record<string, unknown> | undefined;
  const figure = p.figure as Record<string, unknown> | undefined;
  if (had) {
    const b: Record<string, string> = {};
    for (const k of ["from", "to"] as const) if (Number.isFinite(p[k])) b[k] = String(p[k]);
    if (typeof p.when === "string") b.when = p.when;
    if (said && said.join(" ") !== had.caps.map((c) => c.text).join(" ")) b.words = said.join("\n");
    if (figure) {
      b.value = words(figure.value, 24);
      b.label = words(figure.label, 80);
    }
    if (card) {
      b.big = words(card.big, 60);
      b.small = words(card.small, 200);
    }
    const s = editShot(had, b);
    // Its own words are found in the sound again, however they are broken.
    if (b.words !== undefined) {
      s.heard = false;
      unlearnt(s, "trim");
    }
    Object.assign(s, more(p));
    return who.length
      ? { ...s, who: who.map((w, i) => ({ t: w.t ?? had.who[i]?.t ?? 0, ...w })) }
      : { ...s };
  }
  return {
    ...(p.src ? { src: p.src } : { clip: p.clip }),
    from: p.from,
    to: p.to,
    day: p.day,
    when: p.when,
    who: who.map((w) => ({ t: 0, ...w })),
    caps: (said ?? []).map((text) => ({ t: 0, text })),
    ...(card ? { card } : {}),
    ...(figure ? { figure: [{ t: 0, ...figure }] } : {}),
    ...(p.join === true ? { join: true } : {}),
    ...more(p),
  };
}

/** What a turn may also be: with other pictures over it, the moment it all
 *  builds to, or a place with its own sound. */
const more = (p: Record<string, unknown>): Record<string, unknown> => ({
  ...(Array.isArray(p.over) ? { over: p.over } : {}),
  ...(typeof p.peak === "boolean" ? { peak: p.peak } : {}),
  ...(typeof p.scene === "boolean" ? { scene: p.scene } : {}),
});

/** Change what runs all the way through: the question, the dates, the music. */
export async function setVoices(
  env: Env,
  id: string,
  o: Record<string, unknown>,
): Promise<boolean> {
  const r = await stackById(env, id);
  if (!r) return false;
  const plan = planOf(r);
  let mt = { ...(plan.mt ?? PLAIN) };
  if (o.ask !== undefined) mt.ask = words(o.ask, 60);
  if (typeof o.line === "boolean") mt.line = o.line;
  mt.music = MUSIC.find((m) => m === o.music) ?? mt.music;
  if (typeof o.film === "boolean") mt.film = o.film;
  const style = FILM_STYLES.find((x) => x === o.style);
  if (style) mt.style = style;
  // The day it counts down to; none takes the count off.
  if (o.zero !== undefined || o.zero_day !== undefined) {
    const z = (o.zero ?? { day: o.zero_day, what: o.zero_what }) as Record<string, unknown>;
    const day = words(z?.day, 10);
    if (/^\d{4}-\d\d-\d\d$/.test(day)) mt.zero = { day, what: words(z.what, 24) };
    else {
      const { zero: _z, ...rest } = mt;
      mt = rest;
    }
  }
  if (o.dek !== undefined) mt.dek = words(o.dek, 400);
  if (o.post !== undefined) mt.post = words(o.post, 1000);
  if (o.background !== undefined) mt.background = words(o.background, 4000);
  const a = o.accent;
  if (
    Array.isArray(a) &&
    a.length === 3 &&
    a.every((v) => Number.isInteger(v) && v >= 0 && v < 256)
  )
    mt.accent = a as [number, number, number];
  await writePlan(env, id, {
    ...plan,
    ...(typeof o.story === "string" ? { story: words(o.story, 80) } : {}),
    mt,
  });
  return true;
}

/** Have a video made: one with turns takes longer, so it waits behind the
 *  shorter work. */
export async function makeVideo(env: Env, id: string, label = "Making the video") {
  const r = await stackById(env, id);
  const kind = r && turnParts(planOf(r)).length ? "montage" : "commentary";
  const at = r && planOf(r).spoken ? "say" : "videos";
  return enqueue(env, kind, id, label, { page: `/admin/${at}/${id}` });
}

/** Have its sound made and nothing else, to be heard before it is drawn
 *  (2026-12-30, the author: "maybe even try the audio first rather than building
 *  the entire video, which takes so long"). */
export async function makeSound(
  env: Env,
  id: string,
  stage: (s: string, pct: number) => Promise<unknown>,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const laid = laidOut(planOf(r));
  if (!laid.plan.shots.length) return { ok: false, line: "It has no turns to hear." };
  const got = await soundFirst(env, { ...ownerOf(env, r), laid }, stage, f);
  const t = Math.round(got.seconds);
  return {
    ok: true,
    line: `Its sound is ready to hear, ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}. ${got.line}`,
  };
}

/** Its clips found on their words and drawn, before he has read anything. */
export async function drawClips(
  env: Env,
  r: CommentaryRow,
  lay: (p: StackPlan) => Laid,
  stage: (s: string, pct: number) => Promise<unknown>,
  f: Fetch,
  stop?: () => Promise<boolean>,
): Promise<boolean> {
  return !!(await drawTurns(
    env,
    { ...ownerOf(env, r, lay), laid: lay(planOf(r)), ...(stop ? { stop } : {}) },
    stage,
    f,
  ));
}

/** The sound of a video laid out as one film, and what it is the sound of. */
export const soundOfAll = (
  env: Env,
  r: CommentaryRow,
  lay: (p: StackPlan) => Laid,
  of: string,
  stage: (s: string, pct: number) => Promise<unknown>,
  f: Fetch,
) => soundFirst(env, { ...ownerOf(env, r, lay), laid: lay(planOf(r)) }, stage, f, of);

/** Where a video's turns are kept, and how what is learnt about them is written. */
const ownerOf = (env: Env, r: CommentaryRow, lay: (p: StackPlan) => Laid = laidOut) => ({
  id: r.id,
  token: r.token,
  learnt: async (was: Map<string, Shot>, now: Map<string, Shot>) => {
    // He may have changed something since: only what was learnt is written.
    const row = await changeRow(env, r.id, (row) => {
      const plan = planOf(row);
      plan.parts = plan.parts.map((p): StackPart => {
        const s = p.kind === "turn" ? now.get(p.id) : undefined;
        return p.kind === "turn" && s && JSON.stringify(was.get(p.id)) === JSON.stringify(p.shot)
          ? { ...p, shot: s }
          : p;
      });
      return { plan };
    });
    return lay(planOf(row ?? r));
  },
});

/** Draw a video's turns. One that is only turns is then finished; otherwise the
 *  film of each run comes back, by the turns in it. */
export async function makeTurns(
  env: Env,
  row0: CommentaryRow,
  stage: (s: string, pct: number) => Promise<unknown>,
  f: Fetch,
  workMs?: number,
  /** The whole video laid out as one film, his lines in it (spoken.ts). */
  lay?: (p: StackPlan) => Laid,
  stop?: () => Promise<boolean>,
): Promise<
  { ok: boolean; line: string; out?: string; more?: boolean } | { films: Map<string, TurnFilm> }
> {
  const began = Date.now();
  // A UN meeting is trimmed hours after it ends: its turns go where it went.
  let r = row0;
  for (const id of new Set(
    turnParts(planOf(r)).flatMap((p) => [p.shot.src, ...(p.shot.over ?? []).map((o) => o.src)]),
  ))
    if (id.startsWith("un:")) {
      const { followMeeting } = await import("./un-moved");
      if (await followMeeting(env, id, f).catch(() => null)) r = (await stackById(env, r.id)) ?? r;
    }
  const again = (line: string) => ({ ok: true, more: true, line });
  const got = await drawTurns(
    env,
    { ...ownerOf(env, r, lay), laid: (lay ?? laidOut)(planOf(r)), ...(stop ? { stop } : {}) },
    stage,
    f,
    workMs,
  );
  if (!got) return again("Still drawing.");
  if (stop && (await stop())) return again("Stopped.");
  const { laid, tall, wide, kept, media } = got;
  const plan = planOf((await stackById(env, r.id)) ?? r);
  const o = { token: r.token, music: laid.plan.music, media };
  // Files no turn uses any more.
  const tidy = async (films: string[]) => {
    const used = new Set([...[...tall, ...wide].map((x) => shotKey(r.id, x.name)), ...films]);
    const old = [...kept].filter((k) => k.endsWith(".mp4") && !used.has(k));
    if (old.length) await env.FILES.delete(old.slice(0, 1000));
  };

  if (lay || plan.parts.every((p) => p.kind === "turn")) {
    const out = r.out_id ?? newId();
    await stage("Joining the vertical and the horizontal, with the music", 88);
    const [, bytes] = await Promise.all([
      joinTurns(env, o, tall, `clips/${out}-v.mp4`, f),
      joinTurns(env, o, wide, `clips/${out}.mp4`, f),
    ]);
    const lead = laid.plan.shots.find(
      (s) => s.kind === "said" && !s.mine && kept.has(picKey(r.id, s.id)),
    );
    const pic = lead ? await env.FILES.get(picKey(r.id, lead.id)) : null;
    if (pic)
      await env.FILES.put(`clips/${out}.jpg`, await pic.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const s = runSeconds(wide);
    await keep(env, r, plan, {
      out,
      bytes,
      seconds: s,
      tall: true,
      kind: lay ? "essay" : "montage",
      turns: laid.plan.shots.flatMap(saidBy),
      sources: sourcesOf(laid.plan, got.known),
    });
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'done', out_id = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [out, r.id],
    );
    await tidy([]);
    const t = Math.round(s);
    // One he reads line by line has had every line heard already.
    if (lay)
      return {
        ok: true,
        out,
        line: `Your video is ready, ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}, tall and wide.`,
      };
    // Heard again as it came out, off the site or on it: a turn that lost its
    // last word is named.
    await stage("Listening to the finished film", 97);
    let t0 = 0;
    const turns = laid.plan.shots.map((s) => {
      const at = t0;
      t0 += framesOf(s) / 30;
      return { id: s.id, tail: s.tail ?? [], at, end: t0 };
    });
    const missing = await soon(
      listenBack(
        env,
        `https://canopticon.com/clips/mt/${r.token}/whole.mp4?v=${Date.now()}`,
        turns,
        f,
      ),
      90_000,
      "The film was not heard",
    ).catch(() => null);
    const numbers = (missing ?? []).map((id) => turns.findIndex((x) => x.id === id) + 1);
    const heardLine =
      missing === null
        ? " It could not be listened to, so watch how each turn ends."
        : numbers.length
          ? ` ${numbers.length === 1 ? `Turn ${numbers[0]} may lose` : `Turns ${numbers.join(", ")} may lose`} the last word: listen to ${numbers.length === 1 ? "it" : "them"}.`
          : " Every turn that could be checked ends on its last word.";
    const unsure = laid.plan.shots.flatMap((x, i) => (x.lost ? [i + 1] : []));
    const lostLine = unsure.length
      ? ` Not all the words were found in ${unsure.length === 1 ? `turn ${unsure[0]}` : `turns ${unsure.join(", ")}`}: watch how ${unsure.length === 1 ? "it ends" : "they end"}.`
      : "";
    const short = plan.short_of
      ? ""
      : await (await import("./short-version")).firstShort(env, r.id, s);
    return {
      ok: true,
      out,
      line: `Made: ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}, ${laid.plan.shots.length} turns, wide and tall.${heardLine}${lostLine} ${cutsLine(laid.plan.shots)} ${plan.short_of ? "It goes to YouTube after the longer one." : "It is off the site until you put it on."}${short}`,
    };
  }

  // Joining and putting it together want a run of their own.
  if (Date.now() - began > 4 * 60_000) return again("Drawn. Joining them next.");
  const films = new Map<string, TurnFilm>();
  const keys: string[] = [];
  const from = [...laid.starts];
  const runs = [...runsIn(plan.parts).values()];
  await stage("Joining the turns, with the music", 86);
  for (const [i, a] of from.entries()) {
    const film = async (all: Drawn[]) => {
      const set = all.slice(a, from[i + 1]);
      const name = await runName(set, laid.plan.music);
      const key = shotKey(r.id, name);
      if (!kept.has(key)) await joinTurns(env, o, set, key, f);
      keys.push(key);
      return `https://canopticon.com/clips/mt/${r.token}/${name}.mp4`;
    };
    const turns = tall
      .slice(a, from[i + 1])
      .map((x) => x.s.id)
      .join();
    if (!runs.includes(turns)) continue;
    films.set(turns, {
      tall: await film(tall),
      wide: await film(wide),
      seconds: runSeconds(wide.slice(a, from[i + 1])),
    });
  }
  await tidy(keys);
  return { films };
}

async function keep(
  env: Env,
  r: CommentaryRow,
  plan: StackPlan,
  o: {
    out: string;
    bytes: number;
    seconds: number;
    tall: boolean;
    kind: "montage" | "essay";
    turns: Array<{ speaker: string; party: null; text: string }>;
    sources: ReturnType<typeof sourcesOf>;
  },
): Promise<void> {
  const mt = plan.mt ?? PLAIN;
  await keepMontage(
    env,
    o.out,
    {
      headline: plan.title,
      dek: mt.dek ?? "",
      day: ottawaDay(),
      story: plan.story,
      post: mt.post || mt.dek || plan.title,
      background: mt.background ?? "",
      turns: o.turns,
      sources: [],
      clips: [],
      days: {},
      seconds: Math.round(o.seconds * 1000) / 1000,
    },
    {
      sources: o.sources,
      bytes: o.bytes,
      onSite: false,
      kind: o.kind,
      ...(o.tall ? {} : { wideOnly: true }),
      ...(r.out_id ? { keepWords: true } : {}),
    },
  );
}

/** A video with turns and him or clips in it, kept with every recording it
 *  draws on named. */
export async function keepWithTurns(
  env: Env,
  r: CommentaryRow,
  plan: StackPlan,
  o: {
    out: string;
    bytes: number;
    seconds: number;
    tall: boolean;
    said: Array<{ name: string; text: string }>;
  },
): Promise<void> {
  const { recordings } = await import("./montage-make");
  const shots = turnParts(plan).map((p) => p.shot);
  const known = await recordings(
    env,
    shots.flatMap((s) => [s.src, ...(s.over ?? []).map((o) => o.src)]),
  );
  const clips = plan.parts.flatMap((p) => (p.kind === "clip" ? [p.clip] : []));
  const sources = [...sourcesOf({ shots }, known), ...(await sourcesOfClips(env, clips))];
  const seen = new Set<string>();
  await keep(env, r, plan, {
    ...o,
    kind: "essay",
    turns: o.said.map((x) => ({ speaker: x.name, party: null, text: x.text })),
    sources: sources.filter((s) => {
      const k = `${s.name}|${s.title}`;
      return !seen.has(k) && !!seen.add(k);
    }),
  });
}

/** A new shot's id. */
export const turnId = () => `s${newId().slice(0, 8)}`;

/** A date over the footage just before a turn, to go in front of it. */
export const cardBefore = (s: Shot): Shot => {
  const from = Math.max(0, s.from - 4);
  return {
    id: turnId(),
    kind: "card",
    src: s.src,
    from,
    to: from + 3.3,
    day: s.day,
    who: [],
    caps: [],
    card: { big: s.when || s.day.slice(0, 4), small: "" },
  };
};

/** Every video with turns in it, to say who somebody is the way it was said
 *  before. */
export async function turnsMade(env: Env): Promise<Array<{ shots: Shot[] }>> {
  const rows = await all<{ plan: string | null }>(
    env.DB,
    `SELECT plan FROM clip_commentaries WHERE kind = 'stack' AND plan LIKE '%"kind":"turn"%' ORDER BY updated_at DESC LIMIT 40`,
  ).catch(() => []);
  return rows.map((r) => ({ shots: turnParts(planOf(r)).map((p: TurnPart) => p.shot) }));
}

/** A montage from before turns were parts (kind 'montage'), made a video of the
 *  editor where it stands: the same id, address, drawn files and finished
 *  video. The edit as it was is kept beside its files. */
export async function openMontage(env: Env, id: string): Promise<boolean> {
  if (!/^[a-f0-9]{16}$/.test(id)) return false;
  const r = await one<{ kind: string | null; plan: string | null }>(
    env.DB,
    "SELECT kind, plan FROM clip_commentaries WHERE id = ?",
    [id],
  );
  if (r?.kind !== "montage") return r?.kind === "stack";
  const old = JSON.parse(r.plan ?? "{}") as Partial<MontagePlan> & { was?: Shot[][] };
  const parts = (shots: Shot[] | undefined): StackPart[] =>
    (shots ?? []).map((shot) => ({ id: shot.id, kind: "turn", shot }));
  const plan: StackPlan = {
    title: old.title ?? "",
    story: old.story ?? "",
    parts: parts(old.shots),
    recs: [],
    // The montage kept its undos newest first.
    ...(old.was?.length ? { was: [...old.was].reverse().map(parts) } : {}),
    mt: {
      ask: old.ask ?? "",
      line: old.line ?? true,
      music: old.music ?? "steady",
      ...(old.accent ? { accent: old.accent } : {}),
      ...(old.dek ? { dek: old.dek } : {}),
      ...(old.post ? { post: old.post } : {}),
      ...(old.background ? { background: old.background } : {}),
    },
  };
  await env.FILES.put(`montages/${id}/before.json`, r.plan ?? "{}", {
    httpMetadata: { contentType: "application/json" },
  });
  await run(
    env.DB,
    "UPDATE clip_commentaries SET kind = 'stack', clip_id = ?, plan = ? WHERE id = ? AND kind = 'montage'",
    [`stack:${id}`, JSON.stringify(plan), id],
  );
  return true;
}
