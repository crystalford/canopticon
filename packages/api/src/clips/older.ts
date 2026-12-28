// Into the one editor (2026-12-27, the author: "shouldn't it all be in one
// like editor / studio kind of thing", and "go ahead" to the last of it).
//
// - A video essay is his lines with what is seen under each: laid out here from
//   a piece's top, or from the script written for an idea.
// - A commentary, a news package or an essay begun before, and a video laid out
//   shot by shot, opens in the editor as the same lines, clips, pictures and
//   recordings. It is opened once and found again after that. The older one is
//   left as it was, files and all, and comes back to the list if the new one is
//   deleted.

import type { Env } from "../env";
import { all } from "../lib/d1";
import { type Production, picture, production, shotsOf } from "../productions/productions";
import { article } from "../site/content/store";
import {
  type CommentaryRow,
  beatsOf,
  clipLength,
  commentaryById,
  styleOf,
  takesOf,
} from "./commentary";
import { clipById } from "./data";
import { essayFootageIds, essaySources } from "./essay";
import { topOf } from "./package";
import type { Show } from "./shows";
import {
  MAX_STACK_PARTS,
  type Recording,
  type StackPart,
  type StackTake,
  type YouPart,
  newStack,
  partId,
  saveOpened,
} from "./stack";

// ---- a script as lines ------------------------------------------------------------------

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;
/** The words one line holds before it is worth a change of picture. */
const LINE_WORDS = 55;

/** A script as lines he can say one at a time: its paragraphs, a long one cut
 *  where a sentence ends. Pure. */
export function linesOf(script: string): string[] {
  return script
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .flatMap((p) => {
      const out: string[] = [];
      let cur = "";
      for (const s of p.match(
        /[^.!?]+(?:[.!?]+["”’)]*(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*["”’)]*\s*/g,
      ) ?? [p]) {
        if (cur && count(cur) + count(s) > LINE_WORDS) {
          out.push(cur.trim());
          cur = "";
        }
        cur += s;
      }
      // A few words left over stay with what they follow.
      const last = out[out.length - 1];
      if (last && count(cur) < 9) out[out.length - 1] = `${last} ${cur.trim()}`.trim();
      else if (cur.trim()) out.push(cur.trim());
      return out;
    });
}

const COMMON = new Set(
  "about after again also because been before being between both could does each from have into just made make many more most much only other over said same should since some such than that their them then there these they this those through under until very were what when where which while will with would your".split(
    " ",
  ),
);
const wordsIn = (s: string): Set<string> =>
  new Set(
    (s.toLowerCase().match(/[a-z]{4,}|\d[\d,.]*\d|\d/g) ?? [])
      .map((w) => w.replace(/,/g, ""))
      .filter((w) => !COMMON.has(w)),
  );
const shared = (a: Set<string>, b: Set<string>) => [...a].filter((w) => b.has(w)).length;

/** His lines with something to see under each: his face first and last; a chart
 *  by the line with most of its words and figures in it; somebody's own words by
 *  a line that names them and is about the same thing; footage under the rest,
 *  with his face every third. All of it his to change. Pure. */
export function layOutLines(
  lines: string[],
  have: { shows: Show[]; footage: string[] },
): StackPart[] {
  const words = lines.map(wordsIn);
  const show = new Map<number, Show>();
  const inside = (i: number) => i > 0 && i < lines.length - 1;
  for (const s of have.shows) {
    let best = -1;
    let most = 0;
    const about =
      s.kind === "chart"
        ? wordsIn([s.title, ...s.items.flatMap((i) => [i.label, i.text])].join(" "))
        : s.kind === "quote"
          ? wordsIn(s.quote)
          : new Set<string>();
    const surname =
      s.kind === "quote" ? ((s.who.split(",")[0] ?? "").trim().split(/\s+/).pop() ?? "") : "";
    for (const [i, w] of words.entries()) {
      if (!inside(i) || show.has(i)) continue;
      if (s.kind === "quote" && (surname.length < 3 || !(lines[i] ?? "").includes(surname)))
        continue;
      const n = shared(about, w);
      if (n > most) {
        most = n;
        best = i;
      }
    }
    if (best >= 0 && most >= 3) show.set(best, s);
  }
  let turn = 0;
  let away = 0;
  return lines.slice(0, MAX_STACK_PARTS).map((say, i): YouPart => {
    const part = { id: partId(), kind: "you" as const, say };
    const s = show.get(i);
    if (s) {
      away++;
      return { ...part, look: "show", show: s };
    }
    if (inside(i) && have.footage.length && away < 2) {
      away++;
      const clip = have.footage[turn % have.footage.length] as string;
      // Further into the same clip each time it comes round.
      const at = 3 + Math.floor(turn / have.footage.length) * 9;
      turn++;
      return { ...part, look: "over", shots: [{ clip, at }] };
    }
    away = 0;
    return { ...part, look: "full" };
  });
}

/** What a video drawn from these can show, before it is a video. */
async function materials(from: string[], story: string) {
  const { onHand } = await import("./shows");
  return onHand({ from, story });
}

/** A video from a script, with what it draws on. */
export async function fromScript(
  env: Env,
  o: {
    title: string;
    script: string;
    from: string[];
    story?: string;
    footage: string[];
    point?: string;
    cents?: number;
    of?: string;
    recs?: Recording[];
  },
): Promise<{ id: string; lines: number }> {
  const lines = linesOf(o.script);
  const parts = layOutLines(lines, {
    shows: await materials(o.from, o.story ?? ""),
    footage: o.footage,
  });
  const { id } = await newStack(env, {
    title: o.title,
    ...(o.story ? { story: o.story } : {}),
    parts,
    more: {
      from: o.from,
      ...(o.point ? { note: { point: o.point, needs: [], cents: o.cents ?? 0 } } : {}),
      ...(o.of ? { of: o.of } : {}),
      ...(o.recs ? { recs: o.recs } : {}),
    },
  });
  return { id, lines: parts.length };
}

/** A video essay from a piece: its top, which is written to be read aloud. */
export async function startFromPiece(
  env: Env,
  slug: string,
): Promise<{ ok: true; id: string; line: string } | { ok: false; line: string }> {
  const a = article(slug);
  if (!a) return { ok: false, line: "No such piece." };
  const script = topOf(a.body).slice(0, 9000);
  if (!script) return { ok: false, line: "That piece has no top to read." };
  const { fileOfPiece } = await import("./essay");
  const r = await fromScript(env, {
    title: (a.headline || a.title).slice(0, 120),
    script,
    from: [slug],
    story: fileOfPiece(slug)?.story ?? "",
    footage: await essayFootageIds(env, slug),
  });
  const n = count(script);
  return {
    ok: true,
    id: r.id,
    line: `The top of the piece, in ${r.lines} ${r.lines === 1 ? "line" : "lines"}: about ${Math.round(n / 2.6)} seconds read aloud. Change anything, then record it.`,
  };
}

// ---- what was begun before ----------------------------------------------------------------

/** The video an older one was opened as, if it was. */
export async function openedAs(env: Env): Promise<Map<string, string>> {
  const rows = await all<{ id: string; of: string }>(
    env.DB,
    "SELECT id, json_extract(plan, '$.of') AS of FROM clip_commentaries WHERE kind = 'stack' AND json_valid(plan) AND json_extract(plan, '$.of') IS NOT NULL",
  ).catch(() => []);
  return new Map(rows.map((r) => [r.of, r.id]));
}

const meta = (r: Pick<CommentaryRow, "plan">): { title: string } => {
  try {
    return { title: String(JSON.parse(r.plan ?? "{}").title ?? "") };
  } catch {
    return { title: "" };
  }
};

/** The recording of an older one, read where it is. */
const recOf = (r: CommentaryRow, watched: boolean, seconds?: number): Recording[] =>
  r.rec_key && !r.upload_id
    ? [
        {
          key: r.rec_key,
          mime: r.rec_mime ?? "video/mp4",
          at: (r.updated_at ?? r.created_at).replace(" ", "T"),
          shared: true,
          ...(watched ? { watched: true } : {}),
          ...(seconds ? { seconds } : {}),
        },
      ]
    : [];

/** A commentary: the clip cut where it paused, and what he says at each pause,
 *  with what he recorded there. Pure. */
export function commentaryParts(
  r: Pick<CommentaryRow, "beats" | "takes" | "style">,
  clip: string,
  length: number,
): { parts: StackPart[]; takes: StackTake[] } {
  const look = styleOf(r.style).talk === "split" ? "pause" : "full";
  const beats = beatsOf(r);
  const took = takesOf(r);
  // Every place he talks: the notes, and anywhere he stopped it himself.
  const at = [...beats.map((b) => b.at), ...took.map((t) => t.clip_at)]
    .map((x) => Math.max(0, Math.min(length, x)))
    .sort((a, b) => a - b)
    .filter((x, i, l) => i === 0 || x - (l[i - 1] as number) > 0.6);
  const near = (x: number, y: number) => Math.abs(x - y) <= 0.6;
  const parts: StackPart[] = [];
  const takes: StackTake[] = [];
  let from = 0;
  const play = (to: number) => {
    if (to - from > 0.6) parts.push({ id: partId(), kind: "clip", clip, from, to });
    from = Math.max(from, to);
  };
  for (const x of at) {
    play(x);
    const say = beats
      .filter((b) => near(b.at, x))
      .map((b) => b.say)
      .join(" ");
    // Said more than once at one place: each is a line, the words on the first.
    const said = took.filter((t) => near(t.clip_at, x));
    for (const [i, t] of (said.length ? said : [null]).entries()) {
      const id = partId();
      parts.push({ id, kind: "you", say: i === 0 ? say : "", look });
      if (t) takes.push({ part: id, rec: 0, from: t.from, to: t.to, set: true });
    }
  }
  play(length);
  return { parts, takes };
}

type Opened = { ok: true; id: string } | { ok: false; line: string };

/** Open a commentary, a news package or an essay in the editor. */
async function openRecorded(env: Env, id: string): Promise<Opened> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such video." };
  if (r.kind === "stack") return { ok: true, id };
  if (r.kind === "montage") {
    const { openMontage } = await import("./turns");
    await openMontage(env, id);
    return { ok: true, id };
  }
  if (r.kind === "practice" || r.clip_id.startsWith("practice:"))
    return { ok: false, line: "That one has a page of its own." };
  if (r.status === "recording" && r.upload_id)
    return { ok: false, line: "Its recording is still going up. Open it when that has finished." };
  const title = meta(r).title;
  if (r.kind === "essay" || r.kind === "package") {
    const src = r.kind === "essay" ? await essaySources(env, r.clip_id).catch(() => null) : null;
    const c = r.kind === "package" ? await clipById(env, r.clip_id) : null;
    if (r.kind === "package" && !c) return { ok: false, line: "Its clip is gone." };
    const footage = src?.footage ?? (c ? [c.id] : []);
    if (c?.story && r.kind === "package")
      for (const x of await all<{ id: string }>(
        env.DB,
        "SELECT id FROM clip_moments WHERE story = ? AND status = 'cut' AND clip_key IS NOT NULL AND id != ? AND COALESCE(kind, 'clip') IN ('clip', 'exchange') ORDER BY day DESC LIMIT 5",
        [c.story, c.id],
      ).catch(() => []))
        footage.push(x.id);
    // One with no script written yet is its clip, and a place to answer it.
    if (c && !(r.script ?? "").trim()) {
      const made = await newStack(env, {
        title: title || c.headline || "A video",
        story: c.story ?? "",
        parts: [{ kind: "clip", clip: c.id }, { kind: "you" }],
        more: { of: id, recs: recOf(r, false, takesOf(r)[0]?.to) },
      });
      return { ok: true, id: made.id };
    }
    const made = await fromScript(env, {
      title: title || c?.headline || "A video",
      script: r.script ?? "",
      from: [...(src?.pieces ?? []), ...(src?.files ?? []).map((f) => f.slug)],
      story: src?.files[0]?.story ?? c?.story ?? "",
      footage,
      of: id,
      recs: recOf(r, false, takesOf(r)[0]?.to),
    });
    return { ok: true, id: made.id };
  }
  const c = await clipById(env, r.clip_id);
  if (!c?.clip_key) return { ok: false, line: "Its clip is gone." };
  const { parts, takes } = commentaryParts(r, c.id, clipLength(c));
  const recs = recOf(r, true);
  const made = await newStack(env, {
    title: title || c.headline || "A video",
    story: c.story ?? "",
    more: { of: id, recs },
  });
  await saveOpened(env, made.id, parts, recs.length ? takes : []);
  return { ok: true, id: made.id };
}

/** Open a video laid out shot by shot: each shot is a line, with the picture
 *  kept for it and what he recorded. */
async function openProduction(env: Env, p: Production): Promise<Opened> {
  const shots = await shotsOf(env, p.id);
  const parts: StackPart[] = [];
  const takes: StackTake[] = [];
  const recs: Recording[] = [];
  for (const s of shots.slice(0, MAX_STACK_PARTS)) {
    const id = partId();
    const pic = s.picture_id ? await picture(env, s.picture_id) : null;
    parts.push({
      id,
      kind: "you",
      say: s.line,
      // One he films himself is his face until he has the picture.
      look: pic ? "show" : "full",
      ...(pic
        ? {
            show: {
              kind: "picture" as const,
              key: pic.key,
              mime: pic.mime,
              ...(s.picture_prompt ? { about: s.picture_prompt.slice(0, 600) } : {}),
            },
          }
        : {}),
      ...(s.shows ? { why: s.shows } : {}),
    });
    if (s.voice_key && s.voice_s) {
      takes.push({ part: id, rec: recs.length, from: 0, to: s.voice_s, set: true });
      recs.push({
        key: s.voice_key,
        mime: s.voice_mime ?? "audio/webm",
        seconds: s.voice_s,
        at: p.updated_at.replace(" ", "T"),
        watched: true,
        shared: true,
      });
    }
  }
  const slug = /^\/articles\/([a-z0-9-]+)/.exec(p.article ?? "")?.[1];
  const made = await newStack(env, {
    title: p.title,
    more: {
      of: `production:${p.slug}`,
      recs,
      ...(slug && article(slug) ? { from: [slug] } : {}),
      ...(p.look ? { style: p.look } : {}),
      ...(p.point ? { note: { point: p.point, needs: [], cents: 0 } } : {}),
    },
  });
  await saveOpened(env, made.id, parts, takes);
  return { ok: true, id: made.id };
}

/** Open an older video in the editor: a recording's id, or
 *  "production:<slug>". The second time, the same one. */
export async function openOlder(env: Env, of: string): Promise<Opened> {
  const had = (await openedAs(env)).get(of);
  if (had) return { ok: true, id: had };
  const slug = /^production:([a-z0-9-]+)$/.exec(of)?.[1];
  if (!slug)
    return /^[a-f0-9]{16}$/.test(of)
      ? openRecorded(env, of)
      : { ok: false, line: "No such video." };
  const p = await production(env, slug);
  return p ? openProduction(env, p) : { ok: false, line: "No such video." };
}
